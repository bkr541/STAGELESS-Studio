import type { ReactEngineId } from './ReactTypes'

export type ReactFxMasterControl =
  | 'intensity'
  | 'motion'
  | 'glow'
  | 'bassReactivity'

/**
 * Returns only the React-wide master controls consumed by the active renderer.
 */
export function getReactFxMasterControls(
  engineId: ReactEngineId,
): ReactFxMasterControl[] {
  if (engineId === 'canvas') return []
  return ['intensity', 'motion', 'glow', 'bassReactivity']
}
