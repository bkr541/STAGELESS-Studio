/** Small icons that are not AppIcon glyphs, kept here so the app and the Admin icon catalog draw the same artwork. */
const readout = { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

/** Header Render readout popover. */
export function RenderReadoutIcon() {
  return <svg {...readout}><path d="M1.5 12.5V9.5M5.5 12.5V5.5M9.5 12.5V7.5M13.5 12.5V2.5" /></svg>
}

/** Header Quality & CPU readout popover. */
export function QualityReadoutIcon() {
  return <svg {...readout}><rect x="4" y="4" width="8" height="8" rx="1" /><path d="M6.5 1.5v2.5M9.5 1.5v2.5M6.5 12v2.5M9.5 12v2.5M1.5 6.5H4M1.5 9.5H4M12 6.5h2.5M12 9.5h2.5" /></svg>
}

/** The Record button's dot. */
export function RecordDotIcon() {
  return (
    <svg className="app-icon" width={16} height={16} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx={8} cy={8} r={6} fill="currentColor" stroke="none" />
    </svg>
  )
}
