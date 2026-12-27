/** V4 numerical primitives. All spectra use unscaled, symmetric-Hann magnitudes. */
export const mean = (x: ArrayLike<number>) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; return s / Math.max(1, x.length) }
export function percentile(x: ArrayLike<number>, p: number): number {
  const a = Array.from(x).sort((a, b) => a - b)
  if (!a.length) return 0
  const q = (a.length - 1) * p, i = Math.floor(q)
  return a[i] + (a[Math.min(i + 1, a.length - 1)] - a[i]) * (q - i)
}
export const unit = (x: ArrayLike<number>) => { const a = Array.from(x); const n = Math.sqrt(a.reduce((s, v) => s + v * v, 0)) + 1e-9; return a.map(v => v / n) }
export const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }
export function reflect(i: number, n: number): number { if (n <= 1) return 0; const k = ((i % (2 * n)) + 2 * n) % (2 * n); return k < n ? k : 2 * n - k - 1 }
export function gaussian(x: Float64Array, sigma: number): Float64Array {
  const r = Math.round(4 * sigma), w = unitSum(Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma ** 2))))
  return Float64Array.from(x, (_, i) => w.reduce((s, v, j) => s + v * x[reflect(i + j - r, x.length)], 0))
}
const unitSum = (a: number[]) => { const s = a.reduce((s, v) => s + v, 0); return a.map(v => v / s) }
export function medianAt(x: ArrayLike<number>, i: number, radius: number): number {
  const a = Array.from({ length: radius * 2 + 1 }, (_, j) => x[reflect(i + j - radius, x.length)]).sort((a, b) => a - b)
  return a[radius]
}
/** Median of a small scratch buffer, sorted in place: no allocation, for the loops that run millions of times. */
export function middleOf(a: Float64Array): number {
  for (let i = 1; i < a.length; i++) {
    const v = a[i]; let j = i - 1
    while (j >= 0 && a[j] > v) { a[j + 1] = a[j]; j-- }
    a[j + 1] = v
  }
  return a[a.length >> 1]
}
/** `medianAt(x, i, radius)` for every i below `count`, keeping one sorted window that moves a value at a time. */
export function slidingMedian(x: ArrayLike<number>, radius: number, count = x.length): Float64Array {
  const n = x.length, size = radius * 2 + 1, out = new Float64Array(count)
  const window = Float64Array.from({ length: size }, (_, j) => x[reflect(j - radius, n)]).sort()
  const find = (v: number) => { let lo = 0, hi = size; while (lo < hi) { const m = (lo + hi) >> 1; if (window[m] < v) lo = m + 1; else hi = m } return lo }
  for (let i = 0; i < count; i++) {
    out[i] = window[radius]
    const leaving = x[reflect(i - radius, n)], entering = x[reflect(i + radius + 1, n)]
    if (leaving === entering) continue
    let at = find(leaving)
    while (at + 1 < size && window[at + 1] < entering) { window[at] = window[at + 1]; at++ }
    while (at > 0 && window[at - 1] > entering) { window[at] = window[at - 1]; at-- }
    window[at] = entering
  }
  return out
}
export function peaks(x: ArrayLike<number>, heights: ArrayLike<number>, prominence: number, distance: number): number[] {
  const candidates: number[] = []
  for (let i = 1; i < x.length - 1; i++) {
    if (x[i] < heights[i] || x[i] <= x[i - 1]) continue
    let end = i
    while (end + 1 < x.length && x[end + 1] === x[i]) end++
    if (end >= x.length - 1 || x[end + 1] >= x[i]) { i = end; continue }
    candidates.push(Math.floor((i + end) / 2)); i = end
  }
  // SciPy applies distance before prominence.
  const selected: number[] = []
  for (const i of candidates.sort((a, b) => x[b] - x[a] || b - a)) if (selected.every(j => Math.abs(j - i) >= distance)) selected.push(i)
  return selected.filter(i => {
    let l = x[i], r = x[i]
    for (let j = i - 1; j >= 0 && x[j] <= x[i]; j--) l = Math.min(l, x[j])
    for (let j = i + 1; j < x.length && x[j] <= x[i]; j++) r = Math.min(r, x[j])
    return x[i] - Math.max(l, r) >= prominence
  }).sort((a, b) => a - b)
}
export class Spectrum {
  private re: Float64Array; private im: Float64Array; private reverse: Uint32Array
  private windows = new Map<number, Float64Array>(); private twiddles: { wr: Float64Array; wi: Float64Array }[] = []
  constructor(readonly size: number) {
    this.re = new Float64Array(size); this.im = new Float64Array(size); this.reverse = new Uint32Array(size)
    const bits = Math.log2(size)
    for (let i = 0; i < size; i++) { let x = i, r = 0; for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1 } this.reverse[i] = r }
    for (let len = 2; len <= size; len *= 2) {
      const half = len / 2, c = Math.cos(-2 * Math.PI / len), s = Math.sin(-2 * Math.PI / len), wr = new Float64Array(half), wi = new Float64Array(half)
      let r = 1, q = 0
      for (let j = 0; j < half; j++) { wr[j] = r; wi[j] = q; const next = r * c - q * s; q = r * s + q * c; r = next }
      this.twiddles.push({ wr, wi })
    }
  }
  private window(length: number): Float64Array {
    let window = this.windows.get(length)
    if (!window) { window = Float64Array.from({ length }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (length - 1))); this.windows.set(length, window) }
    return window
  }
  magnitude(samples: Float32Array, start: number, windowLength = this.size): Float32Array {
    const { re, im, size, reverse, twiddles } = this, window = this.window(windowLength); re.fill(0); im.fill(0)
    for (let i = Math.max(0, -start), end = Math.min(windowLength, samples.length - start); i < end; i++) re[reverse[i]] = samples[start + i] * window[i]
    for (let len = 2, stage = 0; len <= size; len *= 2, stage++) {
      const half = len / 2, { wr, wi } = twiddles[stage]
      for (let i = 0; i < size; i += len) {
        for (let j = 0; j < half; j++) {
          const a = i + j, b = a + half, vr = re[b] * wr[j] - im[b] * wi[j], vi = re[b] * wi[j] + im[b] * wr[j]
          re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi
        }
      }
    }
    const out = new Float32Array(size / 2 + 1)
    for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i])
    return out
  }
}
/** Windowed-sinc low-pass resampling; differs from ffmpeg's resampler, independently versioned. */
export function resampleMono(channels: Float32Array[], sampleRate: number): Float32Array {
  const inputLength = channels[0]?.length ?? 0, ratio = sampleRate / 16000
  const output = new Float32Array(Math.round(inputLength / ratio)), cutoff = Math.min(1, 1 / ratio) * .95, radius = 24, taps = radius * 2
  const tap = (d: number) => { const z = Math.PI * d * cutoff; return (Math.abs(z) < 1e-12 ? cutoff : Math.sin(z) / (Math.PI * d)) * (.5 + .5 * Math.cos(Math.PI * d / radius)) }
  const mono = new Float32Array(inputLength), [left, right] = channels
  if (channels.length === 1) mono.set(left)
  else if (channels.length === 2) for (let j = 0; j < inputLength; j++) mono[j] = left[j] * .5 + right[j] * .5
  else for (let j = 0; j < inputLength; j++) { let v = 0; for (const c of channels) v += c[j] / channels.length; mono[j] = v }
  for (let j = 0; j < inputLength; j++) if (!Number.isFinite(mono[j])) mono[j] = 0
  // For whole-number rates the filter offsets repeat every few hundred samples, so their weights are worked out once.
  const whole = Number.isInteger(sampleRate)
  let divisor = 16000
  if (whole) for (let rest = sampleRate % divisor; rest; ) [divisor, rest] = [rest, divisor % rest]
  const phases = whole ? 16000 / divisor : 1, step = whole ? sampleRate / divisor : 0
  const table = new Float64Array(whole ? phases * taps : taps)
  if (whole) for (let p = 0; p < phases; p++) for (let k = 0; k < taps; k++) table[p * taps + k] = tap(p / phases - (k - radius + 1))
  for (let i = 0; i < output.length; i++) {
    let center: number, base = 0
    if (whole) { const position = i * step, phase = position % phases; center = (position - phase) / phases; base = phase * taps }
    else { const t = i * ratio; center = Math.floor(t); for (let k = 0; k < taps; k++) table[k] = tap(t - (center - radius + 1 + k)) }
    const first = center - radius + 1
    let sum = 0, weight = 0
    for (let k = Math.max(0, -first), end = Math.min(taps, inputLength - first); k < end; k++) { const w = table[base + k]; sum += mono[first + k] * w; weight += w }
    output[i] = weight ? sum / weight : 0
  }
  return output
}

/** Exact complete-link agglomeration with a bounded dense matrix and lazy priority queue. */
export function completeLink(similarity: Float64Array, n: number, threshold: number): number[][] {
  if (n > 2200) throw new Error('Exact motif clustering limit exceeded (2,200 events per lane). No matches were approximated.')
  type Pair = { a: number; b: number; score: number }
  const heap: Pair[] = [], alive = new Uint8Array(n).fill(1), groups = Array.from({ length: n }, (_, i) => [i])
  const better = (a: Pair, b: Pair) => a.score > b.score || (a.score === b.score && (a.a < b.a || (a.a === b.a && a.b < b.b)))
  const push = (v: Pair) => { let i = heap.length; heap.push(v); while (i > 0) { const p = (i - 1) >> 1; if (!better(v, heap[p])) break; heap[i] = heap[p]; i = p } heap[i] = v }
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { let i = 0; while (2 * i + 1 < heap.length) { let j = 2 * i + 1; if (j + 1 < heap.length && better(heap[j + 1], heap[j])) j++; if (!better(heap[j], last)) break; heap[i] = heap[j]; i = j } heap[i] = last } return top }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (similarity[i * n + j] > threshold) push({ a: i, b: j, score: similarity[i * n + j] })
  while (heap.length) {
    const { a, b, score } = pop()
    if (!alive[a] || !alive[b] || similarity[a * n + b] !== score) continue
    alive[b] = 0; groups[a].push(...groups[b]); groups[b] = []
    for (let c = 0; c < n; c++) if (alive[c] && c !== a) {
      const s = Math.min(similarity[a * n + c], similarity[b * n + c]); similarity[a * n + c] = similarity[c * n + a] = s
      if (s > threshold) push({ a: Math.min(a, c), b: Math.max(a, c), score: s })
    }
  }
  return groups.filter(g => g.length).map(g => g.sort((a, b) => a - b))
}
