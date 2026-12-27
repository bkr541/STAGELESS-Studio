// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ComponentProps } from 'react'
import { TrackTimelineMotifs } from './TrackTimelineMotifs'

type Props = ComponentProps<typeof TrackTimelineMotifs>

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('Track Timeline selection summary', () => {
  it('keeps the Hot cues lane when a track has no cue points, without calling it unavailable', async () => {
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    await act(async () => root.render(<TrackTimelineMotifs
      input={null}
      result={null}
      state={{ status: 'unavailable', progress: 0, stage: '' } as unknown as Props['state']}
      engine={{ seek: vi.fn() } as unknown as Props['engine']}
      model={{ durationSec: 80, waveform: [], meta: {} } as unknown as Props['model']}
      viewport={{ startSec: 0, endSec: 80 }}
    />))

    const lane = container.querySelector('canvas[aria-label^="Hot cues timeline"]')!
    expect(lane.parentElement!.querySelector('.ttv-row-label')!.textContent).toBe('Hot cues')
    await act(async () => root.unmount())
  })

  it('reports the selected item and its time range for the status bar', async () => {
    const onSelectionChange = vi.fn()
    const seek = vi.fn()
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    await act(async () => root.render(<TrackTimelineMotifs
      input={null}
      result={null}
      state={{ status: 'unavailable', progress: 0, stage: '' } as unknown as Props['state']}
      engine={{ seek } as unknown as Props['engine']}
      model={{ durationSec: 80, waveform: [], meta: {} } as unknown as Props['model']}
      viewport={{ startSec: 0, endSec: 80 }}
      nativeSections={[{ id: 'a', label: 'Intro 1', type: 'intro', startSec: 0, endSec: 40, confidence: 0.9 }] as unknown as Props['nativeSections']}
      onSelectionChange={onSelectionChange}
    />))

    const lane = container.querySelector<HTMLCanvasElement>('canvas[aria-label^="STAGELESS timeline"]')!
    await act(async () => { lane.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })

    expect(onSelectionChange).toHaveBeenLastCalledWith('Intro 1 · 00:00.000 — 00:40.000')
    expect(seek).toHaveBeenCalledWith(0)
    await act(async () => root.unmount())
  })

  it('shows one loading spinner over Motif Intelligence while analyzing, and calls nothing in it unavailable', async () => {
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    const render = (status: string) => act(async () => root.render(<TrackTimelineMotifs
      input={null}
      result={null}
      state={{ status, progress: .4, stage: 'Spectral features' } as unknown as Props['state']}
      engine={{ seek: vi.fn() } as unknown as Props['engine']}
      model={{ durationSec: 80, waveform: [], meta: {} } as unknown as Props['model']}
      viewport={{ startSec: 0, endSec: 80 }}
    />))
    const group = () => container.querySelector('.ttv-motif-group')!

    await render('pending')
    expect(container.querySelectorAll('.ttv-motif-loading')).toHaveLength(1)
    expect(group().textContent).not.toMatch(/unavailable/i)
    expect(container.querySelector('.ttv-arrangement-group')!.textContent).not.toMatch(/unavailable/i)

    await render('failed')
    expect(container.querySelector('.ttv-motif-loading')).toBeNull()
    expect(group().textContent).toMatch(/unavailable/i)
    await act(async () => root.unmount())
  })
})
