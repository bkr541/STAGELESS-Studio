import { useShallow } from 'zustand/react/shallow'
import { cinema2NativePresetRegistry, type Cinema2PresetId } from '../cinema2'
import { useReactStore } from '../../../stores/reactStore'
import { CANVAS_PRESET_BY_ID, type CanvasPresetId, type ReactEngineId } from './ReactTypes'

/**
 * The name of the preset currently selected in an engine's PRESETS tab, shown under the engine name in the Engine dropdown. Null when the
 * engine has nothing selected, or has no presets to select (Headliner's preset library is not built yet).
 *
 * Where each engine keeps its selection (the same value its PRESETS tab highlights):
 * - Cinema 2.0: the workspace's preset id (a local state of ReactView), named by the native preset registry.
 * - CANVAS: `selectedCanvasPresetId`.
 * - PixGrid: `activeReactPresetId`, if that preset belongs to the engine.
 */
export interface ActiveEnginePresetInput {
  engineId: ReactEngineId
  cinema2PresetId: Cinema2PresetId | null
  selectedCanvasPresetId: CanvasPresetId | null
  activeReactPresetId: string | null
  reactPresets: readonly { id: string; engine: string; name: string }[]
}

export function resolveActiveEnginePresetName(input: Readonly<ActiveEnginePresetInput>): string | null {
  switch (input.engineId) {
    case 'cinema2':
      return input.cinema2PresetId ? cinema2NativePresetRegistry.get(input.cinema2PresetId)?.metadata.name ?? null : null
    case 'canvas':
      return input.selectedCanvasPresetId ? CANVAS_PRESET_BY_ID[input.selectedCanvasPresetId]?.name ?? null : null
    case 'pixGrid': {
      const active = input.activeReactPresetId
        ? input.reactPresets.find(preset => preset.id === input.activeReactPresetId && preset.engine === input.engineId)
        : null
      return active?.name ?? null
    }
    default:
      return null // Headliner (no presets yet) and the legacy engine ids
  }
}

/** Subscribes to every store the lookups read, so the Engine dropdown (and the stage identity below) follow the selection live. */
export function useActiveEnginePresetInput(engineId: ReactEngineId, cinema2PresetId: Cinema2PresetId | null): ActiveEnginePresetInput {
  const react = useReactStore(useShallow(state => ({
    selectedCanvasPresetId: state.selectedCanvasPresetId,
    activeReactPresetId: state.activeReactPresetId,
    reactPresets: state.reactPresets,
  })))
  return { engineId, cinema2PresetId, ...react }
}

export function useActiveEnginePresetName(engineId: ReactEngineId, cinema2PresetId: Cinema2PresetId | null): string | null {
  return resolveActiveEnginePresetName(useActiveEnginePresetInput(engineId, cinema2PresetId))
}

/**
 * What is on stage, as one comparable value: the engine plus that engine's selected preset (the same selections `resolveActiveEnginePresetName` names). A change in it is a change
 * of what the audience sees, whether it came from a click, a pad, an automation cue, Show Manager or a switch to another engine, which is what starts a transition.
 */
export function resolveStageIdentity(input: Readonly<ActiveEnginePresetInput>): string {
  switch (input.engineId) {
    case 'cinema2':
      return `cinema2:${input.cinema2PresetId ?? ''}`
    case 'canvas':
      return `canvas:${input.selectedCanvasPresetId ?? ''}`
    case 'pixGrid': {
      const active = input.activeReactPresetId
        ? input.reactPresets.find(preset => preset.id === input.activeReactPresetId && preset.engine === input.engineId)
        : null
      return `${input.engineId}:${active?.id ?? ''}`
    }
    default:
      return `${input.engineId}:` // Headliner, XY Scope and the legacy ids have no preset selection: only switching engines changes what is on stage
  }
}

export function useStageIdentity(engineId: ReactEngineId, cinema2PresetId: Cinema2PresetId | null): string {
  return resolveStageIdentity(useActiveEnginePresetInput(engineId, cinema2PresetId))
}
