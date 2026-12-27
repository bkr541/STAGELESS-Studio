import { AppIcon, type AppIconProps } from '../../../components/shared/icons/AppIcon'

// Tight artwork bounds, rather than the padded 32px source canvases. With
// preserveAspectRatio's default centering, each drawing's longest edge is 12px.
const ARTWORK_BOUNDS = {
  lyrics: '2.7 5.7 26.6 20.6',
  save: '3.2 3.2 25.6 25.6',
  saveActive: '4.2 2.7 25.1 26.1',
  plus: '5.7 5.7 20.6 20.6',
  undo: '3.7 5.2 24.1 21.6',
  redo: '4.2 5.2 24.1 21.6',
  alignStart: '3.7 3.2 24.6 25.6',
  alignEnd: '3.7 3.2 24.6 25.6',
  move: '3.2 3.2 25.6 25.6',
  copy: '3.2 3.2 25.6 25.6',
  scissors: '3.7 3.7 24.6 24.6',
  left: '4.2 7.2 24.1 17.6',
  right: '3.7 7.2 24.1 17.6',
  delete: '4.2 3.2 23.6 26.1',
  bars: '4.7 4.7 22.6 22.6',
  list: '3.9 6.4 24.4 19.2',
} as const

type Props = Omit<AppIconProps, 'kind' | 'size' | 'viewBox'> & { kind: keyof typeof ARTWORK_BOUNDS }

/** Outputs only the SVG: no DOM wrapper around the header artwork. */
export function LyricHeaderIcon({ kind, ...props }: Props) {
  return <AppIcon {...props} kind={kind} size={12} viewBox={ARTWORK_BOUNDS[kind]} />
}
