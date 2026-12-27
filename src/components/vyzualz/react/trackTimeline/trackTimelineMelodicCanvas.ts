import type { MelodicNote, MelodicRole } from '../../../../features/musicIntelligence/melodic/types'
import { melodicNoteLabel } from '../../../../features/musicIntelligence/melodic/noteEvents'
import type { TrackTimelineViewport } from './trackTimelineViewport'
export interface MelodicCanvasSpec {
  notes: readonly MelodicNote[]; viewport: TrackTimelineViewport; minMidi: number; maxMidi: number
  width: number; height: number; labels: boolean; mode: 'notes' | 'flow'
  colors: Readonly<Record<MelodicRole, string>>; text: string; grid: string
}
export function melodicNoteRect(note: MelodicNote, spec: Pick<MelodicCanvasSpec, 'viewport' | 'minMidi' | 'maxMidi' | 'width' | 'height'>) {
  const seconds = Math.max(.001, spec.viewport.endSec - spec.viewport.startSec), step = spec.height / (spec.maxMidi - spec.minMidi + 1)
  const x = (note.startSec - spec.viewport.startSec) / seconds * spec.width
  return { x, y: (spec.maxMidi - note.midi) * step, width: (note.endSec - note.startSec) / seconds * spec.width, height: step }
}
/** Pure visible-range rendering. Density is a display aggregate and never becomes note data. */
export function drawMelodicCanvas(ctx: CanvasRenderingContext2D, spec: MelodicCanvasSpec, timeSec: number, selectedId: string | null): void {
  ctx.clearRect(0, 0, spec.width, spec.height)
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, spec.width, spec.height); ctx.clip()
  const step = spec.height / (spec.maxMidi - spec.minMidi + 1)
  ctx.strokeStyle = spec.grid; ctx.fillStyle = spec.text; ctx.textBaseline = 'middle'
  for (let midi = spec.minMidi; midi <= spec.maxMidi; midi++) if (midi % 12 === 0) {
    const y = (spec.maxMidi - midi + .5) * step
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(spec.width, y); ctx.stroke(); ctx.fillText(melodicNoteLabel(midi), 3, y)
  }
  const previous = new Map<MelodicRole, { x: number; y: number }>()
  for (const note of spec.notes) {
    if (note.midi < spec.minMidi || note.midi > spec.maxMidi) continue
    const box = melodicNoteRect(note, spec), active = note.startSec <= timeSec && note.endSec > timeSec
    ctx.fillStyle = spec.colors[note.role]; ctx.strokeStyle = spec.colors[note.role]
    ctx.globalAlpha = active ? 1 : note.startSec > timeSec ? .65 : .35
    if (spec.mode === 'flow') {
      const prior = previous.get(note.role), center = { x: box.x, y: box.y + box.height / 2 }
      if (prior) { ctx.beginPath(); ctx.moveTo(prior.x, prior.y); ctx.lineTo(center.x, center.y); ctx.stroke() }
      previous.set(note.role, { x: box.x + box.width, y: center.y })
    }
    // A note is a thin dash along the middle of its semitone row.
    const dash = Math.max(1, Math.min(3, box.height - 1))
    ctx.fillRect(box.x, box.y + (box.height - dash) / 2, Math.max(2, box.width), dash)
    ctx.globalAlpha = 1
    if (active || selectedId === note.id) { ctx.strokeStyle = spec.text; ctx.strokeRect(box.x, box.y, Math.max(1, box.width), Math.max(1, box.height)) }
    if (spec.labels && box.width > 38 && box.height > 10) { ctx.fillStyle = spec.text; ctx.fillText(melodicNoteLabel(note.midi), box.x + 3, box.y + box.height / 2) }
  }
  ctx.globalAlpha = 1; ctx.restore()
}
