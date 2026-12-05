import { useEffect, useState, useSyncExternalStore } from 'react'
import { getPerformancePressure, getPerformancePressureSources, subscribePerformancePressure, type PerformancePressureLevel, type PerformancePressureSource } from '../../../lib/performancePressure'
import { useHeaderPerformanceHistory, summarizeHeaderHistory } from '../../../stores/headerPerformanceHistory'
import type { AppCpuUsage } from '../../../native/useAppCpuUsage'
import { qualityTierForFps, type ReactHeaderQualityTier } from '../react/ReactHeaderPerformanceStatus'
import { HeaderSparkline } from './HeaderSparkline'
import './HeaderReadout.css'

/** A clock that ticks while a popover is open, so its 30-second charts keep scrolling between readings. */
function useNow(intervalMs = 500): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="vz-perf-stat"><dt>{label}</dt><dd>{value}{note ? <em>{note}</em> : null}</dd></div>
}

const TIER_LABEL: Readonly<Record<ReactHeaderQualityTier, string>> = { low: 'Low', medium: 'Medium', high: 'High' }
const TIER_DETAIL: Readonly<Record<ReactHeaderQualityTier, string>> = {
  high: 'Full detail.', medium: 'Reduced detail.', low: 'Lowest detail.',
}
const BANDS = [
  { tier: 'high', range: '55 FPS and up' }, { tier: 'medium', range: '30 to 55 FPS' }, { tier: 'low', range: 'Under 30 FPS' },
] as const

/** RENDER / FPS: the live frame rate and frame time, how they have moved over the last 30 seconds, and what the bands mean. */
export function RenderPopoverBody({ fps, frameMs }: { fps: number | null; frameMs: number | null }) {
  const now = useNow()
  const history = useHeaderPerformanceHistory()
  const summary = summarizeHeaderHistory(history.fps, now)
  const top = Math.max(60, Math.ceil((summary?.max ?? 0) / 10) * 10)
  const band = fps == null ? null : qualityTierForFps(fps)
  const chartLabel = summary ? `Frame rate over the last 30 seconds: average ${Math.round(summary.average)}, lowest ${Math.round(summary.min)}, highest ${Math.round(summary.max)} frames per second.` : 'Frame rate over the last 30 seconds: no readings yet.'
  return <div className="vz-perf-body" data-perf-body="render">
    <dl className="vz-perf-stats">
      <Stat label="FPS now" value={fps == null ? '—' : String(Math.round(fps))} />
      <Stat label="Frame time" value={frameMs == null ? '—' : frameMs.toFixed(1)} note={frameMs == null ? undefined : ' ms'} />
      <Stat label="30 s average" value={summary ? String(Math.round(summary.average)) : '—'} note={summary ? ' FPS' : undefined} />
      <Stat label="30 s lowest" value={summary ? String(Math.round(summary.min)) : '—'} note={summary ? ' FPS' : undefined} />
    </dl>
    <div className="vz-perf-chart">
      <div className="vz-perf-chart-scale"><span>FPS</span><span>0 to {top}</span></div>
      <HeaderSparkline points={history.fps} now={now} max={top} gapMs={2500} thresholds={[30, 55]} label={chartLabel} />
      <div className="vz-perf-chart-axis"><span>30 s ago</span><span>now</span></div>
    </div>
    <ul className="vz-perf-bands" aria-label="Frame-rate bands">
      {BANDS.map(({ tier, range }) => <li key={tier} data-current={band === tier || undefined}><strong>{TIER_LABEL[tier]}</strong><span>{range}</span></li>)}
    </ul>
    <p className="vz-perf-note">Cinema reports its own CPU frame time, and the frame rate shown is 1000 divided by it. Other engines use their live frame-rate counter.</p>
  </div>
}

const PRESSURE_SOURCE_TEXT: Readonly<Record<PerformancePressureSource, string>> = {
  cast: 'The cast stream is falling behind', recovery: 'The window was just recovered', gpu: 'The GPU process restarted',
}
const PRESSURE_TEXT: Readonly<Record<PerformancePressureLevel, string>> = {
  0: 'None', 1: 'Elevated', 2: 'Severe',
}
const PRESSURE_DETAIL: Readonly<Record<PerformancePressureLevel, string>> = {
  0: 'Nothing is asking the engines to shed load.', 1: 'Quality steps down one tier.', 2: 'Lowest quality, and the cast relay halves its frame rate.',
}

/** QUALITY / CPU: the active tier, whether something is forcing it down, and the app's CPU over the last 30 seconds. */
export function QualityCpuPopoverBody({ tier, cpu }: { tier: ReactHeaderQualityTier | null; cpu: AppCpuUsage }) {
  const now = useNow()
  const history = useHeaderPerformanceHistory()
  const level = useSyncExternalStore<PerformancePressureLevel>(subscribePerformancePressure, () => getPerformancePressure(), () => 0)
  const sources = getPerformancePressureSources()
  const summary = summarizeHeaderHistory(history.cpu, now)
  const top = Math.max(25, Math.ceil((summary?.max ?? 0) / 25) * 25)
  const usage = cpu.status === 'ready' ? cpu.usage : null
  const chartLabel = summary ? `App CPU over the last 30 seconds: average ${Math.round(summary.average)} percent, highest ${Math.round(summary.max)} percent.` : 'App CPU over the last 30 seconds: no readings.'
  return <div className="vz-perf-body" data-perf-body="quality">
    <div className="vz-perf-section">
      <div className="vz-perf-row"><strong>Quality tier</strong><span className="vz-perf-value" data-tier={tier ?? undefined}>{tier ? TIER_LABEL[tier] : '—'}</span></div>
      <p>{tier ? `${TIER_DETAIL[tier]} This is the tier the Cinema scene is rendering at; choose it in Settings, under Rendering.` : 'Only Cinema scenes report a quality tier.'}</p>
      <div className="vz-perf-row"><strong>Load shedding</strong><span className="vz-perf-value" data-pressure={level}>{PRESSURE_TEXT[level]}</span></div>
      <p>{PRESSURE_DETAIL[level]}</p>
      {sources.length > 0 && <ul className="vz-perf-sources" aria-label="Sources of load">
        {sources.map(({ source, level: sourceLevel }) => <li key={source} data-source={source}>{PRESSURE_SOURCE_TEXT[source]}<span>{PRESSURE_TEXT[sourceLevel]}</span></li>)}
      </ul>}
    </div>
    <div className="vz-perf-section">
      {cpu.status === 'unavailable' ? <p className="vz-perf-note" data-cpu-unavailable>CPU usage is only available in the desktop app.</p> : <>
        <dl className="vz-perf-stats">
          <Stat label="App CPU" value={usage ? `${Math.round(usage.percent)}%` : '…'} />
          <Stat label="Busy cores" value={usage ? (usage.rawPercent / 100).toFixed(1) : '…'} note={usage ? ` of ${usage.cores}` : undefined} />
          <Stat label="30 s average" value={summary ? `${Math.round(summary.average)}%` : '—'} />
          <Stat label="Processes" value={usage ? String(usage.processCount) : '…'} />
        </dl>
        <div className="vz-perf-chart">
          <div className="vz-perf-chart-scale"><span>CPU</span><span>0 to {top}%</span></div>
          <HeaderSparkline points={history.cpu} now={now} max={top} gapMs={5000} label={chartLabel} />
          <div className="vz-perf-chart-axis"><span>30 s ago</span><span>now</span></div>
        </div>
      </>}
    </div>
  </div>
}
