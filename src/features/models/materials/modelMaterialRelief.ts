import { Float32BufferAttribute, Vector2, type BufferGeometry, type Mesh, type MeshStandardMaterial, type Texture } from 'three'
interface Surface { width: number; height: number; pixels: Uint8ClampedArray }
const samples = new WeakMap<Texture, Surface>()
const bases = new WeakMap<BufferGeometry, { positions: Float32Array; normals: Float32Array; signature: string }>()
function imageSurface(texture: Texture): Surface {
  const existing = samples.get(texture)
  if (existing) return existing
  const image = texture.image as CanvasImageSource & { width: number; height: number }
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Height-map sampling is unavailable.')
  context.drawImage(image, 0, 0)
  const surface = { width: image.width, height: image.height, pixels: context.getImageData(0, 0, image.width, image.height).data }
  samples.set(texture, surface)
  return surface
}
/** Height is sampled exactly where the material samples UVs. Positions are real geometry and survive ordinary GLB export. */
export function applyModelMaterialRelief(mesh: Mesh, enabled: boolean): void {
  const geometry = mesh.geometry
  let position = geometry.attributes.position, normal = geometry.attributes.normal
  if (!position || !normal) return
  const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as MeshStandardMaterial[]
  const hasHeight = materials.some(m => m.displacementMap && m.userData.modelHeight)
  if ((!hasHeight || !enabled) && !bases.has(geometry)) return
  let base = bases.get(geometry)
  if (!base) {
    // Imported GLBs may interleave attributes; height edits need independent, tightly packed buffers.
    const packed = (attribute: typeof position) => { const data = new Float32Array(attribute.count * 3); for (let i = 0; i < attribute.count; i++) { data[i * 3] = attribute.getX(i); data[i * 3 + 1] = attribute.getY(i); data[i * 3 + 2] = attribute.getZ(i) } return new Float32BufferAttribute(data, 3) }
    position = packed(position); normal = packed(normal)
    geometry.dispose(); geometry.setAttribute('position', position); geometry.setAttribute('normal', normal)
    base = { positions: new Float32Array(position.array), normals: new Float32Array(normal.array), signature: '' }
    bases.set(geometry, base)
  }
  const signature = enabled ? materials.map(m => `${m.displacementMap?.uuid}:${JSON.stringify(m.userData.modelHeight)}`).join('|') : 'off'
  if (base.signature === signature) return
  position.array.set(base.positions); normal.array.set(base.normals)
  if (enabled && hasHeight) {
    const touched = new Set<number>(), uv = new Vector2(), index = geometry.index
    const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: index?.count ?? position.count, materialIndex: 0 }]
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0], texture = material?.displacementMap
      const height = material?.userData.modelHeight as { scale: number; midlevel: number } | undefined
      if (!texture || !height) continue
      const channel = geometry.getAttribute(texture.channel ? `uv${texture.channel}` : 'uv')
      if (!channel) throw new Error('Geometry relief needs texture coordinates for the selected material.')
      const surface = imageSurface(texture)
      texture.updateMatrix()
      for (let corner = group.start; corner < group.start + group.count; corner++) {
        const vertex = index ? index.getX(corner) : corner
        if (touched.has(vertex)) continue
        touched.add(vertex); uv.set(channel.getX(vertex), channel.getY(vertex)); texture.transformUv(uv)
        const x = Math.max(0, Math.min(surface.width - 1, uv.x * surface.width - .5)), y = Math.max(0, Math.min(surface.height - 1, uv.y * surface.height - .5))
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
        const pixel = (px: number, py: number) => surface.pixels[(Math.min(py, surface.height - 1) * surface.width + Math.min(px, surface.width - 1)) * 4] / 255
        const value = (pixel(x0, y0) * (1 - fx) + pixel(x0 + 1, y0) * fx) * (1 - fy) + (pixel(x0, y0 + 1) * (1 - fx) + pixel(x0 + 1, y0 + 1) * fx) * fy
        const displacement = (value - height.midlevel) * height.scale
        for (let axis = 0; axis < 3; axis++) position.array[vertex * 3 + axis] += base.normals[vertex * 3 + axis] * displacement
      }
    }
    geometry.computeVertexNormals()
  }
  position.needsUpdate = true; normal.needsUpdate = true
  geometry.computeBoundingBox(); geometry.computeBoundingSphere()
  base.signature = signature
}
