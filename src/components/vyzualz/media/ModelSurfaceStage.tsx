import { useEffect, useRef, useState } from 'react'
import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { SURFACE_BLOCK_FRAMING, buildSurfaceBlock } from '../../../features/models/materials/surfaceBlock'
import { registerModelViewport, setModelCameraAtReset } from '../../../features/models/state/modelViewportBridge'
import { IconChipButton } from '../react/controls/IconChipButton'
import type { SurfaceSelection } from './ModelSurfaceLibrary'
import { MediaNoticeCard } from './MediaNoticeCard'
import { viewportNotice } from './modelNotices'

/** The Media Preview for a material or surface texture: the rounded block, orbited the same way as a 3D model (same lights, backdrop and camera). */
export function ModelSurfaceStage({ selection }: { selection: SurfaceSelection }) {
  const root = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null), [epoch, setEpoch] = useState(0)
  useEffect(() => {
    const host = root.current
    if (!host) return
    let renderer: WebGLRenderer
    try { renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' }) }
    catch { setError('WebGL is unavailable. Enable hardware acceleration or retry the viewport.'); return }
    setError(null)
    const scene = new Scene(), camera = new PerspectiveCamera(38, 1, 0.01, 100), canvas = renderer.domElement
    canvas.setAttribute('aria-label', `3D preview of ${selection.name}`); canvas.setAttribute('role', 'img'); canvas.tabIndex = 0
    host.appendChild(canvas); scene.background = new Color('#10181d')
    const key = new DirectionalLight('#fff2dd', 4), fill = new DirectionalLight('#9adfff', 2)
    key.position.set(6, 9, 7.5); fill.position.set(-6, 1.5, 3)
    scene.add(new HemisphereLight('#ffffff', '#4b5868', 2), key, fill)
    const pmrem = new PMREMGenerator(renderer)
    let environment: ReturnType<PMREMGenerator['fromScene']> | null = null
    const controls = new OrbitControls(camera, canvas); controls.enableDamping = false; controls.screenSpacePanning = true
    controls.minDistance = 1.5; controls.maxDistance = 30
    let frame = 0, disposed = false, lost = false, dispose = () => {}
    const draw = () => { frame = 0; if (!disposed && !lost) renderer.render(scene, camera) }
    const invalidate = () => { if (!frame && !disposed && !lost) frame = requestAnimationFrame(draw) }
    const resetPosition = new Vector3()
    const syncCameraAtReset = () => setModelCameraAtReset(camera.position.distanceTo(resetPosition) <= 1e-3 && controls.target.length() <= 1e-3)
    const fit = () => {
      const distance = 1.5 / (2 * Math.tan(camera.fov * Math.PI / 360)) * Math.max(1, 1 / camera.aspect) * SURFACE_BLOCK_FRAMING
      controls.target.set(0, 0, 0); camera.position.set(0.8, 0.5, 1).normalize().multiplyScalar(distance)
      controls.update(); resetPosition.copy(camera.position); syncCameraAtReset(); invalidate()
    }
    const resize = () => {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight)
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(width, height)
      camera.aspect = width / height; camera.updateProjectionMatrix(); invalidate()
    }
    const studio = () => { environment?.dispose(); const room = new RoomEnvironment(); environment = pmrem.fromScene(room, 0.04); scene.environment = environment.texture; room.dispose() }
    const onLost = (event: Event) => { event.preventDefault(); lost = true; setError('The graphics context was lost. Waiting for recovery…') }
    const onRestored = () => { lost = false; studio(); setError(null); resize() }
    canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRestored)
    controls.addEventListener('change', invalidate); controls.addEventListener('change', syncCameraAtReset)
    const observer = new ResizeObserver(resize); observer.observe(host)
    let unregister = () => {}
    try { studio(); resize(); fit() } catch { setError('The studio preview could not initialize. Retry the viewport.') }
    void buildSurfaceBlock(selection.surface).then(block => {
      if (disposed) { block.dispose(); return }
      scene.add(block.group); dispose = block.dispose
      // The header's Fit Model and Reset Camera keys drive whichever viewport is registered.
      unregister = registerModelViewport({ group: block.group, fit, resetCamera: fit, capture: () => Promise.reject(new Error('Surface previews cannot be captured.')) })
      invalidate()
    }).catch(() => { if (!disposed) setError(`${selection.name} could not be loaded.`) })
    return () => {
      disposed = true; cancelAnimationFrame(frame); unregister(); observer.disconnect(); controls.dispose()
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored)
      dispose(); environment?.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove()
    }
  }, [selection, epoch])
  return <section className="mm-model-stage" aria-label="Surface preview">
    <div className="mm-model-canvas" ref={root} />
    {error && <MediaNoticeCard notice={viewportNotice(error)}><IconChipButton onClick={() => setEpoch(value => value + 1)}>Retry viewport</IconChipButton></MediaNoticeCard>}
  </section>
}
