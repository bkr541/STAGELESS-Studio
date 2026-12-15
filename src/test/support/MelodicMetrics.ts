import type { MelodicNote } from '../../features/musicIntelligence/melodic/types'
export interface NoteTruth { midi: number; startSec: number; endSec: number; role?: string }
const median = (values: number[]) => { if (!values.length) return null; values.sort((a, b) => a - b); const mid = Math.floor(values.length / 2); return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2 }
/** Maximum-cardinality one-to-one matching; never count multiple estimates as the same truth note. */
function match(truth: readonly NoteTruth[], notes: readonly MelodicNote[], offsets: boolean, exactPitch = true) {
  const assigned = new Int32Array(notes.length).fill(-1)
  const edges = truth.map(t => notes.map((n, i) => ({ n, i })).filter(({ n }) => (!exactPitch || n.midi === t.midi) && Math.abs(n.startSec - t.startSec) <= .05
    && (!offsets || Math.abs(n.endSec - t.endSec) <= Math.max(.05, .2 * (t.endSec - t.startSec))))
    .sort((a, b) => Math.abs(a.n.startSec - t.startSec) - Math.abs(b.n.startSec - t.startSec) || a.i - b.i).map(({ i }) => i))
  const visit = (t: number, seen: Set<number>): boolean => {
    for (const n of edges[t]) { if (seen.has(n)) continue; seen.add(n); if (assigned[n] < 0 || visit(assigned[n], seen)) { assigned[n] = t; return true } }
    return false
  }
  truth.forEach((_, i) => visit(i, new Set()))
  return Array.from(assigned).flatMap((t, n) => t >= 0 ? [{ t, n }] : [])
}
export function scoreMelodicNotes(truth: readonly NoteTruth[], notes: readonly MelodicNote[]) {
  const pairs = match(truth, notes, false), offsets = match(truth, notes, true)
  const temporalMatches = match(truth, notes, false, false).length
  const score = (count: number) => { const precision = notes.length ? count / notes.length : truth.length ? 0 : 1, recall = truth.length ? count / truth.length : 1; return { precision, recall, f1: precision + recall ? 2 * precision * recall / (precision + recall) : 0 } }
  const subset = (predicate: (t: NoteTruth) => boolean) => { const selected = truth.map((t, i) => ({ t, i })).filter(({ t }) => predicate(t)); return { truth: selected.length, matched: selected.filter(({ i }) => pairs.some(p => p.t === i)).length, recall: selected.length ? selected.filter(({ i }) => pairs.some(p => p.t === i)).length / selected.length : null } }
  const roles = Object.fromEntries(['bass', 'lead', 'harmony'].map(role => {
    const truthCount = truth.filter(n => n.role === role).length, predicted = notes.filter(n => n.role === role).length
    const correct = pairs.filter(p => truth[p.t].role === role && notes[p.n].role === role).length
    return [role, { truth: truthCount, predicted, correct, precision: predicted ? correct / predicted : null, recall: truthCount ? correct / truthCount : null }]
  }))
  return { truthCount: truth.length, estimatedCount: notes.length, temporalPitchAccuracy: temporalMatches ? pairs.length / temporalMatches : truth.length ? 0 : 1, exactMidiOnset: score(pairs.length), onsetOffset: score(offsets.length), harmonyNotes: subset(t => t.role === 'harmony'),
    medianOnsetErrorMs: median(pairs.map(p => Math.abs(notes[p.n].startSec - truth[p.t].startSec) * 1000)),
    medianDurationErrorMs: median(pairs.filter(p => truth[p.t].endSec - truth[p.t].startSec >= .1 - 1e-9).map(p => Math.abs((notes[p.n].endSec - notes[p.n].startSec) - (truth[p.t].endSec - truth[p.t].startSec)) * 1000)),
    duplicateEstimates: notes.filter((n, i) => !pairs.some(p => p.n === i) && truth.some(t => t.midi === n.midi && Math.abs(t.startSec - n.startSec) <= .05)).length,
    shortNotes: subset(t => t.endSec - t.startSec < .15), sustain: subset(t => t.endSec - t.startSec > 1),
    octaveErrors: truth.filter((t, i) => !pairs.some(p => p.t === i) && notes.some(n => Math.abs(n.startSec - t.startSec) <= .05 && Math.abs(n.midi - t.midi) >= 12 && (n.midi - t.midi) % 12 === 0)).length,
    unknownRoleCount: notes.filter(n => n.role === 'unknown').length, roles }
}
