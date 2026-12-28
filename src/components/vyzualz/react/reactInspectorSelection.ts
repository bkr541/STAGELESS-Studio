import type { ReactEngineId } from './ReactTypes'

export type ReactInspectableSelection =
  | { kind: 'shaderScene'; id: string }
  | { kind: 'canvasLayer'; id: string }

interface ResolveReactInspectorSelectionArgs {
  activeReactEngineId: ReactEngineId
  activeShaderId: string | null
  selectedCanvasLayerId: string | null
}

export function resolveReactInspectorSelection({
  activeReactEngineId,
  activeShaderId,
  selectedCanvasLayerId,
}: ResolveReactInspectorSelectionArgs): ReactInspectableSelection | null {
  if (activeReactEngineId === 'shaderPads') {
    return activeShaderId ? { kind: 'shaderScene', id: activeShaderId } : null
  }

  if (activeReactEngineId === 'canvas') {
    return selectedCanvasLayerId ? { kind: 'canvasLayer', id: selectedCanvasLayerId } : null
  }

  return null
}
