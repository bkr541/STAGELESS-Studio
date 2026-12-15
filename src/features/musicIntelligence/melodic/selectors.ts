import type { MelodicNote, MelodicRole } from './types'
import { melodicNoteLabel, midiToHz } from './noteEvents'
export const MELODIC_ROLE_LABELS: Readonly<Record<MelodicRole, string>> = { bass: 'Bass candidate', lead: 'Lead candidate', harmony: 'Harmony candidate', vocal: 'Verified vocal', other: 'Other pitched', unknown: 'Unknown' }
export const describeMelodicNote = (n: MelodicNote) => `${melodicNoteLabel(n.midi)} · MIDI ${n.midi} · ${midiToHz(n.midi).toFixed(2)} Hz · ${n.startSec.toFixed(3)}–${n.endSec.toFixed(3)} s · duration ${(n.endSec - n.startSec).toFixed(3)} s · ${MELODIC_ROLE_LABELS[n.role]} · ${n.evidence} · activation ${n.strength.toFixed(3)} · pitch confidence ${n.pitchConfidence?.toFixed(2) ?? 'unavailable'} · role score ${n.roleConfidence?.toFixed(2) ?? 'unavailable'}`
/** Optional label only. Note seconds and identifiers never depend on grid edits. */
export function melodicBeatCoordinate(timeSec: number, grid: readonly { time: number }[]): number | null {
  if (grid.length < 2 || timeSec < grid[0].time || timeSec > grid[grid.length - 1].time) return null
  let lo = 0, hi = grid.length - 1
  while (lo + 1 < hi) { const m = (lo + hi) >> 1; if (grid[m].time <= timeSec) lo = m; else hi = m }
  const span = grid[hi].time - grid[lo].time
  return span > 0 ? lo + (timeSec - grid[lo].time) / span : null
}
