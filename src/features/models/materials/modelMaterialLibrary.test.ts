import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { BoxGeometry, BufferAttribute, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Texture } from 'three'
import { inspectModelMaterialCompatibility } from './modelMaterialCompatibility'
import { importModelLibraryMaterial, listModelLibraryMaterials, loadModelLibraryMaterial, removeModelLibraryMaterial } from './modelMaterialLibrary'
import { createBuiltinModelEdit } from '../geometry/builtinModelEdits'
const account = vi.hoisted(() => ({ id: 'user-a' }))
vi.mock('../../../stores/mediaStore', () => ({ useMediaStore: { getState: () => ({ accountId: account.id }) } }))
beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()); account.id = 'user-a' })
afterEach(() => vi.unstubAllGlobals())
function file(material: object, extensions: string[] = [], required: string[] = []) {
  const metadata = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, materials: [material], extensionsUsed: extensions, extensionsRequired: required })), length = (metadata.length + 3) & ~3
  const buffer = new ArrayBuffer(20 + length), view = new DataView(buffer)
  view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, buffer.byteLength, true); view.setUint32(12, length, true); view.setUint32(16, 0x4e4f534a, true)
  new Uint8Array(buffer).fill(32, 20); new Uint8Array(buffer).set(metadata, 20)
  return new File([buffer], 'surface.glb')
}
describe('full material import and ownership', () => {
  it('preserves physical GLB extensions and separates accounts', async () => {
    const entry = await importModelLibraryMaterial(file({ name: 'Glass', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .13 }, extensions: { KHR_materials_transmission: { transmissionFactor: .8 }, KHR_materials_ior: { ior: 1.8 }, KHR_materials_clearcoat: { clearcoatFactor: .7 } } }, ['KHR_materials_transmission','KHR_materials_ior','KHR_materials_clearcoat']))
    expect((await listModelLibraryMaterials()).map(m => m.name)).toEqual(['Glass'])
    const material = await loadModelLibraryMaterial(entry[0].id)
    expect(material.transmission).toBe(.8); expect(material.ior).toBe(1.8); expect(material.clearcoat).toBe(.7); expect(material.roughness).toBe(.13)
    material.dispose(); account.id = 'user-b'
    expect(await listModelLibraryMaterials()).toEqual([])
    await expect(loadModelLibraryMaterial(entry[0].id)).rejects.toThrow('unavailable on this device')
  })
  it('removes only the current account’s local source and permits restoring it from the same file', async () => {
    const source = file({ name: 'Private surface' })
    const [entry] = await importModelLibraryMaterial(source)
    account.id = 'user-b'; await removeModelLibraryMaterial(entry.id)
    account.id = 'user-a'; expect(await listModelLibraryMaterials()).toHaveLength(1)
    await removeModelLibraryMaterial(entry.id); expect(await listModelLibraryMaterials()).toEqual([])
    expect((await importModelLibraryMaterial(source))[0].id).toBe(entry.id)
  })
  it('rejects required unknown effects and reports optional effects instead of hiding them', () => {
    expect(() => inspectModelMaterialCompatibility({ materials: [{ extensions: { VENDOR_crystal: {} } }], extensionsRequired: ['VENDOR_crystal'] })).toThrow('Required material effects')
    expect(inspectModelMaterialCompatibility({ materials: [{ extensions: { VENDOR_crystal: {} } }] }).warnings).toContain('Optional effect VENDOR_crystal is not preserved.')
    expect(() => inspectModelMaterialCompatibility({ materials: [{}], images: [{ uri: 'https://example.com/map.png' }] })).toThrow('embed all textures')
    expect(() => inspectModelMaterialCompatibility({ materials: [{ extensions: { KHR_materials_unlit: {} } }] })).toThrow('Unlit')
  })
  it('replaces the whole surface and restores all original physical properties and texture ownership', () => {
    const texture = new Texture(), dispose = vi.spyOn(texture, 'dispose'), source = new MeshPhysicalMaterial({ transmission: .9, clearcoat: .7, ior: 2.1, metalness: .2, roughness: .1, map: texture })
    const geometry = new BoxGeometry(), group = new Group(), mesh = new Mesh(geometry, source); group.add(mesh)
    const positions = [...geometry.attributes.position.array]
    const edit = createBuiltinModelEdit(group, { triangles: 12, vertices: 24, meshes: 1, bounds: { min: [0,0,0], max: [1,1,1] } })
    const matte = new MeshPhysicalMaterial({ roughness: 1 }), values = { ...edit.original, materials: [{ ...edit.original.materials[0], roughness: 1, materialId: 'Matte' }] }
    edit.apply(values, { index: 0, material: matte })
    expect(mesh.material).toBe(matte); expect(matte.transmission).toBe(0); expect(matte.clearcoat).toBe(0); expect(matte.map).toBeNull()
    edit.apply(edit.original)
    const restored = mesh.material as MeshPhysicalMaterial
    expect(restored.transmission).toBe(.9); expect(restored.clearcoat).toBe(.7); expect(restored.ior).toBe(2.1); expect(restored.map).toBe(texture)
    expect(dispose).not.toHaveBeenCalled(); expect([...geometry.attributes.position.array]).toEqual(positions)
    geometry.dispose(); restored.dispose(); texture.dispose()
  })
  it.each([false, true])('adapts normal-less geometry and destination tangent convention (tangents=%s)', tangent => {
    const source = new MeshStandardMaterial({ flatShading: true }), geometry = new BoxGeometry()
    geometry.deleteAttribute('normal')
    if (tangent) geometry.setAttribute('tangent', new BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4))
    const positions = [...geometry.attributes.position.array], group = new Group(), mesh = new Mesh(geometry, source); group.add(mesh)
    const edit = createBuiltinModelEdit(group, { triangles: 12, vertices: 24, meshes: 1, bounds: { min: [0,0,0], max: [1,1,1] } })
    const imported = new MeshPhysicalMaterial({ normalMap: new Texture(), clearcoatNormalMap: new Texture() })
    imported.normalScale.set(.8, .8); imported.clearcoatNormalScale.set(.5, .5)
    edit.apply({ ...edit.original, materials: [{ ...edit.original.materials[0], materialId: 'imported' }] }, { index: 0, material: imported })
    expect(imported.flatShading).toBe(true)
    expect(imported.normalScale.toArray()).toEqual([.8, tangent ? .8 : -.8])
    expect(imported.clearcoatNormalScale.toArray()).toEqual([.5, tangent ? .5 : -.5])
    expect(geometry.hasAttribute('normal')).toBe(false); expect([...geometry.attributes.position.array]).toEqual(positions)
    edit.apply(edit.original); expect((mesh.material as MeshStandardMaterial).flatShading).toBe(true)
    geometry.dispose(); mesh.material.dispose(); imported.normalMap!.dispose(); imported.clearcoatNormalMap!.dispose()
  })
  it('refuses missing UV channels before replacing the visible surface', () => {
    const source = new MeshStandardMaterial(), geometry = new BoxGeometry(), group = new Group(), mesh = new Mesh(geometry, source); group.add(mesh)
    const edit = createBuiltinModelEdit(group, { triangles: 12, vertices: 24, meshes: 1, bounds: { min: [0,0,0], max: [1,1,1] } })
    const imported = new MeshPhysicalMaterial({ map: new Texture() }); imported.map!.channel = 1
    expect(() => edit.apply({ ...edit.original, materials: [{ ...edit.original.materials[0], materialId: 'imported' }] }, { index: 0, material: imported })).toThrow('UV channel 2')
    expect(mesh.material).toBe(source)
    geometry.dispose(); source.dispose(); imported.map!.dispose(); imported.dispose()
  })
})
