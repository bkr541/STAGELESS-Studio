/** @vitest-environment jsdom */
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCinema2AutoPerformanceUserDefault, setCinema2AutoPerformanceUserDefault } from '../cinema2/parameters/Cinema2AutoPerformanceDefault'
import { useVisualStore } from '../../../stores/visualStore'
import { SettingsModal } from './SettingsModal'

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  localStorage.clear()
  useVisualStore.setState({ autoPerformanceDefault: false, arrangementChoreographyEnabled: false })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  setCinema2AutoPerformanceUserDefault(null)
})

async function openSystemSettings() {
  await act(async () => { root.render(<SettingsModal onClose={vi.fn()} />) })
  const tab = [...document.querySelectorAll('button, [role="tab"]')].find(element => element.textContent === 'System Settings') as HTMLElement
  await act(async () => { tab.click() })
}

function groupNamed(label: string) {
  return [...document.querySelectorAll('.drc-group')].find(element => element.querySelector('.drc-header')?.textContent?.trim() === label) as HTMLElement | undefined
}

function toggleFor(group: HTMLElement, label: string) {
  const line = [...group.querySelectorAll('.rv-ctrl-toggle-line')].find(element => element.querySelector('.rv-ctrl-label')?.textContent === label)
  return line?.querySelector('button') as HTMLButtonElement
}

describe('System Settings > Performance', () => {
  it('offers the arrangement enhancement as a separate off-by-default live setting', async () => {
    await openSystemSettings()
    const toggle = toggleFor(groupNamed('Performance')!, 'Arrangement Choreography')
    expect(toggle).toBeTruthy()
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    await act(async () => { toggle.click() })
    expect(useVisualStore.getState().arrangementChoreographyEnabled).toBe(true)
    expect(useVisualStore.getState().autoPerformanceDefault).toBe(false)
    await act(async () => { toggle.click() })
    expect(useVisualStore.getState().arrangementChoreographyEnabled).toBe(false)
  })
  it('shows a default row whose toggle sets the Cinema 2.0 Auto Performance default', async () => {
    await openSystemSettings()
    const group = groupNamed('Performance')
    expect(group).toBeTruthy()
    expect(group!.textContent).toContain('Default: Off')
    expect(getCinema2AutoPerformanceUserDefault()).toBe(false)

    const toggle = toggleFor(group!, 'Auto Performance Default')
    expect(toggle).toBeTruthy()
    await act(async () => { toggle.click() })
    expect(useVisualStore.getState().autoPerformanceDefault).toBe(true)
    expect(getCinema2AutoPerformanceUserDefault()).toBe(true)
    expect(group!.textContent).toContain('Default: On')
  })
})

describe('System Settings layout', () => {
  it('groups settings by area, with no theme chooser or Media Sync group', async () => {
    await openSystemSettings()
    const headers = [...document.querySelectorAll('.vsm-system-settings > .drc-group > .drc-header')].map(header => header.textContent?.trim())
    expect(headers).toEqual(['Rendering', 'Performance', 'Transitions', 'Reset & Diagnostics', 'Keyboard Shortcuts'])
    expect(document.querySelector('[role="radiogroup"][aria-label="Application theme"]')).toBeNull()
    expect(document.body.textContent).not.toContain('Media Sync')
  })
  it('keeps the theme chooser in a Theme group on the Appearance tab, directly under Account', async () => {
    await act(async () => { root.render(<SettingsModal onClose={vi.fn()} />) })
    const tabs = [...document.querySelectorAll('[role="tab"]')] as HTMLElement[]
    expect(tabs.slice(0, 2).map(tab => tab.textContent)).toEqual(['Account', 'Appearance'])
    await act(async () => { tabs[1].click() })
    expect(groupNamed('Theme')!.querySelector('[role="radiogroup"][aria-label="Application theme"]')).toBeTruthy()
    const colors = groupNamed('Track Section Colors')!
    expect(colors.querySelector<HTMLInputElement>('input[aria-label="Drop section name"]')!.value).toBe('Drop')
    expect(colors.querySelector('button[aria-label="Drop color"]')!.getAttribute('data-color')).toBe('#c0314a')
    expect(colors.textContent).not.toMatch(/#[0-9a-f]{6}/i)
    expect(colors.querySelector('button[aria-label="Add section name"]')).toBeTruthy()
  })
  it('makes every action an icon-only button on the right of its row, named by the row label', async () => {
    await openSystemSettings()
    const actions = [...groupNamed('Reset & Diagnostics')!.querySelectorAll('.rv-ctrl-toggle-line')]
    expect(actions.map(line => line.querySelector('.rv-ctrl-label')?.textContent)).toEqual(['Reset Effects', 'Reset Modulation', 'Copy Diagnostics'])
    for (const line of actions) {
      const button = line.lastElementChild as HTMLButtonElement
      expect(button.classList.contains('dv-icon-chip--icon-only')).toBe(true)
      expect(button.textContent).toBe('')
      expect(document.getElementById(button.getAttribute('aria-labelledby')!)?.textContent).toBe(line.querySelector('.rv-ctrl-label')?.textContent)
    }
  })
})
