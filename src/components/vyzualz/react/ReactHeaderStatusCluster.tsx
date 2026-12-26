import { useEffect } from 'react'
import { QualityReadoutIcon, RenderReadoutIcon } from '../../shared/icons/standaloneIcons'
import { useAppCpuUsage } from '../../../native/useAppCpuUsage'
import { recordHeaderCpu, recordHeaderRender } from '../../../stores/headerPerformanceHistory'
import { HeaderPopoverReadout } from '../layout/HeaderPopoverReadout'
import { QualityCpuPopoverBody, RenderPopoverBody } from '../layout/PerformanceReadouts'
import { HealthReadout } from '../layout/HealthReadout'
import { buildReactHeaderMetrics, headerRenderReading, type ReactHeaderQualityTier } from './ReactHeaderPerformanceStatus'
import { ReactPersistenceStatus } from './ReactPersistenceStatus'
import type { AppPageId } from '../../../stores/pageActivityStore'
import type { HeaderSaveTone } from '../shared/HeaderSaveChip'

/** Live readings arranged as Option E's paired editorial readouts (load/save, render, quality, health).
 * Search lives in the navigation rail (`HelpSearch`), not here. */
export function ReactHeaderStatusCluster({ fps = 0, frameTimeMs, qualityTier, page = 'react', saveStatus }: {
  fps?: number
  frameTimeMs?: number | null
  qualityTier?: ReactHeaderQualityTier | null
  page?: AppPageId
  saveStatus?: { label: string; tone: HeaderSaveTone }
}) {
  const metrics = buildReactHeaderMetrics({ fps, frameTimeMs, qualityTier })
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
    <div className="rv-header-status" data-react-header-status>
      <ReactPersistenceStatus presentation="readout" page={page} saveStatus={saveStatus} />
      <HeaderPopoverReadout label="RENDER" readout="render" title={`${metrics.fps.title}; ${metrics.frameTime.title}`} ariaLabel={`Render performance. ${metrics.fps.title}; ${metrics.frameTime.title}. Open for the last 30 seconds.`}
        popoverTitle="Render" headerIcon={<RenderReadoutIcon />}
        footer={<><span>Last 30 seconds</span><span>Live</span></>} popover={<RenderPopoverBody fps={reading.fps} frameMs={reading.frameMs} />}>
        <strong className="vz-header-readout-primary" data-performance-metric="fps" aria-label={`FPS ${metrics.fps.value}`}>{metrics.fps.value}</strong>
        <em data-performance-metric="frame-time" aria-label={`Frame time ${metrics.frameTime.value}`}>{metrics.frameTime.value.replace(' ms', 'ms')}</em>
      </HeaderPopoverReadout>
      <HeaderPopoverReadout label="QUALITY" readout="quality" title={`${metrics.quality.title}; ${cpuTitle}`} ariaLabel={`Quality and CPU. ${metrics.quality.title}; ${cpuTitle}. Open for details and the last 30 seconds.`}
        popoverTitle="Quality & CPU" headerIcon={<QualityReadoutIcon />}
        footer={<><span>Last 30 seconds</span><span>{cpu.status === 'unavailable' ? 'CPU: desktop app only' : 'Live'}</span></>} popover={<QualityCpuPopoverBody tier={metrics.quality.level} cpu={cpu} />}>
        <strong className="vz-header-readout-primary" data-performance-metric="quality" aria-label={`Quality ${metrics.quality.value}`}>{metrics.quality.value[0].toUpperCase() + metrics.quality.value.slice(1)}</strong>
        <em data-header-cpu aria-label={cpuTitle}>{cpuText}</em>
      </HeaderPopoverReadout>
      <HealthReadout />
    </div>
  </>
}
