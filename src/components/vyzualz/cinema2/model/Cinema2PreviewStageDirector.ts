/**
 * Section lighting for the shared stage of the Cinema 2.0 model previews (3D Dust, Holographic, Shatter, Slices).
 *
 * The stage keeps the beat and the model makes the moments: quiet in an intro, rising haze and beams through a build, a near
 * blackout just before the drop, everything at full power on the drop (with a shockwave across the floor), and the model alone
 * under one spotlight in a breakdown. Kicks pulse the halo and the light pool under the model. Pure logic: the Three.js stage
 * only draws the look this returns.
 */

export type Cinema2PreviewStagePhase = 'idle' | 'intro' | 'groove' | 'build' | 'predrop' | 'drop' | 'breakdown'

export interface Cinema2PreviewStageMusic {
  /** False with no track playing (or no analysis yet); the stage then holds a calm idle look. */
  readonly available: boolean
  readonly overall: number
  readonly bass: number
  readonly high: number
  /** Event envelopes, 0..1. */
  readonly kick: number
  readonly drop: number
  readonly stage: 'rest' | 'active' | 'buildup' | 'drop' | 'recovery'
  readonly section: 'verse' | 'buildup' | 'breakdown' | 'drop' | 'other' | 'unknown'
  readonly buildProgress: number
  readonly buildConfidence: number
}

export interface Cinema2PreviewStageControls {
  /** Master for every stage element; 0 leaves the plain background. */
  readonly intensity: number
  readonly haze: number
  readonly wall: number
  readonly beams: number
  readonly reflection: number
  /** Off: no blackout, drop or breakdown moments; the stage only follows energy and kicks. */
  readonly sectionLighting: boolean
  /** The preset's Reactive Strength (0..1). */
  readonly reactivity: number
}

export interface Cinema2PreviewStageLook {
  readonly phase: Cinema2PreviewStagePhase
  readonly backdrop: number
  readonly haze: number
  readonly wall: number
  /** Extra LED wall brightness on a drop, decaying. */
  readonly wallFlare: number
  /** Share of the LED wall bars lit, from the centre out (follows energy). */
  readonly wallFill: number
  readonly beams: number
  /** 0 = beams close together and upright, 1 = fanned wide. */
  readonly beamSpread: number
  /** Sweep angle in radians (integrated; faster in builds and drops). */
  readonly beamSweep: number
  readonly halo: number
  readonly haloScale: number
  readonly pool: number
  /** Floor shockwave progress 0..1 after a drop, or -1 when none is running. */
  readonly shockwave: number
  readonly spot: number
  readonly reflection: number
}

interface Levels { backdrop: number; haze: number; wall: number; beams: number; spread: number; halo: number; pool: number; spot: number; sweepSpeed: number }

const PREDROP_PROGRESS = 0.92
const BUILD_CONFIDENCE = 0.45
const SHOCKWAVE_SEC = 1.3
const clamp01 = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))

/** The stage's target levels for a phase, before the controls scale them. */
export function cinema2PreviewStageTargets(phase: Cinema2PreviewStagePhase, energy: number, buildProgress: number): Levels {
  const e = clamp01(energy), b = clamp01(buildProgress)
  switch (phase) {
    case 'idle': return { backdrop: .55, haze: .4, wall: .32, beams: .35, spread: .3, halo: .5, pool: .5, spot: 0, sweepSpeed: .15 }
    case 'intro': return { backdrop: .35, haze: .3, wall: .18, beams: .15, spread: .25, halo: .35, pool: .4, spot: .25, sweepSpeed: .12 }
    case 'groove': return { backdrop: .65, haze: .45, wall: .45 + .4 * e, beams: .5, spread: .45, halo: .6, pool: .6, spot: 0, sweepSpeed: .25 }
    case 'build': return { backdrop: .5 + .35 * b, haze: .45 + .45 * b, wall: .4 + .45 * b, beams: .45 + .45 * b, spread: .2, halo: .5 + .2 * b, pool: .5, spot: 0, sweepSpeed: .25 + .9 * b }
    case 'predrop': return { backdrop: .08, haze: .25, wall: .03, beams: 0, spread: .1, halo: .05, pool: .05, spot: 0, sweepSpeed: .1 }
    case 'drop': return { backdrop: 1, haze: .8, wall: 1, beams: 1, spread: 1, halo: 1, pool: 1, spot: 0, sweepSpeed: 1.2 }
    case 'breakdown': return { backdrop: .25, haze: .35, wall: .08, beams: 0, spread: .3, halo: .05, pool: .15, spot: 1, sweepSpeed: .08 }
  }
}

export function resolveCinema2PreviewStagePhase(music: Cinema2PreviewStageMusic, sectionLighting: boolean, dropHold: number): Cinema2PreviewStagePhase {
  if (!music.available) return 'idle'
  if (!sectionLighting) return 'groove'
  if (dropHold > 0 || music.stage === 'drop' || music.stage === 'recovery' && music.drop > .05) return 'drop'
  const building = music.stage === 'buildup' || music.section === 'buildup'
  if (building) return music.buildProgress >= PREDROP_PROGRESS && music.buildConfidence >= BUILD_CONFIDENCE ? 'predrop' : 'build'
  if (music.section === 'breakdown') return 'breakdown'
  if (music.stage === 'rest') return 'intro'
  return 'groove'
}

export class Cinema2PreviewStageDirector {
  private levels: Levels = cinema2PreviewStageTargets('idle', 0, 0)
  private sweep = 0
  private dropHold = 0
  private flare = 0
  private shockwave = -1
  private kick = 0
  private energy = 0
  private dropArmed = true

  reset(): void {
    this.levels = cinema2PreviewStageTargets('idle', 0, 0)
    this.sweep = 0; this.dropHold = 0; this.flare = 0; this.shockwave = -1; this.kick = 0; this.energy = 0; this.dropArmed = true
  }

  update(music: Readonly<Cinema2PreviewStageMusic>, controls: Readonly<Cinema2PreviewStageControls>, deltaSec: number): Cinema2PreviewStageLook {
    const dt = Math.max(0, Math.min(.25, Number.isFinite(deltaSec) ? deltaSec : 0))
    const react = clamp01(controls.reactivity)
    this.energy += (clamp01(music.available ? music.overall : 0) - this.energy) * (1 - Math.exp(-dt / .25))
    // A drop is one event: it fires on the envelope's rising edge, then re-arms once the envelope has fallen back.
    if (music.available && controls.sectionLighting && this.dropArmed && music.drop > .5) {
      this.dropArmed = false
      this.dropHold = 1.6
      this.flare = 1
      this.shockwave = 0
    } else if (music.drop < .2) this.dropArmed = true
    this.dropHold = Math.max(0, this.dropHold - dt)
    this.flare *= Math.exp(-dt / .45)
    if (this.shockwave >= 0) { this.shockwave += dt / SHOCKWAVE_SEC; if (this.shockwave >= 1) this.shockwave = -1 }
    this.kick = Math.max(this.kick * Math.exp(-dt / .14), music.available ? clamp01(music.kick) * react : 0)

    const phase = resolveCinema2PreviewStagePhase(music, controls.sectionLighting, this.dropHold)
    const target = cinema2PreviewStageTargets(phase, this.energy, music.buildProgress)
    // Snap into the blackout and the drop; ease everywhere else.
    const tau = phase === 'predrop' || phase === 'drop' ? .06 : .6
    const k = 1 - Math.exp(-dt / tau)
    const l = this.levels
    for (const key of Object.keys(target) as (keyof Levels)[]) l[key] += (target[key] - l[key]) * k
    this.sweep += l.sweepSpeed * dt

    const master = Math.max(0, controls.intensity)
    const breakdown = phase === 'breakdown'
    return {
      phase,
      backdrop: master * (l.backdrop + .25 * this.flare),
      haze: master * clamp01(controls.haze) * l.haze,
      wall: master * clamp01(controls.wall) * l.wall,
      wallFlare: master * clamp01(controls.wall) * this.flare,
      wallFill: phase === 'idle' ? .55 : clamp01(.25 + .9 * this.energy + .3 * this.flare),
      beams: master * clamp01(controls.beams) * l.beams,
      beamSpread: clamp01(l.spread),
      beamSweep: this.sweep,
      halo: master * (breakdown ? l.halo : l.halo + .6 * this.kick),
      haloScale: 1 + .14 * this.kick + .1 * this.flare,
      pool: master * (l.pool + (breakdown ? .1 : .7) * this.kick),
      shockwave: this.shockwave,
      spot: master * l.spot,
      reflection: clamp01(controls.reflection) * Math.min(1, .45 + .55 * Math.min(1, l.backdrop + this.flare)),
    }
  }
}
