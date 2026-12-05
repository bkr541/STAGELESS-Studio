export type ReactHeaderQualityTier = 'low' | 'medium' | 'high'

/** Maps the live presentation rate to the three header quality tiers. */
export function qualityTierForFps(fps: number): ReactHeaderQualityTier {
  if (fps <= 0 || fps >= 55) return 'high'
  return fps >= 30 ? 'medium' : 'low'
}

export function MetricChip({
  label,
  value,
  title,
  level,
  metric,
}: {
  label: string
  value: string
  title: string
  /** Null when there is nothing to grade (no quality tier is reported). */
  level: ReactHeaderQualityTier | null
  metric: 'fps' | 'frame-time' | 'quality'
}) {
  return (
    <span
      className="vsm-settings-btn vz-header-status-chip vz-header-chip vz-header-cpu vz-header-performance-metric"
      data-performance-metric={metric}
      data-cpu-level={level ?? undefined}
      title={title}
      aria-label={`${label} ${value}`}
    >
      <span className="vz-header-cpu-label" aria-hidden="true">{label}</span>
      <span className="vz-header-cpu-value" aria-hidden="true">{value}</span>
    </span>
  )
}

/** The frame rate and frame time the header shows (null = not measured yet); the same rule buildReactHeaderMetrics uses. */
export function headerRenderReading(fps: number, frameTimeMs?: number | null): { fps: number | null; frameMs: number | null } {
  const validFps = Number.isFinite(fps) && fps > 0 ? fps : null
  const frameMs = frameTimeMs != null && Number.isFinite(frameTimeMs) && frameTimeMs > 0 ? frameTimeMs : validFps == null ? null : 1000 / validFps
  return { fps: validFps, frameMs }
}

type MetricChipProps = Parameters<typeof MetricChip>[0]

/** The three performance readings (FPS, Frame Time, Quality) as chip props, so a header can lay them out as it likes. */
export function buildReactHeaderMetrics({
  fps,
  frameTimeMs,
  qualityTier = null,
}: {
  fps: number
  frameTimeMs?: number | null
  /** The tier the engine reports it is rendering at. Never derived from the frame rate: null shows as a dash. */
  qualityTier?: ReactHeaderQualityTier | null
}): { fps: MetricChipProps; frameTime: MetricChipProps; quality: MetricChipProps } {
  const validFps = Number.isFinite(fps) && fps > 0 ? fps : null
  const measuredFrameTime = frameTimeMs != null && Number.isFinite(frameTimeMs) && frameTimeMs > 0
    ? frameTimeMs
    : validFps == null ? null : 1000 / validFps
  const fpsText = validFps == null ? '—' : `${Math.round(validFps)}`
  const frameTimeText = measuredFrameTime == null ? '—' : `${measuredFrameTime.toFixed(1)} ms`
  const fpsLevel = qualityTierForFps(validFps ?? 0)
  return {
    fps: { label: 'FPS', value: fpsText, title: validFps == null ? 'Measuring frames per second…' : `${validFps.toFixed(1)} frames per second`, level: fpsLevel, metric: 'fps' },
    frameTime: { label: 'FRAME TIME', value: frameTimeText, title: measuredFrameTime == null ? 'Measuring frame time…' : `Average frame time ${measuredFrameTime.toFixed(1)} milliseconds`, level: fpsLevel, metric: 'frame-time' },
    quality: { label: 'QUALITY', value: qualityTier ?? '—', title: qualityTier ? `Active quality tier: ${qualityTier}` : 'Quality is not reported', level: qualityTier, metric: 'quality' },
  }
}

export function ReactHeaderPerformanceStatus(props: {
  fps: number
  frameTimeMs?: number | null
  qualityTier?: ReactHeaderQualityTier | null
}) {
  const metrics = buildReactHeaderMetrics(props)
  return (
    <>
      <MetricChip {...metrics.fps} />
      <MetricChip {...metrics.frameTime} />
      <MetricChip {...metrics.quality} />
    </>
  )
}
