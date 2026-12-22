import { Cinema2AudioIntelligenceBridge } from '../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../support/NightshiftMusicFixture'
import { DEFAULT_MI_FRAME } from '../../features/musicIntelligence/constants'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Cinema2InspectorPanel } from '../../components/vyzualz/react/Cinema2InspectorPanel'
import { Cinema2Runtime } from '../../components/vyzualz/cinema2/runtime/Cinema2Runtime'
import { cinema2NativePresetRegistry } from '../../components/vyzualz/cinema2/presets/Cinema2PresetRegistry'
import { CINEMA2_CROSSVAULT_PRESET_ID } from '../../components/vyzualz/cinema2/presets/Cinema2CrossvaultPreset'
import { createCinema2DesignParentGroupModel } from '../../components/vyzualz/cinema2/parameters/Cinema2InspectorModel'
import type { Cinema2JsonValue } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { cinema2StableId } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { cinema2UserModelCache } from '../../components/vyzualz/cinema2/model/Cinema2UserModelCache'
import { describeCinema2LoadedModel } from '../../components/vyzualz/cinema2/modules/three/Cinema2ThreeAssetMetadata'
import '../../styles/typography.css'
import '../../styles.css'
import '../../styles/vyzualz.css'
import '../../styles/reactView.css'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
const requestedQuality = new URLSearchParams(location.search).get('quality')
const quality = requestedQuality === 'low' || requestedQuality === 'medium' ? requestedQuality : 'high'
let timestamp = 0, targetTime = 0, bpm = 120, paused = false, sourcePresent = false, hostSync = true
let musicActive = false, musicTime = 0, publication = 0, musicRevision = 0, eventId = 0
let music: Partial<NightshiftFixtureOptions> = {}, cachedKey = ''

let published = DEFAULT_MI_FRAME
let fixtureLeases = 0
// Test-only cache boundary: production Source binding, slot, bridge and etching remain real.
// This does not test private-model authorization or network loading.
cinema2UserModelCache.acquire = async (library, binding, signal) => {
  if (binding.version === 5) throw new Error('Fixture model unavailable')
  if (binding.version === 6) await new Promise(resolve => setTimeout(resolve, 200))
  const { THREE } = library, root = new THREE.Group(), shape = new THREE.Shape()
  shape.moveTo(-1, -1); shape.lineTo(1, -1); shape.lineTo(1, -.5); shape.lineTo(-.35, -.5)
  shape.lineTo(-.35, -.15); shape.lineTo(.6, -.15); shape.lineTo(.6, .3)
  shape.lineTo(-.35, .3); shape.lineTo(-.35, .6); shape.lineTo(1, .6); shape.lineTo(1, 1); shape.lineTo(-1, 1); shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: binding.version === 3 ? 12 : .3, bevelEnabled: false })
  const material = new THREE.MeshStandardMaterial({ color: 0xff3040, metalness: .4, roughness: .6 })
  const model = new THREE.Mesh(geometry, material)
  model.scale.set(binding.version === 1 ? 4 : 1, binding.version === 2 ? 4 : 1, 1)
  model.position.set(2, -1, .5); root.add(model)
  if (signal.aborted) { geometry.dispose(); material.dispose(); throw new DOMException('Aborted', 'AbortError') }
  fixtureLeases++
  let released = false
  return { asset: { id: `crossvault-fixture-${binding.version}`, scene: root, animations: [], triangleCount: 100, gpuBytes: 4096, metadata: describeCinema2LoadedModel(root) },
    release() { if (released) return; released = true; fixtureLeases--; geometry.dispose(); material.dispose() } }
}
const bridge = new Cinema2AudioIntelligenceBridge({
  getFrame: () => {
    if (!musicActive) return DEFAULT_MI_FRAME
    const key = `${musicRevision}:${musicTime.toFixed(9)}`
    if (key !== cachedKey) {
      published = nightshiftMusicFixture({ ...music, timeSec: musicTime, frameId: ++publication, trackId: music.trackId ?? 'crossvault-audio-fixture', advanceBeatGrid: true })
      published.rhythm = { ...published.rhythm, bpm, beatIndex: Math.floor(musicTime*bpm/60), beatPhase: (musicTime*bpm/60)%1 }
      cachedKey = key
    }
    return published
  },
  getPublicationMeta: () => ({ sequence: publication, publishedAtMs: timestamp, publisherId: 'crossvault-production-fixture', kind: 'frame' }),
})
const create = (serializedParameterState?: string) => Cinema2Runtime.create(canvas, {
  serializedParameterState, audioIntelligenceBridge: bridge,
  presetId: CINEMA2_CROSSVAULT_PRESET_ID, presetRegistry: cinema2NativePresetRegistry, renderQuality: quality,
  requestAnimationFrame: callback => requestAnimationFrame(() => { const previous=timestamp;timestamp = Math.min(targetTime,timestamp+1000/10);if(musicActive&&!paused)musicTime+=(timestamp-previous)/1000;callback(timestamp) }),
  transportSource: { getState: () => ({ sourcePresent, playing: sourcePresent&&!paused, analysisActive: sourcePresent, paused, trackId: sourcePresent?(musicActive?music.trackId??'crossvault-audio-fixture':'crossvault-timing-fixture'):null, timeSec: musicActive?musicTime:timestamp/1000, animationActive: !paused, bpmSync: hostSync, bpm }) },
})
const result = create()
if (!result.runtime) throw new Error(`CROSSVAULT failed to start: ${result.error}`)
let runtime = result.runtime
const resize = () => runtime.resize({ width: innerWidth, height: innerHeight, dpr: 1 })
resize(); addEventListener('resize', resize); runtime.start()
const inspectorHost = document.createElement('aside')
inspectorHost.id='crossvault-inspector'
inspectorHost.style.cssText='display:none;position:fixed;right:0;top:0;bottom:0;width:360px;overflow:auto;background:#171a20;color:white;padding:12px;z-index:10'
document.body.append(inspectorHost)
const inspector=createRoot(inspectorHost)
const refresh=()=>inspector.render(createElement(Cinema2InspectorPanel,{runtime,surface:'design',sharedAudioAnalysis:false}))
refresh()
const tick=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
Object.assign(window, { crossvaultReview: {
  snapshot: () => ({ fixtureLeases, mood:runtime.getMoodFrame(), director:runtime.getVisualDirectorFrame(), effects:runtime.getEffectRuntimeSnapshot(), history:runtime.getHistoryServiceSnapshot(), audio: runtime.getAudioIntelligenceFrame(), choreography: runtime.getChoreographyRuntimeSnapshot(), live: Object.fromEntries(runtime.getCompiledPresetPlan().targets.targets.filter(t=>t.kind==='module').map(t=>[t.property,runtime.getTargetResolver().resolve(t.id).value])), runtime: runtime.getSnapshot(), modules: runtime.getModuleRuntimeSnapshot(), render: runtime.getRenderGraphExecutorSnapshot(), camera: runtime.getCameraRuntimeSnapshot().camera, transport: runtime.getTransportFrameState(),
    parameters:runtime.getParameterState().getSnapshot(), groups:createCinema2DesignParentGroupModel(runtime.getCompiledPresetPlan(),runtime.getParameterState().getSnapshot()) }),
  async set(name:string,value:Cinema2JsonValue) { const result=runtime.getParameterState().setPersistentValue(cinema2StableId(`crossvault-${name}`),value);refresh();await tick();await tick();return result },
  async advance(seconds:number) { targetTime=timestamp+seconds*1000;while(timestamp<targetTime-.01)await tick();await tick();return timestamp },
  restart() { const saved = runtime.getParameterState().serialize(); runtime.dispose();timestamp=0;targetTime=0;musicTime=0;musicRevision++;const created=create(saved);if(!created.runtime)throw new Error(String(created.error));runtime=created.runtime;resize();runtime.start();refresh() },
  timing(options:{bpm?:number;paused?:boolean;sourcePresent?:boolean;hostSync?:boolean}) { if(options.bpm!=null)bpm=options.bpm;if(options.paused!=null)paused=options.paused;if(options.sourcePresent!=null)sourcePresent=options.sourcePresent;if(options.hostSync!=null)hostSync=options.hostSync },
  music(options: Partial<NightshiftFixtureOptions> & { active?:boolean }) { musicActive=options.active!==false;sourcePresent=musicActive;music={...music,...options};musicRevision++;return musicTime },
  event(kind: NightshiftFixtureOptions['event']) { music={...music,event:kind,eventId:++eventId,eventTime:musicTime+.1};musicRevision++;return music.eventTime },
  seek(time:number) { musicTime=time;musicRevision++ },
  inspector(visible:boolean) { inspectorHost.style.display=visible?'block':'none';refresh() },
  dispose: () => { inspector.unmount();runtime.dispose();return runtime.getResourceManagerSnapshot() },
} })
addEventListener('pagehide', () => {runtime.dispose()}, { once: true })
