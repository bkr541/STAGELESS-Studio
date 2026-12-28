import { useReactStore } from '../../../stores/reactStore'
import { ConnectedShaderModulationPanel } from './shaders/ui/ConnectedShaderModulationPanel'
import { CinematicWorldsModulationControls } from './CinematicWorldsControls'
import { CanvasAddEffectsControls, CanvasPerformanceAutomationControls, CanvasPresetFxControls, CanvasPresetMotionControls, CanvasPresetParticleControls, FracturesReactControls, LaserImageFxReactControls } from './ReactCanvasEngineShell'
import { ShiftgridReactControls } from './renderers/shiftgrid/ShiftgridControls'

// ── MOD panel ─────────────────────────────────────────────────────────────────

export function ReactModulationPanel() {
  const activeReactEngineId = useReactStore(s => s.activeReactEngineId)

  // ── Shader: delegate to ConnectedShaderModulationPanel ───────────────────
  if (activeReactEngineId === 'shaderPads') {
    return <ConnectedShaderModulationPanel />
  }

  if (activeReactEngineId === 'cinematicPortal') {
    return <div className="rv-ctrl-group"><CinematicWorldsModulationControls /></div>
  }

  // ── CANVAS: preset control groups only (every other engine owns its own React panel). ────
  if (activeReactEngineId !== 'canvas') return null
  return (
    <div className="rv-ctrl-group">
      {/* Preset-specific control groups lead Routing for Particle Aura /
          Fractures / Laser Image FX. Each self-gates to its own preset and
          renders nothing for the base Clean Playback look. */}
      <FracturesReactControls />
      <LaserImageFxReactControls />
      <ShiftgridReactControls />
      <CanvasPresetParticleControls />
      <CanvasAddEffectsControls />
      <CanvasPerformanceAutomationControls />
      <CanvasPresetMotionControls />
      <CanvasPresetFxControls />
    </div>
  )
}
