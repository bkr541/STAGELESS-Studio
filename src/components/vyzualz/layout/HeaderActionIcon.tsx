import { AppIcon } from '../../shared/icons/AppIcon'

/**
 * The one icon per header action, used by every page's control group. Each action maps to a single
 * glyph and a single set of artwork bounds, so a given action never looks different between pages.
 */
const HEADER_ACTIONS = {
  create: { kind: 'plus', bounds: '5.7 5.7 20.6 20.6' },
  capture: { kind: 'camera', bounds: '2.7 5.2 26.6 21.6' },
  back: { kind: 'left', bounds: '4.2 7.2 24.1 17.6' },
  createCollection: { kind: 'folderAdd', bounds: '3.2 5.2 25.6 24.1' },
  open: { kind: 'folder', bounds: '3.2 5.2 25.6 21.6' },
  save: { kind: 'save', bounds: '3.2 3.2 25.6 25.6' },
  saveActive: { kind: 'saveActive', bounds: '4.2 2.7 25.1 26.1' },
  saveAs: { kind: 'saveAs', bounds: '3.2 3.2 25.6 26.1' },
  duplicate: { kind: 'copy', bounds: '3.2 3.2 25.6 25.6' },
  clear: { kind: 'close', bounds: '7.7 7.7 16.6 16.6' },
  clearAll: { kind: 'clearAll', bounds: '3.7 6.2 24.6 20.6' },
  reset: { kind: 'undo', bounds: '3.7 5.2 24.1 21.6' },
  download: { kind: 'download', bounds: '4.2 3.2 23.6 25.1' },
  restore: { kind: 'rotateLeft', bounds: '3.7 3.7 21.1 25.1' },
  delete: { kind: 'delete', bounds: '4.2 3.2 23.6 26.1' },
  lyrics: { kind: 'lyrics', bounds: '2.7 5.7 26.6 20.6' },
  undo: { kind: 'undo', bounds: '3.7 5.2 24.1 21.6' },
  redo: { kind: 'redo', bounds: '4.2 5.2 24.1 21.6' },
  list: { kind: 'list', bounds: '3.9 6.4 24.4 19.2' },
  grid: { kind: 'grid', bounds: '3.7 3.7 24.6 24.6' },
  userProfile: { kind: 'userProfile', bounds: '3.2 3.2 25.6 25.6' },
  favorite: { kind: 'star', bounds: '3.7 3.2 24.6 24.1' },
} as const

export type HeaderAction = keyof typeof HEADER_ACTIONS

/** Outputs only the SVG, drawn at the shared 12px header size. */
export function HeaderActionIcon({ action }: { action: HeaderAction }) {
  const { kind, bounds } = HEADER_ACTIONS[action]
  return <AppIcon kind={kind} size={12} viewBox={bounds} color="currentColor" />
}
