import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { retryArrangementAnalysis, useArrangementStore } from '../../../../features/musicIntelligence/arrangement/scheduling'
import { getMusicalScoreSnapshot, subscribeMusicalPerformance } from '../../cinema2/choreography/musical/integration'
import type { MotifInput } from '../../../../features/musicIntelligence/motif/types'
import type { TrackTimelineViewport } from './trackTimelineViewport'
import { Lane, type Item, type LaneVariant } from './TrackTimelineMotifs'
import { useSectionColor } from '../../../../features/appearance/sectionColors'
import { TimelineGroupHeading } from './TrackTimelineGroupHeader'
import { TTV, motifColor } from './trackTimelineStyle'
const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)
export function TrackTimelineArrangement({ input, viewport, onSeek }: { input: MotifInput | null; viewport: TrackTimelineViewport; onSeek: (time: number) => void }) {
  const state = useArrangementStore(), activeScore = useSyncExternalStore(subscribeMusicalPerformance, getMusicalScoreSnapshot, () => null)
  const artifact = input && state.result?.motifRevision === input.revision && state.result.trackId === input.trackId ? state.result : null
  const score = artifact && activeScore?.artifact.revision === artifact.revision ? activeScore : null
  const presetLabel=score?.presetId.split('.').at(-1)?.replaceAll('-',' ') ?? ''
  const [selected, setSelected] = useState<Item | null>(null)
  const sectionColor = useSectionColor()
  useEffect(() => setSelected(null), [artifact?.revision, score?.revision])
  const rows = useMemo(() => {
    if (!artifact) return []
    const rows: { label: string; variant?: LaneVariant; items: Item[] }[] = [
      { label:'Arrangement roles',variant:'banded',items:artifact.chapters.map(c=>({start:c.startSec,end:c.endSec,label:`${sentence(c.role)} · ${c.occurrence>1?'return':'establish'}`,color:sectionColor({type:c.role,label:c.role}),family:c.passageFamilyId,details:[`Policy role: ${c.role}`,`Evidence: ${c.source}`,`Source confidence: ${c.confidence??'unavailable'}`,`Development: ${c.development.toFixed(2)}`]})) },
      { label:'Ordered motifs',items:artifact.occurrences.map(o=>({start:o.startSec,end:o.endSec,label:`${o.motifId} · ${o.relation}`,family:o.motifId,color:TTV.ordered,details:[`${o.lane} ordered sequence; ${o.relation}`,`Composite similarity: ${o.similarity.toFixed(3)}`,`${o.soundEventIds.length} measured events`,...o.soundEventIds]})) },
      { label:'Layer activity',items:artifact.activity.map(a=>({start:a.startSec,end:a.endSec,label:`${a.familyId} · ${a.state}`,family:a.familyId,color:motifColor(a.familyId),details:[`${a.lane} activity; ${a.state}`,`Occurrence ${a.occurrence}`,`${a.eventIds.length} measured attacks`]})) },
      { label:'Layer changes',variant:'change',items:artifact.changes.map(c=>({start:c.timeSec,end:c.timeSec,kind:'activity',color:TTV.change,label:`${c.familyId} · ${c.state}`,family:c.familyId,details:[`${c.lane} ${c.state}`,`Family: ${c.familyId}`]})) },
      { label:'Visual rests',items:artifact.rests.map(r=>({start:r.startSec,end:r.endSec,label:sentence(r.kind.replaceAll('_',' ')),role:'rest',details:[`Rest: ${r.kind}`,`Source confidence: ${r.confidence??'unavailable'}`]})) },
    ]
    if (score) {
      for (const role of ['primary','secondary','accent','impact'] as const) rows.push({label:`Score · ${role}`,items:score.cues.filter(c=>c.role===role).map(c=>({start:c.startSec,end:c.endSec,label:c.motifId??c.familyId??c.source.replaceAll('_',' '),family:c.motifId??c.familyId,details:[`Compiled score for active scene: ${score.presetId}`,`Source: ${c.source} · ${c.sourceId}`,`Gesture: ${c.bindingId} · ${c.sequence}`,`Targets: ${c.targetIds.join(', ')}`,`Authored strength: ${c.strength.toFixed(3)}`]}))})
      if(score.camera)rows.push({label:'Camera intent',items:score.camera.intents.map(c=>({start:c.startSec,end:c.endSec,color:TTV.tonal,label:c.mode.replaceAll('_',' '),details:[`Authored camera intent: ${c.mode}`,`Target: ${score.camera!.targetId}`,`Evidence: ${c.evidence}`,`Bounds: dolly ${score.camera!.maxDolly}; orbit ${score.camera!.maxOrbitDegrees}°`]}))})
      rows.push({label:'Parent composition',items:score.patterns.map(p=>({start:p.startSec,end:p.endSec,color:TTV.passage,label:p.pattern,details:[`Authored parent pattern: ${p.pattern}`,`Chapter: ${p.chapterId}`]}))})
    }
    return rows
  }, [artifact, score, sectionColor])
  return <details className="ttv-arrangement-group">
    <summary className="ttv-group-header"><TimelineGroupHeading title="Arrangement &amp; performance" meta={artifact?`${artifact.motifs.length} ordered motifs · ${artifact.occurrences.length} occurrences`:state.status} /></summary>
    {state.status==='failed' && <div className="ttv-motif-tools"><button type="button" onClick={retryArrangementAnalysis}>Retry arrangement analysis</button></div>}
    {!artifact && <p className="ttv-motif-availability">Arrangement analysis {state.status === 'pending' ? 'pending' : 'unavailable'}</p>}
    {rows.map(row=><Lane key={row.label} label={row.label} variant={row.variant} items={row.items} viewport={viewport} selected={selected} onSelect={item=>{setSelected(item);onSeek(item.start)}} onSeek={onSeek}/>)}
    {artifact && <div className="ttv-motif-inspector" aria-label="Arrangement inspector" aria-live="polite">
      <strong>{score?`Compiled score · ${presetLabel}`:'Arrangement available · no enhanced scene active'}</strong>
      {selected && <><div>{selected.label} · {selected.start.toFixed(3)}–{selected.end.toFixed(3)} s</div>{selected.details.map((d,i)=><div key={i}>{d}</div>)}</>}
      {artifact.diagnostics.map((d,i)=><div key={i}>{d}</div>)}
    </div>}
  </details>
}
