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
