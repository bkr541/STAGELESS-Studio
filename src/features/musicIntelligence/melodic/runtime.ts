import { MELODIC_LIMITS } from './config'
import { lowerBound, MelodicNoteIndex } from './noteIndex'
import type { MelodicArtifact, MelodicFrame, MelodicRole } from './types'
export interface MelodicCursor { revision: string; epoch: number; timeSec: number; playing: boolean; trackId: string; sourceId: string; zeroOnsetsEmitted: boolean }
let binding: { artifact: MelodicArtifact; index: MelodicNoteIndex; roles: ReadonlySet<MelodicRole>; trackId: string; sourceId: string } | null = null
let epoch = 0
let cursor: MelodicCursor | null = null
export function bindMelodicArtifact(artifact: MelodicArtifact, trackId: string, sourceId: string): void {
  if (binding?.artifact.revision === artifact.revision && binding.trackId === trackId && binding.sourceId === sourceId) return
  // Freeze once, never clone the full artifact per frame. Cache restoration is validated before binding.
  artifact.notes.forEach(n => { if (n.pitchEvidence) Object.freeze(n.pitchEvidence); n.bends?.forEach(Object.freeze); if (n.bends) Object.freeze(n.bends); Object.freeze(n) })
  Object.freeze(artifact.notes)
  binding = { artifact, index: new MelodicNoteIndex(artifact.notes), roles: new Set(artifact.notes.map(n => n.role)), trackId, sourceId }; epoch++; cursor = null
}
export function clearMelodicBinding(): void { binding = null; epoch++; cursor = null }
export function resetMelodicContinuity(): void { epoch++; cursor = null }
export const getMelodicArtifact = (trackId: string | null, sourceId: string | null) => binding?.trackId === trackId && binding.sourceId === sourceId ? binding.artifact : null
export const queryMelodicRange = (trackId: string, sourceId: string, left: number, right: number, limit = Infinity) => binding?.trackId === trackId && binding.sourceId === sourceId ? binding.index.range(left, right, limit) : []
export function melodicCursor(frame: MelodicFrame): MelodicCursor {
  return { revision: frame.revision, epoch: frame.epoch, timeSec: frame.timeSec, playing: frame.playing, trackId: frame.trackId, sourceId: frame.sourceId, zeroOnsetsEmitted: frame.zeroOnsetsEmitted }
}
/** Each consumer owns its crossing cursor. Missed MI publications cannot discard short edges. */
export function readMelodicBetween(trackId: string, sourceId: string, from: MelodicCursor | null, timeSec: number, playing: boolean): MelodicFrame | null {
  if (!binding || binding.trackId !== trackId || binding.sourceId !== sourceId || !Number.isFinite(timeSec) || timeSec < 0) return null
  const { artifact: a, index } = binding, limits = MELODIC_LIMITS
  const continuous = from?.revision === a.revision && from.epoch === epoch && from.trackId === trackId && from.sourceId === sourceId && timeSec >= from.timeSec
  const allActive = index.range(timeSec, timeSec + Number.EPSILON * Math.max(1, timeSec), limits.active + 1), activeNotes = allActive.slice(0, limits.active)
  const active = Object.freeze(activeNotes.map(note => {
    const elapsedSec = timeSec - note.startSec
    let cents: number | null = null
    if (note.bends?.length) {
      const at = lowerBound(note.bends, elapsedSec, b => b.offsetSec, true), left = note.bends[Math.max(0, at - 1)], right = note.bends[Math.min(note.bends.length - 1, at)]
      const ratio = right.offsetSec === left.offsetSec ? 0 : Math.max(0, Math.min(1, (elapsedSec - left.offsetSec) / (right.offsetSec - left.offsetSec)))
      cents = left.cents + (right.cents - left.cents) * ratio
    }
    return Object.freeze({ ...note, elapsedSec, remainingSec: note.endSec - timeSec, progress: Math.max(0, Math.min(1, elapsedSec / (note.endSec - note.startSec))), currentCents: cents })
  }))
  const endedRight = lowerBound(index.ended, timeSec, n => n.endSec, true), endedLeft = lowerBound(index.ended, timeSec - limits.historySec, n => n.endSec)
  const recent = Object.freeze(index.ended.slice(Math.max(endedLeft, endedRight - limits.recent), endedRight))
  const upcomingLeft = lowerBound(index.notes, timeSec, n => n.startSec, true), upcomingRight = lowerBound(index.notes, timeSec + limits.lookaheadSec, n => n.startSec, true)
  const upcoming = Object.freeze(index.notes.slice(upcomingLeft, Math.min(upcomingRight, upcomingLeft + limits.upcoming)))
  // At first publication, seed active state. Start at zero emits its onsets once only.
  const zeroStart = playing && timeSec === 0 && !(continuous && from!.zeroOnsetsEmitted)
  const emit = playing && (continuous && timeSec > from!.timeSec || zeroStart)
  const edgeLeft = emit ? lowerBound(index.boundaries, zeroStart ? -Number.EPSILON : from!.timeSec, n => n.timeSec, true) : 0
  const edgeRight = emit ? lowerBound(index.boundaries, timeSec, n => n.timeSec, true) : 0
  const edgeOverflow = edgeRight - edgeLeft > limits.events
  const events = Object.freeze(edgeOverflow ? [] : index.boundaries.slice(edgeLeft, edgeRight).map(e => Object.freeze({ id: `${a.revision}:${epoch}:${e.note.id}:${e.type}`, noteId: e.note.id, type: e.type, timeSec: e.timeSec, midi: e.note.midi, role: e.note.role, strength: e.note.strength })))
  const roles = Object.fromEntries((['bass', 'lead', 'harmony', 'vocal', 'other', 'unknown'] as MelodicRole[]).map(role => {
    const sounding = active.filter(n => n.role === role), dominant = [...sounding].sort((a, b) => b.strength - a.strength || a.id.localeCompare(b.id))[0]
    return [role, Object.freeze({ available: binding!.roles.has(role), activeCount: sounding.length, dominantMidi: dominant?.midi ?? null, confidence: dominant?.roleConfidence ?? null })]
  })) as MelodicFrame['roles']
  return Object.freeze({ trackId, sourceId, revision: a.revision, contentKey: a.contentKey, timeSec, mode: a.mode, epoch, playing, zeroOnsetsEmitted: zeroStart || continuous && from!.zeroOnsetsEmitted,
    active, recent, upcoming, events, roles: Object.freeze(roles), polyphony: allActive.length,
    pitchRange: a.diagnostics.pitchMin === null || a.diagnostics.pitchMax === null ? null : Object.freeze({ min: a.diagnostics.pitchMin, max: a.diagnostics.pitchMax }),
    window: Object.freeze({ historySec: limits.historySec, lookaheadSec: limits.lookaheadSec, complete: a.coverage.endSec >= Math.min(a.durationSec, timeSec + limits.lookaheadSec), overflow: edgeOverflow || allActive.length > limits.active || endedRight - endedLeft > limits.recent || upcomingRight - upcomingLeft > limits.upcoming }),
    discontinuity: !continuous, coverageComplete: a.coverage.complete,
  })
}
export function sampleMelodicAt(trackId: string | null, sourceId: string | null, timeSec: number, playing: boolean): MelodicFrame | null {
  if (!trackId || !sourceId) return null
  if (cursor && timeSec < cursor.timeSec) resetMelodicContinuity()
  const frame = readMelodicBetween(trackId, sourceId, cursor, timeSec, playing)
  if (frame) cursor = melodicCursor(frame)
  return frame
}
