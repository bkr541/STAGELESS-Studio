import { MeshPhysicalMaterial, MeshStandardMaterial, type Material, type Texture } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { useMediaStore } from '../../../stores/mediaStore'
import { MODEL_MAX_FILE_BYTES } from '../domain/modelAssetTypes'
import { assertImageBudget, scanGlbContainer } from '../import/glbContainer'
import { SUPPORTED_MODEL_MATERIAL_EXTENSIONS, inspectModelMaterialCompatibility } from './modelMaterialCompatibility'

export interface ModelLibraryMaterial { id: string; name: string; warnings: string[] }
interface StoredSource { key: string; owner: string; bytes: ArrayBuffer; names: string[]; warnings: string[] }
const owner = () => useMediaStore.getState().accountId ?? 'local'
const validId = (id: string) => /^[a-f0-9]{64}:[0-9]{1,3}$/.test(id)
export const isModelLibraryMaterialId = (id: unknown): id is string => typeof id === 'string' && validId(id)
async function database(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') throw new Error('Local material storage is unavailable on this device.')
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('stageless-model-materials', 1)
    request.onupgradeneeded = () => { const store = request.result.createObjectStore('sources', { keyPath: 'key' }); store.createIndex('owner', 'owner') }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('Could not open local material storage.'))
  })
}
async function storedSources(account = owner()): Promise<StoredSource[]> {
  const db = await database()
  try { return await new Promise((resolve, reject) => {
    const request = db.transaction('sources').objectStore('sources').index('owner').getAll(account)
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error)
  }) } finally { db.close() }
}
export async function listModelLibraryMaterials(): Promise<ModelLibraryMaterial[]> {
  const account = owner(), sources = await storedSources(account)
  if (owner() !== account) return []
  return sources.flatMap(source => source.names.map((name, index) => ({ id: `${source.key.split('/').pop()}:${index}`, name, warnings: source.warnings })))
}
/** Repack only the document metadata; material textures keep their exact embedded binary bytes. */
function materialDocument(buffer: ArrayBuffer, json: Record<string, unknown>): ArrayBuffer {
  const view = new DataView(buffer), length = view.getUint32(12, true), start = 20 + length
  const binaryLength = start + 8 <= buffer.byteLength ? view.getUint32(start, true) : 0
  const metadata = new TextEncoder().encode(JSON.stringify({ ...json, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], skins: [], animations: [], extensions: {}, extensionsRequired: (Array.isArray(json.extensionsRequired) ? json.extensionsRequired : []).filter(name => SUPPORTED_MODEL_MATERIAL_EXTENSIONS.has(name)), extensionsUsed: (Array.isArray(json.extensionsUsed) ? json.extensionsUsed : []).filter(name => SUPPORTED_MODEL_MATERIAL_EXTENSIONS.has(name)) }))
  const padded = (metadata.length + 3) & ~3, output = new ArrayBuffer(20 + padded + (binaryLength ? 8 + binaryLength : 0)), target = new DataView(output)
  target.setUint32(0, 0x46546c67, true); target.setUint32(4, 2, true); target.setUint32(8, output.byteLength, true); target.setUint32(12, padded, true); target.setUint32(16, 0x4e4f534a, true)
  const bytes = new Uint8Array(output); bytes.fill(32, 20, 20 + padded); bytes.set(metadata, 20)
  if (binaryLength) { target.setUint32(20 + padded, binaryLength, true); target.setUint32(24 + padded, 0x004e4942, true); bytes.set(new Uint8Array(buffer, start + 8, binaryLength), 28 + padded) }
  return output
}
export function physicalModelMaterial(source: Material): MeshPhysicalMaterial {
  if (!(source instanceof MeshStandardMaterial)) throw new Error('Only metallic/roughness PBR materials can be applied.')
  if (source instanceof MeshPhysicalMaterial) return source
  const physical = new MeshPhysicalMaterial()
  MeshStandardMaterial.prototype.copy.call(physical, source)
  physical.defines = { STANDARD: '', PHYSICAL: '' }
  source.dispose()
  return physical
}
export function disposeOwnedModelMaterial(material: Material, preserve = new Set<Texture>()): void {
  const textures = new Set<Texture>()
  for (const value of Object.values(material)) if (value && (value as Texture).isTexture && !preserve.has(value as Texture)) textures.add(value as Texture)
  const images = new Set<{ close?: () => void }>()
  for (const texture of textures) { texture.dispose(); if (texture.image) images.add(texture.image) }
  for (const image of images) image.close?.()
  material.dispose()
}
async function decodeMaterial(bytes: ArrayBuffer, index: number): Promise<MeshPhysicalMaterial> {
  // Strip geometry before parsing: no source model, animation or light can replace the user's geometry.
  const { json } = scanGlbContainer(bytes), loaded = await new GLTFLoader().parseAsync(materialDocument(bytes, json), '')
  const source = await loaded.parser.getDependency('material', index) as Material
  const material = physicalModelMaterial(source)
  for (const value of Object.values(material)) if (value && (value as Texture).isTexture) {
    const image = (value as Texture).image as { width?: number; height?: number }
    if (Math.max(image?.width ?? 0, image?.height ?? 0) > 8192) { disposeOwnedModelMaterial(material); throw new Error('A material texture exceeds 8192 pixels.') }
  }
  return material
}
export async function importModelLibraryMaterial(file: File): Promise<ModelLibraryMaterial[]> {
  if (!/\.glb$/i.test(file.name) || !file.size || file.size > MODEL_MAX_FILE_BYTES) throw new Error('Choose a self-contained material GLB up to 64 MB. Blender files must be converted first.')
  const account = owner(), bytes = await file.arrayBuffer(), { json, images } = scanGlbContainer(bytes)
  assertImageBudget(images)
  const compatibility = inspectModelMaterialCompatibility(json)
  if (images.length > 64) throw new Error('A material GLB may contain at most 64 images.')
  // Decode before saving, so corrupt or unsupported material textures cannot enter the library.
  for (let i = 0; i < compatibility.materialNames.length; i++) disposeOwnedModelMaterial(await decodeMaterial(bytes, i))
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('')
  const sources = await storedSources(account), key = `${account}/${digest}`
  if (!sources.some(s => s.key === key) && (sources.length >= 16 || sources.reduce((n, s) => n + s.bytes.byteLength, bytes.byteLength) > 256 * 1024 * 1024)) throw new Error('The local material library is full (16 files / 256 MB).')
  if (owner() !== account) throw new Error('The account changed during material import.')
  const db = await database()
  try { await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('sources', 'readwrite'); tx.objectStore('sources').put({ key, owner: account, bytes, names: compatibility.materialNames, warnings: compatibility.warnings } satisfies StoredSource)
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(new Error('Could not save the material on this device.'))
  }) } finally { db.close() }
  if (owner() !== account) throw new Error('The account changed during material import.')
  return compatibility.materialNames.map((name, index) => ({ id: `${digest}:${index}`, name, warnings: compatibility.warnings }))
}
export async function loadModelLibraryMaterial(id: string): Promise<MeshPhysicalMaterial> {
  if (!validId(id)) throw new Error('Invalid library material reference.')
  const account = owner(), [digest, rawIndex] = id.split(':'), source = (await storedSources(account)).find(s => s.key === `${account}/${digest}`), index = Number(rawIndex)
  if (!source || index >= source.names.length) throw new Error('This material is unavailable on this device. Import its original GLB to restore it.')
  const material = await decodeMaterial(source.bytes, index)
  if (owner() !== account) { disposeOwnedModelMaterial(material); throw new Error('The account changed while loading the material.') }
  material.userData.modelMaterialSource = { id, name: source.names[index], warnings: source.warnings }
  // Custom profiles cannot be inferred from GLB PBR properties. The importer reports this limitation.
  delete material.userData.cinema2MaterialProfile
  return material
}

/** Removes only the local source file; already-applied materials and saved GLBs retain their own data. */
export async function removeModelLibraryMaterial(id: string): Promise<void> {
  if (!validId(id)) throw new Error('Invalid library material reference.')
  const account = owner(), digest = id.split(':')[0], db = await database()
  try { await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('sources', 'readwrite'); tx.objectStore('sources').delete(`${account}/${digest}`)
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(new Error('Could not remove the local material file.'))
  }) } finally { db.close() }
}
