/** @vitest-environment jsdom */
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useVisualStore } from '../../../stores/visualStore'
import { SettingsModal } from './SettingsModal'

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  localStorage.clear()
  useVisualStore.setState({ transitionsEnabled: false, transitionStyle: 'dissolve', textInputPauseEnabled: true, textTransitionsEnabled: true })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  document.body.innerHTML = ''
})

async function openGroup() {
  await act(async () => { root.render(<SettingsModal onClose={vi.fn()} />) })
  const tab = [...document.querySelectorAll('button, [role="tab"]')].find(element => element.textContent === 'System Settings') as HTMLElement
  await act(async () => { tab.click() })
  const group = [...document.querySelectorAll('.drc-group')].find(element => element.querySelector('.drc-header')?.textContent?.trim() === 'Transitions')
  expect(group).toBeTruthy()
  return group as HTMLElement
}

/** A ToggleRow's switch, found by its row label (the switch is labelled by it). */
function toggleFor(group: HTMLElement, label: string) {
  const line = [...group.querySelectorAll('.rv-ctrl-toggle-line')].find(element => element.querySelector('.rv-ctrl-label')?.textContent === label)
  return line?.querySelector('button') as HTMLButtonElement
}

describe('System Settings > Transitions', () => {
  it('has a "Transitions in React" toggle, off by default, with no style choice while it is off', async () => {
    const group = await openGroup()
    const toggle = toggleFor(group, 'Transitions in React')
    expect(toggle).toBeTruthy()
    expect(group.textContent).toContain('Transitions in React')
    expect(useVisualStore.getState().transitionsEnabled).toBe(false)
    expect(group.querySelector('[aria-label="Transition style"]')).toBeNull()
  })

  it('shows the style dropdown with five styles and Random once the toggle is on, and hides it again when it is turned off', async () => {
    const group = await openGroup()
    const toggle = toggleFor(group, 'Transitions in React')
    await act(async () => { toggle.click() })
    expect(useVisualStore.getState().transitionsEnabled).toBe(true)

    const trigger = group.querySelector('[aria-label="Transition style"]') as HTMLElement
    expect(trigger).toBeTruthy()
    expect(trigger.textContent).toContain('Dissolve')
    await act(async () => { trigger.click() })
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(9)
    for (const name of ['Dissolve', 'Flash', 'Dip to Black', 'Shockwave Portal', 'Spectrum Gate', 'Shard Break', 'Kaleidoscope Fold', 'Light Leak Burn', 'Random']) expect(document.body.textContent).toContain(name)

    const random = [...document.querySelectorAll('[role="option"]')].find(option => option.textContent?.includes('Random')) as HTMLElement
    await act(async () => { random.click() })
    expect(useVisualStore.getState().transitionStyle).toBe('random')
    expect((group.querySelector('[aria-label="Transition style"]') as HTMLElement).textContent).toContain('Random')

    await act(async () => { toggle.click() })
    expect(useVisualStore.getState().transitionsEnabled).toBe(false)
    expect(group.querySelector('[aria-label="Transition style"]')).toBeNull()
    expect(useVisualStore.getState().transitionStyle).toBe('random')   // the choice is remembered while Transitions is off
  })

  it('groups Pause Before Updating Text and Animate Text Changes with the transition toggle, both on by default and each switching its own setting', async () => {
    const group = await openGroup()
    const labels = [...group.querySelectorAll('.rv-ctrl-toggle-line .rv-ctrl-label')].map(label => label.textContent)
    expect(labels).toEqual(['Transitions in React', 'Pause Before Updating Text', 'Animate Text Changes'])
    for (const [label, key] of [['Pause Before Updating Text', 'textInputPauseEnabled'], ['Animate Text Changes', 'textTransitionsEnabled']] as const) {
      const toggle = toggleFor(group, label)
      expect(useVisualStore.getState()[key]).toBe(true)
      await act(async () => { toggle.click() })
      expect(useVisualStore.getState()[key]).toBe(false)
    }
    expect(useVisualStore.getState().transitionsEnabled).toBe(false)
  })
})
