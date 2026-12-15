import type { MelodicNote } from './types'
/** Segment max-end tree: O(log n + matches) for sustained intervals, even with long notes under short ones. */
export class MelodicNoteIndex {
  readonly notes: readonly MelodicNote[]
  readonly ended: readonly MelodicNote[]
  readonly boundaries: readonly { timeSec: number; type: 'onset' | 'release'; note: MelodicNote }[]
  private readonly maxEnd: Float64Array
  private readonly size: number
  constructor(notes: readonly MelodicNote[]) {
    this.notes = notes
    this.ended = [...notes].sort((a, b) => a.endSec - b.endSec || a.id.localeCompare(b.id))
    this.boundaries = notes.flatMap(note => [{ timeSec: note.startSec, type: 'onset' as const, note }, { timeSec: note.endSec, type: 'release' as const, note }])
      .sort((a, b) => a.timeSec - b.timeSec || (a.type === b.type ? a.note.id.localeCompare(b.note.id) : a.type === 'release' ? -1 : 1))
    let size = 1
    while (size < notes.length) size *= 2
    this.size = size; this.maxEnd = new Float64Array(size * 2).fill(-Infinity)
    notes.forEach((n, i) => { this.maxEnd[size + i] = n.endSec })
    for (let i = size - 1; i > 0; i--) this.maxEnd[i] = Math.max(this.maxEnd[i * 2], this.maxEnd[i * 2 + 1])
  }
  range(left: number, right: number, limit = Infinity): MelodicNote[] {
    const output: MelodicNote[] = []
    const visit = (node: number, lo: number, hi: number) => {
      if (output.length >= limit || this.maxEnd[node] <= left || lo >= this.notes.length || this.notes[lo].startSec >= right) return
      if (hi - lo === 1) { output.push(this.notes[lo]); return }
      const mid = (lo + hi) >> 1; visit(node * 2, lo, mid); visit(node * 2 + 1, mid, hi)
    }
    if (right > left) visit(1, 0, this.size)
    return output
  }
}
export function lowerBound<T>(items: readonly T[], time: number, value: (item: T) => number, inclusive = false): number {
  let lo = 0, hi = items.length
  while (lo < hi) { const mid = (lo + hi) >> 1; if (value(items[mid]) < time || inclusive && value(items[mid]) === time) lo = mid + 1; else hi = mid }
  return lo
}
