import { buildLivewireGlyphAsset, LIVEWIRE_GLYPH_MESHES, LIVEWIRE_GLYPH_METRICS } from '../livewire/Cinema2LivewireGlyphs'
import type { Cinema2GlyphMetrics } from '../sayIt/Cinema2SayItTextLayout'
import { measureObject, type Cinema2ThreeLoadedAsset } from '../three/Cinema2ThreeAssetCache'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import primary from './ChristmasFecsivalMetrics.generated.json'

const DEPTH = .36

// Christmas Fecsival draws every printable character, with its own lowercase, space and kerning; no block glyph is ever shown.
export const PARTICLE_DUST_GLYPH_METRICS: Readonly<Cinema2GlyphMetrics> = {
  ...LIVEWIRE_GLYPH_METRICS, font: { family: 'Christmas Fecsival', lineAdvance: primary.lineAdvance },
  glyphs: primary.glyphs, kerning: primary.kerning,
}
export const PARTICLE_DUST_GLYPH_MESHES: ReadonlySet<string> = new Set(Object.values(PARTICLE_DUST_GLYPH_METRICS.glyphs).flatMap(glyph => glyph.mesh ?? []))

/** The shared glyph package (for its material and scene) with this font's characters added, extruded from their outlines (loaded only when this scene is). */
export async function buildParticleDustGlyphAsset(library: Cinema2ThreeLibrary, id: string): Promise<Cinema2ThreeLoadedAsset> {
  const { THREE } = library
  const [asset, outlines, { mergeVertices }] = await Promise.all([
    buildLivewireGlyphAsset(library, id),
    import('./ChristmasFecsivalOutlines.generated.json').then(module => module.default as Record<string, number[][][]>),
    import('three/examples/jsm/utils/BufferGeometryUtils.js'),
  ])
  const block = asset.scene.getObjectByName([...LIVEWIRE_GLYPH_MESHES][0]!) as import('three').Mesh
  const material = block.material
  const ring = (values: readonly number[]) => {
    const points = []
    for (let i = 0; i < values.length; i += 2) points.push(new THREE.Vector2(values[i]! / 1000, values[i + 1]! / 1000))
    return points
  }
  for (const [name, shapes] of Object.entries(outlines)) {
    const extruded = new THREE.ExtrudeGeometry(shapes.map(([outer, ...holes]) => {
      const shape = new THREE.Shape(ring(outer!))
      shape.holes = holes.map(hole => new THREE.Path(ring(hole)))
      return shape
    }), { depth: DEPTH, bevelEnabled: false })
    extruded.translate(0, 0, -DEPTH / 2)
    extruded.deleteAttribute('uv')
    const geometry = mergeVertices(extruded, 1e-5)
    extruded.dispose()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    // The typography bridge expects an LED contour per glyph; this scene never lights one.
    const led = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), material)
    led.name = `${name}-led`
    asset.scene.add(mesh, led)
  }
  const { bytes, triangles } = measureObject(asset.scene)
  return { ...asset, gpuBytes: bytes, triangleCount: triangles }
}
