// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { LiveInputDock } from './LiveInputDock'

describe('LiveInputDock', () => {
  it('keeps the Audio Source button in the left card in the compact dock, and on the right otherwise', () => {
    const host = document.createElement('div'); document.body.append(host)
    const root = createRoot(host)
    const render = (sourceOnLeft: boolean) => act(() => root.render(
      <LiveInputDock active deviceLabel="System Default" analyser={null} fftSize={2048} onToggleCapture={() => {}}
        sourceControl={<button type="button" aria-label="Audio Source" />} sourceOnLeft={sourceOnLeft} />,
    ))
    const cards = () => [...host.querySelectorAll('.vz-dock-region > .vz-dock-card')]
    const holds = (card: Element) => ({ source: Boolean(card.querySelector('[aria-label="Audio Source"]')), status: Boolean(card.querySelector('[role="status"]')) })

    render(true)
    expect(holds(cards()[0]!)).toEqual({ source: true, status: false })
    expect(holds(cards()[2]!)).toEqual({ source: false, status: true })

    render(false)
    expect(holds(cards()[0]!)).toEqual({ source: false, status: true })
    expect(holds(cards()[2]!)).toEqual({ source: true, status: false })
    act(() => root.unmount()); host.remove()
  })
})
