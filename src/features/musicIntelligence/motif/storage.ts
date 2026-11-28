import { MOTIF_VERSION, type MotifAnalysis } from './types'
const MAX_RECORDS = 16, MAX_BYTES = 24 * 1024 * 1024
export function validMotif(value: unknown): value is MotifAnalysis {
  if (!value || typeof value !== 'object') return false
  const a = value as MotifAnalysis
  if (a.schemaVersion !== 1 || a.algorithmVersion !== MOTIF_VERSION || typeof a.trackId !== 'string' || typeof a.revision !== 'string' || !Number.isFinite(a.durationSec) || a.durationSec <= 0) return false
  if (!a.gridReference || !a.stats || !Array.isArray(a.warnings) || !Array.isArray(a.nativeSections)) return false
  const bounded = (t: number) => Number.isFinite(t) && t >= 0 && t <= a.durationSec + .001
  if (!Array.isArray(a.boundaries) || !a.boundaries.length || a.boundaries.length > 10000 || !a.boundaries.every((b, i) => bounded(b.timeSec) && (!i || b.timeSec > a.boundaries[i - 1].timeSec) && Array.isArray(b.reasons) && b.reasons.every(r => typeof r.label === 'string' && (r.sourceConfidence === null || Number.isFinite(r.sourceConfidence))))) return false
  if (a.boundaries[0].timeSec !== 0 || a.boundaries[a.boundaries.length - 1].timeSec !== a.durationSec) return false
  if (!Array.isArray(a.passages) || a.passages.length !== a.boundaries.length - 1 || !a.passages.every((p, i) => p.startSec === a.boundaries[i].timeSec && p.endSec === a.boundaries[i + 1].timeSec && ['rest', 'unmatched', 'recurrence_candidate'].includes(p.role) && (p.familyId === null || /^M\d+$/.test(p.familyId)) && Number.isFinite(p.meanBroadEnergy) && (p.durationBeats === null || Number.isFinite(p.durationBeats)) && (p.minWithinFamilySimilarity === null || Number.isFinite(p.minWithinFamilySimilarity)))) return false
  return (['low', 'percussion', 'tonal'] as const).every(lane => Array.isArray(a[lane]) && a[lane].length <= 2200 && a[lane].every((e, i) => e.lane === lane && [e.timbreDescriptor,e.envelopeDescriptor].every(d=>d===undefined || Array.isArray(d) && d.length<=24 && d.every(v=>Number.isFinite(v))) && bounded(e.startSec) && bounded(e.endSec) && e.endSec >= e.startSec && (!i || e.startSec >= a[lane][i - 1].startSec) && (e.familyId === null || /^[BDT]\d+$/.test(e.familyId)) && (e.midi === null || Number.isInteger(e.midi)) && (e.noteLabel === null || typeof e.noteLabel === 'string') && Number.isFinite(e.normalizedPeakLevel) && (e.pitchProminence === null || Number.isFinite(e.pitchProminence)) && (e.prototypeSimilarity === null || Number.isFinite(e.prototypeSimilarity))))
}
function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('stageless-motif-analysis', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('results', { keyPath: 'revision' })
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error)
  })
}
export async function readMotif(revision: string): Promise<MotifAnalysis | null> {
  let db: IDBDatabase | undefined
  try { db = await openStore(); const result = await new Promise<unknown>((resolve, reject) => { const req = db!.transaction('results').objectStore('results').get(revision); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) }); return validMotif(result) ? result : null } catch { return null } finally { db?.close() }
}
export async function writeMotif(result: MotifAnalysis): Promise<boolean> {
  if (!validMotif(result)) return false
  let db: IDBDatabase | undefined
  try {
    db = await openStore()
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction('results', 'readwrite'), store = tx.objectStore('results'), req = store.getAll()
      req.onsuccess = () => {
        const records = [...(req.result as MotifAnalysis[]).filter(a => a.revision !== result.revision), result].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        let bytes = 0
        records.forEach((a, i) => { bytes += JSON.stringify(a).length * 2; if (i >= MAX_RECORDS || bytes > MAX_BYTES) store.delete(a.revision); else if (a === result) store.put(a) })
      }
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error)
    }); return true
  } catch { return false } finally { db?.close() }
}
