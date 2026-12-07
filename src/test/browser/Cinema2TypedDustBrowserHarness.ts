import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { cinema2NativePresetRegistry } from '../../components/vyzualz/cinema2/presets/Cinema2PresetRegistry'
import { cinema2UserModelPreviewParameterId, createCinema2UserModelPreset } from '../../components/vyzualz/cinema2/presets/Cinema2UserModelPresetFactory'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const params = new URLSearchParams(location.search)
const quality = params.get('quality') === 'low' ? 'low' : params.get('quality') === 'medium' ? 'medium' : 'high'
const preset = createCinema2UserModelPreset('dust')
// The app with Animate Text Changes on and no music playing: the runtime reports a zero frame delta and the transitions must still land on the beat.
const transportSource = { getState: () => ({ sourcePresent: false, playing: false, analysisActive: false, paused: false, trackId: null, timeSec: 0, textTransitions: params.get('transitions') !== '0' }) }
const result = Cinema2Runtime.create(canvas, { presetId: preset.id, presetRegistry: cinema2NativePresetRegistry, renderQuality: quality, transportSource })
if (!result.runtime) throw new Error(`3D DUST could not start: ${result.error}`)
const runtime = result.runtime
function resize() { runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 }) }
resize()
addEventListener('resize', resize)
runtime.start()
Object.assign(window, {
  typedDustReview: {
    snapshot: () => ({ runtime: runtime.getSnapshot(), modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot() }),
    set: (name: string, value: boolean | number | string) => runtime.getParameterState().setPersistentValue(cinema2UserModelPreviewParameterId('dust', name), value),
    inspection: () => (runtime.getModuleRuntimeSnapshot().modules[0]?.inspection ?? null) as Record<string, unknown> | null,
    dispose: () => { runtime.dispose(); return runtime.getResourceManagerSnapshot() },
  },
})
addEventListener('pagehide', () => runtime.dispose(), { once: true })
