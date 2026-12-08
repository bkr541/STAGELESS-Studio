import { useMemo } from 'react'
import type { LinkDeckAnalysis } from '../../../../features/stagelessLink/linkDeckAnalysis'
import { LyricTrackTimelineWindow } from '../../../../features/lyrics/components/LyricTrackTimelineWindow'
import { TrackCueLanes, toOverviewCues } from '../../../../features/trackManager/TrackOverviewWorkstation'
// The timeline's section and lane label styles; the Link window copies the app's loaded styles when it opens.
import '../../../../styles/reactView.css'
import './stagelessLink.css'

/**
 * A deck's whole track on Track Manager's own Track Timeline: time, beats, sections, audio, hot cues, memory cues and lyrics, with the
 * live position as its playhead. Read-only: nothing here seeks Rekordbox.
 */
export function LinkTrackTimeline({ analysis, positionSec, message }: { analysis: LinkDeckAnalysis | null; positionSec: number | null; message: string }) {
  const detail = analysis?.detail
  const durationSec = detail?.durationSec ?? 0
  const cues = useMemo(() => toOverviewCues(detail?.cues ?? []), [detail])
  const lyricCues = useMemo(() => (analysis?.lyrics ?? []).map(cue => ({ id: cue.id, startMs: cue.startSec * 1000, endMs: cue.endSec * 1000, text: cue.text })), [analysis])
  const viewport = useMemo(() => ({ startSec: 0, endSec: Math.max(1, durationSec) }), [durationSec])
  if (!detail || !durationSec) return <div className="sl-timeline sl-timeline--empty"><p className="sl-none">{message}</p></div>
  return (
    <div className="sl-timeline">
      <LyricTrackTimelineWindow
        lanesOnly
        durationMs={durationSec * 1000}
        currentTimeMs={positionSec === null ? null : positionSec * 1000}
        zoom={1}
        sections={detail.sections}
        beatGrid={detail.beatGrid}
        trackId={null}
        trackUrl={null}
        waveformPeaks={detail.peaks}
        waveformLoading={false}
        cueTimeline={<TrackCueLanes cues={cues} lyricCues={lyricCues} viewport={viewport} />}
      />
    </div>
  )
}
