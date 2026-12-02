import { HEADER_HISTORY_WINDOW_MS, type HeaderHistoryPoint } from '../../../stores/headerPerformanceHistory'

const WIDTH = 300
const HEIGHT = 44

/** The path for the points inside the window, broken wherever readings stop for longer than `gapMs`. */
export function sparklinePath(points: readonly HeaderHistoryPoint[], now: number, min: number, max: number, gapMs: number): { line: string; area: string } {
  const start = now - HEADER_HISTORY_WINDOW_MS, span = Math.max(1e-6, max - min)
  const x = (t: number) => ((t - start) / HEADER_HISTORY_WINDOW_MS) * WIDTH
  const y = (v: number) => HEIGHT - 1 - Math.max(0, Math.min(1, (v - min) / span)) * (HEIGHT - 2)
  let line = '', area = '', run: HeaderHistoryPoint[] = []
  const flush = () => {
    if (run.length) {
      const d = run.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')
      line += d
      // A single reading has no width to fill; it is drawn as a short mark.
      if (run.length > 1) area += `${d}L${x(run[run.length - 1]!.t).toFixed(1)} ${HEIGHT}L${x(run[0]!.t).toFixed(1)} ${HEIGHT}Z`
      else line += `l2 0`
    }
    run = []
  }
  for (const point of points) {
    if (point.t < start || point.t > now) continue
    if (run.length && point.t - run[run.length - 1]!.t > gapMs) flush()
    run.push(point)
  }
  flush()
  return { line, area }
}

/** A 30-second line chart: the newest reading is at the right edge and the window scrolls left as time passes. */
export function HeaderSparkline({ points, now, min = 0, max, gapMs, thresholds = [], label, className }: {
  points: readonly HeaderHistoryPoint[]
  now: number
  min?: number
  max: number
  /** A pause in readings longer than this breaks the line instead of joining across it. */
  gapMs: number
  /** Dashed reference lines, drawn only when inside the range. */
  thresholds?: readonly number[]
  /** The accessible description (the chart is otherwise only a picture). */
  label: string
  className?: string
}) {
  const { line, area } = sparklinePath(points, now, min, max, gapMs)
  const span = Math.max(1e-6, max - min)
  return <svg className={`vz-sparkline${className ? ` ${className}` : ''}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={label} data-points={points.length}>
    {thresholds.filter(value => value > min && value < max).map(value => {
      const y = HEIGHT - 1 - ((value - min) / span) * (HEIGHT - 2)
      return <line key={value} className="vz-sparkline-threshold" x1="0" x2={WIDTH} y1={y} y2={y} />
    })}
    <path className="vz-sparkline-area" d={area} />
    <path className="vz-sparkline-line" d={line} />
  </svg>
}
