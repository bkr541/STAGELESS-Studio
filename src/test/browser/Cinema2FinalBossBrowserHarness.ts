import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Cinema2InspectorPanel } from '../../components/vyzualz/react/Cinema2InspectorPanel'
import { Cinema2TextInputPanel } from '../../components/vyzualz/react/Cinema2TextInputPanel'
import { Cinema2PresetsPanel } from '../../components/vyzualz/react/Cinema2PresetsPanel'
import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { DEFAULT_MI_FRAME } from '../../features/musicIntelligence/constants'
import type { MusicIntelligenceFrame } from '../../features/musicIntelligence/types'
import { blockshiftAudioFixture, type BlockshiftAudioProfile } from '../support/Cinema2BlockshiftAudioFixtures'
import { CINEMA2_FINAL_BOSS_PRESET_ID, finalBossParameterId } from '../../components/vyzualz/cinema2/presets/Cinema2FinalBossPreset'
import { CINEMA2_RUNTIME_FOUNDATION_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2PresetRegistry'
import type { Cinema2PresetId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import '../../styles/typography.css'
import '../../styles.css'
import '../../styles/vyzualz.css'
import '../../styles/reactView.css'

/**
 * Native FINAL BOSS review page. The scene runs through the real Cinema2Runtime on the page canvas; only the clock is virtual, so a capture lands on an
 * exact demo time. Without a source (the default) the arena is neutral; the explicit development preview is a hidden switch. For the Phase 3 evidence
 * `music()` publishes explicit synthetic upstream frames (a test fixture, never a detector) that the real shared choreography turns into intents.
 */
const canvas = document.querySelector<HTMLCanvasElement>('#final-boss')!
const STEP_MS = 100
let timestamp = 0, targetMs = 0, wantCapture: ((png: string) => void) | null = null
// Synthetic music source. `queued` profiles are published one per visual frame, then the fixture returns to a steady playing frame.
let sourcePresent = false, paused = false, musicTime = 0, sequence = 0, trackId = 'final-boss-review', bpmSync = true, level = 0.6
let importedSection: { type: 'build' | 'drop' | 'verse'; label: string; startSec: number; endSec: number } | null = null
let rhythmEvents = true
const queued: BlockshiftAudioProfile[] = []
let published: MusicIntelligenceFrame = DEFAULT_MI_FRAME, lastKey = ''
const audio = new Cinema2AudioIntelligenceBridge({
  getFrame: () => {
    if (!sourcePresent) return DEFAULT_MI_FRAME
    const key = `${timestamp}:${musicTime.toFixed(6)}:${trackId}`
    if (key !== lastKey) {
      const profile = queued.shift() ?? (level > 0 ? 'verse' : 'silence')
      const frame = blockshiftAudioFixture(profile, musicTime, ++sequence, trackId)
      published = {
        ...frame,
        capabilities: { ...frame.capabilities!, rhythmEvents },
        energy: { ...frame.energy, instant: profile === 'silence' ? 0 : Math.max(level, frame.energy.instant) },
        section: importedSection ? { ...frame.section, ...importedSection, source: 'rekordbox', progress: Math.max(0, Math.min(1, (musicTime - importedSection.startSec) / (importedSection.endSec - importedSection.startSec))) } : frame.section,
      }
      lastKey = key
    }
    return published
  },
  getPublicationMeta: () => ({ sequence, publishedAtMs: timestamp, publisherId: 'final-boss-review', kind: 'frame' }),
})
let runtime: Cinema2Runtime, active: Cinema2PresetId = CINEMA2_RUNTIME_FOUNDATION_PRESET_ID

const rail = document.createElement('aside'), inspector = document.createElement('aside')
for (const [panel, side] of [[rail, 'left'], [inspector, 'right']] as const) {
  panel.style.cssText = `position:fixed;${side}:0;top:0;bottom:0;width:340px;overflow:auto;background:#111820;color:white;display:none`
  document.body.append(panel)
}
const railRoot = createRoot(rail), inspectorRoot = createRoot(inspector)
let sourceInputVisible = false
const resize = () => runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 })
const refresh = () => {
  railRoot.render(createElement(Cinema2PresetsPanel, { activePresetId: active, onSelectPreset: select }))
  inspectorRoot.render(sourceInputVisible ? createElement(Cinema2TextInputPanel, { runtime }) : createElement(Cinema2InspectorPanel, { runtime, surface: 'design', sharedAudioAnalysis: false }))
}

function select(id: Cinema2PresetId, serialized?: string) {
  runtime?.dispose(); active = id; timestamp = 0; targetMs = 0
  const result = Cinema2Runtime.create(canvas, {
    presetId: id, serializedParameterState: serialized, renderQuality: 'high', diagnosticsEnabled: true,
    randomness: { mode: 'deterministic', seed: 'final-boss-review' },
    audioIntelligenceBridge: audio,
    requestAnimationFrame: callback => requestAnimationFrame(() => {
      const previous = timestamp
      timestamp = Math.min(targetMs, timestamp + STEP_MS)
      if (sourcePresent && !paused) musicTime += (timestamp - previous) / 1000
      callback(timestamp)
      if (wantCapture && timestamp >= targetMs) { const done = wantCapture; wantCapture = null; done(canvas.toDataURL('image/png')) }
    }),
    cancelAnimationFrame: handle => cancelAnimationFrame(handle),
    transportSource: { getState: () => ({ sourcePresent, playing: sourcePresent && !paused, paused: sourcePresent && paused, analysisActive: sourcePresent, animationActive: !paused, trackId: sourcePresent ? trackId : null, timeSec: sourcePresent ? musicTime : timestamp / 1000, bpmSync, bpm: 120 }) },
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
  /** Music source control. `profile` events are published on consecutive visual frames (one per 100 ms virtual step). */
  music(options: { active?: boolean; paused?: boolean; track?: string; level?: number; bpmSync?: boolean; seek?: number; rhythmEvents?: boolean; section?: typeof importedSection }) {
    if (options.active !== undefined) sourcePresent = options.active
    if (options.paused !== undefined) paused = options.paused
    if (options.track !== undefined) trackId = options.track
    if (options.level !== undefined) level = options.level
    if (options.bpmSync !== undefined) bpmSync = options.bpmSync
    if (options.seek !== undefined) musicTime = options.seek
    if (options.rhythmEvents !== undefined) rhythmEvents = options.rhythmEvents
    if (options.section !== undefined) importedSection = options.section
    return { sourcePresent, paused, trackId, musicTime }
  },
  play(...profiles: BlockshiftAudioProfile[]) { queued.push(...profiles) },
  async reset() { runtime.getParameterState().resetAll(); refresh(); await api.settle() },
  saved: () => runtime.getParameterState().serialize(),
  load() { select(CINEMA2_FINAL_BOSS_PRESET_ID) },
  async reenter() { const saved = runtime.getParameterState().serialize(); select(CINEMA2_RUNTIME_FOUNDATION_PRESET_ID); await api.settle(); select(CINEMA2_FINAL_BOSS_PRESET_ID, saved); await api.settle(); return status() },
  showRail(show: boolean) { rail.style.display = show ? 'block' : 'none' },
  showInspector(show: boolean) { sourceInputVisible = false; inspector.style.display = show ? 'block' : 'none'; refresh() },
  showSource(show: boolean) { sourceInputVisible = show; inspector.style.display = show ? 'block' : 'none'; refresh() },
  resize,
  dispose() { runtime.dispose(); railRoot.unmount(); inspectorRoot.unmount(); return status() },
}
declare global { interface Window { __finalBoss?: typeof api } }
select(CINEMA2_RUNTIME_FOUNDATION_PRESET_ID)
window.__finalBoss = api
addEventListener('resize', resize)
