import { finalBossClamp, type FinalBossControls } from './FinalBossDomain'

/**
 * Review-only demo poses, a pure function of host time and the authored controls. There is no combat state here: nothing is damaged, queued,
 * scored or counted, nothing reads audio, and nothing remembers the previous frame. Phase 2 replaces this with the deterministic encounter model.
 * All distances are in art units (the 1600 x 900 reference grid).
 */
export const FINAL_BOSS_PREVIEW_LOOP_SEC = 4
export const FINAL_BOSS_MAX_PROJECTILES = 6

export interface FinalBossPose {
  /** Body bob and whole-robot hop, in art units (negative is up). */
  readonly bob: number
  readonly lift: number
  /** 0..1 nozzle charge, cannon recoil, player-beam and boss-counter-beam strength. */
  readonly charge: number
  readonly recoil: number
  readonly beam: number
  readonly counter: number
  /** Expanding ring progress at the boss core / at the counter's hit point, or -1 when there is none. */
  readonly ring: number
  readonly counterRing: number
  /** 0..1 boss core brightness and armor-plate brightness, and how far the plates are kicked outward (art units). */
  readonly bossGlow: number
  readonly plateGlow: number
  readonly plateKick: number
  /** Armor ring rotation and the alternating per-plate wobble, in radians. */
  readonly plateAngle: number
  readonly plateWobble: number
  /** 0..1 how brightly the pillar light bars burn. */
  readonly pillarLit: number
  /** Progress 0..1 of each decorative diamond along its path, or -1 when it is not in flight. */
  readonly projectiles: readonly number[]
  /** Decaying impact energy 0..1, used for the bounded screen shake. */
  readonly impact: number
}

const NO_PROJECTILES = Object.freeze(new Array<number>(FINAL_BOSS_MAX_PROJECTILES).fill(-1))

export const FINAL_BOSS_NEUTRAL_POSE: FinalBossPose = Object.freeze({
  bob: 0, lift: 0, charge: 0, recoil: 0, beam: 0, counter: 0, ring: -1, counterRing: -1,
  bossGlow: 0, plateGlow: 0, plateKick: 0, plateAngle: 0, plateWobble: 0, pillarLit: 0, projectiles: NO_PROJECTILES, impact: 0,
})

const clamp01 = (value: number) => finalBossClamp(value, 0, 1)
const smooth = (u: number, a: number, b: number) => { const t = clamp01((u - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Rises over a..b, holds to c, falls over c..d. */
const trapezoid = (u: number, a: number, b: number, c: number, d: number) => smooth(u, a, b) * (1 - smooth(u, c, d))
/** Exponential decay that starts at `from`. */
const decay = (u: number, from: number, rate: number) => (u < from ? 0 : Math.exp(-(u - from) * rate))
const wrap = (value: number, length: number) => ((value % length) + length) % length

/** Seconds each isolated Preview Move repeats over. Full Cycle uses FINAL_BOSS_PREVIEW_LOOP_SEC. */
export const FINAL_BOSS_MOVE_LOOP_SEC = Object.freeze({ beam: 1.5, projectile: 1.0, counter: 1.2, impact: 1.1 })

type Partial = { -readonly [K in keyof FinalBossPose]?: FinalBossPose[K] }

/** Charge, 100 ms-scale beam, boss armor kick and the expanding ring. `u` is seconds into the move. */
function beamMove(u: number): Partial {
  if (u < 0 || u > 1.5) return {}
  const flash = decay(u, 0.65, 4)
  return {
    charge: smooth(u, 0, 0.4) * (1 - smooth(u, 0.65, 0.9)),
    beam: trapezoid(u, 0.4, 0.45, 0.62, 0.72),
    recoil: smooth(u, 0.4, 0.45) * decay(u, 0.45, 5),
    ring: u >= 0.65 && u <= 1.15 ? (u - 0.65) / 0.5 : -1,
    bossGlow: Math.max(smooth(u, 0.35, 0.65) * 0.5, flash),
    // The armor lights up for the whole exchange, as in the reference frames, and settles back as the ring fades.
    plateGlow: Math.max(trapezoid(u, 0.3, 0.45, 0.95, 1.35), flash),
    plateKick: flash * 16,
    pillarLit: Math.max(trapezoid(u, 0.4, 0.6, 0.9, 1.4), 0),
    impact: flash,
  }
}

/** Up to six diamonds leave the nozzle one after another and arrive at the core. */
function projectileMove(u: number, count: number): Partial {
  const projectiles = new Array<number>(FINAL_BOSS_MAX_PROJECTILES).fill(-1)
  let arrival = 0
  for (let index = 0; index < count && index < FINAL_BOSS_MAX_PROJECTILES; index += 1) {
    const progress = (u - index * 0.1) / 0.45
    projectiles[index] = progress >= 0 && progress <= 1 ? progress : -1
    arrival = Math.max(arrival, decay(u - index * 0.1, 0.45, 9))
  }
  return { projectiles, recoil: smooth(u, 0, 0.05) * decay(u, 0.05, 6) * 0.4, bossGlow: arrival * 0.55, plateGlow: arrival * 0.4, impact: arrival * 0.4 }
}

/** The boss core opens, fires a red beam at the player's shield, and the player recoils and hops. */
function counterMove(u: number): Partial {
  if (u < 0 || u > 1.2) return {}
  const beam = trapezoid(u, 0.3, 0.35, 0.5, 0.6)
  const hit = u >= 0.5 && u <= 0.98
  return {
    counter: beam,
    counterRing: hit ? (u - 0.5) / 0.48 : -1,
    bossGlow: Math.max(smooth(u, 0, 0.3) * (1 - smooth(u, 0.6, 1.0)), 0),
    plateGlow: smooth(u, 0, 0.3) * (1 - smooth(u, 0.6, 1.0)),
    lift: Math.exp(-(((u - 0.58) / 0.16) ** 2)),
    impact: decay(u, 0.5, 6) * 0.7,
  }
}

/** The impact in isolation: armor kick, ring and pillar flare with no beam. */
function impactMove(u: number): Partial {
  if (u < 0 || u > 1.1) return {}
  const flash = decay(u, 0.05, 4)
  return {
    ring: u <= 0.8 ? u / 0.8 : -1,
    bossGlow: flash,
    plateGlow: flash,
    plateKick: flash * 18,
    pillarLit: flash,
    impact: flash,
  }
}

function merge(parts: readonly Partial[], base: FinalBossPose): FinalBossPose {
  const out: { -readonly [K in keyof FinalBossPose]: FinalBossPose[K] } = { ...base }
  for (const part of parts) {
    out.charge = Math.max(out.charge, part.charge ?? 0)
    out.recoil = Math.max(out.recoil, part.recoil ?? 0)
    out.beam = Math.max(out.beam, part.beam ?? 0)
    out.counter = Math.max(out.counter, part.counter ?? 0)
    out.ring = Math.max(out.ring, part.ring ?? -1)
    out.counterRing = Math.max(out.counterRing, part.counterRing ?? -1)
    out.bossGlow = Math.max(out.bossGlow, part.bossGlow ?? 0)
    out.plateGlow = Math.max(out.plateGlow, part.plateGlow ?? 0)
    out.plateKick = Math.max(out.plateKick, part.plateKick ?? 0)
    out.pillarLit = Math.max(out.pillarLit, part.pillarLit ?? 0)
    out.lift = Math.max(out.lift, part.lift ?? 0)
    out.impact = Math.max(out.impact, part.impact ?? 0)
    if (part.projectiles) out.projectiles = out.projectiles.map((value, index) => (part.projectiles![index]! >= 0 ? part.projectiles![index]! : value))
  }
  return out
}

/** Number of diamonds for a Projectile Amount: 1 at zero, 3 at the default and 6 at full. */
export function finalBossProjectileCount(amount: number): number {
  return Math.max(1, Math.min(FINAL_BOSS_MAX_PROJECTILES, Math.round(1 + clamp01(amount) * 5)))
}

/**
 * Samples the demo at host time `timeSec`. With Preview Combat off the composition is perfectly static. Motion scales bob, hop, recoil, armor
 * kick and rotation and holds the baseline at zero; the effect shapes themselves (beam, rings, diamonds) keep their authored timing.
 */
export function sampleFinalBossPreview(timeSec: number, controls: FinalBossControls): FinalBossPose {
  if (!controls.previewCombat) return FINAL_BOSS_NEUTRAL_POSE
  const time = Number.isFinite(timeSec) ? Math.max(0, timeSec) : 0
  const motion = controls.motion
  const count = finalBossProjectileCount(controls.projectileAmount)

  const idle: FinalBossPose = {
    ...FINAL_BOSS_NEUTRAL_POSE,
    // Every ambient period divides the four-second loop, so the full cycle repeats without a seam. `+ 0` turns a negative zero into zero.
    bob: Math.sin((time / 2) * Math.PI * 2) * 3.5 * motion + 0,
    plateAngle: Math.sin((time / 4) * Math.PI * 2) * 0.16 * motion + 0,
    plateWobble: Math.sin((time / 2) * Math.PI * 2 + 1) * 0.07 * motion + 0,
  }

  let parts: Partial[]
  switch (controls.previewMove) {
    case 'idle': parts = []; break
    case 'beam': parts = [beamMove(wrap(time, FINAL_BOSS_MOVE_LOOP_SEC.beam))]; break
    case 'projectile': parts = [projectileMove(wrap(time, FINAL_BOSS_MOVE_LOOP_SEC.projectile), count)]; break
    case 'counter': parts = [counterMove(wrap(time, FINAL_BOSS_MOVE_LOOP_SEC.counter))]; break
    case 'impact': parts = [impactMove(wrap(time, FINAL_BOSS_MOVE_LOOP_SEC.impact))]; break
    default: {
      // 0-0.8 idle, 0.8-1.2 charge, 1.2-1.45 beam, 1.45-1.9 recoil and ring, 1.9-2.6 settle, 2.6-3.2 diamonds, optional counter, 3.2-4 return.
      const t = wrap(time, FINAL_BOSS_PREVIEW_LOOP_SEC)
      parts = [beamMove(t - 0.8), projectileMove(t - 2.6, count), counterMove(t - 2.95)]
    }
  }
  const pose = merge(parts, idle)
  return Object.freeze({
    ...pose,
    // Motion owns every movement of the bodies; zero holds the baseline pose.
    lift: pose.lift * 62 * motion,
    recoil: pose.recoil * motion,
    plateKick: pose.plateKick * motion,
  })
}
