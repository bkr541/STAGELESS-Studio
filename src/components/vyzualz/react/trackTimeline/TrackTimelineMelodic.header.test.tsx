// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { TrackTimelineMelodic } from './TrackTimelineMelodic'

vi.mock('../../../../context/AudioEngineContext', () => ({ useSharedAudio: () => ({ currentTrackId: null, source: 'file', getCurrentTime: () => 0 }) }))

beforeAll(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true) })
afterAll(() => { vi.unstubAllGlobals() })

describe('Melodic intelligence header', () => {
  it('keeps its controls in the header while closed, and only the title opens the group', async () => {
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    await act(async () => root.render(<TrackTimelineMelodic viewport={{ startSec: 0, endSec: 80 }} onSeek={vi.fn()} />))

    const header = container.querySelector('.ttv-group-header--controls')!
    const title = header.querySelector<HTMLButtonElement>('.ttv-group-toggle')!
    expect(title.getAttribute('aria-expanded')).toBe('false')

    const retry = header.querySelector('button[aria-label="Retry note analysis"]')!
    expect(retry.textContent).toBe('')
    for (const name of ['Layer', 'View']) expect(header.querySelector(`.drm-dropdown__trigger[aria-label="${name}"]`)).not.toBeNull()
    expect(container.textContent).not.toContain('Experimental local estimates')

    await act(async () => { header.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click() })
    expect(title.getAttribute('aria-expanded')).toBe('false')

    await act(async () => { title.click() })
    expect(title.getAttribute('aria-expanded')).toBe('true')
    expect(container.textContent).toContain('Experimental local estimates')
    await act(async () => root.unmount())
  })
})
