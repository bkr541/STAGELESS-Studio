import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { cinema2NativePresetRegistry } from '../../components/vyzualz/cinema2/presets/Cinema2PresetRegistry'
import { CINEMA2_OPENDECKS_PRESET_ID, opendecksParameterId } from '../../components/vyzualz/cinema2/presets/Cinema2OpendecksReliefPreset'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const params = new URLSearchParams(location.search)
const quality = params.get('quality') === 'low' ? 'low' : params.get('quality') === 'medium' ? 'medium' : 'high'
// `?transitions=1` hosts the runtime like the app does with Animate Text Changes on; `&idle=1` is the app with no music playing (the frame delta is then zero).
const transportSource = params.get('transitions') === '1'
  ? { getState: () => ({ sourcePresent: false, playing: false, analysisActive: params.get('idle') !== '1', paused: false, trackId: null, timeSec: 0, textTransitions: true }) }
  : undefined
const result = Cinema2Runtime.create(canvas, { presetId: CINEMA2_OPENDECKS_PRESET_ID, presetRegistry: cinema2NativePresetRegistry, renderQuality: quality, ...(transportSource ? { transportSource } : {}) })
if (!result.runtime) throw new Error(`OPENDECKS could not start: ${result.error}`)
const runtime = result.runtime
function resize() { runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 }) }
resize()
addEventListener('resize', resize)
runtime.start()
Object.assign(window, {
  opendecksReview: {
    snapshot: () => ({ runtime: runtime.getSnapshot(), modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), camera: runtime.getCameraRuntimeSnapshot().camera }),
    set: (name: string, value: boolean | number | string | readonly number[]) => runtime.getParameterState().setPersistentValue(opendecksParameterId(name), value),
    dispose: () => { runtime.dispose(); return runtime.getResourceManagerSnapshot() },
  },
})
addEventListener('pagehide', () => runtime.dispose(), { once: true })
