/** @vitest-environment jsdom */
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TrackTimelineAnalysisDrawer } from './TrackTimelineAnalysisDrawer'

let root: Root
let host: HTMLDivElement

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" id="toggle" onClick={() => setOpen(value => !value)}>toggle</button>
      <TrackTimelineAnalysisDrawer id="analysis" open={open} onClose={() => setOpen(false)}><p>details</p></TrackTimelineAnalysisDrawer>
    </>
  )
}

beforeEach(async () => {
  vi.useFakeTimers()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => { root.render(<Harness />) })
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const drawer = () => document.getElementById('analysis')!
const toggle = () => act(async () => { document.getElementById('toggle')!.click() })

describe('Track Timeline Audio Intelligence drawer', () => {
  it('opens and closes from its button, keeping its content mounted', async () => {
    expect(drawer().hidden).toBe(true)
    const details = drawer().querySelector('p')
    await toggle()
    expect(drawer().hidden).toBe(false)
    await toggle()
    await act(async () => { vi.runAllTimers() })
    expect(drawer().hidden).toBe(true)
    expect(drawer().querySelector('p')).toBe(details)
  })

  it('closes on Escape without the key reaching the window, which would close the pop-up', async () => {
    const windowKey = vi.fn()
    window.addEventListener('keydown', windowKey)
    await toggle()
    await act(async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    await act(async () => { vi.runAllTimers() })
    expect(drawer().hidden).toBe(true)
    expect(windowKey).not.toHaveBeenCalled()
    window.removeEventListener('keydown', windowKey)
  })
})
