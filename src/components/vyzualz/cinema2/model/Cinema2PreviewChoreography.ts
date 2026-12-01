import type { Cinema2UserModelPreviewKind } from './Cinema2UserModelPreviewPatterns'
import type { Cinema2PreviewStageLook } from './Cinema2PreviewStageDirector'

/**
 * Per-preset choreography for the four model previews: the stage's section reading (Cinema2PreviewStageDirector) shapes each
 * effect's own controls, so the model makes the moment while the stage keeps the beat. Saved values are never rewritten; this only
 * changes what the effect reads this frame.
 *
 * Dust: a build pulls the cloud in toward the model; the drop blows it out.
 * Hologram: snares tear the projection (interference and distortion); the drop flashes it; a breakdown flickers it toward out.
 * Shatter: the pieces slow almost to a stop just before the drop, then race on and burst apart on the drop.
 * Slices: a build stacks the slices together; the drop releases them back open.
 */

export interface Cinema2PreviewChoreographyMusic {
  readonly snare: number
}

export interface Cinema2PreviewChoreographyFrame {
  /** Effect controls to replace this frame, each computed from the saved value. */
  readonly overrides: ReadonlyMap<string, (saved: number) => number>
  /** How fast the effect's motion timeline runs (1 = with the music). Shatter only; the others always 1. */
  readonly motionRate: number
  /** Seconds since the last drop started (Infinity when there has been none). */
  readonly dropAge: number
  /** 0..1: how hard a build is pulling toward the drop. */
  readonly pull: number
}

/** The saved controls each moment adjusts (bounds as the effects read them). */
const BOUNDS: Record<string, readonly [number, number]> = {
  dustDrift: [0, 1], dustTurbulence: [0, 2], dustImpulse: [0, 1],
  hologramInterference: [0, 1], hologramDistortion: [0, 1], hologramFlash: [0, 1], emission: [0, 2], opacity: [.1, 1],
  shardImpulse: [0, 1], sliceSeparation: [.05, 1],
}
const DROP_TAU = .7
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min))
const NONE: ReadonlyMap<string, (saved: number) => number> = new Map()

export class Cinema2PreviewChoreography {
  private snare = 0
  private dropAge = Infinity
  private time = 0
  private lastShockwave = -1

  constructor(readonly kind: Cinema2UserModelPreviewKind) {}

  reset(): void { this.snare = 0; this.dropAge = Infinity; this.time = 0; this.lastShockwave = -1 }

  update(look: Readonly<Cinema2PreviewStageLook>, music: Readonly<Cinema2PreviewChoreographyMusic>, deltaSec: number, strength: number): Cinema2PreviewChoreographyFrame {
    const dt = clamp(deltaSec, 0, .25), s = clamp(strength)
    this.time += dt
    this.snare = Math.max(this.snare * Math.exp(-dt / .12), clamp(music.snare))
    this.dropAge += dt
    // The director starts one floor shockwave per drop: a new one (or one that restarted) is a new drop.
    if (look.shockwave >= 0 && (this.lastShockwave < 0 || look.shockwave < this.lastShockwave)) this.dropAge = 0
    this.lastShockwave = look.shockwave
    const pull = look.phase === 'predrop' ? 1 : look.phase === 'build' ? .6 : 0
    const frame = { dropAge: this.dropAge, pull }
    if (s <= 0) return { overrides: NONE, motionRate: 1, ...frame }

    const burst = Math.exp(-this.dropAge / DROP_TAU) * s, hold = pull * s
    const overrides = new Map<string, (saved: number) => number>()
    const set = (name: string, change: (saved: number) => number) => {
      const [min, max] = BOUNDS[name]!
      overrides.set(name, saved => clamp(change(clamp(saved, min, max)), min, max))
    }
    let motionRate = 1
    switch (this.kind) {
      case 'dust':
        set('dustDrift', saved => saved * (1 - .75 * hold))
        set('dustTurbulence', saved => saved + .8 * hold)
        set('dustImpulse', saved => Math.max(saved, burst))
        break
      case 'hologram': {
        const tear = this.snare * s
        set('hologramInterference', saved => saved + .9 * tear)
        set('hologramDistortion', saved => saved + .6 * tear + .4 * burst)
        set('hologramFlash', saved => saved + burst)
        set('emission', saved => saved + 1.2 * burst)
        if (look.phase === 'breakdown') {
          // An irregular flicker toward out, like a projector losing its signal.
          const flicker = .5 + .5 * Math.sin(this.time * 23.7) * Math.sin(this.time * 7.3 + 1.1)
          set('opacity', saved => saved * (1 - s * (.45 + .4 * flicker)))
        }
        break
      }
      case 'shatter':
        motionRate = look.phase === 'predrop' ? 1 - .9 * s : 1 + 3 * burst
        set('shardImpulse', saved => Math.max(saved, burst))
        break
      case 'slices':
        set('sliceSeparation', saved => saved * (1 - .85 * hold))
        break
      default:
        break
    }
    return { overrides, motionRate, ...frame }
  }
}

/** Fallbacks the effects use for a missing control, so a moment can still apply to a value the preset leaves unset. */
const FALLBACKS: Record<string, number> = {
  dustDrift: 1, dustTurbulence: .5, dustImpulse: 0, hologramInterference: 0, hologramDistortion: 0, hologramFlash: 0, emission: .2, opacity: 1,
  shardImpulse: 0, sliceSeparation: 1,
}

/** The value an effect should read for a control this frame: the saved value, or the choreographed one when a moment adjusts it. */
export function cinema2ChoreographedValue<V>(frame: Cinema2PreviewChoreographyFrame | null, name: string, value: V): V | number {
  const change = frame?.overrides.get(name)
  if (!change) return value
  return change(typeof value === 'number' && Number.isFinite(value) ? value : FALLBACKS[name] ?? 0)
}
