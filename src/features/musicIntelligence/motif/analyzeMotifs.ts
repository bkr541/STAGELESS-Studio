import { analyzeStructuralRegions } from '../sectionAnalysis'
import { validateRekordboxPssi } from '../rekordboxSectionAnalysis'
import { MOTIF_VERSION, type MotifInput, type MotifAnalysis, type MotifBoundary, type MotifBoundaryReason, type MotifPassage, type MotifSoundEvent, type BoundaryKind } from './types'
import { Spectrum, completeLink, dot, gaussian, mean, middleOf, peaks, percentile, reflect, resampleMono, slidingMedian, unit } from './numeric'
const SR = 16000, HOP = 160, N = 2048, BANDS = 24
const curveKeys = ['energyCurves.shortTerm', 'energyCurves.bass', 'energyCurves.mid', 'energyCurves.high', 'spectralCurves.centroid', 'spectralCurves.flux', 'spectralCurves.complexity', 'barFeatures.overallTransientDensity', 'barFeatures.lowFrequencyOnsetDensity', 'barFeatures.midFrequencyOnsetDensity', 'barFeatures.highFrequencyOnsetDensity', 'barFeatures.harmonicChange', 'barFeatures.silenceRatio']
const round = (x: number, digits = 3) => Number(x.toFixed(digits))
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const note = (m: number) => ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][m % 12] + (Math.floor(m / 12) - 1)
export function nativeComparison(input: MotifInput) {
  return analyzeStructuralRegions(input.analysis.energyCurves, input.analysis.spectralCurves, input.durationSec, {
    barFeatures: input.analysis.barFeatures, musicalGrid: input.analysis.musicalGrid,
  }).sections
}
export function trustedPhrases(input: MotifInput): boolean {
  try { return validateRekordboxPssi(input.phrases, input.durationSec, input.integrity).valid } catch { return false }
}
export function analyzeMotifs(input: MotifInput, channels: Float32Array[], sampleRate: number, progress: (stage: string, progress: number) => void = () => {}): MotifAnalysis {
  if (!channels.length || !Number.isFinite(sampleRate) || sampleRate < 8000 || !Number.isFinite(input.durationSec) || input.durationSec <= 0) throw new Error('Source audio is unavailable or invalid.')
  if (input.durationSec > 1200) throw new Error('Motif analysis currently supports tracks up to 20 minutes. Base analysis and playback remain available.')
  progress('Preparing audio', .01)
  const y = resampleMono(channels, sampleRate), frames = Math.floor(y.length / HOP) + 1
  if (Math.abs(y.length / SR - input.durationSec) > .1) throw new Error('Decoded audio and analysis duration do not match.')
  const fft = new Spectrum(N), pitchFFT = new Spectrum(8192), bins = N / 2 + 1
  const edges = Array.from({ length: 25 }, (_, i) => 28 * (7600 / 28) ** (i / 24))
  const bandBins = Array.from({ length: BANDS }, (_, b) => Array.from({ length: bins }, (_, i) => i).filter(i => i * SR / N >= edges[b] && i * SR / N < edges[b + 1]))
  const Mb = new Float32Array(frames * BANDS), Hb = new Float32Array(frames * BANDS), Pb = new Float32Array(frames * BANDS)
  const lowEnv = new Float64Array(frames), drumEnv = new Float64Array(frames), toneEnv = new Float64Array(frames)
  // Seven-frame ring: HPSS needs local time context, never a full-track STFT tensor.
  const spectra = new Map<number, Float32Array>()
  const spectrum = (f: number) => { const i = reflect(f, frames); let m = spectra.get(i); if (!m) { m = fft.magnitude(y, i * HOP - N / 2); spectra.set(i, m) } return m }
  const across = new Float64Array(7), along = new Float64Array(7)
  for (let f = 0; f < frames; f++) {
    const m = spectrum(f), neighbors = Array.from({ length: 7 }, (_, j) => spectrum(f + j - 3))
    const harmonic = new Float32Array(bins), percussive = new Float32Array(bins)
    let lo = 0, dr = 0, to = 0, nl = 0, nd = 0, nt = 0
    for (let k = 0; k < bins; k++) {
      for (let j = 0; j < 7; j++) across[j] = neighbors[j][k]
      if (k >= 3 && k < bins - 3) for (let j = 0; j < 7; j++) along[j] = m[k + j - 3]
      else for (let j = 0; j < 7; j++) along[j] = m[reflect(k + j - 3, bins)]
      const h = middleOf(across), p = middleOf(along)
      const mask = h * h / (h * h + p * p + 1e-12), hz = k * SR / N
      harmonic[k] = m[k] * mask; percussive[k] = m[k] * (1 - mask)
      if (hz >= 30 && hz < 250) { lo += harmonic[k] ** 2; nl++ }
      if (hz >= 40 && hz < 7500) { dr += percussive[k] ** 2; nd++ }
      if (hz >= 250 && hz < 5000) { to += harmonic[k] ** 2; nt++ }
    }
    lowEnv[f] = Math.sqrt(lo / Math.max(1, nl)); drumEnv[f] = Math.sqrt(dr / Math.max(1, nd)); toneEnv[f] = Math.sqrt(to / Math.max(1, nt))
    for (let b = 0; b < BANDS; b++) {
      let mix = 0, h = 0, p = 0; const ix = bandBins[b]
      for (const k of ix) { mix += m[k] ** 2; h += harmonic[k] ** 2; p += percussive[k] ** 2 }
      Mb[f * BANDS + b] = Math.sqrt(mix / Math.max(1, ix.length)); Hb[f * BANDS + b] = Math.sqrt(h / Math.max(1, ix.length)); Pb[f * BANDS + b] = Math.sqrt(p / Math.max(1, ix.length))
    }
    spectra.delete(f - 3)
    if (f % 512 === 0) progress('Spectral features', .02 + .48 * f / frames)
  }
  const warnings: string[] = []
  const pssiTrusted = trustedPhrases(input)
  if (input.phrases.length && !pssiTrusted) warnings.push('Rekordbox phrase data failed integrity/timing validation; retained for inspection, excluded from boundary authority.')
  const strong = !input.gridStale && input.analysis.musicalGrid?.authoritative === true && (input.analysis.barGridConfidence ?? 0) >= .65
  const validGrid = (grid: typeof input.effectiveGrid) => grid.filter(b => Number.isFinite(b.timeSec) && b.timeSec >= 0 && b.timeSec <= input.durationSec).sort((a, b) => a.timeSec - b.timeSec)
  const effective = validGrid(input.effectiveGrid), original = validGrid(input.originalGrid)
  const grid = strong && effective.length ? effective : original.length ? original : effective
  const source = grid === original ? 'rekordbox' : grid.length ? 'effective' : 'fallback'
  const intervals = grid.slice(1).map((b, i) => b.timeSec - grid[i].timeSec).filter(v => v > .1 && v < 3)
  const bpm = source === 'effective' && input.effectiveBpm && input.effectiveBpm > 0 ? input.effectiveBpm : intervals.length ? 60 / percentile(intervals, .5) : null
  const usableGrid = (source !== 'effective' || !input.gridStale) && bpm !== null && Number.isFinite(bpm) && bpm > 0 && grid.length > 1
  // A half-second time window is a DSP fallback only. Never publish invented beats.
  const beat = usableGrid ? 60 / bpm : .5
  if (input.gridStale) warnings.push('Effective grid is stale; beat-dependent motif analysis uses a separate imported reference when available, otherwise time-domain fallback.')
  if (!usableGrid) warnings.push('No usable BPM/grid: time-domain boundaries and sound candidates only; beat-dependent passage recurrence is unavailable.')
  const missing = curveKeys.filter(k => !input.curves[k]?.length)
  const chromaAvailable = input.analysis.barFeatures?.some(b => b.chromaSummary?.some(v => v > 0))
  if (missing.length || !chromaAvailable) warnings.push('Passage recurrence unavailable: incomplete feature/chroma evidence. Sound-event analysis remains available.')
  const br = new Float64Array(frames * 3), local = new Float64Array(frames * 27)
  for (let b = 0; b < 3; b++) {
    const values = Float64Array.from({ length: frames }, (_, f) => { let s = 0; for (let j = b * 8; j < b * 8 + 8; j++) s += Mb[f * BANDS + j]; return s })
    const scale = percentile(values, .9) + 1e-8
    for (let f = 0; f < frames; f++) { br[f * 3 + b] = values[f] / scale; local[f * 27 + 24 + b] = br[f * 3 + b] }
  }
  for (let b = 0; b < BANDS; b++) {
    const values = Float64Array.from({ length: frames }, (_, f) => Mb[f * BANDS + b]), floor = percentile(values, .8) * .2 + 1e-6
    const log = Float64Array.from(values, v => Math.log1p(v / floor)), scale = percentile(log, .9) + 1e-6
    for (let f = 0; f < frames; f++) local[f * 27 + b] = log[f] / scale
  }
  let novelty: Float64Array = new Float64Array(frames)
  const nn = Math.max(1, Math.round(beat * 100))
  for (let b = 0; b < 27; b++) {
    const prefix = new Float64Array(frames + 1)
    for (let f = 0; f < frames; f++) prefix[f + 1] = prefix[f] + local[f * 27 + b]
    for (let f = nn; f < frames - nn; f++) novelty[f] += ((prefix[f + nn] - 2 * prefix[f] + prefix[f - nn]) / nn) ** 2 / 27
  }
  novelty = gaussian(Float64Array.from(novelty, v => Math.sqrt(v)), 2)
  progress('Adaptive boundaries', .55)
  const boundaries: MotifBoundary[] = [], soft: { time: number; reason: MotifBoundaryReason }[] = [], rests: [number, number][] = []
  const add = (time: number | null | undefined, label: string, kind: BoundaryKind = 'edge', confidence: number | null = null, hard = true, id?: string, exactSource = false) => {
    if (time == null || !Number.isFinite(time) || time < 0 || time > input.durationSec) return
    const reason: MotifBoundaryReason = { label, kind, sourceConfidence: confidence, sourceTimeSec: time, sourceId: id }
    if (!hard) { soft.push({ time, reason }); return }
    // Trusted PSSI boundaries remain distinct even if they are less than 4 ms apart.
    const match = boundaries.find(b => Math.abs(b.timeSec - time) < .004 && (!exactSource || !b.reasons.some(r => r.kind === 'pssi' || r.kind === 'fill') || Math.abs(b.timeSec - time) < 1e-7))
    if (match) { if (exactSource && !match.reasons.some(r => r.kind === 'edge')) match.timeSec = time; match.reasons.push(reason) }
    else boundaries.push({ timeSec: time, reasons: [reason] })
  }
  add(0, 'Track start'); add(input.durationSec, 'Track end')
  if (pssiTrusted) for (const p of input.phrases) {
    add(p.startTimeSec, `PSSI: ${p.sourceLabel ?? p.rekordboxKind ?? 'Unknown'}`, 'pssi', null, true, String(p.phraseIndex), true)
    add(p.endTimeSec, 'PSSI phrase end', 'pssi', null, true, String(p.phraseIndex), true)
    add(p.fillStartTimeSec, 'PSSI fill start', 'fill', null, true, String(p.phraseIndex), true)
  }
  for (const s of input.sections) { const q = s.boundaryConfidence ?? s.confidence; add(s.startSec, `STAGELESS: ${s.label}`, 'stage', q, q >= .65, s.id); if (q >= .65) add(s.endSec, 'STAGELESS section end', 'stage', q, true, s.id) }
  for (const p of input.analysis.phrases ?? []) if (p.source !== 'grid_derived' || p.structurallyDetected) add(p.timeSec, `STAGELESS phrase: ${p.source}`, 'phrase', p.confidence, Boolean(p.structurallyDetected) && p.confidence >= .7, p.id)
  for (const b of input.analysis.boundaryAlternatives ?? []) add(b.timeSec, 'STAGELESS boundary alternative', 'stage', b.confidence, false)
  for (const m of input.analysis.semanticMoments ?? []) {
    if (m.type === 'silence_or_stop' && m.confidence >= .65 && (m.durationSec ?? 0) >= .12) {
      const end = Math.min(input.durationSec, m.timeSec + (m.durationSec ?? 0)); rests.push([m.timeSec, end]); add(m.timeSec, 'STAGELESS stop start', 'stop', m.confidence, true, m.id); add(end, 'STAGELESS stop end', 'stop', m.confidence, true, m.id)
    } else if (['drop', 'drop_impact', 'pre_drop_start', 'build_start', 'breakdown_entry', 'energy_release', 'major_impact', 'fakeout_candidate'].includes(m.type)) add(m.timeSec, `STAGELESS ${m.type}`, 'semantic', m.confidence, ['drop', 'drop_impact', 'pre_drop_start', 'build_start', 'breakdown_entry'].includes(m.type) && m.confidence >= .7, m.id)
  }
  const distance = (t: number) => Math.min(...boundaries.map(b => Math.abs(b.timeSec - t)))
  const insideStop = (t: number) => rests.some(([s, e]) => s < t && t < e)
  const threshold = Math.max(.065, percentile(novelty, .85)), high = Math.max(.09, percentile(novelty, .95))
  for (const { time, reason } of soft) {
    const nearest = boundaries.reduce((a, b) => Math.abs(b.timeSec - time) < Math.abs(a.timeSec - time) ? b : a)
    if (Math.abs(nearest.timeSec - time) <= beat * .3) { nearest.reasons.push(reason); continue }
    if (reason.sourceConfidence != null && reason.sourceConfidence < .4) continue
    const start = Math.max(0, Math.ceil((time - beat * .45) * 100)), end = Math.min(frames, Math.ceil((time + beat * .45) * 100))
    let j = start; for (let f = start + 1; f < end; f++) if (novelty[f] > novelty[j]) j = f
    if (novelty[j] >= threshold && distance(j / 100) >= beat * .7 && !insideStop(j / 100)) { add(j / 100, `${reason.label} + acoustic novelty`, 'supported', reason.sourceConfidence); boundaries[boundaries.length - 1].reasons.push(reason) }
  }
  const highArray = new Float64Array(frames).fill(high)
  for (const j of peaks(novelty, highArray, Math.max(.025, high * .25), Math.max(1, Math.round(beat * 180))).sort((a, b) => novelty[b] - novelty[a])) {
    let t = j / 100
    if (distance(t) < beat * 1.5 || insideStop(t)) continue
    if (grid.length) { const nearest = grid.reduce((a, b) => Math.abs(b.timeSec - t) < Math.abs(a.timeSec - t) ? b : a); if (Math.abs(nearest.timeSec - t) <= .065) t = nearest.timeSec }
    if (distance(t) >= beat * 1.4 && !insideStop(t)) add(t, 'Acoustic change: spectrum and energy', 'acoustic')
  }
  boundaries.sort((a, b) => a.timeSec - b.timeSec)
  const range = (u: number, v: number): [number, number] => { const a = Math.min(frames - 1, Math.max(0, Math.ceil(u * 100 - 1e-9))); return [a, Math.max(a + 1, Math.min(frames, Math.ceil(v * 100 - 1e-9)))] }
  const broadMean = (u: number, v: number) => { const [a, b] = range(u, v); const out = [0, 0, 0]; for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) out[k] += br[i * 3 + k] / (b - a); return out }
  const sampleCurve = (points: { time: number; value: number }[], t: number) => {
    if (!points.length) return 0; let lo = 0, hi = points.length - 1
    if (t <= points[lo].time) return points[lo].value
    if (t >= points[hi].time) return points[hi].value
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (points[m].time <= t) lo = m; else hi = m }
    return points[lo].value + (points[hi].value - points[lo].value) * (t - points[lo].time) / Math.max(1e-9, points[hi].time - points[lo].time)
  }
  const passages: MotifPassage[] = [], vectors: number[][] = [], parts: number[][][] = [], eligible: number[] = []
  const bars = input.analysis.barFeatures ?? []
  for (let i = 0; i < boundaries.length - 1; i++) {
    const u = boundaries[i].timeSec, v = boundaries[i + 1].timeSec, energy = mean(broadMean(u, v)), rest = rests.some(([s, e]) => u >= s - .004 && v <= e + .004) || energy < .022
    passages.push({ startSec: u, endSec: v, familyId: null, role: rest ? 'rest' : 'unmatched', durationBeats: usableGrid ? round((v - u) / beat, 2) : null, meanBroadEnergy: round(energy), minWithinFamilySimilarity: null, startBoundaryIndex: i, endBoundaryIndex: i + 1 })
    if (rest || v - u < beat * .7 || !usableGrid || missing.length || !chromaAvailable) continue
    const [a, b] = range(u, v), tim = new Array<number>(24).fill(0), pc = new Array<number>(12).fill(0), src = new Array<number>(13).fill(0), shape = new Array<number>(24).fill(0), counts = new Array<number>(8).fill(0)
    let bar = 0
    for (let f = a; f < b; f++) {
      const t = f / 100, phase = (((t - (grid[0]?.timeSec ?? 0)) / beat) % 1 + 1) % 1, k = Math.min(7, Math.floor(phase * 8)); counts[k]++
      for (let j = 0; j < 24; j++) tim[j] += Hb[f * BANDS + j] / (b - a)
      for (let j = 0; j < 3; j++) shape[k * 3 + j] += br[f * 3 + j]
      while (bar + 1 < bars.length && bars[bar + 1].startSec <= t) bar++
      for (let j = 0; j < 12; j++) pc[j] += (bars[bar]?.chromaSummary?.[j] ?? 0) / (b - a)
      for (let j = 0; j < 13; j++) src[j] += sampleCurve(input.curves[curveKeys[j]], t) / (b - a)
    }
    const fallback = broadMean(u, v)
    for (let k = 0; k < 8; k++) for (let j = 0; j < 3; j++) shape[k * 3 + j] = counts[k] ? shape[k * 3 + j] / counts[k] : fallback[j]
    const dynamics = Array.from({ length: 8 }, (_, k) => broadMean(u + (v - u) * k / 8, u + (v - u) * (k + 1) / 8)).flat()
    const normalizeColumns = (x: number[]) => { const m = [0, 1, 2].map(j => mean(Array.from({ length: 8 }, (_, k) => x[k * 3 + j]))); return unit(x.map((v, k) => v / (m[k % 3] + .05))) }
    const blocks = [unit(tim.map(Math.sqrt)), normalizeColumns(shape), normalizeColumns(dynamics), unit(pc), unit(src.map(v => Math.max(0, v)))]
    parts.push([blocks[0], blocks[1], blocks[3], blocks[4]])
    vectors.push(unit(blocks.flatMap((x, j) => x.map(v => v * [.54, .50, .27, .45, .39][j])))); eligible.push(i)
  }
  if (vectors.length > 2200) throw new Error('Exact passage clustering limit exceeded (2,200 passages).')
  const similarities = pairMatrix(vectors, (i, j, s) => parts[i].some((p, k) => dot(p, parts[j][k]) < [.90, .85, .75, .80][k]) ? Math.min(.79, s) : s)
  const originalSimilarities = similarities.slice()
  let family = 0
  for (const group of completeLink(similarities, vectors.length, .905).sort((a, b) => a[0] - b[0])) if (group.length >= 2) {
    const id = `M${String(++family).padStart(2, '0')}`
    for (const i of group) Object.assign(passages[eligible[i]], { familyId: id, role: 'recurrence_candidate', occurrenceCount: group.length, minWithinFamilySimilarity: round(Math.min(...group.filter(j => j !== i).map(j => originalSimilarities[i * vectors.length + j]))) })
  }
  progress('Sound candidates', .65)
  function pitch(t: number, lo: number, hi: number): [number | null, number | null] {
    const start = Math.max(0, Math.floor((t + .025) * SR)), len = Math.min(3072, y.length - start)
    if (len < 2048) return [null, null]
    const spectrum = pitchFFT.magnitude(y, start, len), binHz = SR / 8192
    const first = Math.ceil(69 + 12 * Math.log2(lo / 440)), last = Math.floor(69 + 12 * Math.log2(hi / 440)), scores: number[] = [], fundamentals: number[] = []
    // The noise floor is only needed up to the highest bin the fourth harmonic of the top note can reach.
    const used = Math.min(spectrum.length, Math.ceil(440 * 2 ** ((last - 69) / 12) * 4 / binHz * 1.02) + 2)
    const floor = slidingMedian(spectrum, 7, used), s = Float64Array.from(floor, (v, k) => Math.max(0, spectrum[k] - .9 * v))
    let peak = 0; for (let k = Math.floor(lo / binHz); k <= Math.floor(hi * 2 / binHz); k++) peak = Math.max(peak, spectrum[k] ?? 0)
    for (let m = first; m <= last; m++) {
      let score = 0
      for (let h = 1; h <= 4; h++) { const q = 440 * 2 ** ((m - 69) / 12) * h / binHz, radius = Math.max(1, Math.round(q * .015)); let max = 0; for (let k = Math.max(1, Math.round(q) - radius); k <= Math.round(q) + radius; k++) max = Math.max(max, s[k] ?? 0); if (h === 1) fundamentals.push(max); score += max * [1, .48, .30, .20][h - 1] }
      scores.push(score)
    }
    const win = scores.indexOf(Math.max(...scores)); let runner = 0
    for (let i = 0; i < scores.length; i++) if (Math.abs(i - win) > 1) runner = Math.max(runner, scores[i])
    const dominance = (scores[win] - runner) / (scores[win] + 1e-8)
    if (peak <= 1e-7 || fundamentals[win] < .14 * peak || scores[win] < .35 * peak || dominance < .12) return [null, null]
    return [first + win, round(dominance, 2)]
  }
  function soundLane(lane: MotifSoundEvent['lane'], matrix: Float32Array, envelope: Float64Array, limits: [number, number], prefix: string, threshold: number): MotifSoundEvent[] {
    const cols = edges.slice(0, -1).map((_, i) => i).filter(i => edges[i] < limits[1] && edges[i + 1] > limits[0])
    let flux: Float64Array = new Float64Array(frames)
    for (const c of cols) {
      const values = Float64Array.from({ length: frames }, (_, f) => matrix[f * 24 + c]), floor = percentile(values, .75) * .12 + 1e-5
      let prev = Math.log1p(values[0] / floor)
      for (let f = 1; f < frames; f++) { const log = Math.log1p(values[f] / floor); flux[f] += Math.max(0, log - prev) / cols.length; prev = log }
    }
    flux = gaussian(flux, 1)
    const envScale = percentile(envelope, .95) + 1e-8, norm = Float64Array.from(envelope, v => v / envScale), floor = percentile(flux, .7) * .8
    const heights = slidingMedian(flux, 25).map(v => Math.max(v * 1.8, floor))
    const onsets = peaks(flux, heights, Math.max(.016, percentile(flux, .85) * .22), lane === 'percussion' ? 6 : 8).filter(p => p > 2 && Math.max(...norm.slice(p, p + 10)) > .09 && p / 100 < input.durationSec)
    if (onsets.length > 2200) throw new Error(`Exact motif clustering limit exceeded (${onsets.length} ${lane} events; maximum 2,200).`)
    const events: MotifSoundEvent[] = [], features: number[][] = []
    for (let j = 0; j < onsets.length; j++) {
      const p = onsets[j]; let q = p
      while (q > Math.max(0, p - 5) && flux[q - 1] > flux[p] * .25 && flux[q - 1] <= flux[q]) q--
      const t = q / 100, cap = Math.min(frames - 1, p + Math.round(beat * 200), onsets[j + 1] ?? frames - 1), localPeak = Math.max(...norm.slice(p, Math.min(cap + 1, p + 9)))
      let end = Math.min(cap, p + 3); while (end < cap && norm[end] > localPeak * .24) end++
      end = Math.min(frames - 1, Math.max(p + 2, end))
      const spec = cols.map(c => { let s = 0; for (let f = p; f < end; f++) s += matrix[f * 24 + c]; return Math.sqrt(Math.max(0, s / Math.max(1, end - p))) })
      const shape = Array.from({ length: 8 }, (_, i) => { const f = p + (Math.min(p + 16, frames - 1) - p) * i / 7, a = Math.floor(f); return norm[a] + (norm[Math.min(a + 1, frames - 1)] - norm[a]) * (f - a) })
      const [midi, prominence] = lane === 'percussion' ? [null, null] : pitch(t, lane === 'low' ? 32 : 170, lane === 'low' ? 230 : 1200)
      const feature = [...unit(spec).map(v => v * .92), ...unit(shape).map(v => v * .39)]
      if (lane !== 'percussion') feature.push(...Array.from({ length: 12 }, (_, i) => midi !== null && midi % 12 === i ? .38 : 0))
      features.push(unit(feature))
      events.push({ timbreDescriptor: unit(spec).map(v => round(v, 6)), envelopeDescriptor: unit(shape).map(v => round(v, 6)), startSec: round(t), endSec: round(Math.min(input.durationSec, end / 100)), lane, familyId: null, midi, noteLabel: midi === null ? null : note(midi), pitchProminence: prominence, normalizedPeakLevel: round(Math.min(1, Math.max(...norm.slice(p, end))), 2), prototypeSimilarity: null })
    }
    const matrixSimilarity = pairMatrix(features)
    let id = 0
    for (const group of completeLink(matrixSimilarity, features.length, threshold).sort((a, b) => b.length - a.length || a[0] - b[0])) if (group.length >= 3) {
      const center = unit(features[0].map((_, k) => mean(group.map(i => features[i][k])))), familyId = `${prefix}${String(++id).padStart(2, '0')}`
      for (const i of group) { events[i].familyId = familyId; events[i].prototypeSimilarity = round(dot(features[i], center)) }
    }
    return events
  }
  const low = soundLane('low', Hb, lowEnv, [30, 250], 'B', .94); progress('Percussive families', .76)
  const percussion = soundLane('percussion', Pb, drumEnv, [40, 7500], 'D', .94); progress('Tonal families', .87)
  const tonal = soundLane('tonal', Hb, toneEnv, [250, 5000], 'T', .95)
  progress('Publishing motif analysis', .99)
  return {
    schemaVersion: 1, algorithmVersion: MOTIF_VERSION, trackId: input.trackId, revision: input.revision, createdAt: new Date().toISOString(), durationSec: input.durationSec,
    gridReference: { source, bpm: usableGrid ? bpm : null, confidence: source === 'effective' ? input.analysis.barGridConfidence ?? null : source === 'rekordbox' ? grid[0]?.gridConfidence ?? null : null, authoritative: source === 'effective' && strong, reason: source === 'rekordbox' ? 'Original Rekordbox grid; effective grid is not authoritative/high-confidence.' : usableGrid ? 'Effective STAGELESS grid.' : 'Time-domain fallback; no beat counts.' },
    boundaries, passages, low, percussion, tonal, nativeSections: nativeComparison(input),
    stats: { regions: passages.length, matched: passages.filter(p => p.familyId).length, families: family, rests: passages.filter(p => p.role === 'rest').length }, warnings,
  }
}
function pairMatrix(features: number[][], guard: (i: number, j: number, s: number) => number = (_, __, s) => s): Float64Array {
  const n = features.length, matrix = new Float64Array(n * n)
  for (let i = 0; i < n; i++) { matrix[i * n + i] = 1; for (let j = 0; j < i; j++) matrix[i * n + j] = matrix[j * n + i] = guard(i, j, clamp(dot(features[i], features[j]))) }
  return matrix
}
