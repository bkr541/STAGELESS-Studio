import { BASIC_PITCH, MELODIC_LIMITS } from './config'
import { MELODIC_ALGORITHM_VERSION, type MelodicArtifact } from './types'
const roles = new Set(['bass', 'lead', 'harmony', 'vocal', 'other', 'unknown'])
const evidence = new Set(['mix-polyphonic', 'mix-dominant', 'low-register-heuristic', 'isolated-stem'])
const hash = (s: unknown) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
const score = (s: unknown) => s === null || typeof s === 'number' && Number.isFinite(s) && s >= 0 && s <= 1
export function validMelodicArtifact(value: unknown): value is MelodicArtifact {
  try {
    const a = value as MelodicArtifact
    if (!a || a.schemaVersion !== 1 || a.algorithmVersion !== MELODIC_ALGORITHM_VERSION || !hash(a.revision) || !hash(a.contentKey)
      || !Number.isFinite(a.durationSec) || a.durationSec <= 0 || a.durationSec > MELODIC_LIMITS.durationSec || !Number.isFinite(Date.parse(a.createdAt))
      || !['polyphonic', 'heuristic', 'separated'].includes(a.mode) || a.model?.sha256 !== BASIC_PITCH.sha256 || !hash(a.model.configHash)
      || a.model.id !== BASIC_PITCH.id || a.model.version !== BASIC_PITCH.version || a.model.backend !== 'onnx-wasm'
      || !Array.isArray(a.notes) || a.notes.length > MELODIC_LIMITS.notes || !Array.isArray(a.streams) || a.streams.length !== 1 || a.streams[0].id !== 'mix' || a.streams[0].evidence !== 'mix-polyphonic') return false
    const bounded = (v: number) => Number.isFinite(v) && v >= 0 && v <= a.durationSec
    const c = a.coverage, d = a.diagnostics
    if (!c || !bounded(c.startSec) || !bounded(c.endSec) || c.endSec < c.startSec || typeof c.complete !== 'boolean' || c.complete && (c.startSec !== 0 || c.endSec !== a.durationSec)
      || !d || d.noteCount !== a.notes.length || !Number.isFinite(d.processingMs) || d.processingMs < 0 || !Array.isArray(d.warningCodes) || d.warningCodes.length > 32 || !d.warningCodes.every(s => typeof s === 'string' && s.length < 200)
      || !Number.isInteger(d.rejectedNotes) || d.rejectedNotes < 0 || !Number.isInteger(d.mergedNotes) || d.mergedNotes < 0 || typeof d.truncated !== 'boolean' || typeof d.roleMethod !== 'string'
      || d.timingResolutionSec !== null && (!Number.isFinite(d.timingResolutionSec) || d.timingResolutionSec <= 0)) return false
    const ids = new Set<string>()
    let min = Infinity, max = -Infinity
    for (let i = 0; i < a.notes.length; i++) {
      const n = a.notes[i], p = a.notes[i - 1]
      if (!n || typeof n.id !== 'string' || !n.id.length || n.id.length > 160 || ids.has(n.id) || !bounded(n.startSec) || !bounded(n.endSec) || n.endSec <= n.startSec
        || !Number.isInteger(n.midi) || n.midi < 0 || n.midi > 127 || typeof n.strength !== 'number' || !score(n.strength) || !score(n.pitchConfidence) || !score(n.roleConfidence)
        || !roles.has(n.role) || !evidence.has(n.evidence) || n.streamId !== 'mix' || n.evidence !== 'mix-polyphonic' || n.role === 'vocal'
        || p && (n.startSec < p.startSec || n.startSec === p.startSec && (n.endSec < p.endSec || n.endSec === p.endSec && n.midi < p.midi))) return false
      if (n.bends && (!Array.isArray(n.bends) || n.bends.length > 128 || !n.bends.every((b: { offsetSec: number; cents: number }, j: number) => Number.isFinite(b.offsetSec) && b.offsetSec >= 0 && b.offsetSec <= n.endSec - n.startSec && (!j || b.offsetSec > n.bends![j - 1].offsetSec) && Number.isFinite(b.cents) && Math.abs(b.cents) <= 1200))) return false
      if (n.pitchEvidence && (n.pitchEvidence.method !== 'pcm-fundamental-v1' || typeof n.pitchEvidence.fundamentalRatio !== 'number' || !score(n.pitchEvidence.fundamentalRatio) || typeof n.pitchEvidence.stable !== 'boolean')) return false
      ids.add(n.id); min = Math.min(min, n.midi); max = Math.max(max, n.midi)
    }
    return d.pitchMin === (a.notes.length ? min : null) && d.pitchMax === (a.notes.length ? max : null)
  } catch { return false }
}
interface Row { key: string; scope: string; result: MelodicArtifact; access: number; bytes: number }
const memory = new Map<string, Row>()
function remember(row: Row): void {
  memory.delete(row.key); memory.set(row.key, row)
  let bytes = 0
  for (const r of [...memory.values()].reverse()) { bytes += r.bytes; if (bytes > MELODIC_LIMITS.cacheBytes) memory.delete(r.key) }
  while (memory.size > MELODIC_LIMITS.cacheRecords) memory.delete(memory.keys().next().value!)
}
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('stageless-melodic-analysis', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('results', { keyPath: 'key' })
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Melodic cache blocked.'))
  })
}
export async function readMelodic(scope: string, revision: string): Promise<{ result: MelodicArtifact; persistent: boolean } | null> {
  const key = `${scope}:${revision}`
  let db: IDBDatabase | undefined
  try {
    db = await open()
    const row = await new Promise<Row | undefined>((resolve, reject) => {
      const tx = db!.transaction('results', 'readwrite'), store = tx.objectStore('results'), request = store.get(key)
      let row: Row | undefined
      request.onsuccess = () => { row = request.result; if (row && row.scope === scope && row.result?.revision === revision && validMelodicArtifact(row.result)) { row.access = Date.now(); store.put(row) } else { row = undefined; store.delete(key) } }
      tx.oncomplete = () => resolve(row); tx.onerror = tx.onabort = () => reject(tx.error)
    })
    if (row) { remember(row); return { result: row.result, persistent: true } }
  } catch { /* Memory is intentionally bounded and account scoped. */ } finally { db?.close() }
  const row = memory.get(key)
  return row && validMelodicArtifact(row.result) ? { result: row.result, persistent: false } : null
}
export async function writeMelodic(scope: string, result: MelodicArtifact): Promise<boolean> {
  if (!validMelodicArtifact(result)) return false
  const row: Row = { key: `${scope}:${result.revision}`, scope, result, access: Date.now(), bytes: JSON.stringify(result).length * 2 }
  if (row.bytes > MELODIC_LIMITS.cacheBytes) return false
  remember(row)
  let db: IDBDatabase | undefined
  try {
    db = await open()
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction('results', 'readwrite'), store = tx.objectStore('results'), request = store.getAll()
      request.onsuccess = () => {
        const rows = [...(request.result as Row[]).filter(r => r.key !== row.key), row].sort((a, b) => b.access - a.access || a.key.localeCompare(b.key))
        let bytes = 0
        rows.forEach((r, i) => { bytes += r.bytes; if (i >= MELODIC_LIMITS.cacheRecords || bytes > MELODIC_LIMITS.cacheBytes) store.delete(r.key); else if (r === row) store.put(row) })
      }
      tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(tx.error)
    })
    return true
  } catch { return false } finally { db?.close() }
}
export async function deleteMelodic(scope: string, revision: string): Promise<void> {
  const key = `${scope}:${revision}`; memory.delete(key)
  let db: IDBDatabase | undefined
  try { db = await open(); await new Promise<void>((resolve, reject) => { const tx = db!.transaction('results', 'readwrite'); tx.objectStore('results').delete(key); tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(tx.error) }) } catch { /* Optional cache. */ } finally { db?.close() }
}
export const clearMelodicMemory = () => memory.clear()
