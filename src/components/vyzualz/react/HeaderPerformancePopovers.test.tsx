// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HEADER_HISTORY_WINDOW_MS, getHeaderPerformanceHistory, recordHeaderCpu, recordHeaderRender, resetHeaderPerformanceHistory, summarizeHeaderHistory } from '../../../stores/headerPerformanceHistory'
import { resetPerformancePressureForTests, setPerformancePressure } from '../../../lib/performancePressure'
import { sparklinePath } from '../layout/HeaderSparkline'
import { ReactHeaderStatusCluster } from './ReactHeaderStatusCluster'

let cpuState: unknown = { status: 'ready', usage: { percent: 12.4, rawPercent: 124, processCount: 6, cores: 10, timestamp: 1 } }
vi.mock('../../../native/useAppCpuUsage', () => ({ useAppCpuUsage: () => cpuState }))

describe('header performance history (30 seconds)', () => {
  beforeEach(() => resetHeaderPerformanceHistory())
  it('keeps only the last 30 seconds and drops readings that arrive too close together', () => {
    recordHeaderRender(60, 16.6, 1000)
    recordHeaderRender(59, 16.9, 1100) // under 200 ms later: dropped
    recordHeaderRender(58, 17.2, 1300)
    expect(getHeaderPerformanceHistory().fps.map(p => p.v)).toEqual([60, 58])
    recordHeaderRender(30, 33, 1300 + HEADER_HISTORY_WINDOW_MS + 1)
    expect(getHeaderPerformanceHistory().fps.map(p => p.v)).toEqual([30])
    expect(getHeaderPerformanceHistory().frameMs.map(p => p.v)).toEqual([33])
  })
  it('ignores unmeasured and non-finite readings, and keeps CPU in its own series', () => {
    recordHeaderRender(null, null, 1000); recordHeaderRender(NaN, Infinity, 1500)
    expect(getHeaderPerformanceHistory().fps).toHaveLength(0)
    recordHeaderCpu(12, 1000)
    expect(getHeaderPerformanceHistory().cpu.map(p => p.v)).toEqual([12]); expect(getHeaderPerformanceHistory().fps).toHaveLength(0)
  })
  it('summarises the readings still in the window', () => {
    expect(summarizeHeaderHistory([], 1000)).toBeNull()
    recordHeaderRender(60, null, 1000); recordHeaderRender(30, null, 2000); recordHeaderRender(45, null, 3000)
    expect(summarizeHeaderHistory(getHeaderPerformanceHistory().fps, 3000)).toEqual({ count: 3, average: 45, min: 30, max: 60 })
    expect(summarizeHeaderHistory(getHeaderPerformanceHistory().fps, 1000 + HEADER_HISTORY_WINDOW_MS + 500)?.count).toBe(2)
  })
})

describe('sparkline path', () => {
  const pts = (...t: number[]) => t.map(time => ({ t: time, v: 50 }))
  it('puts the newest reading at the right edge and breaks the line across a long pause', () => {
    const now = 100_000, start = now - HEADER_HISTORY_WINDOW_MS
    const { line } = sparklinePath(pts(start, now), now, 0, 100, 40_000)
    expect(line.startsWith('M0.0 ')).toBe(true); expect(line).toContain('L300.0 ')
    expect((sparklinePath(pts(start + 1000, start + 2000, now - 1000, now), now, 0, 100, 2500).line.match(/M/g) ?? []).length).toBe(2)
    expect(sparklinePath(pts(start - 5000), now, 0, 100, 2500).line).toBe('')
  })
  it('keeps values inside the chart even when they exceed the range', () => {
    const { line } = sparklinePath([{ t: 99_000, v: 500 }, { t: 100_000, v: -50 }], 100_000, 0, 100, 2500)
    const ys = [...line.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(m => Number(m[1]))
    expect(ys.every(y => y >= 0 && y <= 44)).toBe(true)
  })
})

describe('RENDER / FPS and QUALITY / CPU popovers', () => {
  let container: HTMLDivElement, root: ReturnType<typeof createRoot>
  beforeEach(() => {
    resetHeaderPerformanceHistory(); resetPerformancePressureForTests()
    cpuState = { status: 'ready', usage: { percent: 12.4, rawPercent: 124, processCount: 6, cores: 10, timestamp: 1 } }
    container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container)
  })
  afterEach(async () => { await act(async () => root.unmount()); container.remove(); resetPerformancePressureForTests() })
  const render = (fps = 40, qualityTier: 'low' | 'medium' | 'high' = 'medium') => act(async () => root.render(<ReactHeaderStatusCluster fps={fps} frameTimeMs={1000 / fps} qualityTier={qualityTier} />))
  const trigger = (name: string) => container.querySelector<HTMLButtonElement>(`[data-performance-readout="${name}"]`)!

  it('records the header readings while mounted, with the popovers closed', async () => {
    await render(40)
    expect(trigger('render').getAttribute('aria-expanded')).toBe('false')
    expect(getHeaderPerformanceHistory().fps.at(-1)?.v).toBe(40)
    expect(getHeaderPerformanceHistory().cpu.at(-1)?.v).toBeCloseTo(12.4)
    expect(document.querySelector('.vz-perf-popover')).toBeNull()
  })

  it('opens RENDER / FPS with the live numbers, a 30-second chart and the current band', async () => {
    await render(40)
    await act(async () => trigger('render').click())
    const body = document.querySelector('[data-perf-body="render"]')!
    expect(trigger('render').getAttribute('aria-expanded')).toBe('true')
    expect(body.textContent).toContain('FPS now'); expect(body.textContent).toContain('40'); expect(body.textContent).toContain('25.0')
    expect(body.querySelector('svg.vz-sparkline')?.getAttribute('role')).toBe('img')
    expect(body.querySelector('svg.vz-sparkline')?.getAttribute('aria-label')).toContain('last 30 seconds')
    expect(body.querySelector('.vz-perf-bands li[data-current] strong')?.textContent).toBe('Medium')
    expect(document.querySelector('.vz-perf-popover')?.textContent).toContain('Last 30 seconds')
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(trigger('render').getAttribute('aria-expanded')).toBe('false')
  })

  it('shows dashes while the frame rate is not measured yet', async () => {
    await render(0)
    await act(async () => trigger('render').click())
    expect(document.querySelector('[data-perf-body="render"] .vz-perf-bands li[data-current]')).toBeNull()
    expect(document.querySelector('[data-perf-body="render"] .vz-perf-stat dd')?.textContent).toBe('—')
  })

  it('opens QUALITY / CPU with the tier, what is shedding load, and CPU details', async () => {
    await render(40, 'medium')
    setPerformancePressure('cast', 2)
    await act(async () => trigger('quality').click())
    const body = document.querySelector('[data-perf-body="quality"]')!
    expect(body.querySelector('[data-tier]')?.textContent).toBe('Medium')
    expect(body.querySelector('[data-pressure="2"]')?.textContent).toBe('Severe')
    expect(body.querySelector('[data-source="cast"]')?.textContent).toContain('cast stream is falling behind')
    expect(body.textContent).toContain('12%'); expect(body.textContent).toContain('1.2'); expect(body.textContent).toContain('of 10'); expect(body.textContent).toContain('6')
    expect(body.querySelector('svg.vz-sparkline')?.getAttribute('aria-label')).toContain('App CPU')
    await act(async () => setPerformancePressure('cast', 0))
    expect(body.querySelector('[data-pressure="0"]')?.textContent).toBe('None'); expect(body.querySelector('[data-source]')).toBeNull()
  })

  it('says CPU is desktop-only in a browser, and still shows the tier', async () => {
    cpuState = { status: 'unavailable' }
    await render(60, 'high')
    await act(async () => trigger('quality').click())
    const body = document.querySelector('[data-perf-body="quality"]')!
    expect(body.querySelector('[data-cpu-unavailable]')?.textContent).toContain('desktop app')
    expect(body.querySelector('svg.vz-sparkline')).toBeNull()
    expect(body.querySelector('[data-tier]')?.textContent).toBe('High')
    expect(getHeaderPerformanceHistory().cpu).toHaveLength(0)
  })
})
