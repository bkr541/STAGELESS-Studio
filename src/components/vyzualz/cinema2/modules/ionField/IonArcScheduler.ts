/**
 * When and where Ion Field's electrical arcs fire. Pure logic, no drawing, so the flash safety limits can be tested exactly.
 *
 * Safety (WCAG 2.3.1): never more than 3 arcs in any rolling second, never closer together than a minimum gap, whatever the music or the
 * Arc Rate control do. Reduced Motion halves the rate to at most 1 per second with softer, longer arcs; Lock Off fires none.
 */
export const ION_ARC_MAX_PER_SECOND = 3
export const ION_ARC_MIN_GAP_SEC = .24
export const ION_ARC_LIFE_SEC = .18
const REDUCED_MAX_PER_SECOND = 1
const REDUCED_MIN_GAP_SEC = 1
const STALE_QUEUE_SEC = .5

export type IonArcMotion = 'full' | 'reduced' | 'lockoff'
export interface IonArc {
  readonly id: number
  readonly seed: number
  /** Seconds on the scheduler's own clock. */
  readonly born: number
  readonly life: number
  /** 0..1 strength (kick arcs are weaker than drop arcs). */
  readonly power: number
  /** Unit direction from the model toward where the arc starts. */
  readonly direction: readonly [number, number, number]
}
export interface IonArcInput {
  readonly dt: number
  /** 0..1 how busy the music is (the stage's lighting level). */
  readonly activity: number
  readonly kick: number
  readonly dropAge: number
  readonly pull: number
  /** The preset's Arc Rate control, 0..1. */
  readonly rate: number
  readonly motion: IonArcMotion
  readonly music: boolean
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const clamp01 = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))

export class IonArcScheduler {
  private random: () => number
  private now = 0
  private nextId = 1
  private active: IonArc[] = []
  private fired: number[] = []
  private pending: { at: number; power: number }[] = []
  private nextAmbient = 1.2
  private previousKick = 0
  private previousDropAge = Infinity

  constructor(private readonly seed = 7) { this.random = mulberry32(seed) }

  reset(): void {
    this.random = mulberry32(this.seed)
    this.now = 0; this.nextId = 1; this.active = []; this.fired = []; this.pending = []; this.nextAmbient = 1.2; this.previousKick = 0; this.previousDropAge = Infinity
  }

  update(input: Readonly<IonArcInput>): readonly IonArc[] {
    const dt = Math.max(0, Math.min(.25, Number.isFinite(input.dt) ? input.dt : 0))
    this.now += dt
    const safe = input.motion === 'lockoff' ? null : input.motion === 'reduced' ? { perSecond: REDUCED_MAX_PER_SECOND, gap: REDUCED_MIN_GAP_SEC, power: .5, life: ION_ARC_LIFE_SEC * 1.6, rate: .35 } : { perSecond: ION_ARC_MAX_PER_SECOND, gap: ION_ARC_MIN_GAP_SEC, power: 1, life: ION_ARC_LIFE_SEC, rate: 1 }
    if (!safe) { this.pending = []; this.active = []; this.previousKick = input.kick; this.previousDropAge = input.dropAge; return this.active }

    const rate = clamp01(input.rate) * safe.rate, activity = clamp01(input.activity), pull = clamp01(input.pull)
    const kickEdge = input.music && input.kick > .6 && this.previousKick <= .6
    const dropEdge = input.music && input.dropAge < this.previousDropAge && input.dropAge <= dt + 1e-6
    this.previousKick = input.kick; this.previousDropAge = input.dropAge
    if (rate > 0) {
      // A drop is the one moment that earns a burst: up to three arcs, a beat apart.
      if (dropEdge) for (let i = 0; i < 3; i++) this.pending.push({ at: this.now + i * .11, power: 1 })
      else if (kickEdge && this.random() < rate * (.18 + .55 * activity + .25 * pull)) this.pending.push({ at: this.now, power: .55 + .3 * clamp01(input.kick) })
      // Between musical events an arc now and then, more often as the music builds.
      if (this.now >= this.nextAmbient) {
        this.pending.push({ at: this.now, power: .4 })
        const interval = (4.2 - 2.6 * activity) * (1 - .45 * pull) / Math.max(rate, .08)
        this.nextAmbient = this.now + interval * (.7 + .6 * this.random())
      }
    }

    this.fired = this.fired.filter(time => this.now - time < 1)
    this.pending.sort((a, b) => a.at - b.at)
    const queue = this.pending.filter(item => this.now - item.at < STALE_QUEUE_SEC)
    this.pending = []
    for (const item of queue) {
      if (item.at > this.now) { this.pending.push(item); continue }
      const last = this.fired[this.fired.length - 1]
      if (this.fired.length >= safe.perSecond || (last !== undefined && this.now - last < safe.gap)) { this.pending.push(item); continue }
      this.fired.push(this.now)
      const azimuth = this.random() * Math.PI * 2, lift = (this.random() - .35) * 1.3
      const x = Math.cos(azimuth), z = Math.sin(azimuth) * .6, y = Math.max(-.6, Math.min(1, lift)), length = Math.hypot(x, y, z) || 1
      this.active.push({ id: this.nextId++, seed: Math.floor(this.random() * 1e6), born: this.now, life: safe.life, power: item.power * safe.power, direction: [x / length, y / length, z / length] })
    }
    this.active = this.active.filter(arc => this.now - arc.born < arc.life)
    return this.active
  }

  /** Seconds since an arc began, for its envelope. */
  age(arc: IonArc): number { return this.now - arc.born }
  inspect() { return { firedLastSecond: this.fired.length, active: this.active.length, queued: this.pending.length, clock: this.now } }
}
