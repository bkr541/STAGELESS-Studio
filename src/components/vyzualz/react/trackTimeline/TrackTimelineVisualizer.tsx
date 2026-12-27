import { noticeObject } from '../../../../lib/noticeIdentity'
import { useSectionColorStore } from '../../../../features/appearance/sectionColors'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { useCallback, useEffect, useLayoutEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent, type RefObject } from 'react'
import type { TrackIntelligenceAnalysis } from '../../../../features/musicIntelligence/types'
import type { RgbWaveformAnalysis } from '../../../../features/waveform/rgbWaveformTypes'
import { useSharedAudio } from '../../../../context/AudioEngineContext'
import type { ReactTrackSection } from '../ReactTypes'
import {
  drawTrackTimelineCanvas,
  formatTime,
  formatTrackTimelineValue,
  resolveTrackTimelineLineHoverValue,
  type TrackTimelineCanvasSpec,
  type TrackTimelineHitRegion,
} from './trackTimelineCanvas'
import { markerRowHeight } from './trackTimelineMarkers'
import {
  buildTrackTimelineModel,
  TRACK_TIMELINE_BAR_METRICS,
  type TrackTimelineEvent,
  type TrackTimelineModel,
  type TrackTimelinePoint,
} from './trackTimelineModel'
import { useVisualStore } from '../../../../stores/visualStore'
import { cueMarkerBelongsToTrack } from '../../../../types/cue'
import { NotificationDrawer, NotificationBellIcon, type NotificationCard } from '../../shared/NotificationDrawer'
import { TrackTimelineAnalysisDrawer } from './TrackTimelineAnalysisDrawer'
import { MusicIntelligenceDiagnosticsPanel } from '../../modulation/MusicIntelligenceDiagnosticsPanel'
import {
  clampTrackTimelinePlayheadTime,
  resolveTrackTimelinePlayheadRatio,
} from './trackTimelinePlayhead'
import {
  createTrackTimelineViewport,
  moveTrackTimelineViewport,
  stepTrackTimelineViewport,
  normalizeTrackTimelineViewport,
  resolveTrackTimelineViewportRatio,
  zoomTrackTimelineViewport,
  TRACK_TIMELINE_ZOOM_PRESETS,
  type TrackTimelineViewport,
  type TrackTimelineZoomPreset,
} from './trackTimelineViewport'
import { captureTrackTimelineExport } from './trackTimelineExportData'
import { TrackTimelineMotifs } from './TrackTimelineMotifs'
import { TimelineGroupHeading } from './TrackTimelineGroupHeader'
import { TrackTimelineMelodic } from './TrackTimelineMelodic'
import { useTrackTimelineGestures } from './useTrackTimelineGestures'
import { useArrangementStore } from '../../../../features/musicIntelligence/arrangement/scheduling'
import { useMotifStore } from '../../../../features/musicIntelligence/motif/scheduling'
import './trackTimeline.css'
import { TrackInfoGrid } from './TrackInfoGrid'

interface TrackTimelineVisualizerProps {
  analysis: TrackIntelligenceAnalysis
  rgbWaveform: RgbWaveformAnalysis
  resolvedSections: readonly ReactTrackSection[]
  filename: string
  trackTitle?: string | null
  artistName?: string | null
  channels?: number | null
}

interface RowDefinition {
  label: string
  height: number
  count: number
  spec: TrackTimelineCanvasSpec
}

interface GroupDefinition {
  id: string
  title: string
  summary: string
  meta: string
  defaultCollapsed: boolean
  rows: RowDefinition[]
}

const PREFERRED_EVENT_ORDER = [
  'track_start',
  'track_end',
  'beat',
  'downbeat',
  'bar_start',
  '4_bar_block_start',
  '8_bar_block_start',
  '16_bar_block_start',
  '32_bar_block_start',
  'phrase_boundary',
  'section_start',
  'section_end',
  'section_entry',
  'section_exit',
  'build_start',
  'pre_drop_start',
  'drop_impact',
  'major_impact',
  'breakdown_entry',
  'energy_release',
  'fakeout_candidate',
  'silence_or_stop',
  'selected_boundary',
  'boundary_candidate',
  'alternative_boundary',
  'ranked_boundary_alternative',
  'global_maximum',
  'global_minimum',
  'local_peak',
  'top_bar',
  'rgb_bin_peak',
]

function groupByType(events: TrackTimelineEvent[]): Record<string, TrackTimelineEvent[]> {
  return events.reduce<Record<string, TrackTimelineEvent[]>>((groups, item) => {
    const group = groups[item.type] ?? []
    group.push(item)
    groups[item.type] = group
    return groups
  }, {})
}

function titleCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase())
}

function plural(count: number, noun: string): string {
  return `${count.toLocaleString()} ${noun}${count === 1 ? '' : 's'}`
}

function curvePoints(model: TrackTimelineModel, key: string): TrackTimelinePoint[] {
  return model.curves[key] ?? []
}

function buildGroups(model: TrackTimelineModel): GroupDefinition[] {
  const curveRows = (curves: readonly (readonly [label: string, key: string, color: string])[]): RowDefinition[] => curves.flatMap(([label, key, color]) => {
    const points = curvePoints(model, key)
    return points.length ? [{
      label,
      height: 48,
      count: points.length,
      spec: { kind: 'line' as const, points, color, curveName: key, label },
    }] : []
  })

  const energyRows = curveRows([
    ['Instant Energy', 'energyCurves.instant', '#73b9cf'],
    ['Short-Term Energy', 'energyCurves.shortTerm', '#88a8d8'],
    ['Low-Frequency Energy', 'energyCurves.bass', '#c5a55e'],
    ['Dynamic Range', 'barFeatures.dynamicRange', '#8295a1'],
    ['Mid Energy', 'energyCurves.mid', '#68b6a8'],
    ['High Energy', 'energyCurves.high', '#aa83c3'],
  ])

  const harmonicRows = curveRows([
    ['Pitch Curve', 'harmonic.pitchCurve', '#68b6a8'],
    ['Melody Contour', 'harmonic.melodyContourCurve', '#729fc8'],
    ['Harmonic Change', 'barFeatures.harmonicChange', '#c5a55e'],
  ])

  const frequencyRows: RowDefinition[] = model.waveform.length ? [
    ['Low-Frequency Energy', 'low', '#c5a55e'],
    ['Mid-Frequency Energy', 'mid', '#68b6a8'],
    ['High-Frequency Energy', 'high', '#aa83c3'],
    ['RMS Loudness', 'rms', '#8aa9c4'],
  ].map(([label, metric, color]) => ({
    label,
    height: 32,
    count: model.waveform.length,
    spec: {
      kind: 'heat' as const,
      points: model.waveform.map(bin => ({ time: bin.center, value: bin[metric as 'low' | 'mid' | 'high' | 'rms'] })),
      color: color!,
      metric: metric!,
    },
  })) : []

  const semanticByType = groupByType(model.semanticMoments)
  const semanticRows = Object.keys(semanticByType).sort().map(type => ({
    label: titleCase(type),
    height: 32,
    count: semanticByType[type]!.length,
    spec: {
      kind: 'events' as const,
      marker: 'moment' as const,
      events: semanticByType[type]!,
      eventType: type,
    },
  }))

  const timelineByType = groupByType(model.timelineEvents)
  const timelineTypes = Object.keys(timelineByType).sort((a, b) => {
    const ai = PREFERRED_EVENT_ORDER.indexOf(a)
    const bi = PREFERRED_EVENT_ORDER.indexOf(b)
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || a.localeCompare(b)
  })
  const timelineRows = timelineTypes.map(type => ({
    label: titleCase(type),
    height: markerRowHeight(type),
    count: timelineByType[type]!.length,
    spec: {
      kind: 'events' as const,
      marker: 'event' as const,
      events: timelineByType[type]!,
      eventType: type,
    },
  }))

  const extremaRows: RowDefinition[] = []
  Object.entries(model.curves).forEach(([name, points]) => {
    if (!points.length || name.startsWith('barFeatures.')) return
    extremaRows.push({
      label: titleCase(name.replace(/^.*\./, '')),
      height: 32,
      count: points.length,
      spec: {
        kind: 'extrema',
        points,
        metric: name,
        style: 'line',
      },
    })
  })

  const waveformExtrema = [
    ['Positive Peaks', 'positive'],
    ['Negative Peaks', 'negative'],
    ['RMS', 'rms'],
    ['Low Energy', 'low'],
    ['Mid Energy', 'mid'],
    ['High Energy', 'high'],
  ] as const
  waveformExtrema.forEach(([label, metric]) => {
    if (!model.waveform.length) return
    extremaRows.push({
      label,
      height: 32,
      count: model.waveform.length,
      spec: {
        kind: 'extrema',
        points: model.waveform.map(bin => ({ time: bin.center, value: bin[metric] })),
        metric: `rgbWaveform.${metric}`,
        style: 'heat',
      },
    })
  })

  TRACK_TIMELINE_BAR_METRICS.forEach(metric => {
    const points = curvePoints(model, `barFeatures.${metric}`)
    if (!points.length) return
    extremaRows.push({
      label: titleCase(metric),
      height: 32,
      count: points.length,
      spec: {
        kind: 'extrema',
        points,
        metric: `barFeatures.${metric}`,
        style: 'heat',
      },
    })
  })

  return [
    { id: 'energy', meta: plural(energyRows.length, 'curve'), title: 'Energy', summary: 'Continuous timestamped energy curves', rows: energyRows, defaultCollapsed: false },
    { id: 'harmonic', meta: plural(harmonicRows.length, 'curve'), title: 'Harmonic', summary: 'Pitch, melody contour, and bar-level harmonic change', rows: harmonicRows, defaultCollapsed: false },
    { id: 'frequency', meta: plural(frequencyRows.length, 'band'), title: 'Frequency Bands', summary: 'RGB-waveform frequency energy rendered as heat bars', rows: frequencyRows, defaultCollapsed: false },
    { id: 'events', meta: plural(model.semanticMoments.length, 'moment'), title: 'Events', summary: 'Semantic moments positioned at their exact track times', rows: semanticRows, defaultCollapsed: false },
    { id: 'timeline', meta: plural(model.timelineEvents.length, 'event'), title: 'Timeline', summary: 'Unified event types aligned to the master beat grid', rows: timelineRows, defaultCollapsed: true },
    { id: 'extrema', meta: plural(extremaRows.length, 'lane'), title: 'Extrema', summary: 'Derived minimum and maximum landmarks', rows: extremaRows, defaultCollapsed: true },
  ]
}

function TrackTimelineCanvas({ model, spec, height }: {
  model: TrackTimelineModel
  spec: TrackTimelineCanvasSpec
  height: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hitsRef = useRef<TrackTimelineHitRegion[]>([])
  const tooltipRef = useRef<HTMLDivElement>(null)
  const hoverDotRef = useRef<HTMLSpanElement>(null)

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    hitsRef.current = drawTrackTimelineCanvas(canvas, spec, model, height)
  }, [height, model, spec])

  useLayoutEffect(() => {
    draw()
    const canvas = canvasRef.current
    if (!canvas) return
    const resizeObserver = new ResizeObserver(() => draw())
    resizeObserver.observe(canvas)
    return () => resizeObserver.disconnect()
  }, [draw])

  // Sections are painted on the canvas, so a colour changed in Settings has to repaint it.
  useEffect(() => useSectionColorStore.subscribe(draw), [draw])

  const handleMove = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const tooltip = tooltipRef.current
    const hoverDot = hoverDotRef.current
    if (!canvas || !tooltip || !hoverDot) return
    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const lineHover = spec.kind === 'line'
      ? resolveTrackTimelineLineHoverValue({
          points: spec.points,
          viewport: spec.viewport ?? { startSec: 0, endSec: model.durationSec },
          width: rect.width,
          height: rect.height,
          x,
          y,
        })
      : null
    const hit = hitsRef.current.slice().reverse().find(region => (
      x >= region.x1 && x <= region.x2 && y >= region.y1 && y <= region.y2
    ))
    if (!lineHover && !hit) {
      tooltip.hidden = true
      hoverDot.hidden = true
      return
    }
    if (lineHover) {
      hoverDot.style.left = `${lineHover.x}px`
      hoverDot.style.top = `${lineHover.y}px`
      hoverDot.hidden = false
    } else {
      hoverDot.hidden = true
    }
    tooltip.textContent = lineHover
      ? `${spec.kind === 'line' ? spec.label : ''}\n${formatTime(lineHover.time)} · ${formatTrackTimelineValue(lineHover.value)}`
      : hit!.text
    tooltip.hidden = false
    const left = Math.max(8, Math.min(window.innerWidth - tooltip.offsetWidth - 8, event.clientX + 12))
    const top = Math.max(8, Math.min(window.innerHeight - tooltip.offsetHeight - 8, event.clientY + 12))
    tooltip.style.left = `${left}px`
    tooltip.style.top = `${top}px`
  }, [model.durationSec, spec])

  return (
    <>
      <canvas
        ref={canvasRef}
        className="ttv-canvas"
        style={{ height }}
        onMouseMove={handleMove}
        onMouseLeave={() => {
          if (tooltipRef.current) tooltipRef.current.hidden = true
          if (hoverDotRef.current) hoverDotRef.current.hidden = true
        }}
      />
      <span
        ref={hoverDotRef}
        className="ttv-line-hover-dot"
        style={spec.kind === 'line' ? { color: spec.color } : undefined}
        aria-hidden="true"
        hidden
      />
      <div ref={tooltipRef} className="ttv-tooltip" role="status" hidden />
    </>
  )
}

type PlayheadScope = 'overview' | 'detail'

function TimelineRow({
  model,
  label,
  count,
  height,
  spec,
  viewport,
  playheadScope = 'detail',
  playheadAnchor = false,
  stickyLabel = false,
}: RowDefinition & {
  model: TrackTimelineModel
  viewport?: TrackTimelineViewport
  playheadScope?: PlayheadScope
  playheadAnchor?: boolean
  stickyLabel?: boolean
}) {
  const rangedSpec = useMemo<TrackTimelineCanvasSpec>(() => (
    viewport ? { ...spec, viewport } as TrackTimelineCanvasSpec : spec
  ), [spec, viewport])

  const sampled = spec.kind === 'line' || spec.kind === 'heat' || spec.kind === 'extrema'

  return (
    <div className="ttv-timeline-row">
      <div
        className={`ttv-row-label${stickyLabel ? ' ttv-row-label--sticky' : ''}`}
        title={sampled && count > 0 ? `${label} · ${count.toLocaleString()} analysis samples` : label}
      >
        <span className="ttv-label-text">{label}</span>
        {!sampled && count > 0 && <small>{count.toLocaleString()}</small>}
      </div>
      <div className={`ttv-canvas-wrap ttv-canvas-wrap--${playheadScope}${playheadAnchor ? ' ttv-canvas-wrap--playhead-anchor' : ''}`}>
        <TrackTimelineCanvas model={model} spec={rangedSpec} height={height} />
      </div>
    </div>
  )
}

function OverviewTimelineRow({
  model,
  label,
  height,
  spec,
  playheadAnchor = false,
}: {
  model: TrackTimelineModel
  label: string
  height: number
  spec: TrackTimelineCanvasSpec
  playheadAnchor?: boolean
}) {
  return (
    <div className="ttv-overview-row">
      <div className="ttv-row-label ttv-overview-label"><span className="ttv-label-text">{label}</span></div>
      <div className={`ttv-canvas-wrap ttv-canvas-wrap--overview${playheadAnchor ? ' ttv-canvas-wrap--playhead-anchor' : ''}`}>
        <TrackTimelineCanvas model={model} spec={spec} height={height} />
      </div>
    </div>
  )
}

/** Ignores floating-point overlap between a bar and its neighbour when counting the bars in view. */
const BAR_EDGE_TOLERANCE_SEC = 0.01

/** Header name for where the beat grid came from. */
const GRID_SOURCE_LABELS: Record<string, string> = {
  imported: 'Rekordbox',
  locked_user: 'Locked',
  manual_correction: 'Manual',
  automatic: 'STAGELESS',
  legacy_fallback: 'Estimated',
}

const WAVEFORM_SPEC: TrackTimelineCanvasSpec = { kind: 'waveform' }

/** Bars and beats share one ruler row. */
const DETAIL_RULER_HEIGHT = 30

function DetailRuler({ model, viewport }: {
  model: TrackTimelineModel
  viewport: TrackTimelineViewport
}) {
  return (
    <div className="ttv-detail-ruler-row">
      <div className="ttv-detail-ruler-label" aria-hidden="true">
        <span>Bars · Time</span>
      </div>
      <div className="ttv-canvas-wrap">
        <TrackTimelineCanvas
          model={model}
          spec={{ kind: 'detailRuler', viewport }}
          height={DETAIL_RULER_HEIGHT}
        />
      </div>
    </div>
  )
}

type RailIconName = 'expand' | 'collapse' | 'center'

function RailIcon({ name }: { name: RailIconName }) {
  return <span className="ttv-detail-toolbar-icon" aria-hidden="true"><AppIcon kind={name} size="100%" /></span>
}

function AudioIntelligenceIcon() { return <AppIcon kind="waveform" aria-hidden="true" /> }

function TrackTimelinePlayheadController({
  appShellRef,
  playheadTimeRef,
  statusTimeRef,
  durationSec,
  viewport,
}: {
  appShellRef: RefObject<HTMLDivElement>
  playheadTimeRef: RefObject<HTMLSpanElement>
  statusTimeRef: RefObject<HTMLSpanElement>
  durationSec: number
  viewport: TrackTimelineViewport
}) {
  const engine = useSharedAudio()
  const engineRef = useRef(engine)
  engineRef.current = engine

  useEffect(() => {
    let animationFrame = 0
    let lastRenderedTime = Number.NaN

    const updatePlayhead = () => {
      const appShell = appShellRef.current
      if (appShell && durationSec > 0) {
        const currentTimeSec = clampTrackTimelinePlayheadTime(
          engineRef.current.getCurrentTime(),
          durationSec,
        )
        const overviewRatio = resolveTrackTimelinePlayheadRatio(currentTimeSec, durationSec)
        const detailRatio = resolveTrackTimelineViewportRatio(currentTimeSec, viewport)
        appShell.style.setProperty('--ttv-overview-playhead-ratio', String(overviewRatio))
        appShell.style.setProperty('--ttv-detail-playhead-ratio', String(detailRatio ?? 0))
        appShell.dataset.overviewPlayheadVisible = 'true'
        appShell.dataset.detailPlayheadVisible = detailRatio === null ? 'false' : 'true'

        if (!Number.isFinite(lastRenderedTime) || Math.abs(currentTimeSec - lastRenderedTime) >= 0.025) {
          if (playheadTimeRef.current) playheadTimeRef.current.textContent = `${formatTime(currentTimeSec)} / ${formatTime(durationSec)}`
          if (statusTimeRef.current) statusTimeRef.current.textContent = formatTime(currentTimeSec)
          lastRenderedTime = currentTimeSec
        }
      }
      animationFrame = requestAnimationFrame(updatePlayhead)
    }

    animationFrame = requestAnimationFrame(updatePlayhead)
    return () => cancelAnimationFrame(animationFrame)
  }, [appShellRef, durationSec, playheadTimeRef, statusTimeRef, viewport])

  return null
}

interface OverviewDragState {
  pointerId: number
  mode: 'move' | 'start' | 'end'
  anchorTimeSec: number
  initialViewport: TrackTimelineViewport
}

function OverviewViewportNavigator({
  viewport,
  durationSec,
  minimumDurationSec,
  onChange,
}: {
  viewport: TrackTimelineViewport
  durationSec: number
  minimumDurationSec: number
  onChange: (viewport: TrackTimelineViewport) => void
}) {
  const layerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<OverviewDragState | null>(null)
  const duration = Math.max(0.001, durationSec)
  const left = (viewport.startSec / duration) * 100
  const width = ((viewport.endSec - viewport.startSec) / duration) * 100

  const pointerTime = useCallback((clientX: number) => {
    const layer = layerRef.current
    if (!layer) return 0
    const rect = layer.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)))
    return ratio * durationSec
  }, [durationSec])

  const beginDrag = useCallback((
    event: ReactPointerEvent<HTMLElement>,
    mode: OverviewDragState['mode'],
    initialViewport = viewport,
  ) => {
    if (durationSec <= 0) return
    event.preventDefault()
    event.stopPropagation()
    layerRef.current?.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      mode,
      anchorTimeSec: pointerTime(event.clientX),
      initialViewport,
    }
  }, [durationSec, pointerTime, viewport])

  const handleLayerPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || durationSec <= 0) return
    const centerSec = pointerTime(event.clientX)
    const nextViewport = moveTrackTimelineViewport(
      viewport,
      centerSec - (viewport.endSec - viewport.startSec) / 2,
      durationSec,
    )
    onChange(nextViewport)
    beginDrag(event, 'move', nextViewport)
  }, [beginDrag, durationSec, onChange, pointerTime, viewport])

  const handleWheel = useCallback((event: ReactWheelEvent<HTMLDivElement>) => {
    if (durationSec <= 0 || event.deltaY === 0) return
    event.preventDefault()
    const centerSec = pointerTime(event.clientX)
    const factor = Math.pow(1.0015, event.deltaY)
    onChange(zoomTrackTimelineViewport(viewport, durationSec, factor, centerSec, minimumDurationSec))
  }, [durationSec, minimumDurationSec, onChange, pointerTime, viewport])

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const deltaSec = pointerTime(event.clientX) - drag.anchorTimeSec
    let nextViewport: TrackTimelineViewport

    if (drag.mode === 'move') {
      nextViewport = moveTrackTimelineViewport(
        drag.initialViewport,
        drag.initialViewport.startSec + deltaSec,
        durationSec,
      )
    } else if (drag.mode === 'start') {
      nextViewport = {
        startSec: Math.max(0, Math.min(
          drag.initialViewport.startSec + deltaSec,
          drag.initialViewport.endSec - minimumDurationSec,
        )),
        endSec: drag.initialViewport.endSec,
      }
    } else {
      nextViewport = {
        startSec: drag.initialViewport.startSec,
        endSec: Math.min(durationSec, Math.max(
          drag.initialViewport.startSec + minimumDurationSec,
          drag.initialViewport.endSec + deltaSec,
        )),
      }
    }

    onChange(nextViewport)
  }, [durationSec, minimumDurationSec, onChange, pointerTime])

  const endDrag = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    if (layerRef.current?.hasPointerCapture(event.pointerId)) {
      layerRef.current.releasePointerCapture(event.pointerId)
    }
  }, [])

  const handleKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    const viewportDuration = viewport.endSec - viewport.startSec
    const step = Math.max(minimumDurationSec / 4, viewportDuration * 0.1)
    let nextStart: number | null = null
    if (event.key === 'ArrowLeft') nextStart = viewport.startSec - step
    if (event.key === 'ArrowRight') nextStart = viewport.startSec + step
    if (event.key === 'Home') nextStart = 0
    if (event.key === 'End') nextStart = durationSec - viewportDuration
    if (nextStart === null) return
    event.preventDefault()
    onChange(moveTrackTimelineViewport(viewport, nextStart, durationSec))
  }, [durationSec, minimumDurationSec, onChange, viewport])

  return (
    <div
      ref={layerRef}
      className="ttv-overview-viewport-layer"
      onPointerDown={handleLayerPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onWheel={handleWheel}
    >
      <div
        className="ttv-overview-viewport"
        style={{ left: `${left}%`, width: `${width}%` }}
        role="slider"
        tabIndex={0}
        aria-label={`Zoomed detail range, ${formatTime(viewport.startSec)} to ${formatTime(viewport.endSec)}`}
        aria-valuemin={0}
        aria-valuemax={Math.round(durationSec * 1000)}
        aria-valuenow={Math.round(viewport.startSec * 1000)}
        onKeyDown={handleKeyDown}
        onPointerDown={event => beginDrag(event, 'move')}
      >
        <button
          type="button"
          className="ttv-viewport-handle ttv-viewport-handle--start"
          aria-label="Resize detail range start"
          onPointerDown={event => beginDrag(event, 'start')}
        />
        <button
          type="button"
          className="ttv-viewport-handle ttv-viewport-handle--end"
          aria-label="Resize detail range end"
          onPointerDown={event => beginDrag(event, 'end')}
        />
      </div>
    </div>
  )
}

function TimelineGroup({ group, model, collapsed, viewport, onToggle }: {
  group: GroupDefinition
  model: TrackTimelineModel
  collapsed: boolean
  viewport: TrackTimelineViewport
  onToggle: () => void
}) {
  return (
    <section className={`ttv-group${collapsed ? ' ttv-group--collapsed' : ''}`}>
      <button
        type="button"
        className="ttv-group-header"
        aria-expanded={!collapsed}
        title={group.summary}
        onClick={onToggle}
      >
        <TimelineGroupHeading title={group.title} meta={group.meta} />
      </button>
      {!collapsed && (
        <div className="ttv-group-content">
          {group.rows.length > 0
            ? group.rows.map(row => (
              <TimelineRow
                key={`${group.id}:${row.label}`}
                {...row}
                model={model}
                viewport={viewport}
                playheadScope="detail"
              />
            ))
            : <div className="ttv-empty-row">No compatible data was found for this group.</div>}
        </div>
      )}
    </section>
  )
}

function zoomPresetLabel(preset: TrackTimelineZoomPreset): string {
  return preset === 'full' ? 'Full' : String(preset)
}

export function TrackTimelineVisualizer(props: TrackTimelineVisualizerProps) {
  const { analysis, rgbWaveform, resolvedSections, filename, channels, trackTitle, artistName } = props
  const appShellRef = useRef<HTMLDivElement>(null)
  const playheadTimeRef = useRef<HTMLSpanElement>(null)
  const statusTimeRef = useRef<HTMLSpanElement>(null)
  const workspaceRef = useRef<HTMLElement>(null)
  const engine = useSharedAudio()
  const engineRef = useRef(engine)
  engineRef.current = engine
  const model = useMemo(() => buildTrackTimelineModel({ analysis, rgbWaveform, filename, channels, resolvedSections, effectiveGrid: engine.currentEffectiveBeatGrid ?? analysis.beatGrid }), [
    analysis,
    channels,
    filename,
    rgbWaveform,
    resolvedSections,
    engine.currentEffectiveBeatGrid,
  ])
  // The same cue points the dock's waveform shows for this track.
  const manualCues = useVisualStore(state => state.cueMarkers)
  const currentTrackId = engine.currentTrack?.id
  const importedCues = engine.currentTrack?.importedCueMarkers
  const cueMarkers = useMemo(() => [
    ...manualCues.filter(marker => cueMarkerBelongsToTrack(marker, currentTrackId)),
    ...(importedCues ?? []),
  ].sort((a, b) => a.time - b.time), [currentTrackId, importedCues, manualCues])
  const motif = useMotifStore()
  const arrangement = useArrangementStore()
  const motifMatches = motif.trackId === engine.currentTrackId && motif.input?.analysis === engine.currentAnalysis
  const motifResult = motifMatches ? motif.result : null
  const motifInput = motifMatches ? motif.input : null
  const groups = useMemo(() => buildGroups(model), [model])
  const minimumViewportDuration = Math.min(model.durationSec || 1, Math.max(.25, model.durationSec / 128))
  const [activeZoom, setActiveZoom] = useState<TrackTimelineZoomPreset | 'custom'>(32)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [analysisOpen, setAnalysisOpen] = useState(false)
  const analysisTriggerRef = useRef<HTMLButtonElement>(null)
  const analysisDrawerId = useId()
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [viewport, setViewport] = useState<TrackTimelineViewport>(() => createTrackTimelineViewport(
    model.durationSec,
    model.bars,
    model.meta.bpm,
    model.meta.timeSignature,
    32,
    0,
  ))
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => Object.fromEntries(
    groups.map(group => [group.id, group.defaultCollapsed]),
  ))

  useEffect(() => {
    const currentTime = clampTrackTimelinePlayheadTime(engineRef.current.getCurrentTime(), model.durationSec)
    setActiveZoom(32)
    setViewport(createTrackTimelineViewport(
      model.durationSec,
      model.bars,
      model.meta.bpm,
      model.meta.timeSignature,
      32,
      currentTime,
    ))
  }, [model.bars, model.durationSec, model.meta.bpm, model.meta.filename, model.meta.timeSignature])

  useEffect(() => {
    setCollapsed(current => Object.fromEntries(groups.map(group => [
      group.id,
      current[group.id] ?? group.defaultCollapsed,
    ])))
  }, [groups])

  const setAllCollapsed = useCallback((value: boolean) => {
    setCollapsed(Object.fromEntries(groups.map(group => [group.id, value])))
  }, [groups])

  const applyZoomPreset = useCallback((preset: TrackTimelineZoomPreset) => {
    const currentTime = clampTrackTimelinePlayheadTime(engineRef.current.getCurrentTime(), model.durationSec)
    setActiveZoom(preset)
    setViewport(createTrackTimelineViewport(
      model.durationSec,
      model.bars,
      model.meta.bpm,
      model.meta.timeSignature,
      preset,
      currentTime,
    ))
  }, [model.bars, model.durationSec, model.meta.bpm, model.meta.timeSignature])

  const updateViewport = useCallback((nextViewport: TrackTimelineViewport) => {
    setActiveZoom('custom')
    setViewport(normalizeTrackTimelineViewport(nextViewport, model.durationSec, minimumViewportDuration))
  }, [minimumViewportDuration, model.durationSec])

  useTrackTimelineGestures(appShellRef, viewport, model.durationSec, minimumViewportDuration, () => engineRef.current.getCurrentTime(), updateViewport)

  const seekAndCenter = useCallback((time: number) => {
    engineRef.current.seek(time)
    const width = viewport.endSec - viewport.startSec
    updateViewport(moveTrackTimelineViewport(viewport, time - width / 2, model.durationSec))
  }, [model.durationSec, updateViewport, viewport])

  const centerDetailOnPlayhead = useCallback(() => {
    const currentTime = clampTrackTimelinePlayheadTime(engineRef.current.getCurrentTime(), model.durationSec)
    const width = viewport.endSec - viewport.startSec
    setViewport(moveTrackTimelineViewport(viewport, currentTime - width / 2, model.durationSec))
  }, [model.durationSec, viewport])

  // The status bar shows the latest selection; a lane group clearing its own selection leaves another group's in place.
  const [statusSelection, setStatusSelection] = useState<{ source: string; text: string } | null>(null)
  const reportSelection = useCallback((source: string, text: string | null) => {
    setStatusSelection(current => text ? { source, text } : current?.source === source ? null : current)
  }, [])
  const reportMotifSelection = useCallback((text: string | null) => reportSelection('motif', text), [reportSelection])
  const reportArrangementSelection = useCallback((text: string | null) => reportSelection('arrangement', text), [reportSelection])
  const reportMelodicSelection = useCallback((text: string | null) => reportSelection('melodic', text), [reportSelection])
  useEffect(() => setStatusSelection(null), [model.meta.filename])

  const stepWindow = useCallback((direction: -1 | 1) => {
    setViewport(current => stepTrackTimelineViewport(current, direction, model.durationSec, model.bars, typeof activeZoom === 'number' ? activeZoom : null))
  }, [activeZoom, model.bars, model.durationSec])
  const atStart = viewport.startSec <= BAR_EDGE_TOLERANCE_SEC || activeZoom === 'full'
  const atEnd = viewport.endSec >= (model.bars[model.bars.length - 1]?.end ?? model.durationSec) - BAR_EDGE_TOLERANCE_SEC || activeZoom === 'full'

  const headerName = trackTitle?.trim() || model.meta.filename
  const gridSource = analysis.musicalGrid?.source
  const gridConfidence = analysis.barGridConfidence
  const gridSummary = [
    gridSource ? GRID_SOURCE_LABELS[gridSource] : null,
    typeof gridConfidence === 'number' && Number.isFinite(gridConfidence) ? `${Math.round(gridConfidence * 100)}%` : null,
  ].filter(Boolean).join(' · ') || '—'
  const headerFacts = [
    ['BPM', model.meta.bpm ? String(Math.round(model.meta.bpm)) : '—'],
    ['Key', model.meta.dominantKey || '—'],
    ['Duration', formatTime(model.durationSec, false)],
    ['Grid', gridSummary],
  ] as const

  const visibleBars = useMemo(() => model.bars.filter(bar => (
    bar.end > viewport.startSec + BAR_EDGE_TOLERANCE_SEC && bar.start < viewport.endSec - BAR_EDGE_TOLERANCE_SEC
  )).length, [model.bars, viewport])

  const downbeatAvailable = model.beats.some(beat => beat.isDownbeat)
  const analysisStatusText = downbeatAvailable
    ? (model.warnings[0] ?? 'Analysis ready')
    : 'Downbeat unavailable'
  const motifWarnings = motifResult?.warnings ?? []
  const motifError = motifMatches ? motif.error : null
  const arrangementError = motifMatches ? arrangement.error : null
  const analysisHasWarning = !downbeatAvailable || model.warnings.length > 0 || motifWarnings.length > 0 || !!motifError || !!arrangementError

  // The notification-drawer feed: the Analysis Status summary followed by each
  // distinct analysis warning, shown in the shared NotificationDrawer.
  const trackSubject = noticeObject('Track', trackTitle || filename || engine.currentTrack?.displayName, engine.currentTrack?.id)
  const notificationCards: NotificationCard[] = [
    ...(arrangementError ? [{ id: 'arrangement-error', tone: 'warning' as const, title: 'Arrangement intelligence', subject: trackSubject, body: arrangementError }] : []),
    ...(motifError ? [{ id: 'motif-error', tone: 'error' as const, title: 'Motif analysis', subject: trackSubject, body: motifError }] : []),
    ...motifWarnings.map((body, i) => ({ id: `motif-warning-${i}`, tone: 'warning' as const, title: 'Motif analysis', subject: trackSubject, body })),
    ...(exportError ? [{ id: 'timeline-export', tone: 'error' as const, title: 'Timeline export failed', subject: `${trackSubject} · Timeline ZIP export`, body: exportError, role: 'alert' as const }] : []),
    {
      id: 'analysis-status',
      tone: analysisHasWarning ? 'warning' : 'success',
      title: 'Analysis Status',
      subject: trackSubject,
      body: analysisStatusText,
    },
    ...model.warnings
      .filter(warning => warning !== analysisStatusText)
      .map((warning, index) => ({
        id: `analysis-warning-${index}`,
        tone: 'warning' as const,
        title: 'Analysis warning',
        subject: trackSubject,
        body: warning,
      })),
  ]

  // The overview stops short of the detail scrollbar, so a time sits at the same place in both.
  useEffect(() => {
    const workspace = workspaceRef.current
    const shell = appShellRef.current
    if (!workspace || !shell || typeof ResizeObserver === 'undefined') return
    const apply = () => shell.style.setProperty('--ttv-scrollbar-w', `${Math.max(0, workspace.offsetWidth - workspace.clientWidth - 2)}px`)
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(workspace)
    return () => observer.disconnect()
  }, [])

  // One right-edge drawer at a time.
  const openNotifications = useCallback(() => { setAnalysisOpen(false); setNotificationsOpen(true) }, [])
  const closeAnalysis = useCallback(() => { setAnalysisOpen(false); analysisTriggerRef.current?.focus() }, [])
  const closeNotifications = useCallback(() => setNotificationsOpen(false), [])

  async function exportTimeline(ownerDocument: Document) {
    if (exporting) return
    setExporting(true)
    setExportError(null)
    try {
      const snapshot = captureTrackTimelineExport({ engine: engineRef.current, analysis, rgbWaveform, model, resolvedSections })
      const { downloadTrackTimelineExport } = await import('./trackTimelineExport')
      if (ownerDocument.defaultView && !ownerDocument.defaultView.closed) downloadTrackTimelineExport(snapshot, ownerDocument)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'The ZIP could not be created.')
      openNotifications()
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      ref={appShellRef}
      className="ttv-app-shell az-root rv-shell"
      data-overview-playhead-visible="false"
      data-detail-playhead-visible="false"
    >
      <TrackTimelinePlayheadController
        appShellRef={appShellRef}
        playheadTimeRef={playheadTimeRef}
        statusTimeRef={statusTimeRef}
        durationSec={model.durationSec}
        viewport={viewport}
      />

      <header className="ttv-view-header">
        <div className="ttv-view-header-title-group">
          <span className="ttv-view-header-title">Track Timeline Visualizer</span>
          <span className="ttv-header-track" title={headerName}>{headerName}</span>
        </div>
        <dl className="ttv-header-facts">
          {headerFacts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="ttv-view-header-actions">
          <button
            type="button"
            className="ttv-icon-btn"
            onClick={event => { void exportTimeline(event.currentTarget.ownerDocument) }}
            disabled={exporting}
            aria-busy={exporting}
            aria-label="Export track timeline"
            title={exporting ? 'Preparing track timeline ZIP…' : 'Export track timeline (ZIP)'}
          >
            <AppIcon kind="download" aria-hidden="true" />
          </button>
          <button
            ref={analysisTriggerRef}
            type="button"
            className="ttv-icon-btn ttv-analysis-trigger"
            onClick={() => setAnalysisOpen(open => !open)}
            aria-haspopup="dialog"
            aria-expanded={analysisOpen}
            aria-controls={analysisDrawerId}
            aria-label="Audio Intelligence"
            title={analysisOpen ? 'Hide Audio Intelligence' : 'Show Audio Intelligence'}
          >
            <AudioIntelligenceIcon />
          </button>
          <button
            type="button"
            className="ttv-icon-btn ttv-notifications-trigger"
            onClick={openNotifications}
            aria-haspopup="dialog"
            aria-expanded={notificationsOpen}
            aria-label="Open notifications"
            title="Notifications"
          >
            <NotificationBellIcon />
            {(analysisHasWarning || exportError) && <span className="ttv-notifications-dot" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div className="ttv-body">
        <section className="ttv-visualization-shell">
          <div className="ttv-scroll-region">
            <div className="ttv-sticky-timeline">
              <div className="ttv-overview-stack">
                <OverviewTimelineRow
                  model={model}
                  label="Beat grid"
                  height={26}
                  spec={{ kind: 'beatGrid' }}
                  playheadAnchor
                />
                <OverviewTimelineRow
                  model={model}
                  label="Track sections"
                  height={36}
                  spec={{ kind: 'sections', sections: model.sections }}
                />
                <OverviewTimelineRow
                  model={model}
                  label="Hot cues"
                  height={27}
                  spec={{ kind: 'cues', cues: cueMarkers }}
                />
                <OverviewTimelineRow
                  model={model}
                  label="RGB waveform"
                  height={84}
                  spec={{ kind: 'waveform' }}
                />
                <OverviewTimelineRow
                  model={model}
                  label="Time"
                  height={24}
                  spec={{ kind: 'timeRuler' }}
                />
                <OverviewViewportNavigator
                  viewport={viewport}
                  durationSec={model.durationSec}
                  minimumDurationSec={minimumViewportDuration}
                  onChange={updateViewport}
                />
              </div>
            </div>

            <main className="ttv-content-area">
              <section ref={workspaceRef} className="ttv-detail-workspace">
                <div className="ttv-detail-sticky">
                <header className="ttv-detail-header">
                  <div className="ttv-detail-heading-copy">
                    <span className="ttv-detail-kicker">{activeZoom === 'full' ? 'FULL TRACK' : 'DETAIL VIEW'}</span>
                    <strong>{formatTime(viewport.startSec)} → {formatTime(viewport.endSec)}</strong>
                    <small>{visibleBars || 'Custom'}{visibleBars ? ' bars' : ' range'}</small>
                    <small>{(viewport.endSec - viewport.startSec).toFixed(2)} seconds</small>
                  </div>
                  <div className="ttv-detail-header-actions">
                    <div className="ttv-toolbar-actions">
                      <button type="button" className="ttv-icon-btn" onClick={() => setAllCollapsed(false)} aria-label="Expand all groups" title="Expand all groups">
                        <RailIcon name="expand" />
                      </button>
                      <button type="button" className="ttv-icon-btn" onClick={() => setAllCollapsed(true)} aria-label="Collapse all groups" title="Collapse all groups">
                        <RailIcon name="collapse" />
                      </button>
                    </div>
                    <button type="button" className="ttv-icon-btn ttv-icon-btn--primary" onClick={centerDetailOnPlayhead} aria-label="Center on playhead" title="Center on playhead">
                      <RailIcon name="center" />
                    </button>
                    <div className="ttv-segmented" role="group" aria-label="Detail zoom range">
                      <span className="ttv-segmented-label" aria-hidden="true">Bars</span>
                      {TRACK_TIMELINE_ZOOM_PRESETS.map(preset => (
                        <button
                          key={preset}
                          type="button"
                          className="ttv-segmented-btn"
                          aria-pressed={activeZoom === preset}
                          title={preset === 'full' ? 'Full track' : `${preset} bars`}
                          onClick={() => applyZoomPreset(preset)}
                        >
                          {zoomPresetLabel(preset)}
                        </button>
                      ))}
                    </div>
                    <div className="ttv-toolbar-actions">
                      <button type="button" className="ttv-icon-btn ttv-window-step ttv-window-step--previous" onClick={() => stepWindow(-1)} disabled={atStart} aria-label="Previous window" title="Previous window">
                        <AppIcon kind="chevronRight" aria-hidden="true" />
                      </button>
                      <button type="button" className="ttv-icon-btn ttv-window-step" onClick={() => stepWindow(1)} disabled={atEnd} aria-label="Next window" title="Next window">
                        <AppIcon kind="chevronRight" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </header>
                <DetailRuler model={model} viewport={viewport} />
                </div>

                {/* The playhead line spans every lane, so it stays visible however far the lanes are scrolled. */}
                <div className="ttv-detail-lanes">
                  <div className="ttv-detail-playhead-line" aria-hidden="true" />

                  <TimelineRow model={model} label="Waveform" count={0} height={42} spec={WAVEFORM_SPEC} viewport={viewport} />
                  <TrackTimelineMotifs onSeek={seekAndCenter} onSelectionChange={reportMotifSelection} onArrangementSelectionChange={reportArrangementSelection} cueMarkers={cueMarkers} nativeSections={motifMatches ? motif.nativeSections : null} input={motifInput} result={motifResult} state={motif} engine={engine} model={model} viewport={viewport} />
                  <TrackTimelineMelodic viewport={viewport} onSeek={seekAndCenter} onSelectionChange={reportMelodicSelection} />

                  {groups.map(group => (
                    <TimelineGroup
                      key={group.id}
                      group={group}
                      model={model}
                      viewport={viewport}
                      collapsed={collapsed[group.id] ?? group.defaultCollapsed}
                      onToggle={() => setCollapsed(current => ({ ...current, [group.id]: !current[group.id] }))}
                    />
                  ))}
                </div>
              </section>
            </main>
          </div>
        </section>
      </div>

      <footer className="ttv-status-bar">
        <span ref={statusTimeRef} className="ttv-status-time">{formatTime(0)}</span>
        <span className="ttv-status-selection" aria-live="polite">{statusSelection?.text}</span>
      </footer>

      <TrackTimelineAnalysisDrawer id={analysisDrawerId} open={analysisOpen} onClose={closeAnalysis}>
        <MusicIntelligenceDiagnosticsPanel
          ungrouped
          beatGridAnalysis={analysis}
          beatGridStale={engine.currentTrack?.analysisRuntime.gridStale ?? analysis.gridStale ?? false}
          headerRowLabel="Track"
          headerRow={(
            <TrackInfoGrid model={model} trackTitle={trackTitle} artistName={artistName} positionRef={playheadTimeRef} />
          )}
        />
      </TrackTimelineAnalysisDrawer>

      {notificationsOpen && <NotificationDrawer cards={notificationCards} onClose={closeNotifications} />}
    </div>
  )
}
