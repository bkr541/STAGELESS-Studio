import type { ReactNode } from 'react'
import { AppIcon, APP_ICON_KINDS, UNUSED_APP_ICON_KINDS } from '../../../components/shared/icons/AppIcon'
import { LINE_GLYPHS } from '../../../components/shared/icons/lineGlyphs'
import { SUPPLIED_GLYPHS } from '../../../components/shared/icons/suppliedGlyphs'
import { MediaTypeIcon } from '../../../components/shared/icons/MediaTypeIcon'
import { MEDIA_TYPE_LETTERS, type MediaTypeCode } from '../../../components/shared/icons/mediaTypeGlyphs'
import { QualityReadoutIcon, RecordDotIcon, RenderReadoutIcon, ReviewNotesIcon, ScreenshotIcon, SystemHealthIcon, TrackLoadingIcon } from '../../../components/shared/icons/standaloneIcons'
import textSymbols from './textSymbols.json'
import { NavMedallionIcon, type NavMedallionKind } from '../../../components/vyzualz/navMedallionIcons'
import { HealthStatusIcon } from '../../../components/vyzualz/layout/HealthReadout'
import { CartIcon } from '../../../components/vyzualz/presetManager/PresetStore'
import { ToggleGlyph } from '../../../components/vyzualz/react/controls/IconMorphToggle'
import controlsCss from '../../../components/vyzualz/react/controls/canonicalControls.css?raw'
import { NotificationBellIcon } from '../../../components/vyzualz/shared/NotificationDrawer'
import transparentMark from '../../../assets/media/transparent-background.svg?raw'
import navReact from '../../../assets/navigation/react.svg?raw'
import navPerformance from '../../../assets/navigation/performance-manager.svg?raw'
import navPerformanceActive from '../../../assets/navigation/performance-manager-active.svg?raw'
import navPreset from '../../../assets/navigation/preset-manager.svg?raw'
import navShow from '../../../assets/navigation/show-manager.svg?raw'
import navLyrics from '../../../assets/navigation/lyric-manager.svg?raw'
import navMedia from '../../../assets/navigation/media-manager.svg?raw'
import navAdmin from '../../../assets/navigation/admin.svg?raw'

export const ICON_SETS = ['Interface', 'Navigation', 'Media Type', 'Scene Trait', 'Scene Engine', 'Control', 'Status', 'Text Symbol'] as const
export type IconSet = (typeof ICON_SETS)[number]

export interface IconEntry {
  /** Unique, and the file's path inside the export. */
  id: string
  name: string
  key: string
  set: IconSet
  /** Where the artwork lives, from the repository root. */
  source: string
  preview: () => ReactNode
  /** The .svg file itself, for icons that are one. Icons drawn in code are written out from their rendering. */
  svg?: string
}

const SHARED = 'src/components/shared/icons'
const folders: Record<IconSet, string> = {
  Interface: 'interface', Navigation: 'navigation', 'Media Type': 'media-type', 'Scene Trait': 'scene-trait', 'Scene Engine': 'scene-engine', Control: 'control', Status: 'status', 'Text Symbol': 'text-symbol',
}
const title = (key: string) => key.replace(/([a-z])(\d+x\d+)/, '$1 $2').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').replace(/(^| )([a-z])/g, (_, gap: string, letter: string) => gap + letter.toUpperCase())

function entry(set: IconSet, key: string, name: string, source: string, preview: () => ReactNode, svg?: string): IconEntry {
  return { id: `${folders[set]}/${key}`, key, name, set, source, preview, svg }
}
/** An icon that is a file. The app shows these white, through a filter or a mask. */
function file(set: IconSet, key: string, name: string, source: string, svg: string): IconEntry {
  return entry(set, key, name, source, () => <img className="adm-icon-file" src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt="" draggable={false} />, svg)
}

function folderEntries(set: IconSet, directory: string, files: Record<string, string>, names: Record<string, string>): IconEntry[] {
  return Object.entries(files).map(([path, svg]) => {
    const key = path.slice(path.lastIndexOf('/') + 1, -4)
    return file(set, key, names[key] ?? title(key), `${directory}/${key}.svg`, svg)
  })
}

const traitFiles = import.meta.glob<string>('../../../assets/preset-trait-icons/*.svg', { query: '?raw', import: 'default', eager: true })
const engineFiles = import.meta.glob<string>('../../../assets/preset-engine-icons/*.svg', { query: '?raw', import: 'default', eager: true })
const cssGlyphFiles = import.meta.glob<string>('../../../components/shared/icons/css/*.svg', { query: '?raw', import: 'default', eager: true })

/** A file the app shows in its own ink rather than white: drawn as a mask, so a state can recolour it. */
function inked(set: IconSet, key: string, name: string, source: string, svg: string, ink: string): IconEntry {
  const mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / contain no-repeat`
  return entry(set, key, name, source, () => <span className="adm-icon-ink" style={{ color: `var(--adm-icon-ink, ${ink})`, mask, WebkitMask: mask }} />, svg)
}

/** A typed character that a control uses as its icon, as the .svg that shows that character. */
function textSymbol({ key, name, glyph, uses }: (typeof textSymbols)[number]): IconEntry {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><text x="12" y="12" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-size="18" fill="#000">${glyph}</text></svg>`
  return file('Text Symbol', key, name, uses[0]!.file, svg)
}

/** The number stepper's plus and minus are written into its stylesheet. */
export function stepperEntries(css: string): IconEntry[] {
  const found = [...css.matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g)].map(match => decodeURIComponent(match[1]!))
  const source = 'src/components/vyzualz/react/controls/canonicalControls.css'
  const plus = found.find(svg => svg.includes('M8 2v6')), minus = found.find(svg => !svg.includes('M8 2v6'))
  const stepper = (key: string, name: string, svg: string) => inked('Control', key, name, source, svg, '#c4cfd3')
  return [...(plus ? [stepper('stepper-plus', 'Stepper Plus', plus)] : []), ...(minus ? [stepper('stepper-minus', 'Stepper Minus', minus)] : [])]
}

const NAV: readonly (readonly [NavMedallionKind, string, string?, string?])[] = [
  ['navReact', 'React', 'react', navReact], ['navPerformance', 'Performance Manager', 'performance-manager', navPerformance], ['navPreset', 'Preset Manager', 'preset-manager', navPreset],
  ['navShow', 'Show Manager', 'show-manager', navShow], ['navLyrics', 'Lyric Manager', 'lyric-manager', navLyrics], ['navMedia', 'Media Manager', 'media-manager', navMedia], ['navAdmin', 'Admin', 'admin', navAdmin],
]
const MEDIA_NAMES: Record<MediaTypeCode, string> = {
  BGIM: 'Background Image', BGVD: 'Background Video', LOGO: 'Logo', ALPH: 'Transparent Element', OVLY: 'Overlay', CHAR: 'Character Art', TXTR: 'Texture', LOOP: 'Loop', TRNS: 'Transition', REFR: 'Reference', MISC: 'Other', SVG: 'SVG',
}

const entries: IconEntry[] = [
  ...APP_ICON_KINDS.filter(kind => !UNUSED_APP_ICON_KINDS.includes(kind)).map(kind => entry('Interface', kind, title(kind), `${SHARED}/${kind in SUPPLIED_GLYPHS ? 'suppliedGlyphs.ts' : kind in LINE_GLYPHS ? 'lineGlyphs.ts' : 'AppIcon.tsx'}`, () => <AppIcon kind={kind} size={32} />)),
  entry('Interface', 'notificationBell', 'Notification Bell', 'src/components/vyzualz/shared/NotificationDrawer.tsx', () => <NotificationBellIcon />),
  entry('Interface', 'cart', 'Cart', 'src/components/vyzualz/presetManager/PresetStore.tsx', () => <CartIcon size={32} />),
  entry('Interface', 'render', 'Render Readout', `${SHARED}/standaloneIcons.tsx`, () => <RenderReadoutIcon />),
  entry('Interface', 'quality', 'Quality Readout', `${SHARED}/standaloneIcons.tsx`, () => <QualityReadoutIcon />),
  entry('Interface', 'recordDot', 'Record Dot', `${SHARED}/standaloneIcons.tsx`, () => <RecordDotIcon />),
  entry('Interface', 'systemHealth', 'System Health', `${SHARED}/standaloneIcons.tsx`, () => <SystemHealthIcon />),
  entry('Interface', 'trackLoading', 'Track Loading', `${SHARED}/standaloneIcons.tsx`, () => <TrackLoadingIcon />),
  entry('Interface', 'reviewNotes', 'Review Notes (development only)', `${SHARED}/standaloneIcons.tsx`, () => <ReviewNotesIcon />),
  entry('Interface', 'screenshot', 'Screenshot (development only)', `${SHARED}/standaloneIcons.tsx`, () => <ScreenshotIcon />),
  ...textSymbols.map(textSymbol),
  ...NAV.map(([kind, name, asset, svg]) => entry('Navigation', kind, name, asset ? `src/assets/navigation/${asset}.svg` : 'src/components/vyzualz/navMedallionIcons.tsx',
    () => <NavMedallionIcon kind={kind} size={27} />, svg)),
  file('Navigation', 'navPerformanceActive', 'Performance Manager (Active)', 'src/assets/navigation/performance-manager-active.svg', navPerformanceActive),
  ...(Object.keys(MEDIA_TYPE_LETTERS) as MediaTypeCode[]).map(code => entry('Media Type', code, MEDIA_NAMES[code], `${SHARED}/mediaTypeGlyphs.ts`, () => <MediaTypeIcon code={code} size={32} />)),
  file('Media Type', 'transparent-background', 'Transparent Background', 'src/assets/media/transparent-background.svg', transparentMark),
  ...folderEntries('Scene Trait', 'src/assets/preset-trait-icons', traitFiles, { '3dworld': '3D World', shader: 'Shader', '3dmodel': 'Custom 3D Model', text: 'Custom Text', custommedia: 'Custom Media', lyricreactive: 'Lyric Reactive' }),
  ...folderEntries('Scene Engine', 'src/assets/preset-engine-icons', engineFiles, { icon_Cinema20: 'Cinema', icon_canvas: 'Canvas', icon_headliner: 'Headliner', icon_pixgrid: 'PixGrid', icon_sounddrawing: 'Sound Drawing' }),
  entry('Control', 'toggle-on', 'Toggle On', 'src/components/vyzualz/react/controls/IconMorphToggle.tsx', () => <ToggleGlyph checked />),
  entry('Control', 'toggle-off', 'Toggle Off', 'src/components/vyzualz/react/controls/IconMorphToggle.tsx', () => <ToggleGlyph checked={false} />),
  ...stepperEntries(controlsCss),
  ...folderEntries('Control', `${SHARED}/css`, cssGlyphFiles, {}),
  ...(['idle', 'ok', 'degraded', 'healing', 'failed'] as const).map(state => entry('Status', `health-${state}`, `Health ${title(state === 'ok' ? 'operational' : state)}`, 'src/components/vyzualz/layout/HealthReadout.tsx', () => <HealthStatusIcon state={state} />)),
]

/** Every icon the app displays, by set then name. Folders and the AppIcon list are read from their source, so a new one appears here by itself. */
export const ICON_CATALOG: readonly IconEntry[] = [...entries].sort((a, b) => ICON_SETS.indexOf(a.set) - ICON_SETS.indexOf(b.set) || a.name.localeCompare(b.name, undefined, { numeric: true }))
