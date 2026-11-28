import type { ArrangementArtifact, ArrangementFrame } from './types'
let artifact: ArrangementArtifact | null = null
/** Small process-local provider. The analysis lifecycle owns publication and invalidation. */
export const publishArrangement = (value: ArrangementArtifact | null) => { artifact = value }
export const getArrangementArtifact = (trackId: string | null, baseRevision?: string | null) => artifact && artifact.trackId === trackId && (!baseRevision || artifact.baseAnalysisRevision === baseRevision) ? artifact : null
export function atTime<T extends { startSec: number; endSec: number }>(list: readonly T[], time: number): T | null {
  let lo = 0, hi = list.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].startSec <= time) lo = m + 1; else hi = m }
  const item = list[lo - 1]; return item && time < item.endSec ? item : null
}
export function sampleArrangement(value: ArrangementArtifact, timeSec: number): ArrangementFrame {
  const active = intervalsAt(value.occurrences, timeSec, 12)
  // Sound intervals are short; bounded backward query avoids scanning the full artifact each render.
  let lo = 0, hi = value.sounds.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (value.sounds[m].startSec <= timeSec) lo = m + 1; else hi = m }
  const sounds = []
  for (let i = lo - 1; i >= 0 && value.sounds[i].startSec >= timeSec - 6 && sounds.length < 24; i--) if (value.sounds[i].endSec > timeSec) sounds.push(value.sounds[i])
  return Object.freeze({ trackId: value.trackId, revision: value.revision, timeSec, chapter: atTime(value.chapters, timeSec), activeLayerActivityIds: Object.freeze(intervalsAt(value.activity,timeSec,12).map(a=>a.id)), activeMotifIds: Object.freeze([...new Set(active.map(o => o.motifId))]), activeOccurrenceIds: Object.freeze(active.map(o => o.id)), activeRestIds: Object.freeze(value.rests.filter(r => r.startSec <= timeSec && r.endSec > timeSec).map(r => r.id)), activeSoundEvents: Object.freeze(sounds), capability: 'offline' })
}

const indexes = new WeakMap<object, Float64Array>()
export function intervalsAt<T extends { startSec: number; endSec: number }>(list: readonly T[], time: number, limit = 24): T[] {
  let prefix = indexes.get(list)
  if (!prefix) { prefix = new Float64Array(list.length); let end = -Infinity; list.forEach((v,i)=>{end=Math.max(end,v.endSec);prefix![i]=end});indexes.set(list,prefix) }
  let lo=0,hi=list.length
  while(lo<hi){const m=(lo+hi)>>1;if(list[m].startSec<=time)lo=m+1;else hi=m}
  const result:T[]=[]
  for(let i=lo-1;i>=0&&prefix[i]>time&&result.length<limit;i--)if(list[i].endSec>time)result.push(list[i])
  return result
}
