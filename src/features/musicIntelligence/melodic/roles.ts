import type { MelodicNote } from './types'
/** Conservative candidates from a full mix, never instrument identities. */
export function inferMelodicRoles(notes: readonly MelodicNote[]): MelodicNote[] {
  const output = notes.map(n => ({ ...n }))
  // A bounded voice path allows rests and penalizes jumps and overlapping competitors.
  const scores = new Float64Array(notes.length), previous = new Int32Array(notes.length).fill(-1)
  let best = -1
  for (let i = 0; i < notes.length; i++) {
    const note = notes[i]
    if (note.midi < 53 || note.midi > 96 || note.strength < .4) continue
    const salience = note.strength * Math.min(1, (note.endSec - note.startSec) / .2)
    scores[i] = salience
    for (let j = i - 1; j >= Math.max(0, i - 64); j--) {
      const prior = notes[j], gap = note.startSec - prior.endSec
      if (!scores[j] || gap < -.04 || gap > 1.5) continue
      const candidate = scores[j] * .85 + salience - Math.abs(note.midi - prior.midi) * .025 - Math.max(0, gap) * .2
      if (candidate > scores[i]) { scores[i] = candidate; previous[i] = j }
    }
    if (best < 0 || scores[i] > scores[best]) best = i
  }
  const lead = new Set<number>()
  while (best >= 0) { lead.add(best); best = previous[best] }
  for (let i = 0; i < output.length; i++) {
    const n = output[i], duration = n.endSec - n.startSec
    if (n.midi >= 24 && n.midi <= 52 && n.strength >= .55 && duration >= .12) { n.role = 'bass'; n.roleConfidence = Math.min(.8, n.strength) }
    else if (lead.has(i) && n.strength >= .55) { n.role = 'lead'; n.roleConfidence = Math.min(.75, n.strength) }
    else if (n.midi >= 53 && n.midi <= 75 && n.strength >= .35 && n.pitchEvidence?.stable) {
      const peers = notes.slice(Math.max(0, i - 32), i + 33).filter(p => p.pitchEvidence?.stable && p.strength >= .35 && Math.abs(p.startSec - n.startSec) <= .04 && Math.abs(p.endSec - n.endSec) <= .08)
      if (new Set(peers.map(p => p.midi % 12)).size >= 3) { n.role = 'harmony'; n.roleConfidence = Math.min(.8, .6 + n.pitchEvidence.fundamentalRatio * .2) }
    }
    // Insufficient voice evidence deliberately remains unknown, including percussion-like attacks.
  }
  return output
}
