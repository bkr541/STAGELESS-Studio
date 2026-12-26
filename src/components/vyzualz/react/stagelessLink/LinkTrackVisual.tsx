import { useMemo, type CSSProperties } from 'react'
import type { LinkDeckAnalysis } from '../../../../features/stagelessLink/linkDeckAnalysis'
import { useSectionColor } from '../../../../features/appearance/sectionColors'
import './stagelessLink.css'

const WAVE_BARS = 120
const MAX_TICKS = 64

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

/** The whole track: waveform with cue marks, bar grid, phrases and lyric timing, with the live position across them. */
export function LinkTrackVisual({ analysis, positionSec, message }: { analysis: LinkDeckAnalysis | null; positionSec: number | null; message: string }) {
  const sectionColor = useSectionColor()
  const detail = analysis?.detail
  const duration = detail?.durationSec ?? 0
  const bars = useMemo(() => (detail?.peaks ? reducePeaks(detail.peaks) : []), [detail])
  const ticks = useMemo(() => {
    const downbeats = detail?.beatGrid.filter(marker => marker.isDownbeat) ?? []
    const stride = Math.max(1, Math.ceil(downbeats.length / MAX_TICKS))
    return downbeats.filter((_, index) => index % stride === 0)
  }, [detail])
  if (!analysis || !detail || !duration) return <div className="sl-visual sl-visual--empty"><p className="sl-none">{message}</p></div>

  const at = (seconds: number) => `${Math.max(0, Math.min(100, (seconds / duration) * 100))}%`
  const span = (startSec: number, endSec: number): CSSProperties => ({ left: at(startSec), width: `calc(${at(Math.max(0, endSec - startSec))} - 2px)` })
  const progress = positionSec === null ? 0 : Math.max(0, Math.min(1, positionSec / duration))
  return (
    <div className="sl-visual">
      <div className="sl-visual-lanes">
        <div className="sl-wave" aria-label="Waveform">
          {bars.length ? (
            <svg viewBox={`0 0 ${bars.length} 100`} preserveAspectRatio="none" aria-hidden="true">
              {bars.map((peak, index) => {
                const height = Math.max(3, peak * 100)
                return <rect key={index} className={index / bars.length < progress ? 'sl-wave-played' : 'sl-wave-ahead'} x={index + 0.2} y={(100 - height) / 2} width={0.6} height={height} />
              })}
            </svg>
          ) : <p className="sl-none">No waveform imported</p>}
          {detail.cues.map((cue, index) => (
            <i key={index} className="sl-wave-cue" data-kind={cue.kind} style={{ left: at(cue.startSec), ...(cue.color ? { background: cue.color } : {}) }} title={`${cue.kind.replace('_', ' ')}${cue.slot ? ` ${cue.slot}` : ''}${cue.name ? ` · ${cue.name}` : ''}`} />
          ))}
        </div>
        <div className="sl-grid" aria-label="Bar grid">
          {ticks.map((marker, index) => <i key={marker.timeSec} data-major={index % 4 === 0 || undefined} style={{ left: at(marker.timeSec) }} />)}
        </div>
        <div className="sl-lane" aria-label="Phrases">
          {detail.sections.map(section => (
            <span key={section.id} className="sl-phrase" style={{ ...span(section.startSec, section.endSec), '--section-color': sectionColor(section) } as CSSProperties} title={section.label}>{section.label.toUpperCase()}</span>
          ))}
        </div>
        <div className="sl-lane" aria-label="Lyrics">
          {analysis.lyrics.length
            ? analysis.lyrics.map(cue => <span key={cue.id} className="sl-lyric" style={span(cue.startSec, cue.endSec)} title={cue.text} />)
            : detail.sections.map(section => <span key={section.id} className="sl-lyric sl-lyric--none" style={span(section.startSec, section.endSec)} title="No lyrics in your library for this track" />)}
        </div>
        {positionSec !== null && <i className="sl-playhead" style={{ left: `${progress * 100}%` }} />}
      </div>
    </div>
  )
}
