import { useEffect, useId, useRef, useState } from 'react'
import { HEALTH_LABELS, HEALTH_SYSTEMS, useHealthStore, type HealthState, type HealthSystem, type SystemHealth } from '../../../stores/healthStore'
import { InfoPopover } from '../../shared/InfoPopover'
import { AppIcon, type AppIconKind } from '../../shared/icons/AppIcon'
import './HeaderReadout.css'
import { LINE_GLYPH_WIDTH } from '../../shared/icons/lineGlyphs'

/** The header shows each system as an icon only; the full name is in the chip's tooltip and the readout's accessible name. */
const SYSTEM_ICON: Readonly<Record<HealthSystem, AppIconKind>> = { cast: 'cast', audio: 'volume', graphics: 'monitor' }
const SYSTEM_TEXT: Readonly<Record<HealthSystem, string>> = { cast: 'Output Cast', audio: 'Audio Engine', graphics: 'Graphics Engine' }
const STATE_TEXT: Readonly<Record<HealthState, string>> = {
  idle: 'Idle', ok: 'Operational', degraded: 'Degraded', healing: 'Recovering', failed: 'Failed',
}
const STATE_DETAIL: Readonly<Record<HealthState, string>> = {
  idle: 'System is not in use.', ok: 'No issue reported.', degraded: 'Operating at reduced quality.',
  healing: 'Automatic recovery is underway.', failed: 'Automatic recovery was unsuccessful. Attention is required.',
}

function healthDetail(system: HealthSystem, health: SystemHealth): string {
  return health.detail ?? (system === 'cast' && health.state === 'idle' ? 'No active casting session.' : STATE_DETAIL[health.state])
}

/** The popover's rows keep distinct silhouettes, so the state is readable even when its color cannot be distinguished. */
export function HealthStatusIcon({ state }: { state: HealthState }) {
  return <svg className="vz-health-status-icon" data-health={state} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={LINE_GLYPH_WIDTH} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {state === 'degraded' ? <path d="M28.5 11Q32 5 35.5 11L57 48Q60 55 52 55H12Q4 55 7 48ZM32 23V37M30.4 46a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0Z" />
      : state === 'healing' ? <path d="M52 24C48.5 15.5 41 10 32 10C22 10 13.8 17 11.5 26M53 10V24H39M12 40C15.5 48.5 23 54 32 54C42 54 50.2 47 52.5 38M11 54V40H25" />
      : <><circle cx="32" cy="32" r="25" />{state === 'idle' ? <path d="M20 32h24" /> : state === 'ok' ? <path d="M19 33L28 42L45 24" /> : <path d="M23 23L41 41M41 23L23 41" />}</>}
  </svg>
}

/** Live, read-only diagnostics; opening the popover never changes the recovery state. */
export function HealthReadout() {
  const systems = useHealthStore(state => state.systems)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = `vz-health-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const summary = HEALTH_SYSTEMS.map(system => `${HEALTH_LABELS[system]}: ${STATE_TEXT[systems[system].state]}. ${healthDetail(system, systems[system])}`).join(' · ')

  useEffect(() => {
    if (!open) return
    const owner = trigger.current?.ownerDocument
    const win = owner?.defaultView
    if (!owner || !win) return
    const frame = win.requestAnimationFrame(() => owner.getElementById(id)?.querySelector<HTMLButtonElement>('button')?.focus())
    return () => win.cancelAnimationFrame(frame)
  }, [id, open])

  return <>
    <button type="button" ref={trigger} className="vz-header-readout vz-health-trigger" data-health-readout
      aria-label={`System health. ${summary}`} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => setOpen(value => !value)}>
      <span className="vz-header-readout-label">HEALTH</span>
      <span className="vz-header-readout-values vz-health-chips">
        {HEALTH_SYSTEMS.map(system => {
          const health = systems[system]
          return <span key={system} className="vz-health-chip" data-health={health.state} data-health-system={system}
            title={`${SYSTEM_TEXT[system]}: ${STATE_TEXT[health.state]}. ${healthDetail(system, health)}`}>
            <i className="vz-header-readout-led vz-health-dot" data-health={health.state} aria-hidden="true" />
            <AppIcon kind={SYSTEM_ICON[system]} size={12} viewBox="2 2 28 28" className="vz-health-system-icon" />
          </span>
        })}
      </span>
    </button>
    <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{summary}</span>
    <InfoPopover id={id} open={open} anchorRef={trigger} title="System Health" closeLabel="Close system health"
      placement="below" align="end" width={320} offset={8} className="vz-health-popover" showBackdrop={false}
      onOpenChange={setOpen}
      headerIcon={<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 8h3l2-5 3.3 10 2-5H15" /></svg>}
      footer={<><span>Automatic system recovery</span><span className="vz-health-recovery-enabled">Enabled</span></>}>
      <div className="vz-health-diagnostics">
        {HEALTH_SYSTEMS.map(system => {
          const health = systems[system]
          return <div key={system} className="vz-health-diagnostic" data-health={health.state} data-health-diagnostic={system}>
            <HealthStatusIcon state={health.state} />
            <div className="vz-health-diagnostic-copy">
              <div className="vz-health-diagnostic-heading"><strong>{SYSTEM_TEXT[system]}</strong><span className="vz-health-state-text">{STATE_TEXT[health.state]}</span></div>
              <p>{healthDetail(system, health)}</p>
              {health.since > 0 && <time dateTime={new Date(health.since).toISOString()}>Since {new Date(health.since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>}
            </div>
          </div>
        })}
      </div>
    </InfoPopover>
  </>
}
