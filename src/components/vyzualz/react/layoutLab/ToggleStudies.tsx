import { useId, useState } from 'react'
import styles from './toggleStudies.css?inline'

const DESIGNS = [
  { id: 'segmented', name: 'I / O segmented', detail: 'A sliding selection well with a gentle settle.' },
  { id: 'thin', name: 'Thin-track switch', detail: 'A floating thumb travels over a fine recessed rail.' },
  { id: 'enterprise', name: 'Compact enterprise', detail: 'A clean capsule with a bright inset thumb.' },
  { id: 'power', name: 'Power indicator', detail: 'An illuminated power ring draws around the stem.' },
  { id: 'notch', name: 'Notched slider', detail: 'A small square carriage with a machined inset.' },
  { id: 'rocker', name: 'Split rocker', detail: 'Two recessed halves trade depth and illumination.' },
  { id: 'check', name: 'Check-thumb switch', detail: 'A sliding thumb reveals an engraved check.' },
  { id: 'dot', name: 'Dash / dot', detail: 'An outlined dash contracts into a glowing point.' },
  { id: 'rail', name: 'Traveling indicator', detail: 'A luminous segment glides through a narrow slot.' },
  { id: 'iris', name: 'Iris switch', detail: 'A segmented ring rotates as its center opens.' },
  { id: 'gate', name: 'Sliding gate', detail: 'Two shutters part to reveal a central light.' },
  { id: 'magnet', name: 'Magnetic capsule', detail: 'A softly sprung carriage docks at either end.' },
  { id: 'iris-thumb', name: 'Iris-thumb capsule', detail: 'An iris turns and opens inside a traveling enterprise thumb.' },
  { id: 'iris-center', name: 'Center-iris capsule', detail: 'A fixed aperture opens as the compact capsule fills cyan.' },
  { id: 'iris-twin', name: 'Twin-iris capsule', detail: 'Two end apertures trade focus inside one compact pill.' },
  { id: 'iris-split', name: 'Split-iris capsule', detail: 'Rounded shutters slide apart to expose a rotating iris.' },
] as const

type DesignId = (typeof DESIGNS)[number]['id']

function IrisMark({ secondary = false }: { secondary?: boolean }) {
  return <svg className={`ll-toggle-iris${secondary ? ' ll-toggle-iris--secondary' : ''}`} viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" /><circle className="ll-toggle-pupil" cx="10" cy="10" r="3" /></svg>
}

/** Controlled boolean API mirrors the reusable production toggle. */
export function CompactToggleStudy({ variant, checked, onCheckedChange, disabled = false, labelledBy }: {
  variant: DesignId
  checked: boolean
  onCheckedChange: (value: boolean) => void
  disabled?: boolean
  labelledBy: string
}) {
  return <button type="button" role="switch" aria-checked={checked} aria-labelledby={labelledBy}
    disabled={disabled} className={`ll-toggle-control ll-toggle-control--${variant}`}
    data-toggle-design={variant} onClick={() => onCheckedChange(!checked)}>
    <span className="ll-toggle-face" aria-hidden="true">
      <span className="ll-toggle-track" />
      <span className="ll-toggle-thumb"><svg viewBox="0 0 12 12"><path d="m3 6 2 2 4-4" /></svg></span>
      <span className="ll-toggle-zero">O</span><span className="ll-toggle-one">I</span>
      <svg className="ll-toggle-power" viewBox="0 0 20 20"><path className="ll-toggle-power-ring" d="M5.5 4.5a7 7 0 1 0 9 0" /><path d="M10 2v7" /></svg>
      <IrisMark />
      {variant === 'iris-twin' && <IrisMark secondary />}
      <span className="ll-toggle-shutter ll-toggle-shutter--left" /><span className="ll-toggle-shutter ll-toggle-shutter--right" />
    </span>
  </button>
}

/** Compact switch studies; every state is local to this tab. */
export function ToggleStudies() {
  const scope = useId()
  const [values, setValues] = useState(() => DESIGNS.map((_, index) => index % 2 === 0))
  const [disabled, setDisabled] = useState(false)
  return <div className="ll-toggle-studies" aria-label="Compact toggle studies">
    <style>{styles}</style>
    <header className="ll-toggle-heading">
      <div><h2>Compact toggles</h2><p>{DESIGNS.length} working switches · 34 × 26px targets · animated on and off</p></div>
      <div className="ll-toggle-toolbar" role="group" aria-label="Toggle comparison controls">
        <button type="button" disabled={disabled} onClick={() => setValues(DESIGNS.map(() => true))}>All on</button>
        <button type="button" disabled={disabled} onClick={() => setValues(DESIGNS.map(() => false))}>All off</button>
        <button type="button" aria-pressed={disabled} onClick={() => setDisabled(value => !value)}>{disabled ? 'Enable controls' : 'Disable controls'}</button>
      </div>
    </header>
    <div className="ll-toggle-grid">
      {DESIGNS.map((design, index) => <section className="ll-toggle-study" key={design.id} aria-labelledby={`${scope}-${design.id}`}>
        <div className="ll-toggle-study-row">
          <span className="ll-toggle-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <span className="ll-toggle-name" id={`${scope}-${design.id}`}>{design.name}</span>
          <CompactToggleStudy variant={design.id} checked={values[index]} disabled={disabled} labelledBy={`${scope}-${design.id}`}
            onCheckedChange={value => setValues(current => current.map((old, i) => i === index ? value : old))} />
        </div>
        <div className="ll-toggle-study-detail"><p>{design.detail}</p><span className="ll-toggle-state" data-on={values[index]}>{values[index] ? 'On' : 'Off'}</span></div>
      </section>)}
    </div>
    <p className="ll-toggle-note">Tab to a switch, then press Space or Enter. Selection is local. Reduced-motion preferences are respected.</p>
  </div>
}
