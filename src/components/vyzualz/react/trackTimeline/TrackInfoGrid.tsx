import { useEffect, useRef, type RefObject } from 'react'
import { useSharedAudio } from '../../../../context/AudioEngineContext'
import { formatTime } from './trackTimelineCanvas'
import type { TrackTimelineModel } from './trackTimelineModel'
import './trackInfoGrid.css'

function TrackInfoRow({ label, value, valueRef }: { label: string; value: string; valueRef?: RefObject<HTMLSpanElement> }) {
  return (
    <div className="ttv-track-info-row">
      <span className="ttv-track-info-label">{label}</span>
      <span ref={valueRef} className="ttv-track-info-value">{value}</span>
    </div>
  )
}

/**
 * The Track section of Audio Intelligence: the loaded track's title, length, tempo, key and counts. The Track Timeline and the Inspector's
 * Analysis tab both draw it from this component, so the two always list the same rows. `positionRef` is the Position value, which the
 * caller keeps current while the track plays.
 */
export function TrackInfoGrid({ model, trackTitle, artistName, positionRef }: {
  model: TrackTimelineModel
  trackTitle?: string | null
  artistName?: string | null
  positionRef: RefObject<HTMLSpanElement>
}) {
  return (
    <div className="ttv-track-info-grid">
      <TrackInfoRow label="Track Title" value={trackTitle?.trim() || model.meta.filename} />
      <TrackInfoRow label="Artist Name" value={artistName?.trim() || '—'} />
      <TrackInfoRow label="Length" value={formatTime(model.durationSec)} />
      <TrackInfoRow label="BPM" value={model.meta.bpm ? String(Math.round(model.meta.bpm)) : '—'} />
      <TrackInfoRow label="Time Signature" value={model.meta.timeSignature ? `${model.meta.timeSignature}/4` : '—'} />
      <TrackInfoRow label="Key" value={model.meta.dominantKey || '—'} />
      <TrackInfoRow label="Beats" value={model.beats.length.toLocaleString()} />
      <TrackInfoRow label="Sections" value={String(model.sections.length)} />
      <TrackInfoRow label="Sample Rate" value={model.meta.sampleRate ? `${Math.round(model.meta.sampleRate).toLocaleString()} Hz` : '—'} />
      <TrackInfoRow label="Position" value={`${formatTime(0)} / ${formatTime(model.durationSec)}`} valueRef={positionRef} />
    </div>
  )
}

/** Keeps a Position readout current from the audio engine's playhead (the Inspector has no timeline controller to do it). */
export function useTrackPositionReadout(positionRef: RefObject<HTMLSpanElement>, durationSec: number) {
  const engine = useSharedAudio()
  const engineRef = useRef(engine)
  engineRef.current = engine
  useEffect(() => {
    let frame = 0
    let last = Number.NaN
    const tick = () => {
      const node = positionRef.current
      if (node && durationSec > 0) {
        const time = Math.min(Math.max(engineRef.current.getCurrentTime(), 0), durationSec)
        if (!Number.isFinite(last) || Math.abs(time - last) >= 0.025) {
          node.textContent = `${formatTime(time)} / ${formatTime(durationSec)}`
          last = time
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [positionRef, durationSec])
}
