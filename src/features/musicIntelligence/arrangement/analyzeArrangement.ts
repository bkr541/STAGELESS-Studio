import { ARRANGEMENT_VERSION, type ArrangementArtifact, type ArrangementSound, type ArrangementOccurrence, type ArrangementMotif } from './types'
import type { MotifAnalysis, MotifInput } from '../motif/types'
export const baseAnalysisRevision = (input: MotifInput) => [input.analysis.analysisVersion, input.analysis.createdAt, input.analysis.durationMs, input.analysis.bpmUsedForGrid ?? input.analysis.bpm ?? 'none', input.analysis.lastGridRebuiltAt ?? 'original'].join(':')
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const cosine = (a: number[] | undefined, b: number[] | undefined) => {
  if (!a?.length || a.length !== b?.length) return null
  return a.reduce((s, v, i) => s + v * b[i], 0) / Math.max(1e-9, Math.hypot(...a) * Math.hypot(...b))
}
export function coordinate(grid: readonly { timeSec: number; beat: number }[], t: number): number | null {
  if (grid.length < 2 || t < grid[0].timeSec || t > grid[grid.length - 1].timeSec) return null
  let lo = 0, hi = grid.length - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (grid[m].timeSec <= t) lo = m; else hi = m }
  return grid[lo].beat + (t - grid[lo].timeSec) / Math.max(1e-9, grid[hi].timeSec - grid[lo].timeSec)
}
/** Ordered alignment with at most one missing/extra event, actual grid intervals and explicit availability. */
export function compareSequences(a: readonly ArrangementSound[], b: readonly ArrangementSound[]) {
  if (a.length < 2 || b.length < 2) return { score: 0, proportion: 0, residual: Infinity, variant: false }
  let i = 0, j = 0, edits = 0, count = 0, score = 0, timing = 0
  const grid = a.every(e => e.beat != null) && b.every(e => e.beat != null)
  const originA = grid ? a[0].beat! : a[0].startSec, originB = grid ? b[0].beat! : b[0].startSec
  const value = (e: ArrangementSound) => grid ? e.beat! : e.startSec
  while (i < a.length && j < b.length) {
    const x = a[i], y = b[j], timbre = cosine(x.timbreDescriptor, y.timbreDescriptor)
    const compatible = x.familyId != null && x.familyId === y.familyId || timbre !== null && timbre >= .95
    const residual = Math.abs((value(x) - originA) - (value(y) - originB)), tolerance = grid ? .12 : .06
    if (compatible && residual <= tolerance * 1.5) {
      const rhythm = clamp(1 - residual / (tolerance * 2)), duration = 1 - Math.min(1, Math.abs((x.endSec - x.startSec) - (y.endSec - y.startSec)) / Math.max(.05, x.endSec - x.startSec, y.endSec - y.startSec))
      const pitchAvailable = x.midi != null && y.midi != null && a[0].midi != null && b[0].midi != null
      const pitch = pitchAvailable ? clamp(1 - Math.abs((x.midi! - a[0].midi!) - (y.midi! - b[0].midi!)) / 3) : 0
      const availableWeight = pitchAvailable ? 1 : .85
      score += (.35 * (timbre ?? 1) + .30 * rhythm + .15 * duration + .15 * pitch + .05 * (1 - Math.abs(x.normalizedPeakLevel - y.normalizedPeakLevel))) / availableWeight
      timing += residual; count++; i++; j++
    } else {
      if (edits++ >= 1) break
      if (compatible) { if (value(x)-originA < value(y)-originB) i++; else j++ }
      else if (j + 1 < b.length && (x.familyId === b[j + 1].familyId || (cosine(x.timbreDescriptor, b[j + 1].timbreDescriptor) ?? 0) >= .95)) j++
      else i++
    }
  }
  const proportion = count / Math.max(a.length, b.length), residual = timing / Math.max(1, count)
  return { score: proportion >= .75 && residual <= (grid ? .12 : .06) ? score / Math.max(1, count) : 0, proportion, residual, variant: edits > 0 || a.some((e, k) => b[k]?.midi !== e.midi || b[k]?.familyId !== e.familyId) }
}
export function analyzeArrangement(input: MotifInput, motif: MotifAnalysis): ArrangementArtifact {
  if (motif.trackId !== input.trackId || motif.revision !== input.revision) throw new Error('Arrangement inputs have different track revisions.')
  const selectedGrid = motif.gridReference.source === 'rekordbox' ? input.originalGrid : input.effectiveGrid
  const grid = motif.gridReference.bpm && (motif.gridReference.confidence ?? 0) >= .65 ? selectedGrid.filter(b => Number.isFinite(b.timeSec)).map((b, i) => ({ timeSec: b.timeSec, beat: i })).sort((a, b) => a.timeSec - b.timeSec) : []
  const sounds: ArrangementSound[] = [], diagnostics: string[] = []
  for (const lane of ['low', 'percussion', 'tonal'] as const) for (const [i, event] of motif[lane].entries()) {
    let lo = 0, hi = motif.passages.length
    while (lo < hi) { const m = (lo + hi) >> 1; if (motif.passages[m].endSec <= event.startSec) lo = m + 1; else hi = m }
    sounds.push({ ...event, id: `${lane}:${i}`, beat: coordinate(grid, event.startSec), passageIndex: Math.min(lo, motif.passages.length - 1) })
  }
  sounds.sort((a, b) => a.startSec - b.startSec || a.id.localeCompare(b.id))
  if (!sounds.some(s => s.timbreDescriptor?.length)) diagnostics.push('Cached V4 events lack timbre descriptors; ordered recognition requires matching sound-family identity. Cross-family/transposed recognition is unavailable for this artifact.')
  if (!grid.length) diagnostics.push('Ordered sequence timing uses measured seconds; weak/unavailable grids are not quantized.')
  const motifs: ArrangementMotif[] = [], occurrences: ArrangementOccurrence[] = [], occupied = new Map<string, number>()
  let comparisons = 0
  for (const lane of ['low', 'percussion', 'tonal'] as const) {
    if (motifs.length >= 192) break
    const laneStart = motifs.length, comparisonStart = comparisons
    const events = sounds.filter(e => e.lane === lane && e.familyId)
    const seedIdentity = (e: ArrangementSound) => e.timbreDescriptor?.length ? e.timbreDescriptor.map((v, i) => ({ v, i })).sort((a,b) => b.v-a.v).slice(0,2).map(v=>v.i).sort((a,b)=>a-b).join(',') : e.familyId
    const seeds = new Map<string, number[]>()
    for (let i = 0; i < events.length - 1; i++) {
      const a = events[i], b = events[i + 1]
      if (a.passageIndex !== b.passageIndex) continue
      const key = `${seedIdentity(a)}|${seedIdentity(b)}`
      const candidates = seeds.get(key) ?? []; candidates.push(i); seeds.set(key, candidates)
    }
    for (let i = 0; i < events.length - 1 && comparisons - comparisonStart < 10000 && motifs.length - laneStart < 64; i++) {
      if ((occupied.get(events[i].id) ?? 0) >= 2) continue
      const candidates = seeds.get(`${seedIdentity(events[i])}|${seedIdentity(events[i + 1])}`) ?? []
      const a: ArrangementSound[] = []
      for (let k = i; k < events.length && a.length < 32 && events[k].passageIndex === events[i].passageIndex; k++) a.push(events[k])
      let best: { members: ArrangementSound[][]; length: number; score: number } | null = null
      for (const j of candidates) {
        if (j <= i + 1 || ++comparisons - comparisonStart > 10000) continue
        const b: ArrangementSound[] = []
        for (let k = j; k < events.length && b.length < 32 && events[k].passageIndex === events[j].passageIndex; k++) b.push(events[k])
        for (let length = Math.min(a.length, b.length); length >= 2; length--) {
          if (events[i].startSec < b[0].startSec && a[length - 1].endSec > b[0].startSec) continue
          const aa = a.slice(0, length), bb = b.slice(0, length), match = compareSequences(aa, bb)
          if (match.score < .85) continue
          if (!best || length > best.length) best = { members: [aa, bb], length, score: match.score }
          else if (length === best.length && best.members.every(member => compareSequences(member, bb).score >= .85) && !best.members.some(member => member[0].id === bb[0].id)) best.members.push(bb)
          break
        }
      }
      if (!best) continue
      const id = `Q${String(motifs.length + 1).padStart(3, '0')}`, template = best.members[0], occurrenceIds: string[] = []
      for (const member of best.members) {
        const oid = `${id}:${occurrenceIds.length}`, comparison = compareSequences(template, member)
        occurrenceIds.push(oid)
        for (const e of member) occupied.set(e.id, (occupied.get(e.id) ?? 0) + 1)
        occurrences.push({ id: oid, motifId: id, lane, startSec: member[0].startSec, endSec: Math.min(motif.passages[member[0].passageIndex].endSec, member[member.length - 1].endSec), soundEventIds: member.map(e => e.id), similarity: comparison.score, relation: comparison.variant ? 'variant' : 'same', passageIndex: member[0].passageIndex })
      }
      motifs.push({ id, lane, soundFamilyIds: [...new Set(template.map(e => e.familyId!))], steps: template.map(e => ({ familyId: e.familyId, offsetSec: e.startSec - template[0].startSec, beatOffset: e.beat != null && template[0].beat != null ? e.beat - template[0].beat : null, durationSec: e.endSec - e.startSec, pitchMidi: e.midi, strength: e.normalizedPeakLevel })), occurrenceIds })
      if (motifs.length - laneStart >= 64) { diagnostics.push(`Ordered ${lane} motif catalog bounded at 64 supported sequences; remaining material retains sound-family fallback.`); break }
    }
    if(comparisons-comparisonStart>=10000)diagnostics.push(`Ordered ${lane} alignment budget reached (10,000 candidate pairs); sound-family fallback remains available.`)
  }
  if (comparisons >= 30000) diagnostics.push('Ordered alignment budget reached (10,000 candidate pairs per lane); remaining events retain sound-family fallback.')
  const activity: ArrangementArtifact['activity'] = []
  for (const lane of ['low', 'percussion', 'tonal'] as const) {
    const families = [...new Set(sounds.filter(e => e.lane === lane && e.familyId).map(e => e.familyId!))]
    for (const familyId of families) {
      const events = sounds.filter(e => e.lane === lane && e.familyId === familyId), gaps = events.slice(1).map((e, i) => e.startSec - events[i].startSec).filter(g => g > .03 && g < 4).sort((a, b) => a - b)
      const expected = gaps[Math.floor(gaps.length / 2)] ?? .5, exit = Math.min(4, Math.max(.2, expected * 2))
      let group: ArrangementSound[] = [], occurrence = 0
      const flush = () => { if (group.length >= 2 || group.some(e => e.endSec - e.startSec >= expected)) { activity.push({ id: `${lane}:${familyId}:${occurrence}`, lane, familyId, startSec: group[0].startSec, endSec: Math.min(input.durationSec, group[group.length - 1].endSec + Math.min(exit, .5)), state: occurrence ? 'return' : 'entry', occurrence: ++occurrence, eventIds: group.map(e => e.id) }) } group = [] }
      for (const e of events) { if (group.length && e.startSec - group[group.length - 1].startSec > exit) flush(); group.push(e) } flush()
    }
  }
  const changes: ArrangementArtifact['changes'] = activity.flatMap(a => [
    {id:`${a.id}:entry`,timeSec:a.startSec,lane:a.lane,familyId:a.familyId,state:a.state},
    {id:`${a.id}:exit`,timeSec:a.endSec,lane:a.lane,familyId:a.familyId,state:'exit' as const},
  ])
  for(const a of activity)if(activity.some(b=>b.lane===a.lane&&b.familyId!==a.familyId&&b.endSec<=a.startSec+.05&&b.endSec>=a.startSec-.5))changes.push({id:`${a.id}:contrast`,timeSec:a.startSec,lane:a.lane,familyId:a.familyId,state:'contrast'})
  changes.sort((a,b)=>a.timeSec-b.timeSec||a.id.localeCompare(b.id))
  const rests: ArrangementArtifact['rests'] = (input.analysis.semanticMoments ?? []).filter(m => m.type === 'silence_or_stop' && m.confidence >= .65 && (m.durationSec ?? 0) >= .12).map(m => ({ id: m.id ?? `stop:${m.timeSec}`, startSec: m.timeSec, endSec: Math.min(input.durationSec, m.timeSec + m.durationSec!), kind: 'detected_stop', confidence: m.confidence }))
  for (const [i, p] of motif.passages.entries()) if (p.role === 'rest' && !rests.some(r => r.startSec <= p.startSec && r.endSec >= p.endSec)) rests.push({ id: `quiet:${i}`, startSec: p.startSec, endSec: p.endSec, kind: 'quiet', confidence: null })
  // Only qualified explicit pre-drop context may author a non-silent visual rest.
  for (const s of input.sections) if (s.type === 'preDrop' && (s.confidence ?? 0) >= .7 && s.endSec - s.startSec <= 4) rests.push({ id: `visual:${s.id}`, startSec: s.startSec, endSec: s.endSec, kind: 'authored_visual_rest', confidence: s.confidence })
  rests.sort((a, b) => a.startSec - b.startSec)
  const moments = input.analysis.semanticMoments ?? []
  const impacts: ArrangementArtifact['impacts'] = []
  for (const m of moments.filter(m => ['drop', 'drop_impact', 'major_impact', 'high_impact'].includes(m.type)).sort((a, b) => a.timeSec - b.timeSec || Number(b.type === 'drop_impact') - Number(a.type === 'drop_impact'))) {
    const eligible = ['drop', 'drop_impact'].includes(m.type) && m.confidence >= .7
    const last = impacts[impacts.length - 1]
    const impact = { id: m.id ?? `${m.type}:${m.timeSec}`, timeSec: m.timeSec, confidence: m.confidence, type: m.type, eligible }
    if (last && Math.abs(last.timeSec - m.timeSec) < .08) { if (eligible || !last.eligible && impact.confidence > last.confidence) impacts[impacts.length - 1] = impact } else impacts.push(impact)
  }
  const seen = new Map<string, number>()
  const chapters: ArrangementArtifact['chapters'] = motif.passages.map((p, i) => {
    const t = (p.startSec + p.endSec) / 2, section = input.sections.find(s => s.startSec <= t && s.endSec > t)
    const count = p.familyId ? (seen.get(p.familyId) ?? 0) + 1 : 0; if (p.familyId) seen.set(p.familyId, count)
    let role: ArrangementArtifact['chapters'][number]['role'] = 'groove', source = section?.source ?? 'acoustic', confidence: number | null = section?.confidence ?? null
    if (p.role === 'rest') role = 'rest'
    else if (section?.type === 'drop' && (section.dropConfidence ?? section.confidence) >= .7) role = 'drop'
    else if (section?.type === 'build') role = 'build'
    else if (section?.type === 'intro') role = 'intro'
    else if (section?.type === 'outro') role = 'outro'
    else if (section?.type === 'breakdown' || section?.type === 'bridge') role = 'contrast'
    // Source evidence can enrich policy without rewriting either displayed interpretation.
    if (role === 'groove' || role === 'contrast') {
      const phrase = input.phrases.find(r => r.startTimeSec != null && r.endTimeSec != null && r.startTimeSec <= t && r.endTimeSec > t)
      if (phrase && motif.boundaries.some(b => b.reasons.some(r => r.kind === 'pssi' && r.sourceId === String(phrase.phraseIndex))) && phrase.rekordboxKind === 'chorus') { role = 'chorus'; source = 'validated-pssi-enrichment'; confidence = null }
    }
    return { id: `chapter:${i}`, startSec: p.startSec, endSec: p.endSec, role, source, confidence, passageFamilyId: p.familyId, development: role === 'rest' ? 0 : clamp((role === 'intro' || role === 'contrast' || role === 'outro' ? .18 : role === 'build' ? .4 : .55) + Math.min(.3, (count - 1) * .08)), occurrence: count }
  })
  return { schemaVersion: 1, algorithmVersion: ARRANGEMENT_VERSION, revision: `${motif.revision}:${ARRANGEMENT_VERSION}`, motifRevision: motif.revision, trackId: input.trackId, baseAnalysisRevision: baseAnalysisRevision(input), createdAt: new Date().toISOString(), durationSec: input.durationSec, sounds, motifs, occurrences: occurrences.sort((a, b) => a.startSec - b.startSec), activity: activity.sort((a, b) => a.startSec - b.startSec), changes, chapters, rests, impacts, grid, gridConfidence: motif.gridReference.confidence, diagnostics }
}
