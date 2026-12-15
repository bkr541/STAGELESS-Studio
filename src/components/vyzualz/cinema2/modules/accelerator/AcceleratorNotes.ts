import type { MelodicFrame, MelodicNote } from '../../../../../features/musicIntelligence/melodic/types'

export const ACCELERATOR_NOTE_LIMIT = 96
export const ACCELERATOR_SPEED = 8
export const ACCELERATOR_LANES = [
  [-6.1, 2.0], [-5.4, 3.25], [-4.65, 4.5], [-3.55, 5.75], [-2.0, 7.15], [0.1, 8.55],
] as const
export interface AcceleratorCartridge {
  id: string; lane: number; x: number; y: number; z: number; length: number; gain: number; active: boolean
}
/** Fixed MIDI bands, independent of track range, BPM, pattern and camera. */
export function acceleratorLane(midi: number): number {
  return Math.max(0, Math.min(5, Math.floor((midi - 21) / 15)))
}
function hash(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return h >>> 0
}
/** Pure projection of the canonical snapshot, including seek into a sustain. No onset queue or independent clock. */
export function projectAcceleratorNotes(frame: MelodicFrame | null, output: AcceleratorCartridge[], pool?: AcceleratorCartridge[], previousSlots?: Map<string, number>): void {
  output.length = 0
  if (!frame || !Number.isFinite(frame.timeSec)) { previousSlots?.clear(); return }
  const t = frame.timeSec
  const seen = new Set<string>()
  const occupied = new Uint8Array(6 * 35)
  const released = new Set(frame.events.filter(event => event.type === 'release').map(event => event.noteId))
  // Active notes have first priority; recent releases and lookahead cannot evict them.
  const add = (note: MelodicNote, state: 'active' | 'upcoming' | 'recent') => {
    if (output.length >= ACCELERATOR_NOTE_LIMIT || seen.has(note.id) || !Number.isFinite(note.midi)
      || !Number.isFinite(note.startSec) || !Number.isFinite(note.endSec) || note.endSec <= note.startSec) return
    const age = t - note.startSec
    const remaining = note.endSec - t
    if (state === 'recent' && (frame.discontinuity || remaining > 0 || (remaining < -0.25 && !released.has(note.id)))) return
    if (state === 'upcoming' && (age >= 0 || age < -3.1)) return
    if (state === 'active' && (age < 0 || remaining <= 0)) return
    const lane = acceleratorLane(note.midi), [x, y] = ACCELERATOR_LANES[lane]!
    // Distinct stable offsets for semitones plus a small ID-derived offset for overlapping same-pitch notes.
    const pitch = Math.max(0, Math.min(14, note.midi - (21 + lane * 15)))
    // Five-by-three canonical pitch cells inside a seven-by-five physical band.
    // Overlaps occupy an available neighbouring cell, preserving any existing assignment
    // while visible. Dense bands saturate explicitly, never stack coincident meshes.
    const preferred = (Math.floor(pitch / 5) + 1) * 7 + (pitch % 5 + 1)
    let cell = previousSlots?.get(note.id) ?? preferred
    if (occupied[lane * 35 + cell]) {
      const start = hash(note.id) % 35
      cell = -1
      for (let i = 0; i < 35; i++) { const candidate = (start + i) % 35; if (!occupied[lane * 35 + candidate]) { cell = candidate; break } }
      if (cell < 0) return
    }
    occupied[lane * 35 + cell] = 1
    previousSlots?.set(note.id, cell)
    const offset = (cell % 7 - 3) * 0.34
    const overlap = (Math.floor(cell / 7) - 2) * 0.34
    const length = Math.max(0.27, Math.min(32, (note.endSec - note.startSec) * ACCELERATOR_SPEED))
    const head = Math.max(-51, Math.min(17, -12 - ACCELERATOR_SPEED * age))
    const tail = Math.min(19, head + length)
    seen.add(note.id)
    const strength = Number.isFinite(note.strength) ? Math.max(0, Math.min(1, note.strength)) : 0.5
    const gain = (0.65 + strength * 0.35) * (state === 'active' ? 1 : state === 'upcoming' ? 0.48 : Math.max(released.has(note.id) ? 0.18 : 0, 1 + remaining / 0.25) * 0.65)
    const cartridge = pool?.[output.length] ?? { id: '', lane: 0, x: 0, y: 0, z: 0, length: 0, gain: 0, active: false }
    cartridge.id = note.id; cartridge.lane = lane; cartridge.x = x + offset; cartridge.y = y + overlap
    cartridge.z = (head + tail) / 2; cartridge.length = tail - head; cartridge.gain = gain; cartridge.active = state === 'active'
    if (pool && !pool[output.length]) pool[output.length] = cartridge
    output.push(cartridge)
  }
  for (const n of frame.active) add(n, 'active')
  for (const n of frame.recent) add(n, 'recent')
  for (const n of frame.upcoming) add(n, 'upcoming')
  if (previousSlots) for (const id of previousSlots.keys()) if (!seen.has(id)) previousSlots.delete(id)
}
