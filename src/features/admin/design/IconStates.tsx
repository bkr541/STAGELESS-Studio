import type { CSSProperties } from 'react'
import { NavMedallionIcon, type NavMedallionKind } from '../../../components/vyzualz/navMedallionIcons'
import type { IconEntry } from './iconCatalog'
import usage from './iconUsage.generated.json'

/** How an icon looks in one state, as measured on the control that holds it. */
export interface IconState { name: string; color: string; accent?: string; opacity?: number; filter?: string; spin?: boolean; in: string; others?: number }

export const ICON_STATES = usage.states as Readonly<Record<string, readonly IconState[]>>

/** The open page's sidebar item can have its own drawing as well as its own colours. */
export const activeDrawing = (icon: IconEntry, state: IconState) => state.name === 'Active' && icon.id.startsWith('navigation/')

/** The custom properties a state's colours arrive in. */
export const stateInk = (state: IconState) => ({ color: state.color, '--adm-icon-ink': state.color, ...(state.accent ? { '--app-icon-accent': state.accent, '--llni-accent': state.accent } : {}) }) as CSSProperties

function note(state: IconState) {
  const others = state.others ? ` · ${state.others} more ${state.others === 1 ? 'colour' : 'colours'} on one-off buttons` : ''
  return `${state.name} · ${state.in}${others}`
}

/** The icon again in each other state it takes: hover, active, disabled and so on. */
export function IconStates({ icon }: { icon: IconEntry }) {
  const states = ICON_STATES[icon.id]
  if (!states) return null
  return (
    <span className="adm-icon-states">
      {states.map(state => (
        <span key={state.name} className="adm-icon-state" data-icon-state={state.name} title={note(state)}>
          <span className={`adm-icon-preview${state.spin ? ' adm-icon-preview--spin' : ''}`} aria-hidden="true"
            style={stateInk(state)}>
            <span className="adm-icon-state-art" style={{ opacity: state.opacity, filter: state.filter }}>
              {activeDrawing(icon, state) ? <NavMedallionIcon kind={icon.key as NavMedallionKind} size={27} active /> : icon.preview()}
            </span>
          </span>
          <small>{state.name}</small>
        </span>
      ))}
    </span>
  )
}
