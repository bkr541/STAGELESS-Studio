import type { MeshStandardMaterial } from 'three'
import type { Cinema2ModuleRenderExecutionContext } from '../Cinema2ModuleContracts'
import { Cinema2SayItBridge, type Cinema2SayItDrawState } from '../sayIt/Cinema2SayItBridge'
import { CINEMA2_SAY_IT_PATTERN_IDS } from '../sayIt/Cinema2SayItPatternController'
import type { Cinema2SayItQualityProfile } from '../sayIt/Cinema2SayItQuality'
import type { Cinema2ThreeLoadedAsset } from '../three/Cinema2ThreeAssetCache'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { LIVEWIRE_GLYPH_MESHES, LIVEWIRE_GLYPH_METRICS, LIVEWIRE_MAX_BARS } from './Cinema2LivewireGlyphs'

import { Cinema2LivewireEnvironment } from './Cinema2LivewireEnvironment'
import { applyLivewireLedMaterial, applyLivewireMetalMaterial, type LivewireLightUniforms } from './Cinema2LivewireMaterials'

import { LIVEWIRE_FLOOR_Y, LIVEWIRE_TEXT_BOTTOM, livewireGlyphGroup, livewirePatternCoordinate, livewireSequentialWord, type LivewireLayoutMode } from './Cinema2LivewireTextLayout'
export { LIVEWIRE_FLOOR_Y } from './Cinema2LivewireTextLayout'
export const LIVEWIRE_PATTERNS = [
  { value: 'trace', label: 'Trace' },
  { value: 'relay', label: 'Relay' },
  { value: 'split', label: 'Split' },
  { value: 'crown', label: 'Crown' },
  { value: 'groundline', label: 'Groundline' },
  { value: 'crossfire', label: 'Crossfire' },
] as const

export interface LivewirePerformance {
  coverage: number
  intensity: number
  period: number
  motion: number
  playing: boolean
  layout?: LivewireLayoutMode
  energy: number
  vocal: number
  kick: number
  snare: number
  transient: number
  build: number
  drop: number
  silence: number
}

export class Cinema2LivewireBridge extends Cinema2SayItBridge {
  private readonly environment: Cinema2LivewireEnvironment
  private phase = 0
  private patternBeats = 0
  private pattern: Cinema2SayItDrawState['pattern'] | null = null
  private readonly uniforms = new WeakMap<MeshStandardMaterial, LivewireLightUniforms>()

  constructor(gl: WebGL2RenderingContext, library: Cinema2ThreeLibrary, asset: Readonly<Cinema2ThreeLoadedAsset>,
    private readonly getPerformance: () => Readonly<LivewirePerformance>) {
    super(gl, library, asset, LIVEWIRE_GLYPH_MESHES)
    this.environment = new Cinema2LivewireEnvironment(library.THREE, this.scene, LIVEWIRE_FLOOR_Y)
  }

  override estimateGpuBytes(): number {
    return super.estimateGpuBytes() + this.environment.estimateGpuBytes()
  }

  override dispose(): void {
    this.environment.dispose()
    super.dispose()
  }

  protected override applyState(
    exec: Cinema2ModuleRenderExecutionContext & { camera: NonNullable<Cinema2ModuleRenderExecutionContext['camera']>; lightingEnvironment: NonNullable<Cinema2ModuleRenderExecutionContext['lightingEnvironment']> },
    draw: Readonly<Cinema2SayItDrawState>,
    profile: Readonly<Cinema2SayItQualityProfile>,
  ): void {
    const { THREE } = this.library
    const look = this.getPerformance()
    const patternDelta = draw.patternPhaseBeats - this.patternBeats
    if (this.pattern !== draw.pattern || patternDelta < 0 || !look.playing || look.motion === 0) this.phase = 0
    else this.phase = (this.phase + patternDelta * look.motion * (1 - look.vocal * 0.62) / (look.period * 2)) % 1
    this.pattern = draw.pattern
    this.patternBeats = draw.patternPhaseBeats
    const coverage = Math.min(1, look.coverage + look.motion * (look.energy * 0.19 + look.build * 0.35))
    const pattern = CINEMA2_SAY_IT_PATTERN_IDS.indexOf(draw.pattern)
    const groups = new Set(draw.poses.filter(pose => !pose.id.startsWith('out:')).map(pose => livewireGlyphGroup(pose.id)))
    const mode = groups.size > 1 ? look.layout ?? 'unified' : 'unified'
    const sequence = livewireSequentialWord(draw.absoluteBeat ?? 0, look.playing)
    const rotation = new THREE.Euler(), point = new THREE.Vector3()
    const grounded = draw.poses.map(pose => {
      // The authored layout is already floor-grounded. Only the inherited power
      // transition rotates/shrinks glyphs; keep those glyphs from sinking into the floor.
      const m = LIVEWIRE_GLYPH_METRICS.glyphs[pose.character.codePointAt(0)!]!
      rotation.set(pose.rotation[0], pose.rotation[1], pose.rotation[2], 'XYZ')
      let minY = Infinity
      for (const x of [m.minX - m.centerX, m.maxX - m.centerX])
        for (const y of [m.minY - m.centerY, m.maxY - m.centerY])
          for (const z of [-0.30, 0.30]) minY = Math.min(minY, point.set(x, y, z).applyEuler(rotation).y * pose.scale)
      const y = Math.max(pose.position[1], LIVEWIRE_TEXT_BOTTOM - minY)
      return { ...pose, position: [pose.position[0], y, pose.position[2]] as const }
    })
    super.applyState(exec, { ...draw, poses: grounded, pattern: 'solid', ledMusicIntensity: 1 }, profile)
    const phase = (this.phase + (mode === 'sequential' ? sequence.group * 0.5 : 0)) % 1
    this.environment.update(pattern, phase, look, draw.outlineColor)
    const incoming = grounded.filter(pose => !pose.id.startsWith('out:'))
    const outgoing = grounded.filter(pose => pose.id.startsWith('out:'))

    for (const glyph of this.glyphs) {
      const material = glyph.ledMaterial
      let inputs = this.uniforms.get(material)
      if (!inputs) {
        const barEndpoints = glyph.mesh.geometry.userData.livewireBars as ReadonlyArray<readonly [number, number, number, number]>
        inputs = {
          program: { value: new THREE.Vector4() },
          accent: { value: new THREE.Vector4() },
          bars: { value: Array.from({ length: LIVEWIRE_MAX_BARS }, (_, bar) => new THREE.Vector4(...(barEndpoints[bar] ?? [0, 0, 0, 0]))) },
          count: { value: barEndpoints.length },
          tint: { value: new THREE.Color() },
          intensity: { value: 0 },
        }
        applyLivewireLedMaterial(material, inputs)
        applyLivewireMetalMaterial(glyph.material, inputs)
        this.uniforms.set(material, inputs)
      }
      const group = livewireGlyphGroup(glyph.id)
      const bank = glyph.id.startsWith('out:') ? outgoing : incoming
      const local = bank.filter(pose => livewireGlyphGroup(pose.id) === group)
      const rank = local.findIndex(pose => pose.id === glyph.id) / Math.max(1, local.length - 1)
      const global = bank.findIndex(pose => pose.id === glyph.id) / Math.max(1, bank.length - 1)
      glyph.root.visible = mode !== 'sequential' || group === sequence.group
      const gain = mode === 'sequential' && look.motion > 0 ? sequence.gain : 1
      // Route the existing musical accents between actual word banks. A drop
      // still activates both banks; idle, manual and zero-motion looks stay stable.
      const staggered = mode === 'depth' || mode === 'offset' || mode === 'orbit'
      const kick = look.kick * (staggered && group === 0 ? 0.55 : 1)
      const snare = look.snare * (staggered && group === 1 ? 0.55 : 1)
      const bankCoverage = Math.min(1, coverage + (staggered && group === 0 ? look.build * look.motion * 0.10 : 0))
      inputs.program.value.set(pattern, phase, bankCoverage, livewirePatternCoordinate(mode, pattern, group, rank, global, groups.size))
      inputs.accent.value.set(kick, snare, look.transient, look.drop).multiplyScalar(look.motion)
      inputs.tint.value.setRGB(...draw.outlineColor, THREE.SRGBColorSpace)
      inputs.intensity.value = gain * look.intensity * (1 + look.drop * look.motion * 0.32)
      material.emissiveIntensity = gain * look.intensity * (7.4 + look.drop * look.motion * 2.2)
      glyph.material.metalness = 0.84
      glyph.material.roughness = draw.roughness
      glyph.material.emissive.setRGB(0, 0, 0)
      glyph.material.emissiveIntensity = 0
    }
  }
}
