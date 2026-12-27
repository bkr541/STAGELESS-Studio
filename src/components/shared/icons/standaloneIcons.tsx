import { LINE_GLYPH_WIDTH } from './lineGlyphs'

/** Small icons that are not AppIcon glyphs, kept here so the app and the Admin icon catalog draw the same artwork. */
const readout = { viewBox: '0 0 64 64', fill: 'none', stroke: 'currentColor', strokeWidth: LINE_GLYPH_WIDTH, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

/** Header Render readout popover. */
export function RenderReadoutIcon() {
  return <svg {...readout}><path d="M9 51V39M24 51V23M40 51V31M55 51V11" /></svg>
}

/** Header Quality & CPU readout popover. */
export function QualityReadoutIcon() {
  return <svg {...readout}><rect x="16" y="16" width="32" height="32" rx="5" /><path d="M26 6v10M38 6v10M26 48v10M38 48v10M6 26h10M6 38h10M48 26h10M48 38h10" /></svg>
}

/** The Record button's dot. */
export function RecordDotIcon() {
  return (
    <svg className="app-icon" width={16} height={16} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx={8} cy={8} r={6} fill="currentColor" stroke="none" />
    </svg>
  )
}

/** The System Health popover's header pulse. */
export function SystemHealthIcon() {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 8h3l2-5 3.3 10 2-5H15" /></svg>
}

/** The bars shown while the Track Manager loads tracks; lyricManager.css animates them. */
export function TrackLoadingIcon() {
  return (
    <svg className="lmv-track-loading-wave" width="28" height="18" viewBox="0 0 28 18" aria-hidden="true">
      <rect x="0" y="5" width="3" height="8" rx="1.5" />
      <rect x="6" y="2" width="3" height="14" rx="1.5" />
      <rect x="12" y="0" width="3" height="18" rx="1.5" />
      <rect x="18" y="3" width="3" height="12" rx="1.5" />
      <rect x="24" y="5" width="3" height="8" rx="1.5" />
    </svg>
  )
}

/** Review notes' screenshot button (development only). */
export function ScreenshotIcon() {
  return <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.2" /></svg>
}

/** Review notes' sidebar button (development only). */
export function ReviewNotesIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" /><path d="M13.5 8.5l3 3" /></svg>
}
