import { useMemo, type CSSProperties } from 'react'
import type { LinkDeckAnalysis } from '../../../../features/stagelessLink/linkDeckAnalysis'
import { useSectionColor } from '../../../../features/appearance/sectionColors'
import { HOT_FALLBACK } from '../../../../features/trackManager/TrackOverviewWorkstation'
import './stagelessLink.css'

const WAVE_BARS = 180
const MAX_TICKS = 96
const RULER = [0, 0.25, 0.5, 0.75, 1]

/** A peak per drawn bar, the loudest of the stored peaks it covers. */
function reducePeaks(peaks: readonly number[]): number[] {
  const count = Math.min(WAVE_BARS, peaks.length)
  const bars = new Array<number>(count).fill(0)
  peaks.forEach((peak, index) => {
    const bar = Math.min(count - 1, Math.floor((index / peaks.length) * count))
    if (peak > bars[bar]!) bars[bar] = peak
  })
  return bars
}

const rulerTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/**
 * A deck's whole track from the library, with the live position across it. The focused deck shows every lane (time, bar grid, sections,
 * waveform, hot cues, memory cues and loops, lyrics); a compact deck shows the waveform alone. Read-only: nothing here seeks Rekordbox.
 */
export function LinkDeckLanes({ analysis, positionSec, progress, message, deckNumber, compact = false }: {
  analysis: LinkDeckAnalysis | null
  positionSec: number | null
  /** How far through the track Rekordbox says the deck is, shown when the library has no timeline to draw. */
  progress: number | null
  message: string
  deckNumber: number
  compact?: boolean
}) {
  const sectionColor = useSectionColor()
  const detail = analysis?.detail
  const duration = detail?.durationSec ?? 0
  const bars = useMemo(() => (detail?.peaks ? reducePeaks(detail.peaks) : []), [detail])
  // Bars, thinned on a long track so the marks stay apart; every fourth mark drawn is the stronger one.
  const ticks = useMemo(() => {
    const downbeats = detail?.beatGrid.filter(marker => marker.isDownbeat) ?? []
    const stride = Math.max(1, Math.ceil(downbeats.length / MAX_TICKS))
    return downbeats.filter((_, index) => index % stride === 0)
  }, [detail])

  if (!analysis || !detail || !duration) {
    return (
      <div className="sl-map sl-map--empty">
        <p className="sl-none">{message}</p>
        {progress !== null && (
          <div className="sl-progress" role="progressbar" aria-label={`Deck ${deckNumber} position`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></div>
        )}
      </div>
    )
  }

  const fraction = (seconds: number) => Math.max(0, Math.min(1, seconds / duration))
  const at = (seconds: number) => `${fraction(seconds) * 100}%`
  const span = (startSec: number, endSec: number): CSSProperties => ({ left: at(startSec), width: `calc(${at(Math.max(0, endSec - startSec))} - 3px)` })
  const played = positionSec === null ? 0 : fraction(positionSec)
  const playhead = positionSec === null ? null : <i className="sl-map-playhead" style={{ left: `${played * 100}%` }} />

  const wave = (
    <div className="sl-map-wave" aria-label="Waveform">
      {bars.length ? (
        <svg viewBox={`0 0 ${bars.length} 100`} preserveAspectRatio="none" aria-hidden="true">
          {bars.map((peak, index) => {
            const height = Math.max(3, peak * 100)
            return <rect key={index} className={index / bars.length < played ? 'sl-map-played' : 'sl-map-ahead'} x={index + 0.18} y={(100 - height) / 2} width={0.64} height={height} />
          })}
        </svg>
      ) : <p className="sl-none">No waveform imported</p>}
    </div>
  )

  if (compact) return <div className="sl-map sl-map--compact">{wave}{playhead}</div>

  const hotCues = detail.cues.filter(cue => cue.kind === 'hot_cue')
  const otherCues = detail.cues.filter(cue => cue.kind !== 'hot_cue')
  return (
    <div className="sl-map">
      <div className="sl-map-ruler" aria-label="Time">
        {RULER.map(point => <span key={point} style={{ left: `${point * 100}%`, transform: `translateX(-${point * 100}%)` }}>{rulerTime(point * duration)}</span>)}
      </div>
      <div className="sl-map-grid" aria-label="Bar grid">
        {ticks.map((marker, index) => <i key={marker.timeSec} data-major={index % 4 === 0 || undefined} style={{ left: at(marker.timeSec) }} />)}
      </div>
      <div className="sl-map-lane sl-map-sections" aria-label="Sections">
        {detail.sections.map(section => (
          <span key={section.id} style={{ ...span(section.startSec, section.endSec), '--section-color': sectionColor(section) } as CSSProperties} title={section.label}>{section.label.toUpperCase()}</span>
        ))}
      </div>
      {wave}
      <div className="sl-map-lane sl-map-hot" aria-label="Hot cue positions">
        {hotCues.map((cue, index) => (
          <span key={index} style={{ left: at(cue.startSec), background: cue.color || HOT_FALLBACK }} title={`Hot cue ${cue.slot ?? ''}${cue.name ? ` · ${cue.name}` : ''}`}>{cue.slot}</span>
        ))}
      </div>
      <div className="sl-map-lane sl-map-memory" aria-label="Memory cues and loops">
        {otherCues.map((cue, index) => (
          <i key={index} data-kind={cue.kind} style={{ left: at(cue.startSec), ...(cue.color ? { background: cue.color } : {}) }} title={`${cue.kind.replace('_', ' ')}${cue.name ? ` · ${cue.name}` : ''}`} />
        ))}
      </div>
      {analysis.lyrics.length > 0 && (
        <div className="sl-map-lane sl-map-lyrics" aria-label="Lyrics">
          {analysis.lyrics.map(cue => <span key={cue.id} style={span(cue.startSec, cue.endSec)} title={cue.text}>{cue.text}</span>)}
        </div>
      )}
      {playhead}
    </div>
  )
}
