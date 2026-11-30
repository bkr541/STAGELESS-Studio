import {
  shortestPaths, substationPath, type SubstationNetwork, type SubstationSegment,
} from './SubstationNetwork'

/**
 * SUBSTATION's routing choreography: a pure, deterministic evaluator over the preset's own power network (SubstationNetwork). It produces
 * one light level per LED segment per frame. Nothing here reads audio, clocks or randomness directly: the caller supplies canonical events
 * that already happened (deduplicated by event identity), smoothed musical signals, the shared beat position and a seed.
 *
 * Light moves as waves. A wave starts at a junction and travels through an allowed set of edges by physical graph distance, so a hand-off
 * from one tower to another always passes through the floor channel or busbar that joins them, at a speed in world units per beat. Each
 * pattern adds a steady layer of its own and decides which waves musical events start.
 */

export const SUBSTATION_PATTERNS = Object.freeze([
  Object.freeze({ value: 'sector-relay', label: 'Sector Relay' }),
  Object.freeze({ value: 'load-balance', label: 'Load Balance' }),
  Object.freeze({ value: 'grid-sweep', label: 'Grid Sweep' }),
  Object.freeze({ value: 'frequency-routing', label: 'Frequency Routing' }),
  Object.freeze({ value: 'blackout-recovery', label: 'Blackout Recovery' }),
  Object.freeze({ value: 'power-surge', label: 'Power Surge' }),
] as const)
export type SubstationPattern = typeof SUBSTATION_PATTERNS[number]['value']
export const SUBSTATION_PATTERN_IDS = Object.freeze(SUBSTATION_PATTERNS.map(p => p.value)) as readonly SubstationPattern[]

export interface SubstationEvents {
  kick: boolean
  snare: boolean
  beat: boolean
  downbeat: boolean
  bar: boolean
  phrase: boolean
  section: boolean
  drop: boolean
}
export const SUBSTATION_NO_EVENTS: Readonly<SubstationEvents> = Object.freeze({ kick: false, snare: false, beat: false, downbeat: false, bar: false, phrase: false, section: false, drop: false })

export interface SubstationSignals {
  energy: number
  bass: number
  mid: number
  high: number
  vocal: number
  transient: number
  /** Canonical build progress (Visual Director). */
  build: number
  /** Whether the analysis reports kick events for this source; without them the beat drives the primary routes. */
  kickAvailable: boolean
}
export const SUBSTATION_SILENT_SIGNALS: Readonly<SubstationSignals> = Object.freeze({ energy: 0, bass: 0, mid: 0, high: 0, vocal: 0, transient: 0, build: 0, kickAvailable: false })

export interface SubstationControls {
  /** Master Intensity: 0 holds a steady service pose with no audio-driven light. */
  master: number
  /** Neighbouring branches that join a routed pulse. */
  routeDensity: number
  /** Physical length of a travelling front. */
  pulseWidth: number
  dropIntensity: number
  flicker: number
  /** How many towers participate. */
  sectorActivity: number
  /** How many concurrent branch paths an event launches. */
  distributionDensity: number
}
export const SUBSTATION_DEFAULT_CONTROLS: Readonly<SubstationControls> = Object.freeze({
  master: 1, routeDensity: 0.55, pulseWidth: 0.45, dropIntensity: 1, flicker: 0.15, sectorActivity: 0.65, distributionDensity: 0.55,
})

export interface SubstationStepInput {
  /** Absolute position on the shared beat clock. */
  beat: number
  /** Real seconds since the previous step (for crossfades and smoothing). */
  dtSec: number
  pattern: SubstationPattern
  /** Music is playing and the scene may react. Paused or no source: hold. */
  active: boolean
  events: Readonly<SubstationEvents>
  signals: Readonly<SubstationSignals>
  controls: Readonly<SubstationControls>
}

interface Wave {
  dist: Float32Array
  start: number
  speed: number
  width: number
  amp: number
  tail: number
  max: number
  /** Restore waves bring faded sectors back as they reach each tower's intake. */
  restore: Float32Array | null
}
interface Pending { at: number; run: () => void }

const MAX_WAVES = 16
const CROSSFADE_SEC = 0.35
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo))
const bump = (x: number) => Math.exp(-x * x)
const fract = (v: number) => v - Math.floor(v)

/** Mulberry32: a small deterministic generator seeded per activation. */
function generator(seed: number) {
  let a = (Math.floor(seed * 4294967295) ^ 0x9e3779b9) >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export class SubstationChoreography {
  /** One light level per segment (0 off, 1 full, above 1 white-hot), recomputed every step. */
  readonly glow: Float32Array
  /** Average light of each tower's rows: drives its local spill light. */
  readonly sectorLight: Float32Array
  private readonly base: Float32Array
  private readonly previousBase: Float32Array
  private readonly sectorLevel: Float32Array
  private readonly restoreLevel: Float32Array
  private readonly edgeCount: number
  private random: () => number
  private waves: Wave[] = []
  private pending: Pending[] = []
  private pattern: SubstationPattern = 'sector-relay'
  private previousPattern: SubstationPattern | null = null
  private fade = 1
  private leader = 1
  private order: number[] = [1, 3, 0, 4, 2]
  private subset = 0
  private direction = 1
  private beat = 0
  private junctionCharge = 0
  private drops = 0
  private dropLead = -1
  private kicks = 0
  private lastBeat: number | null = null
  private time = 0
  /** Beat position that only advances while the music plays, so steady layers hold still with no track or when paused. */
  private playBeat = 0
  /** After a reset the next pattern is adopted directly, without a crossfade from the previous activation. */
  private fresh = true

  constructor(private readonly network: SubstationNetwork, private readonly seed = 0.5) {
    const n = network.segments.length
    this.glow = new Float32Array(n); this.base = new Float32Array(n); this.previousBase = new Float32Array(n)
    this.sectorLight = new Float32Array(network.sectors.length)
    this.sectorLevel = new Float32Array(network.sectors.length)
    this.restoreLevel = new Float32Array(network.sectors.length).fill(1)
    this.edgeCount = network.edges.length
    this.random = generator(seed)
    this.reset()
  }

  /** Back to the deterministic resting state: no waves, no pending hand-offs, the seeded order restarted. */
  reset(): void {
    this.random = generator(this.seed)
    this.waves = []; this.pending = []
    this.previousPattern = null; this.fade = 1
    this.leader = 1; this.order = [1, 3, 0, 4, 2]; this.subset = 0; this.direction = 1
    this.junctionCharge = 0; this.drops = 0; this.dropLead = -1; this.kicks = 0; this.lastBeat = null; this.time = 0; this.playBeat = 0; this.fresh = true
    this.sectorLevel.fill(0); this.restoreLevel.fill(1)
    this.glow.fill(0); this.base.fill(0); this.previousBase.fill(0); this.sectorLight.fill(0)
  }

  inspect() {
    return { pattern: this.pattern, waves: this.waves.length, pending: this.pending.length, leader: this.leader, subset: this.subset, direction: this.direction, drops: this.drops, dropLead: this.dropLead, sectorLevel: [...this.sectorLevel].map(v => Math.round(v * 100) / 100) }
  }

  step(input: Readonly<SubstationStepInput>): Float32Array {
    const { controls, signals } = input
    const dt = clamp(input.dtSec, 0, 0.25)
    if (this.fresh) { this.pattern = input.pattern; this.fresh = false }
    else if (input.pattern !== this.pattern) { this.previousPattern = this.pattern; this.previousBase.set(this.base); this.pattern = input.pattern; this.fade = 0 }
    this.fade = clamp(this.fade + dt / CROSSFADE_SEC)
    if (input.active && this.lastBeat != null) this.playBeat += clamp(input.beat - this.lastBeat, 0, 1)
    this.beat = input.beat
    if (input.active) {
      this.time += dt
      this.handleEvents(input)
      for (let i = this.pending.length - 1; i >= 0; i--) if (this.pending[i]!.at <= this.beat) { const due = this.pending[i]!; this.pending.splice(i, 1); due.run() }
    }
    this.lastBeat = input.beat
    this.updateSectors(input, dt)
    this.computeBase(input)
    if (this.fade < 1 && this.previousPattern) for (let i = 0; i < this.base.length; i++) this.base[i] = this.previousBase[i]! + (this.base[i]! - this.previousBase[i]!) * this.fade

    const segments = this.network.segments, glow = this.glow
    const reactive = clamp(controls.master)
    // Vocal passages keep the room readable with fewer flickers; flicker belongs to the reactive light, so Master Intensity 0 holds still.
    const flicker = clamp(controls.flicker) * (1 - 0.6 * clamp(signals.vocal)) * (reactive > 0 ? 1 : 0)
    const flickerTick = Math.floor(this.time * 11)
    this.waves = this.waves.filter(w => (this.beat - w.start) * w.speed - w.max < w.tail * 4)
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i]!
      let wave = 0
      for (const w of this.waves) {
        const d = w.dist[i]!
        if (!Number.isFinite(d)) continue
        const front = (this.beat - w.start) * w.speed, x = front - d
        if (x < -w.width * 2.5) continue
        const v = w.amp * Math.max(bump(x / w.width), x > 0 ? 0.42 * Math.exp(-x / w.tail) : 0)
        if (v > wave) wave = v
      }
      // Rear collar faces retain a low-level service accent instead of flattening the entire chamber into one bright wash.
      const rearCollar = s.id.startsWith('substation-coil-') && s.row > 8
      let level = service(s) + reactive * (this.base[i]! + wave)
      if (rearCollar) level = Math.min(level, 0.13)
      if (flicker > 0 && level > 0.2 && s.white === 0 && fract(Math.sin((s.seed * 97 + flickerTick) * 12.9898) * 43758.5453) < flicker * 0.22) level *= 0.28
      glow[i] = clamp(level, 0, 3)
    }
    this.sectorLight.fill(0)
    const counts = new Float32Array(this.sectorLight.length)
    for (let i = 0; i < segments.length; i++) { const s = segments[i]!; if (s.kind === 'row' && s.sector >= 0) { this.sectorLight[s.sector]! += glow[i]!; counts[s.sector]! += 1 } }
    for (let k = 0; k < this.sectorLight.length; k++) this.sectorLight[k] = counts[k]! ? this.sectorLight[k]! / counts[k]! : 0
    return glow
  }

  // ── Events ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  private handleEvents(input: Readonly<SubstationStepInput>) {
    const { events, signals, controls } = input
    const net = this.network, sectors = net.sectors.length
    if (events.phrase || events.section) {
      // A new phrase rearranges which towers lead and flips the sweep direction; seeded, so it repeats per activation.
      for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j]!, this.order[i]!] }
      this.direction = -this.direction
      if (this.pattern === 'blackout-recovery') this.spawnRestore()
    }
    if (events.bar) {
      this.subset = 1 - this.subset
      this.leader = this.neighbour(this.leader)
      if (this.pattern === 'grid-sweep') this.spawnFlood(this.direction > 0 ? 'trunk-west' : 'trunk-east', 0.75, 6.5)
      if (this.pattern === 'blackout-recovery' && this.restoreLevel.every(v => v < 0.5)) this.spawnRestore()
    }
    if (events.downbeat) this.junctionCharge = Math.max(this.junctionCharge, 0.8)
    if (events.drop && controls.dropIntensity > 0) this.spawnDrop(controls)

    // Kick drives the primary floor routes; without kick events the beat does (no fabricated kicks).
    const primary = signals.kickAvailable ? events.kick : events.beat
    if (primary) {
      this.kicks++
      const branches = 1 + Math.round(clamp(controls.distributionDensity) * 2 * (1 - 0.5 * clamp(signals.vocal)))
      const active = this.activeSectors()
      switch (this.pattern) {
        case 'sector-relay': this.relay(this.leader, this.neighbour(this.leader), 'floor', controls, 0.95); break
        case 'load-balance': for (const s of active.filter(s => s % 2 === this.subset).slice(0, branches)) this.route(this.trunkFor(s), net.sectorNodes[s]!.intake, controls, 0.7, [s]); break
        case 'grid-sweep': this.route(net.junction[this.direction > 0 ? 'trunk-west' : 'trunk-east']!, net.sectorNodes[this.direction > 0 ? active[0]! : active[active.length - 1]!]!.intake, controls, 0.6, []); break
        case 'frequency-routing': { const s = active[this.kicks % active.length]!; this.route(this.trunkFor(s), net.sectorNodes[s]!.intake, controls, 0.55 + 0.45 * clamp(signals.bass), [s]); break }
        case 'blackout-recovery': for (const s of active) if (this.restoreLevel[s]! > 0.6) { this.route(net.sectorNodes[s]!.intake, net.sectorNodes[s]!.terminal, controls, 0.5, [s]); break } break
        case 'power-surge': this.surge(branches, controls, 0.9); break
      }
    }
    // Snare answers overhead: a transfer along the busbar into a contrasting tower's upper rows.
    if (events.snare && this.pattern !== 'blackout-recovery') {
      const from = this.order[this.kicks % sectors]!, to = this.neighbour(from)
      this.relay(from, to, 'bus', controls, this.pattern === 'load-balance' ? 0.5 : 0.75)
    }
  }

  /** Towers currently taking part, in the seeded order; never empty (the leader always participates). */
  private activeSectors(): number[] {
    const active = this.order.filter(s => this.sectorLevel[s]! > 0.35)
    return active.length ? active : [this.leader]
  }

  /** Physical neighbour along the row of towers, in the current direction (bouncing at the ends). */
  private neighbour(s: number): number {
    const n = this.network.sectors.length, next = s + this.direction
    if (next < 0 || next >= n) { this.direction = -this.direction; return s - (next < 0 ? -1 : 1) }
    return next
  }

  private trunkFor(s: number): number { return this.network.junction[`trunk-${s + 1}`]! }

  private mask(edges: Iterable<number>): Uint8Array { const m = new Uint8Array(this.edgeCount); for (const e of edges) m[e] = 1; return m }

  /** Adds the branches adjacent to a path's junctions, as many as Route Density allows (seeded). */
  private widen(mask: Uint8Array, controls: Readonly<SubstationControls>) {
    const density = clamp(controls.routeDensity), net = this.network
    if (density <= 0) return mask
    const nodes = new Set<number>()
    for (let e = 0; e < mask.length; e++) if (mask[e]) { nodes.add(net.edges[e]!.from); nodes.add(net.edges[e]!.to) }
    for (const node of nodes) for (const e of net.incident[node]!) if (!mask[e] && net.edges[e]!.kind !== 'tower' && this.random() < density * 0.6) mask[e] = 1
    return mask
  }

  private spawn(source: number, mask: Uint8Array | null, controls: Readonly<SubstationControls>, amp: number, speed: number, tail = 1.6, restore = false) {
    const net = this.network
    const nd = mask ? shortestPaths(net.junctions.length, net.edges, net.incident, source, mask) : net.distance[source]!
    const dist = new Float32Array(net.segments.length).fill(Infinity)
    let max = 0
    for (const s of net.segments) {
      let d = Infinity
      if (s.edge >= 0) {
        if (!mask || mask[s.edge]) { const e = net.edges[s.edge]!; d = Math.min(nd[e.from]! + s.along, nd[e.to]! + (e.length - s.along)) }
        if (s.kind === 'row') d += Math.abs(s.lateral) * 0.35
      } else if (s.junction >= 0) {
        const reached = !mask || s.junction === source || net.incident[s.junction]!.some(e => mask[e])
        if (reached && (s.kind === 'junction' || !mask)) d = nd[s.junction]! + (s.kind === 'junction' ? 0 : 0.6)
      }
      if (Number.isFinite(d)) { dist[s.index] = d; if (d > max) max = d }
    }
    if (!dist.some(Number.isFinite)) return
    const width = 0.35 + clamp(controls.pulseWidth) * 2.1
    this.waves.push({ dist, start: this.beat, speed, width, amp, tail, max, restore: restore ? new Float32Array(net.sectorNodes.map(n => nd[n.intake]!)) : null })
    if (this.waves.length > MAX_WAVES) this.waves.splice(0, this.waves.length - MAX_WAVES)
  }

  /** A pulse from one junction to another along the shortest physical route, climbing the receiving towers' rows. */
  private route(from: number, to: number, controls: Readonly<SubstationControls>, amp: number, climb: readonly number[], speed = 6.5) {
    const path = substationPath(this.network, from, to, this.floorAndBusMask())
    if (!path.length && from !== to) return
    const mask = this.widen(this.mask(path), controls)
    for (const s of climb) mask[this.network.sectorNodes[s]!.tower] = 1
    this.spawn(from, mask, controls, amp, speed)
  }

  private floorAndBusMask(): Uint8Array { const m = new Uint8Array(this.edgeCount); this.network.edges.forEach(e => { if (e.kind !== 'tower') m[e.index] = 1 }); return m }
  private layerMask(kind: 'floor' | 'bus'): Uint8Array { const m = new Uint8Array(this.edgeCount); this.network.edges.forEach(e => { if (kind === 'floor' ? e.kind === 'floor' : e.kind === 'bus' || e.kind === 'riser') m[e.index] = 1 }); return m }

  /** Sector-to-sector hand-off through the floor (kick) or the busbar (snare); the receiving tower's rows answer when the pulse arrives. */
  private relay(from: number, to: number, via: 'floor' | 'bus', controls: Readonly<SubstationControls>, amp: number) {
    const net = this.network, a = net.sectorNodes[from]!, b = net.sectorNodes[to]!
    const start = via === 'floor' ? a.intake : a.terminal, end = via === 'floor' ? b.intake : b.terminal
    const path = substationPath(net, start, end, this.layerMask(via))
    if (!path.length) return
    const mask = this.widen(this.mask(path), controls)
    mask[b.tower] = 1
    if (via === 'floor') mask[a.tower] = 0
    this.spawn(start, mask, controls, amp, via === 'floor' ? 7 : 8)
  }

  /** A broad wave through the whole network from one entry, in physical distance order. */
  private spawnFlood(entry: string, amp: number, speed: number, tail = 2.2) { this.spawn(this.network.junction[entry]!, null, SUBSTATION_DEFAULT_CONTROLS, amp, speed, tail) }

  private spawnRestore() {
    for (let s = 0; s < this.restoreLevel.length; s++) this.restoreLevel[s] = Math.min(this.restoreLevel[s]!, 0.12)
    const entries = ['trunk-west', 'trunk-east', 'rear-entry'] as const
    this.spawn(this.network.junction[entries[Math.floor(this.random() * entries.length)]!]!, null, SUBSTATION_DEFAULT_CONTROLS, 0.65, 4.5, 2.4, true)
  }

  /** Several feeds converge on different junctions at once, fill those towers, then redistribute overhead. */
  private surge(branches: number, controls: Readonly<SubstationControls>, amp: number) {
    const net = this.network, entries = ['trunk-west', 'trunk-east', 'rear-entry'].map(name => net.junction[name]!)
    const targets = this.order.slice(0, Math.max(1, Math.min(3, branches)))
    targets.forEach((s, i) => this.route(entries[(i + this.kicks) % entries.length]!, net.sectorNodes[s]!.intake, controls, amp, [s], 8))
    const at = this.beat + 1.25
    this.pending.push({ at, run: () => targets.forEach(s => this.relay(s, this.neighbour(s), 'bus', controls, amp * 0.7)) })
    while (this.pending.length > 12) this.pending.shift()
  }

  /** The drop signature: distributed charge, concentration at separate junctions, tower climbs, overhead transfer, then a broad release. */
  private spawnDrop(controls: Readonly<SubstationControls>) {
    const net = this.network, strength = clamp(controls.dropIntensity)
    this.drops++
    const entries = ['trunk-west', 'trunk-east', 'rear-entry']
    const lead = this.order[(this.drops * 2) % this.order.length]!
    this.dropLead = lead
    const targets = [lead, this.order[(this.drops * 2 + 2) % this.order.length]!, this.order[(this.drops * 2 + 4) % this.order.length]!].slice(0, 2 + Math.round(strength))
    // 0-1 beat: two or three feeds charge toward different junctions.
    targets.forEach((s, i) => this.route(net.junction[entries[(i + this.drops) % entries.length]!]!, net.sectorNodes[s]!.intake, controls, 1.1 * strength, [s], 9))
    this.junctionCharge = Math.max(this.junctionCharge, strength)
    // 1-3 beats: the charged towers hand energy across the busbar.
    this.pending.push({ at: this.beat + 1.5, run: () => targets.forEach(s => this.relay(s, this.neighbour(s), 'bus', controls, 1.2 * strength)) })
    // 3-8 beats: a broad release from the lead tower through the whole grid, with a long afterglow.
    this.pending.push({ at: this.beat + 3, run: () => this.spawn(net.sectorNodes[lead]!.terminal, null, SUBSTATION_DEFAULT_CONTROLS, 1.25 * strength, 5, 3.4) })
    while (this.pending.length > 12) this.pending.shift()
  }

  // ── Steady layers ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  private updateSectors(input: Readonly<SubstationStepInput>, dt: number) {
    const { signals, controls } = input
    const n = this.network.sectors.length
    const quiet = !input.active || (signals.energy < 0.22 && signals.build < 0.3) || signals.vocal > 0.6
    let count = 1 + Math.round(clamp(controls.sectorActivity) * (n - 1))
    if (input.active) count = Math.min(n, count + Math.round(clamp(signals.build) * 2))
    if (quiet) count = Math.min(count, 2)
    const participating = new Set(this.order.slice(0, count))
    if (input.active) participating.add(this.leader)
    for (let s = 0; s < n; s++) {
      const target = participating.has(s) ? 1 : 0.12
      this.sectorLevel[s]! += (target - this.sectorLevel[s]!) * clamp(dt * 2.2)
      // Restored sectors drift back toward dim service light over a few bars (Blackout Recovery).
      if (this.pattern === 'blackout-recovery' && input.active) this.restoreLevel[s] = Math.max(0.12, this.restoreLevel[s]! - dt * 0.07)
      else this.restoreLevel[s]! += (1 - this.restoreLevel[s]!) * clamp(dt * 1.5)
    }
    for (const w of this.waves) if (w.restore) {
      const front = (this.beat - w.start) * w.speed
      for (let s = 0; s < n; s++) if (w.restore[s]! <= front) this.restoreLevel[s] = 1
    }
    this.junctionCharge = Math.max(clamp(signals.build) * 0.7, this.junctionCharge - dt * 0.9)
  }

  private computeBase(input: Readonly<SubstationStepInput>) {
    const { signals } = input, base = this.base, segments = this.network.segments
    const phase = fract(this.playBeat), bar = fract(this.playBeat / 4)
    const pulse = (p: number) => Math.max(0, Math.cos(p * Math.PI * 2)) ** 3
    // Bands can be absent (some live inputs): the beat phase stands in so Frequency Routing still separates families.
    const bandsPresent = signals.bass + signals.mid + signals.high > 0.02
    const bass = bandsPresent ? clamp(signals.bass) : input.active ? pulse(phase) * 0.8 : 0
    const mid = bandsPresent ? clamp(signals.mid) : input.active ? pulse(phase + 0.5) * 0.6 : 0
    const high = bandsPresent ? clamp(signals.high) : input.active ? pulse(phase * 2) * 0.4 : 0
    const build = clamp(signals.build), energy = clamp(signals.energy)
    const sweepX = (this.direction > 0 ? -1 : 1) * (12 - bar * 24)
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i]!, sector = s.sector, level = sector >= 0 ? this.sectorLevel[sector]! : 1
      let v = 0
      if (s.kind === 'row' || s.kind === 'side') {
        const rowsFilled = s.kind === 'row' ? (s.row + 1) / Math.max(1, this.network.sectors[sector]!.rows) <= 0.25 + build * 0.75 : true
        v = level * ((s.kind === 'side' ? 0.03 : 0.06) + (rowsFilled ? build * 0.3 : 0) + energy * 0.05)
      } else if (s.kind === 'junction') v = this.junctionCharge * 0.6 + clamp(signals.transient) * 0.35
      else if (s.kind === 'vent') v = clamp(signals.transient) * 0.5 + high * 0.15
      else if (s.kind === 'wall') v = 0
      switch (this.pattern) {
        case 'sector-relay':
          if (sector === this.leader && (s.kind === 'row' || s.kind === 'side')) v += 0.28
          break
        case 'load-balance':
          if (s.kind === 'row' && sector >= 0) {
            const on = sector % 2 === this.subset ? 1 : 0.15
            // A horizontal bar slides across each active row; rows offset so neighbours shift in turn.
            const slide = Math.sin((phase + s.row * 0.13) * Math.PI * 2)
            v = v * (on < 1 ? 0.4 : 1) + on * level * 0.55 * bump((s.lateral - slide) * 1.6)
          }
          break
        case 'grid-sweep': {
          const x = s.position[0]
          if (s.kind !== 'wall') v += 0.32 * bump((x - sweepX) / 3.2) * (0.6 + 0.4 * energy)
          break
        }
        case 'frequency-routing':
          if (s.kind === 'floor' || (s.kind === 'row' && s.tier <= 1)) v += bass * 0.55 * (s.kind === 'row' ? level : 1)
          else if (s.kind === 'row' && s.tier === 2 && sector % 2 === 1) v += mid * 0.6 * level
          else if ((s.kind === 'row' && s.tier === 3 && sector % 2 === 0) || s.kind === 'side') v += high * 0.55 * level
          else if (s.kind === 'bus') v += high * 0.3
          break
        case 'blackout-recovery': {
          const restored = sector >= 0 ? this.restoreLevel[sector]! : 0.6
          if (s.kind === 'row' || s.kind === 'side') v = v * restored + 0.32 * restored * level
          else if (s.kind === 'floor' || s.kind === 'bus') v *= restored
          break
        }
        case 'power-surge':
          if (s.kind === 'junction') v += 0.25 + energy * 0.3
          if (s.kind === 'row' && sector >= 0) v += level * energy * 0.18
          break
      }
      base[i] = v
    }
  }
}

/** Steady service illumination that never depends on the music: dark recesses stay dark, the network stays legible. */
function service(s: Readonly<SubstationSegment>): number {
  switch (s.kind) {
    case 'wall': return 0.5
    case 'floor': return s.id.includes('-ring-') ? 0.36 : 0.05
    case 'bus': return s.id.includes('-ring-') ? 0.48 : 0.04
    case 'junction': return s.id.startsWith('substation-coil-') ? (s.row <= 8 ? 0.40 : 0.08) : 0.12
    case 'row': return s.sector === 2 ? 0.46 : 0.27
    case 'side': return 0.25
    case 'vent': return s.id.includes('-base-') || s.id.includes('-conduit-') ? 0.32 : 0.08
  }
}
