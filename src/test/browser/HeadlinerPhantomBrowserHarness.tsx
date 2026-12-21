import { createRoot } from 'react-dom/client'
import { HeadlinerDesignPanel } from '../../components/vyzualz/react/headliner/HeadlinerWorkspace'
import { createHeadlinerFullscreenProgram, HeadlinerFullscreenCompositor } from '../../components/vyzualz/react/headliner/HeadlinerCompositor'
import { createPhantomProcessor, resolvePhantomPose } from '../../components/vyzualz/react/headliner/HeadlinerPhantomEffect'
import { resolveHeadlinerParameters, type HeadlinerParameterValue } from '../../components/vyzualz/react/headliner/HeadlinerEffectCatalog'
import { HEADLINER_IDLE_TIMING } from '../../components/vyzualz/react/headliner/HeadlinerTiming'
import { getHeadlinerFaceTracker } from '../../components/vyzualz/react/headliner/HeadlinerFaceTracking'
import { getHeadlinerSegmenter } from '../../components/vyzualz/react/headliner/HeadlinerSegmentation'
import { useReactStore } from '../../stores/reactStore'
import '../../styles.css'
import '../../styles/reference.css'
import '../../styles/vyzualz.css'
import '../../styles/reactView.css'
import '../../styles/workspaceShell.css'
import '../../styles/appearance.css'
import '../../styles/groupSpacing.css'
import '../../styles/typography.css'

// Deterministic moving performer, real MediaStream/video/compositor and production Design controls.
// Tracker/mask doubles make captures reproducible and do not access the user's camera.
const source = document.createElement('canvas'); source.width = 1280; source.height = 720
const mask = document.createElement('canvas'); mask.width = 1280; mask.height = 720
const sourceContext = source.getContext('2d')!, maskContext = mask.getContext('2d')!
let sourceImage: HTMLImageElement | null = null
function drawPerformer(beat: number) {
  sourceContext.fillStyle = '#08090c'; sourceContext.fillRect(0, 0, 1280, 720)
  maskContext.clearRect(0, 0, 1280, 720)
  for (const [c, isMask] of [[sourceContext, false], [maskContext, true]] as const) {
    c.save(); c.translate(640 + Math.sin(beat * 0.3) * 22, 0)
    c.fillStyle = isMask ? '#fff' : '#282b34'
    c.beginPath(); c.moveTo(-105, 330); c.lineTo(-200, 400); c.lineTo(-140, 720); c.lineTo(145, 720); c.lineTo(195, 400); c.lineTo(100, 330); c.closePath(); c.fill()
    c.fillStyle = isMask ? '#fff' : '#c99878'; c.fillRect(-35, 260, 70, 110)
    const face = c.createLinearGradient(-85, 0, 85, 0); face.addColorStop(0, '#644b45'); face.addColorStop(0.6, '#e5c1a0'); face.addColorStop(1, '#94735f')
    c.fillStyle = isMask ? '#fff' : face
    c.beginPath(); c.ellipse(0, 205, 85, 116, -0.05, 0, Math.PI * 2); c.fill()
    c.fillStyle = isMask ? '#fff' : '#ece9dd'; c.fillRect(-98, 113, 196, 49)
    c.beginPath(); c.moveTo(-95, 112); c.quadraticCurveTo(-70, -10, 110, 74); c.lineTo(75, 113); c.closePath(); c.fill()
    if (!isMask) {
      c.fillStyle = '#25232a'; c.fillRect(-55, 190, 32, 10); c.fillRect(25, 190, 32, 10)
      c.fillStyle = '#977054'; c.beginPath(); c.moveTo(6, 194); c.lineTo(-12, 241); c.lineTo(17, 243); c.fill()
      c.strokeStyle = '#483439'; c.lineWidth = 7; c.beginPath(); c.moveTo(-33, 268); c.quadraticCurveTo(0, 283, 37, 265); c.stroke()
    }
    c.strokeStyle = isMask ? '#fff' : '#cfa886'; c.lineWidth = 45; c.lineCap = 'round'
    c.beginPath(); c.moveTo(-153, 398); c.lineTo(-225, 475); c.lineTo(-310, 400 - Math.sin(beat * 0.7) * 90); c.stroke()
    c.beginPath(); c.moveTo(150, 400); c.lineTo(210, 487); c.lineTo(110, 540); c.stroke()
    c.restore()
  }
  if (sourceImage) {
    sourceContext.fillStyle = '#000'; sourceContext.fillRect(0, 0, 1280, 720)
    const height = 720, width = sourceImage.width / sourceImage.height * height
    sourceContext.drawImage(sourceImage, (1280 - width) / 2, 0, width, height)
  }
}
drawPerformer(0)
const video = document.createElement('video'); video.muted = true; video.playsInline = true
const stream = source.captureStream(30); video.srcObject = stream
const nextVideo = () => new Promise<void>(resolve => {
  video.requestVideoFrameCallback(() => resolve())
  ;(stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack).requestFrame()
})
await video.play()
const output = document.querySelector<HTMLCanvasElement>('#output')!
let processor = createPhantomProcessor({
  tracker: () => ({ acquire() {}, release() {}, sample: () => ({ status: 'ready', sequence: 1, pose: { cx: 0.5, cy: 0.285, width: 0.133, height: 0.32, roll: 0 } }) }),
  segmenter: () => ({ acquire() {}, release() {}, sample: () => ({ status: 'ready', sequence: 1, mask }) }),
})
let beat = 6, status: 'live' | 'disconnected' = 'live'
useReactStore.getState().selectReactEngine('headliner')
useReactStore.getState().setHeadlinerSettings({ presetId: 'phantom', parameters: {} })
createRoot(document.querySelector('#design')!).render(<HeadlinerDesignPanel />)
const parameters = () => resolveHeadlinerParameters('phantom', useReactStore.getState().headlinerSettings.parameters.phantom)
const timing = () => ({ ...HEADLINER_IDLE_TIMING, beat, timeSec: beat / 2, energy: 0.5 })
const compositor = new HeadlinerFullscreenCompositor({ canvas: output, getProgramInput: () => createHeadlinerFullscreenProgram(
  { slotId: 'camera-1', sourceId: 'fixture', video, stream }, status, undefined,
  useReactStore.getState().headlinerSettings.presetId === 'phantom' ? { processor, parameters: parameters(), timing: timing() } : null,
) })
compositor.start()
const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
const review = {
  async render(nextBeat: number, overrides: Record<string, HeadlinerParameterValue> = {}) {
    beat = nextBeat
    useReactStore.getState().setHeadlinerSettings({ presetId: 'phantom', parameters: { phantom: overrides } })
    const frame = nextVideo(); drawPerformer(beat); await frame; await settle()
    return resolvePhantomPose(parameters(), timing())
  },
  async source(dataUrl: string | null) {
    sourceImage = dataUrl ? await new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = dataUrl }) : null
    const frame = nextVideo(); drawPerformer(beat); await frame; await settle()
  },
  async aspect(portrait: boolean) {
    output.style.aspectRatio = portrait ? '9/16' : '16/9'
    output.style.width = portrait ? '405px' : '100%'; await settle()
  },
  async camera(lost: boolean) { status = lost ? 'disconnected' : 'live'; await settle(); return output.dataset.headlinerOutputState },
  async clean() { useReactStore.getState().setHeadlinerSettings({ presetId: null }); await settle() },
  async realModels() { processor.dispose(); processor = createPhantomProcessor(); await settle() },
  tracking() {
    const person = getHeadlinerSegmenter().sample(video, { sx: 0, sy: 0, sw: 1280, sh: 720 }, timing().timeSec)
    const face = getHeadlinerFaceTracker().sample(video, timing().timeSec)
    return { person: person.status, maskReady: Boolean(person.mask), face: face.status, faceFound: Boolean(face.pose) }
  },
  capture: () => output.toDataURL(),
  async cleanDifference() {
    const a = document.createElement('canvas'); a.width = output.width; a.height = output.height
    const c = a.getContext('2d')!
    c.drawImage(video, 0, 0, a.width, a.height)
    const expected = c.getImageData(0, 0, a.width, a.height).data
    const actual = output.getContext('2d')!.getImageData(0, 0, a.width, a.height).data
    return Math.max(...Array.from({ length: 1000 }, (_, i) => Math.abs(actual[i * 4] - expected[i * 4])))
  },
  benchmark() {
    const scratch = document.createElement('canvas'); scratch.width = 1920; scratch.height = 1080
    const durations: number[] = []
    for (let i = 0; i < 180; i++) {
      const start = performance.now()
      processor.render({ canvas: scratch, context: scratch.getContext('2d')!, video, sourceRect: { sx: 0, sy: 0, sw: 1280, sh: 720 }, parameters: parameters(), timing: { ...timing(), beat: i / 10 } })
      if (i > 19) durations.push(performance.now() - start)
    }
    durations.sort((a, b) => a - b)
    return { frames: 180, medianMs: durations[Math.floor(durations.length / 2)], p95Ms: durations[Math.floor(durations.length * 0.95)] }
  },
  stop() { compositor.stop(); processor.dispose(); stream.getTracks().forEach(track => track.stop()) },
}
Object.assign(window, { phantomReview: review })
