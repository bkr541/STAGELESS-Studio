import { buildLivewireGlyphAsset, LIVEWIRE_GLYPH_MESHES, LIVEWIRE_GLYPH_METRICS } from '../livewire/Cinema2LivewireGlyphs'
import type { Cinema2GlyphMetrics } from '../sayIt/Cinema2SayItTextLayout'
import { measureObject, type Cinema2ThreeLoadedAsset } from '../three/Cinema2ThreeAssetCache'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import silver from './SilverDustMetrics.generated.json'

const DEPTH = .36
const silverGlyphs: Cinema2GlyphMetrics['glyphs'] = silver.glyphs

// Silver Dust draws the letters (one case), "?" and ":". Digits and other punctuation keep the block glyphs.
const glyphs: Cinema2GlyphMetrics['glyphs'] = { ...LIVEWIRE_GLYPH_METRICS.glyphs, ...silverGlyphs }
for (let code = 97; code <= 122; code++) glyphs[code] = silverGlyphs[code - 32]!

export const PARTICLE_DUST_GLYPH_METRICS: Readonly<Cinema2GlyphMetrics> = {
  ...LIVEWIRE_GLYPH_METRICS, font: { family: 'Silver Dust', lineAdvance: silver.lineAdvance }, glyphs,
}
export const PARTICLE_DUST_GLYPH_MESHES: ReadonlySet<string> = new Set(Object.values(glyphs).flatMap(glyph => glyph.mesh ?? []))

/** The block glyph package with the Silver Dust letters added, extruded from their generated outlines (loaded only when this scene is). */
export async function buildParticleDustGlyphAsset(library: Cinema2ThreeLibrary, id: string): Promise<Cinema2ThreeLoadedAsset> {
  const { THREE } = library
  const [asset, outlines, { mergeVertices }] = await Promise.all([
    buildLivewireGlyphAsset(library, id),
    import('./SilverDustOutlines.generated.json').then(module => module.default as Record<string, number[][][]>),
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
