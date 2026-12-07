import { applyModelMaterialRelief } from '../materials/modelMaterialRelief'
import { Box3, Float32BufferAttribute, Mesh, MeshStandardMaterial, MathUtils, Vector3, type BufferGeometry, type Group, type Texture } from 'three'
import type { ModelGeometryStats } from '../domain/modelAssetTypes'
import type { ModelTextureId } from '../domain/modelTextures'
import { applyModelTextureSet, savedModelTextureLabel, type ModelTextureSet } from '../materials/loadModelTexture'
import { disposeOwnedModelMaterial } from '../materials/modelMaterialLibrary'
import { applyTwoSidedOverlay, twoSidedSupport, type TwoSidedOverlay, type TwoSidedSupport } from './twoSidedModel'

export type ModelRotation = [number, number, number]
export interface BuiltinMaterialValues {
  name: string
  color: string
  metalness: number
  roughness: number
  textureId?: ModelTextureId
  materialId?: string
}
export interface BuiltinModelEditValues {
  scale: number
  rotation: ModelRotation
  materials: BuiltinMaterialValues[]
  /** Keep the front and add a matching back, so the model reads correctly from both sides as it turns. */
  twoSided: boolean
  relief?: boolean
}

export const BUILTIN_MODEL_SCALE_RANGE = { min: 0.25, max: 2 } as const

/** Supply exportable UVs without changing the imported mesh's positions, normals, or topology. */
function projectTextureUvs(geometry: BufferGeometry) {
  geometry.computeBoundingBox()
  const positions = geometry.getAttribute('position')
  const bounds = geometry.boundingBox!
  const origin = bounds.getCenter(new Vector3())
  const dimensions = bounds.getSize(new Vector3()).toArray()
  const scale = Math.max(...dimensions) || 1
  const thinAxis = dimensions.indexOf(Math.min(...dimensions))
  const flat = dimensions[thinAxis] < scale * 0.05
  const uv = new Float32Array(positions.count * 2)
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) - origin.x
    const y = positions.getY(i) - origin.y
    const z = positions.getZ(i) - origin.z
    // Face-on for flat models, angled for solids so all three axis-aligned faces receive a pattern.
    const u = flat ? (thinAxis === 0 ? z : x) : (x - z) * Math.SQRT1_2
    const v = flat ? (thinAxis === 1 ? z : y) : (2 * y - x - z) / Math.sqrt(6)
    uv[i * 2] = u / scale + 0.5
    uv[i * 2 + 1] = v / scale + 0.5
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
}

/** Operates on the editor's decoded GLB instance, preserving its hierarchy and other material properties. */
export function createBuiltinModelEdit(group: Group, stats: ModelGeometryStats) {
  const twoSidedAvailable: TwoSidedSupport = twoSidedSupport(group)
  let overlay: TwoSidedOverlay | null = null
  const editable = new Set<MeshStandardMaterial>()
  const unmapped = new Map<BufferGeometry, Set<MeshStandardMaterial>>()
  group.traverse(object => {
    if (!(object instanceof Mesh)) return
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!(material instanceof MeshStandardMaterial)) continue
      editable.add(material)
      if (object.geometry.hasAttribute('uv')) continue
      const users = unmapped.get(object.geometry) ?? new Set<MeshStandardMaterial>()
      users.add(material)
      unmapped.set(object.geometry, users)
    }
  })
  const geometryUsers = new Map<BufferGeometry, number>()
  group.traverse(object => { if (object instanceof Mesh) geometryUsers.set(object.geometry, (geometryUsers.get(object.geometry) ?? 0) + 1) })
  const reliefWarning = [...geometryUsers.values()].some(count => count > 1) ? 'Geometry relief needs independent mesh geometry. This model shares vertex buffers between mesh instances.' : null
  const materials = [...editable]
  const originalMaterials = materials.map(material => material.clone())
  const replaced = new Set<number>()
  const originalTextures = new Set<Texture>()
  for (const material of originalMaterials) for (const value of Object.values(material)) if (value && (value as Texture).isTexture) originalTextures.add(value as Texture)
  const colors = materials.map(material => material.color.clone())
  const originalMaps = materials.map(material => material.map)
  const originalNormals = materials.map(material => material.normalMap)
  const originalRoughness = materials.map(material => material.roughnessMap)
  const originalMetalness = materials.map(material => material.metalnessMap)
  const originalEmissionMaps = materials.map(material => material.emissiveMap)
  const originalEmissionColors = materials.map(material => material.emissive.clone())
  const originalEmissionIntensity = materials.map(material => material.emissiveIntensity)
  const originalIors = materials.map(material => 'ior' in material ? material.ior : undefined)
  const originalNormalScales = materials.map(material => material.normalScale.clone())
  const originalTextureLabels = originalMaps.map(savedModelTextureLabel)
  const originalTextureSwatches = originalMaps.map((map, index) => {
    try {
      if (map?.image && typeof document !== 'undefined') {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64
        const context = canvas.getContext('2d')
        if (context) { context.drawImage(map.image as CanvasImageSource, 0, 0, 64, 64); return `url("${canvas.toDataURL()}")` }
      }
    } catch { /* A non-readable texture still has its original material color. */ }
    const color = `#${colors[index]!.getHexString()}`
    return `linear-gradient(${color}, ${color})`
  })
  const original: BuiltinModelEditValues = {
    scale: 1,
    rotation: [0, 0, 0],
    twoSided: false,
    materials: materials.map((material, index) => ({
      name: material.name || `Material ${index + 1}`, color: `#${material.color.getHexString()}`,
      metalness: material.metalness, roughness: material.roughness,
    })),
  }
  function replaceMaterial(index: number, next: MeshStandardMaterial, adaptToGeometry = false) {
    const previous = materials[index]
    if (adaptToGeometry) {
      // Material dependencies extracted from a GLB have not passed GLTFLoader.assignFinalMaterial.
      // Match that loader's destination-geometry adjustments without touching positions or normals.
      const profiles = new Set<string>()
      group.traverse(object => {
        if (!(object instanceof Mesh) || !(Array.isArray(object.material) ? object.material.includes(previous) : object.material === previous)) return
        profiles.add(`${!object.geometry.hasAttribute('normal')}:${!object.geometry.hasAttribute('tangent')}:${object.geometry.hasAttribute('color')}`)
      })
      if (profiles.size > 1) throw new Error('This material slot spans different normal/tangent layouts. Separate the material slots before replacing it.')
      const [missingNormals, derivativeTangents, vertexColors] = [...profiles][0].split(':').map(value => value === 'true')
      next.flatShading = previous.flatShading || missingNormals
      next.vertexColors = vertexColors
      if (derivativeTangents) {
        next.normalScale.y *= -1
        const physical = next as import('three').MeshPhysicalMaterial
        if (physical.clearcoatNormalScale) physical.clearcoatNormalScale.y *= -1
      }
      next.needsUpdate = true
    }
    // Preserve authored UV channels rather than silently sampling a different coordinate set.
    group.traverse(object => {
      if (!(object instanceof Mesh) || !(Array.isArray(object.material) ? object.material.includes(previous) : object.material === previous)) return
      for (const value of Object.values(next)) if (value && (value as Texture).isTexture) {
        const channel = (value as Texture).channel
        if (channel > 0 && !object.geometry.hasAttribute(`uv${channel}`)) throw new Error(`This material requires UV channel ${channel + 1}, which the selected model does not have.`)
      }
    })
    next.name = originalMaterials[index].name
    if (overlay) { overlay.remove(); overlay = null }
    group.traverse(object => {
      if (!(object instanceof Mesh)) return
      if (Array.isArray(object.material)) object.material = object.material.map(material => material === previous ? next : material)
      else if (object.material === previous) object.material = next
    })
    for (const users of unmapped.values()) if (users.delete(previous)) users.add(next)
    materials[index] = next
    disposeOwnedModelMaterial(previous, originalTextures)
  }
  function swapTexture(index: number, texture: Texture | null, surface?: ModelTextureSet) {
    const material = materials[index]
    if (material.map === texture) return false
    const previous = [material.map, material.normalMap, material.roughnessMap, material.emissiveMap, material.metalnessMap]
    const originals = [originalMaps[index], originalNormals[index], originalRoughness[index], originalEmissionMaps[index], originalMetalness[index]]
    material.map = texture
    material.metalnessMap = originalMetalness[index]
    material.emissiveMap = originalEmissionMaps[index]
    material.emissive.copy(originalEmissionColors[index])
    material.emissiveIntensity = originalEmissionIntensity[index]
    if ('ior' in material) material.ior = originalIors[index]
    if (surface) {
      if (surface.emissiveMap) { material.emissive.set('#ffffff'); material.emissiveIntensity = 1 }
      applyModelTextureSet(material, surface)
    }
    else {
      material.normalMap = originalNormals[index]
      material.roughnessMap = originalRoughness[index]
      material.normalScale.copy(originalNormalScales[index])
    }
    material.needsUpdate = true
    new Set(previous).forEach(map => { if (map && !originals.includes(map)) map.dispose() })
    return true
  }

  function apply(values: BuiltinModelEditValues, replacement?: { index: number; texture?: ModelTextureSet; material?: MeshStandardMaterial }): ModelGeometryStats {
    let mapsChanged = false
    for (const [index, value] of values.materials.entries()) {
      if (replacement?.index === index && replacement.material) {
        replaceMaterial(index, replacement.material, true); replaced.add(index); mapsChanged = true
      } else if (!value.materialId && replaced.delete(index)) {
        replaceMaterial(index, originalMaterials[index].clone()); mapsChanged = true
      }
      if (value.materialId) continue
      if (replacement?.index === index && replacement.texture) mapsChanged = swapTexture(index, replacement.texture.map, replacement.texture) || mapsChanged
      else if (!value.textureId) mapsChanged = swapTexture(index, originalMaps[index]) || mapsChanged
    }
    if (mapsChanged && unmapped.size) {
      const textured = new Set(materials.filter((material, index) => material.map !== originalMaps[index]))
      for (const [geometry, users] of unmapped) {
        const needsUvs = [...users].some(material => textured.has(material))
        if (geometry.hasAttribute('uv') === needsUvs) continue
        if (overlay) { overlay.remove(); overlay = null }
        if (needsUvs) projectTextureUvs(geometry)
        else geometry.deleteAttribute('uv')
      }
    }
    if (values.twoSided && !overlay && twoSidedAvailable.ok) overlay = applyTwoSidedOverlay(group)
    else if (!values.twoSided && overlay) { overlay.remove(); overlay = null }
    group.traverse(object => { if (object instanceof Mesh) applyModelMaterialRelief(object, !!values.relief && !reliefWarning) })
    group.scale.setScalar(values.scale)
    const [x, y, z] = values.rotation.map(MathUtils.degToRad)
    group.rotation.set(x, y, z, 'XYZ')
    materials.forEach((material, index) => {
      const { color, metalness, roughness } = values.materials[index]
      if (color === original.materials[index].color) material.color.copy(colors[index])
      else material.color.set(color)
      material.metalness = metalness
      material.roughness = roughness
    })
    const bounds = new Box3().setFromObject(group)
    const counted = overlay ? { triangles: overlay.triangles, vertices: overlay.vertices, meshes: overlay.meshes } : {}
    return bounds.isEmpty() ? { ...stats, ...counted } : { ...stats, ...counted, bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() } }
  }
  // Put the imported maps back so the model's disposer also releases maps detached during editing.
  function restoreOriginalTextures() {
    originalMaps.forEach((texture, index) => {
      if (replaced.delete(index)) replaceMaterial(index, originalMaterials[index].clone())
      else swapTexture(index, texture)
    })
    originalMaterials.forEach(material => material.dispose())
  }

  return { original, originalTextureLabels, originalTextureSwatches, apply, restoreOriginalTextures, twoSidedAvailable, reliefWarning, reliefAvailable: () => materials.some(material => material.displacementMap && material.userData.modelHeight) }
}
