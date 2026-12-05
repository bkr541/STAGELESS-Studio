// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { MobileCastPanel } from './MobileCastButton'
import { MOBILE_FULLSCREEN_CONTROLS_MS, MobileFullscreenControls } from './MobileFullscreenControls'
import { useMobileFullscreen } from './useMobileFullscreen'

vi.mock('./MobilePadsPage', () => ({ MobilePadsPage: () => <button type="button">pad</button> }))

let sideways = false
const listeners = new Set<() => void>()
const turn = async (next: boolean) => { sideways = next; await act(async () => listeners.forEach(listener => listener())) }

let container: HTMLElement
let root: ReturnType<typeof createRoot>
const click = async (name: string) => act(async () => container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!.click())

beforeEach(() => {
  sideways = false
  listeners.clear()
  window.matchMedia = (() => ({
    get matches() { return sideways },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as never
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
})

describe('full screen', () => {
  let api: ReturnType<typeof useMobileFullscreen>
  function Probe({ hasScene }: { hasScene: boolean }) { api = useMobileFullscreen(hasScene); return null }
  const mount = (hasScene = true) => act(async () => root.render(<Probe hasScene={hasScene} />))

  it('follows the phone being turned sideways, and stays off after Exit until it has been upright again', async () => {
    await mount()
    expect(api.fullscreen).toBe(false)
    await turn(true)
    expect(api.fullscreen).toBe(true)
    await act(async () => api.exit())
    expect(api.fullscreen).toBe(false)
    await turn(false)
    await turn(true)
    expect(api.fullscreen).toBe(true)
  })

  it('can be asked for while upright', async () => {
    await mount()
    await act(async () => api.enter())
    expect(api.fullscreen).toBe(true)
    await act(async () => api.exit())
    expect(api.fullscreen).toBe(false)
  })

  it('needs a scene to show', async () => {
    await mount(false)
    await turn(true)
    expect(api.fullscreen).toBe(false)
  })
})

describe('full-screen controls', () => {
  it('appear on a tap and hide themselves again', async () => {
    vi.useFakeTimers()
    await act(async () => root.render(<MobileFullscreenControls onExit={() => {}} />))
    const panel = () => container.querySelector('.mobile-fullscreen-panel')!
    expect(panel().getAttribute('aria-hidden')).toBe('true')
    await click('Show controls')
    expect(panel().getAttribute('aria-hidden')).toBe('false')
    await act(async () => { vi.advanceTimersByTime(MOBILE_FULLSCREEN_CONTROLS_MS + 1) })
    expect(panel().getAttribute('aria-hidden')).toBe('true')
  })
})

describe('Cast panel', () => {
  const panel = (props: { userAgent: string; hasScene?: boolean; onFullscreen?: () => void }) =>
    act(async () => root.render(<MobileCastPanel onFullscreen={props.onFullscreen ?? (() => {})} hasScene={props.hasScene ?? true} userAgent={props.userAgent} />))

  it('guides an iPhone to Screen Mirroring and offers full screen', async () => {
    const onFullscreen = vi.fn()
    await panel({ userAgent: 'iPhone', onFullscreen })
    expect(container.textContent).toContain('Tap the Screen Mirroring button')
    await click('Full screen')
    expect(onFullscreen).toHaveBeenCalled()
  })

  it('uses Android\'s wording, and cannot go full screen without a scene', async () => {
    await panel({ userAgent: 'Android', hasScene: false })
    expect(container.textContent).toContain('Smart View')
    expect(container.querySelector<HTMLButtonElement>('button[aria-label="Full screen"]')!.disabled).toBe(true)
  })
})
