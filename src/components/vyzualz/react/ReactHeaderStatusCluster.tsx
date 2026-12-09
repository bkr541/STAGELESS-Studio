import { useEffect, useMemo } from 'react'
import { useAppCpuUsage } from '../../../native/useAppCpuUsage'
import { recordHeaderCpu, recordHeaderRender } from '../../../stores/headerPerformanceHistory'
import { HeaderPopoverReadout } from '../layout/HeaderPopoverReadout'
import { QualityCpuPopoverBody, RenderPopoverBody } from '../layout/PerformanceReadouts'
import { HealthReadout } from '../layout/HealthReadout'
import { buildReactHeaderMetrics, headerRenderReading, type ReactHeaderQualityTier } from './ReactHeaderPerformanceStatus'
import { HelpSearch } from '../help/HelpSearch'
import { HELP_SEARCH_ENTRIES } from '../help/helpSearchEntries'
import { useMediaSearchEntries } from '../help/mediaSearchEntries'
import { ReactPersistenceStatus } from './ReactPersistenceStatus'
import type { AppPageId } from '../../../stores/pageActivityStore'
import type { HeaderSaveTone } from '../shared/HeaderSaveChip'

/** Live readings arranged as Option E's paired editorial readouts (load/save, render, quality, health), preceded by the header search field.
 * The search field looks up help topics (placeholder content for now) and media library items by name, showing where Cinema failed to load a media item. */
export function ReactHeaderStatusCluster({ fps = 0, frameTimeMs, qualityTier, page = 'react', saveStatus }: {
  fps?: number
  frameTimeMs?: number | null
  qualityTier?: ReactHeaderQualityTier | null
  page?: AppPageId
  saveStatus?: { label: string; tone: HeaderSaveTone }
}) {
  const metrics = buildReactHeaderMetrics({ fps, frameTimeMs, qualityTier })
  const mediaEntries = useMediaSearchEntries()
  const searchEntries = useMemo(() => [...HELP_SEARCH_ENTRIES, ...mediaEntries], [mediaEntries])
  const cpu = useAppCpuUsage()
  const reading = headerRenderReading(fps, frameTimeMs)
  // The popovers' 30-second charts are fed here, while the header is mounted, whether or not a popover is open.
  // Recorded when a reading changes, and once a second as well, so a steady value still reaches the right-hand edge of the chart.
  useEffect(() => {
    recordHeaderRender(reading.fps, reading.frameMs)
    const timer = setInterval(() => recordHeaderRender(reading.fps, reading.frameMs), 1000)
    return () => clearInterval(timer)
  }, [reading.fps, reading.frameMs])
  const cpuStamp = cpu.status === 'ready' ? cpu.usage.timestamp : null
  useEffect(() => { if (cpu.status === 'ready') recordHeaderCpu(cpu.usage.percent) }, [cpuStamp]) // eslint-disable-line react-hooks/exhaustive-deps
  const cpuText = cpu.status === 'ready' ? `${Math.round(cpu.usage.percent)}%` : cpu.status === 'measuring' ? '…' : '—'
  const cpuTitle = cpu.status === 'ready' ? `App CPU usage: ${cpu.usage.percent.toFixed(1)}% across ${cpu.usage.processCount} processes` : 'App CPU usage is only available in the desktop app'
  return <>
    <HelpSearch entries={searchEntries} />
    <div className="rv-header-status" data-react-header-status>
      <ReactPersistenceStatus presentation="readout" page={page} saveStatus={saveStatus} />
      <HeaderPopoverReadout label="RENDER" readout="render" title={`${metrics.fps.title}; ${metrics.frameTime.title}`} ariaLabel={`Render performance. ${metrics.fps.title}; ${metrics.frameTime.title}. Open for the last 30 seconds.`}
        popoverTitle="Render" headerIcon={<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1.5 12.5V9.5M5.5 12.5V5.5M9.5 12.5V7.5M13.5 12.5V2.5" /></svg>}
        footer={<><span>Last 30 seconds</span><span>Live</span></>} popover={<RenderPopoverBody fps={reading.fps} frameMs={reading.frameMs} />}>
        <strong className="vz-header-readout-primary" data-performance-metric="fps" aria-label={`FPS ${metrics.fps.value}`}>{metrics.fps.value}</strong>
        <em data-performance-metric="frame-time" aria-label={`Frame time ${metrics.frameTime.value}`}>{metrics.frameTime.value.replace(' ms', 'ms')}</em>
      </HeaderPopoverReadout>
      <HeaderPopoverReadout label="QUALITY" readout="quality" title={`${metrics.quality.title}; ${cpuTitle}`} ariaLabel={`Quality and CPU. ${metrics.quality.title}; ${cpuTitle}. Open for details and the last 30 seconds.`}
        popoverTitle="Quality & CPU" headerIcon={<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="4" width="8" height="8" rx="1" /><path d="M6.5 1.5v2.5M9.5 1.5v2.5M6.5 12v2.5M9.5 12v2.5M1.5 6.5H4M1.5 9.5H4M12 6.5h2.5M12 9.5h2.5" /></svg>}
        footer={<><span>Last 30 seconds</span><span>{cpu.status === 'unavailable' ? 'CPU: desktop app only' : 'Live'}</span></>} popover={<QualityCpuPopoverBody tier={metrics.quality.level} cpu={cpu} />}>
        <strong className="vz-header-readout-primary" data-performance-metric="quality" aria-label={`Quality ${metrics.quality.value}`}>{metrics.quality.value[0].toUpperCase() + metrics.quality.value.slice(1)}</strong>
        <em data-header-cpu aria-label={cpuTitle}>{cpuText}</em>
      </HeaderPopoverReadout>
      <HealthReadout />
    </div>
  </>
}
