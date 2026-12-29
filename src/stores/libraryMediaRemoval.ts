/**
 * Takes a deleted library item out of saved authoring data. Each function hands back what it was given when the item is
 * not in it, so an unrelated deletion changes nothing.
 */
import type { PixGridLayer, PixGridState } from '../components/vyzualz/react/pixGrid/PixGridTypes'
import { normalizePixGridState } from '../components/vyzualz/react/pixGrid/PixGridValidation'
import type { CanvasShowManagerShow } from '../components/vyzualz/showManager/CanvasShowManagerDomain'

export function removeMediaFromCanvasShows(shows: CanvasShowManagerShow[], mediaId: string): CanvasShowManagerShow[] {
  if (!shows.some(show => show.mediaElements.some(element => element.mediaId === mediaId))) return shows
  return shows.map(show => show.mediaElements.some(element => element.mediaId === mediaId)
    ? { ...show, mediaElements: show.mediaElements.filter(element => element.mediaId !== mediaId) }
    : show)
}

const usesMedia = (layer: PixGridLayer, mediaId: string) =>
  layer.mediaId === mediaId || (layer.frameSource?.kind === 'media' && layer.frameSource.mediaId === mediaId)

export function removeMediaFromPixGridState(state: PixGridState, mediaId: string): PixGridState {
  const removed = new Set(state.layers.filter(layer => usesMedia(layer, mediaId)).map(layer => layer.id))
  if (!removed.size && state.conversion.selectedMediaId !== mediaId) return state
  return normalizePixGridState({
    ...state,
    conversion: state.conversion.selectedMediaId === mediaId ? { ...state.conversion, selectedMediaId: null } : state.conversion,
    layers: state.layers.filter(layer => !removed.has(layer.id)),
    scenes: state.scenes.map(scene => ({ ...scene, layerIds: scene.layerIds.filter(id => !removed.has(id)) })),
  })
}

/** Saved PixGrid scenes keep their own copy of the layers. */
export function removeMediaFromPixGridPresets<T extends { pixGridSettings?: { layers?: PixGridLayer[] } }>(presets: T[], mediaId: string): T[] {
  const uses = (preset: T) => Boolean(preset.pixGridSettings?.layers?.some(layer => usesMedia(layer, mediaId)))
  if (!presets.some(uses)) return presets
  return presets.map(preset => uses(preset)
    ? { ...preset, pixGridSettings: { ...preset.pixGridSettings, layers: preset.pixGridSettings!.layers!.filter(layer => !usesMedia(layer, mediaId)) } }
    : preset)
}
