import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Cinema2InspectorPanel } from '../../components/vyzualz/react/Cinema2InspectorPanel'
import { Cinema2PresetsPanel } from '../../components/vyzualz/react/Cinema2PresetsPanel'
import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { CINEMA2_FINAL_BOSS_PRESET_ID, finalBossParameterId } from '../../components/vyzualz/cinema2/presets/Cinema2FinalBossPreset'
import { CINEMA2_RUNTIME_FOUNDATION_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2PresetRegistry'
import type { Cinema2PresetId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import '../../styles/typography.css'
import '../../styles.css'
import '../../styles/vyzualz.css'
import '../../styles/reactView.css'

/**
 * Native FINAL BOSS review page. The scene runs through the real Cinema2Runtime on the page canvas; only the clock is virtual, so a capture lands on an
 * exact demo time. No track is ever loaded: the preview must look the same with or without audio.
 */
const canvas = document.querySelector<HTMLCanvasElement>('#final-boss')!
const STEP_MS = 100
let timestamp = 0, targetMs = 0, wantCapture: ((png: string) => void) | null = null
let runtime: Cinema2Runtime, active: Cinema2PresetId = CINEMA2_RUNTIME_FOUNDATION_PRESET_ID

const rail = document.createElement('aside'), inspector = document.createElement('aside')
for (const [panel, side] of [[rail, 'left'], [inspector, 'right']] as const) {
  panel.style.cssText = `position:fixed;${side}:0;top:0;bottom:0;width:340px;overflow:auto;background:#111820;color:white;display:none`
  document.body.append(panel)
}
const railRoot = createRoot(rail), inspectorRoot = createRoot(inspector)
const resize = () => runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 })
const refresh = () => {
  railRoot.render(createElement(Cinema2PresetsPanel, { activePresetId: active, onSelectPreset: select }))
  inspectorRoot.render(createElement(Cinema2InspectorPanel, { runtime, surface: 'design', sharedAudioAnalysis: false }))
}

function select(id: Cinema2PresetId, serialized?: string) {
  runtime?.dispose(); active = id; timestamp = 0; targetMs = 0
  const result = Cinema2Runtime.create(canvas, {
    presetId: id, serializedParameterState: serialized, renderQuality: 'high', diagnosticsEnabled: true,
    randomness: { mode: 'deterministic', seed: 'final-boss-review' },
    requestAnimationFrame: callback => requestAnimationFrame(() => {
      timestamp = Math.min(targetMs, timestamp + STEP_MS)
      callback(timestamp)
      if (wantCapture && timestamp >= targetMs) { const done = wantCapture; wantCapture = null; done(canvas.toDataURL('image/png')) }
    }),
    cancelAnimationFrame: handle => cancelAnimationFrame(handle),
    transportSource: { getState: () => ({ sourcePresent: false, playing: false, paused: false, analysisActive: false, trackId: null, timeSec: 0, bpmSync: true, bpm: 120 }) },
  })
  if (!result.runtime) throw Error(result.error)
  runtime = result.runtime; resize(); runtime.start(); refresh()
}

const status = () => ({
  active, runtime: runtime.getSnapshot(), modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(),
  resources: runtime.getResourceManagerSnapshot(), effects: runtime.getEffectRuntimeSnapshot(), clockSec: timestamp / 1000,
})
const api = {
  status,
  clockSec: () => timestamp / 1000,
  /** Advances the virtual clock to `sec` and resolves with the PNG of the frame rendered at exactly that time. */
  captureAt(sec: number) { return new Promise<string>(resolve => { targetMs = Math.max(targetMs, Math.round(sec * 1000)); wantCapture = resolve }) },
  async settle(frames = 4) { for (let i = 0; i < frames; i += 1) await new Promise<void>(resolve => requestAnimationFrame(() => resolve())) },
  async set(name: string, value: unknown) {
    const result = runtime.getParameterState().setPersistentValue(finalBossParameterId(name), value as never)
    if (!result.ok) throw Error(JSON.stringify(result.diagnostics))
    refresh(); await api.settle()
  },
  async reset() { runtime.getParameterState().resetAll(); refresh(); await api.settle() },
  saved: () => runtime.getParameterState().serialize(),
  load() { select(CINEMA2_FINAL_BOSS_PRESET_ID) },
  async reenter() { const saved = runtime.getParameterState().serialize(); select(CINEMA2_RUNTIME_FOUNDATION_PRESET_ID); await api.settle(); select(CINEMA2_FINAL_BOSS_PRESET_ID, saved); await api.settle(); return status() },
  showRail(show: boolean) { rail.style.display = show ? 'block' : 'none' },
  showInspector(show: boolean) { inspector.style.display = show ? 'block' : 'none' },
  resize,
  dispose() { runtime.dispose(); railRoot.unmount(); inspectorRoot.unmount(); return status() },
}
declare global { interface Window { __finalBoss?: typeof api } }
select(CINEMA2_RUNTIME_FOUNDATION_PRESET_ID)
window.__finalBoss = api
addEventListener('resize', resize)
