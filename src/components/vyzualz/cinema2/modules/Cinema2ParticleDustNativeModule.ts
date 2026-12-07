import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2ModuleParameterReadFacet, Cinema2ModuleTypeDefinition, Cinema2ModuleUpdateContext } from './Cinema2ModuleContracts'
import { buildParticleDustGlyphAsset, PARTICLE_DUST_GLYPH_METRICS } from './particleDust/ParticleDustGlyphs'
import { disposeObject } from './three/Cinema2ThreeAssetCache'
import { createCinema2SayItNativeModuleDefinition } from './Cinema2SayItNativeModule'
import { CINEMA2_SAY_IT_PATTERN_IDS } from './sayIt/Cinema2SayItPatternController'
import { Cinema2ParticleDustBridge, type ParticleDustPerformance } from './particleDust/ParticleDustBridge'
import { PARTICLE_DUST_PATTERNS, resolveParticleDustLayout } from './particleDust/ParticleDustDomain'

export const CINEMA2_PARTICLE_DUST_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('particle-dust-native')
type TypographyOptions = NonNullable<Parameters<typeof createCinema2SayItNativeModuleDefinition>[0]>

/** LIVEWIRE's adapter pattern retains SAY IT's text, trigger, clock and GPU lifecycle. */
export function createCinema2ParticleDustNativeModuleDefinition(options: TypographyOptions = {}): Readonly<Cinema2ModuleTypeDefinition> {
  return {
    typeId: CINEMA2_PARTICLE_DUST_MODULE_TYPE_ID, version: 1,
    create(context) {
      let bridge: Cinema2ParticleDustBridge | null = null
      let look: ParticleDustPerformance = { content: 'text', model: 'default-model', active: false, source: '', motion: 0.8, period: 12, spread: 0.8, turbulence: 0.5,
        density: 0.8, size: 0.024, storm: 0.22, lightning: [0.56, 0.72, 1], energy: 0, vocal: 0, kick: 0, snare: 0, build: 0, drop: 0 }
      const adapt = (parameters: Cinema2ModuleParameterReadFacet, hostSync = true): Cinema2ModuleParameterReadFacet => ({
        ...parameters, get(name) {
          if (name === 'motionAmount') return 0 // The grains, rather than whole glyphs, move.
          if (name === 'bpmSync') return hostSync && parameters.get(name) !== false
          if (name === 'pattern') return CINEMA2_SAY_IT_PATTERN_IDS[Math.max(0, PARTICLE_DUST_PATTERNS.findIndex(pattern => pattern.value === parameters.get(name)))]
          return parameters.get(name)
        },
      })
      const core = createCinema2SayItNativeModuleDefinition({
        glyphAssetId: 'cinema2-particle-dust-glyphs', glyphMetrics: PARTICLE_DUST_GLYPH_METRICS, resolveLayout: resolveParticleDustLayout,
        assets: { acquire: buildParticleDustGlyphAsset, release: asset => disposeObject(asset.scene) },
        defaultText: 'PARTICLE', displayName: 'Particle Dust', textTransition: 'power',
        createBridge: (gl, library, asset) => bridge = new Cinema2ParticleDustBridge(gl, library, asset, () => look, context.randomness),
        ...options,
      }).create({ ...context, parameters: adapt(context.parameters) }) as ReturnType<Cinema2ModuleTypeDefinition['create']> & { inspect?(): object }
      return { ...core, lifecycle: {
        update(update: Cinema2ModuleUpdateContext) {
          const { parameters: p, frame } = update
          const number = (name: string, fallback: number, min = 0, max = 1) => {
            const value = p.get(name)
            return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
          }
          const auto = p.get('autoPerformance') === true && frame.transport?.playing === true && !frame.transport.paused
          const signal = (name: string) => auto ? number(name, 0) : 0
          const color = p.get('lightningColor')
          look = { content: p.get('contentType') === 'model' ? 'model' : 'text', model: p.get('userModel') ?? 'default-model',
            active: frame.transport?.sourcePresent === true,
            source: `${frame.transport?.trackId ?? ''}:${frame.contextGeneration}`, motion: number('motionAmount', 0.8),
            period: number('cycleSeconds', 12, 4, 24), spread: number('spread', 0.8), turbulence: number('turbulence', 0.5),
            density: number('density', 0.8, 0.1), size: number('size', 0.024, 0.008, 0.06), storm: number('storm', 0.22),
            lightning: Array.isArray(color) ? color.slice(0, 3) as [number, number, number] : [0.56, 0.72, 1],
            energy: signal('energy'), vocal: signal('vocal'), kick: signal('ledKick'), snare: signal('ledSnare'),
            build: signal('buildAmount'), drop: signal('dropAccent') }
          core.lifecycle.update({ ...update, frame: { ...frame, elapsedTimeSec: frame.transport?.sourcePresent ? Math.max(0, frame.transport.timeSec ?? 0) : 0 }, parameters: adapt(p, frame.transport?.bpmSync !== false) })
        }, dispose: () => core.lifecycle.dispose(),
      },
      getDiagnostics: () => {
        const diagnostics = core.getDiagnostics?.() ?? []
        if (look.content !== 'model' || !bridge) return diagnostics
        const snapshot = bridge.model.getSnapshot(), path = `module.${context.module.id}.userModel`
        return [
          // The typography memory budget does not describe a user's model; the shared texture tier bounds that.
          ...diagnostics.filter(entry => entry.code !== 'CINEMA2_SAY_IT_GPU_BUDGET_EXCEEDED'),
          ...(bridge.model.failure ? [{ code: 'CINEMA2_PARTICLE_DUST_MODEL_FAILED', path, message: bridge.model.failure }] : []),
          ...(snapshot && snapshot.status !== 'ready' ? [{ code: `CINEMA2_USER_MODEL_${snapshot.status.toUpperCase()}`, path, message: snapshot.message ?? 'Loading the pinned private model…' }] : []),
        ]
      },
      inspect: () => ({ ...core.inspect?.(), content: look.content, userModel: bridge?.model.getSnapshot() ?? null }),
      }
    },
  }
}
export const cinema2ParticleDustNativeModuleDefinition = createCinema2ParticleDustNativeModuleDefinition()
