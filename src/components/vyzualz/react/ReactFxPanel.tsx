import { useShallow } from 'zustand/react/shallow'
import { useReactStore } from '../../../stores/reactStore'
import {
  SliderRow,
  Collapsible,
} from './ReactControlRows'
import { ShaderParameterPanel } from './shaders/ui/ShaderParameterPanel'
import { useShaderPanelStore } from './shaders/ui/shaderPanelStore'
import { shaderRegistry } from './shaders/registry'
import { getReactFxMasterControls } from './reactFxMasterControls'
import { ReactResetActions } from './ReactResetActions'
import { CinematicWorldsDesignControls, CinematicWorldsFxControls } from './CinematicWorldsControls'
import { CanvasEngineFxPanel } from './ReactCanvasEngineShell'

// ── FX panel ──────────────────────────────────────────────────────────────────
// Styles the currently active visual engine.
// Source/mode/shape selection lives in the ENGINE tab.

export function ReactFxPanel() {
  const {
    reactIntensity,       setReactIntensity,
    reactMotion,          setReactMotion,
    reactGlow,            setReactGlow,
    reactBassReactivity,  setReactBassReactivity,
    activeReactEngineId,
  } = useReactStore(useShallow(s => ({
    reactIntensity:              s.reactIntensity,
    setReactIntensity:           s.setReactIntensity,
    reactMotion:                 s.reactMotion,
    setReactMotion:              s.setReactMotion,
    reactGlow:                   s.reactGlow,
    setReactGlow:                s.setReactGlow,
    reactBassReactivity:         s.reactBassReactivity,
    setReactBassReactivity:      s.setReactBassReactivity,
    activeReactEngineId:         s.activeReactEngineId,
  })))

  const isShader        = activeReactEngineId === 'shaderPads'
  const isCinematic     = activeReactEngineId === 'cinematicPortal'
  const isCanvas        = activeReactEngineId === 'canvas'
  const isPixGrid       = activeReactEngineId === 'pixGrid'
  const activeShaderId = useShaderPanelStore(state => state.activeShaderId)
  const shaderMasterCapabilities = isShader && activeShaderId
    ? shaderRegistry.get(activeShaderId)?.masterCapabilities
    : undefined

  const masterControls = getReactFxMasterControls(activeReactEngineId)
  const showMasterIntensity = masterControls.includes('intensity')
  const showMasterMotion = masterControls.includes('motion')
  const showMasterGlow = masterControls.includes('glow')
  const showMasterBassReactivity = masterControls.includes('bassReactivity')

  const masterControlRows = (
    <>
      {showMasterIntensity && (
        <SliderRow
          label={isPixGrid ? 'Authored Performance Trim' : 'Intensity'}
          value={reactIntensity}
          onChange={setReactIntensity}
          disabled={isShader && shaderMasterCapabilities?.intensity === false}
          color="#4ac7db"
          description={isPixGrid
            ? 'Trims the authored React performance output after PixGrid Output Intensity. Kept separate for automation and legacy scene compatibility.'
            : isShader && shaderMasterCapabilities?.intensity === false
              ? 'Not used by this scene.'
              : isShader
                ? 'Global scene output intensity. Scene-local brightness controls retain their authored scope.'
                : undefined}
        />
      )}
      {showMasterMotion && (
        <SliderRow
          label="Motion"
          value={reactMotion}
          onChange={setReactMotion}
          disabled={isShader && shaderMasterCapabilities?.motion === false}
          color="#61d6aa"
          description={isShader && shaderMasterCapabilities?.motion === false
            ? 'Not used by this scene.'
            : isShader
              ? 'Global animation-rate trim. Scene-local motion parameters keep their authored behavior.'
              : undefined}
        />
      )}
      {showMasterGlow && (
        <SliderRow
          label={isPixGrid ? 'Halo Radius' : 'Glow'}
          value={reactGlow}
          onChange={setReactGlow}
          disabled={isShader && shaderMasterCapabilities?.glow === false}
          color="#b84fc9"
          description={isPixGrid
            ? 'Controls the spatial radius of the PixGrid halo. Emitter Glow controls halo strength.'
            : isShader && shaderMasterCapabilities?.glow === false
              ? 'Not used by this scene.'
              : isShader
                ? 'Global post or scene glow trim. Scene-local glow controls remain independent.'
                : undefined}
        />
      )}
      {showMasterBassReactivity && (
        <SliderRow
          label="Bass React"
          value={reactBassReactivity}
          onChange={setReactBassReactivity}
          disabled={isShader && shaderMasterCapabilities?.bassReactivity === false}
          color="#d8b95a"
          description={isShader && shaderMasterCapabilities?.bassReactivity === false
            ? 'Not used by this scene.'
            : isShader
              ? 'Global bass-response trim. Scene-local audio parameters retain their authored sensitivity.'
              : undefined}
        />
      )}
    </>
  )

  // Shader scenes consume the same React-wide master values passed into the
  // renderer, so keep them visible above the scene-specific parameter controls.
  if (isCinematic) {
    return (
      <div className="rv-cinematic-design-controls">
        <CinematicWorldsDesignControls />
        <CinematicWorldsFxControls />
      </div>
    )
  }

  if (isCanvas) {
    return <CanvasEngineFxPanel />
  }

  if (isShader) {
    return (
      <>
        <div className="rv-ctrl-group">
          <Collapsible label="Shader Master" defaultOpen>
            {masterControlRows}
          </Collapsible>
        </div>
        <ShaderParameterPanel />
      </>
    )
  }

  return (
    <>
      <div className="rv-ctrl-group">
        {/* ── Master ──────────────────────────────────────────────────── */}
        <Collapsible label="Master" defaultOpen>
          {masterControlRows}
        </Collapsible>

      </div>

      {/* ── Scoped reset actions ─────────────────────────────────────────── */}
      <div className="rv-ctrl-footer">
        <ReactResetActions />
      </div>
    </>
  )
}
