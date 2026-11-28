import { ARRANGEMENT_VERSION, type ArrangementArtifact } from './types'
export function validArrangement(value: unknown): value is ArrangementArtifact {
  try {
    const a = value as ArrangementArtifact
    if (!a || a.schemaVersion !== 1 || a.algorithmVersion !== ARRANGEMENT_VERSION || typeof a.revision !== 'string' || typeof a.trackId !== 'string' || !Number.isFinite(a.durationSec) || a.durationSec <= 0) return false
    const intervals = [a.sounds, a.occurrences, a.activity, a.chapters, a.rests]
    if (intervals.some(list => !Array.isArray(list) || list.length > 16000 || !list.every((e, i) => typeof e.id === 'string' && Number.isFinite(e.startSec) && Number.isFinite(e.endSec) && e.startSec >= 0 && e.endSec >= e.startSec && e.endSec <= a.durationSec + .001 && (!i || list[i-1].startSec <= e.startSec)))) return false
    if (intervals.some(list => new Set(list.map(e => e.id)).size !== list.length)) return false
    if (typeof a.motifRevision!=='string'||typeof a.baseAnalysisRevision!=='string'||!Number.isFinite(Date.parse(a.createdAt)))return false
    const lanes=['low','percussion','tonal'],finiteNullable=(v:unknown)=>v===null||typeof v==='number'&&Number.isFinite(v)
    const soundIds=new Set(a.sounds.map(s=>s.id))
    if(!a.sounds.every(s=>lanes.includes(s.lane)&&(s.familyId===null||typeof s.familyId==='string')&&Number.isFinite(s.normalizedPeakLevel)&&s.normalizedPeakLevel>=0&&s.normalizedPeakLevel<=1&&finiteNullable(s.beat)&&finiteNullable(s.midi)&&finiteNullable(s.pitchProminence)&&[s.timbreDescriptor,s.envelopeDescriptor].every(d=>d===undefined||Array.isArray(d)&&d.length<=24&&d.every(Number.isFinite))))return false
    if(!Array.isArray(a.motifs)||!a.motifs.every((m:ArrangementArtifact['motifs'][number])=>typeof m.id==='string'&&lanes.includes(m.lane)&&Array.isArray(m.soundFamilyIds)&&m.soundFamilyIds.every((v:string)=>typeof v==='string')&&Array.isArray(m.occurrenceIds)&&Array.isArray(m.steps)&&m.steps.length>=2&&m.steps.length<=32&&m.steps.every((s:ArrangementArtifact['motifs'][number]['steps'][number])=>Number.isFinite(s.offsetSec)&&s.offsetSec>=0&&Number.isFinite(s.durationSec)&&s.durationSec>=0&&finiteNullable(s.beatOffset)&&finiteNullable(s.pitchMidi)&&Number.isFinite(s.strength))))return false
    const motifIds=new Set(a.motifs.map(m=>m.id))
    if(!a.occurrences.every(o=>motifIds.has(o.motifId)&&lanes.includes(o.lane)&&Number.isFinite(o.similarity)&&o.similarity>=0&&o.similarity<=1.000001&&['same','variant'].includes(o.relation)&&Array.isArray(o.soundEventIds)&&o.soundEventIds.every((id:string)=>soundIds.has(id))))return false
    if(!a.activity.every(v=>lanes.includes(v.lane)&&typeof v.familyId==='string'&&['entry','return'].includes(v.state)&&Array.isArray(v.eventIds)&&v.eventIds.every((id:string)=>soundIds.has(id))))return false
    if(!a.chapters.length||a.chapters[0].startSec!==0||a.chapters[a.chapters.length-1].endSec!==a.durationSec||!a.chapters.every(c=>['intro','groove','build','chorus','drop','contrast','outro','rest'].includes(c.role)&&Number.isFinite(c.development)&&c.development>=0&&c.development<=1))return false
    if(!a.rests.every(r=>['detected_stop','quiet','authored_visual_rest'].includes(r.kind)&&finiteNullable(r.confidence)))return false
    return Array.isArray(a.changes) && a.changes.length <= 32000 && a.changes.every(c=>typeof c.id==='string' && Number.isFinite(c.timeSec) && c.timeSec>=0 && c.timeSec<=a.durationSec+.001) && Array.isArray(a.motifs) && a.motifs.length <= 192 && Array.isArray(a.diagnostics) && Array.isArray(a.grid) && a.grid.every(e => Number.isFinite(e.timeSec) && Number.isFinite(e.beat)) && Array.isArray(a.impacts) && a.impacts.every(e => Number.isFinite(e.timeSec) && Number.isFinite(e.confidence))
  } catch { return false }
}
function database(): Promise<IDBDatabase> { return new Promise((resolve, reject) => { const r = indexedDB.open('stageless-arrangement', 1); r.onupgradeneeded = () => r.result.createObjectStore('artifacts', { keyPath: 'revision' }); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) }) }
export async function readArrangement(revision: string): Promise<ArrangementArtifact | null> {
  let db: IDBDatabase | undefined
  try { db = await database(); const value = await new Promise<unknown>((resolve, reject) => { const r = db!.transaction('artifacts').objectStore('artifacts').get(revision); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) }); return validArrangement(value) ? value : null } catch { return null } finally { db?.close() }
}
export async function writeArrangement(value: ArrangementArtifact): Promise<boolean> {
  if (!validArrangement(value)) return false
  let db: IDBDatabase | undefined
  try {
    db = await database()
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction('artifacts', 'readwrite'), store = tx.objectStore('artifacts'), r = store.getAll()
      r.onsuccess = () => { const list = [...r.result.filter((a: ArrangementArtifact) => a.revision !== value.revision), value].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)); let bytes = 0; list.forEach((a,i) => { bytes += JSON.stringify(a).length * 2; if (i >= 12 || bytes > 24*1024*1024) store.delete(a.revision); else if (a === value) store.put(a) }) }
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error)
    }); return true
  } catch { return false } finally { db?.close() }
}
