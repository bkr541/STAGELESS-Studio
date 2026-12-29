import type {
  Cinema2AtlHoePacked4,
  Cinema2AtlHoePatternFrame,
  Cinema2AtlHoePatternSignals,
  Cinema2AtlHoeRoleGains,
  Cinema2AtlHoeZoneWeights,
} from './Cinema2AtlHoePatternEngine'

/**
 * Song-structure choreography over whichever program is on stage: where the track is (intro, verse, build, pre-drop, drop, breakdown,
 * outro) and where the 8-bar phrase is. It shapes the planner's frame; it never picks a program. Deterministic for a given beat,
 * section and input, apart from the short eases between sections.
 */

export type Cinema2AtlHoeSongRole = 'intro' | 'verse' | 'groove' | 'build' | 'predrop' | 'drop' | 'breakdown' | 'outro'

export function readCinema2AtlHoeSongRole(input: Readonly<{
  label: string | null | undefined
  sectionProgress: number
  buildProgress: number
  buildConfidence: number
}>): Cinema2AtlHoeSongRole {
  const label = input.label?.trim().toLowerCase().replace(/[\s_-]+/g, '') ?? ''
  if (label.includes('predrop')) return 'predrop'
  if (label.includes('build') || label.includes('riser')) {
    return input.buildProgress >= 0.93 && input.buildConfidence >= 0.6 ? 'predrop' : 'build'
  }
  if (label.includes('intro')) return 'intro'
  if (label.includes('outro')) return 'outro'
  if (label.includes('break') || label.includes('ambient')) return 'breakdown'
  if (label.includes('drop') || label.includes('chorus') || label.includes('peak')) return 'drop'
  if (label.includes('verse')) return 'verse'
  return 'groove'
}

export interface Cinema2AtlHoeShape {
  /** Overall level around the program's own, -1 to 1. */
  readonly lift: number
  /** How dense and wide the travelling light is, 0 to 1. */
  readonly chase: number
  /** How strongly neighbouring city zones take turns, 0 to 1. */
  readonly alternate: number
}

export const CINEMA2_ATL_HOE_NEUTRAL_SHAPE: Cinema2AtlHoeShape = Object.freeze({ lift: 0, chase: 0.5, alternate: 0 })

const clamp01 = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
const fract = (value: number) => value - Math.floor(value)
const smoothstep = (a: number, b: number, value: number) => { const t = clamp01((value - a) / (b - a)); return t * t * (3 - 2 * t) }

export function cinema2AtlHoeShapeTarget(role: Cinema2AtlHoeSongRole, sectionProgress: number, buildProgress: number): Cinema2AtlHoeShape {
  const section = clamp01(sectionProgress)
  const build = clamp01(buildProgress)
  switch (role) {
    case 'intro': return { lift: -0.3 + 0.28 * section, chase: 0.18 + 0.2 * section, alternate: 0 }
    case 'verse': return { lift: -0.08, chase: 0.35, alternate: 0.15 }
    case 'build': return { lift: -0.12 + 0.3 * build, chase: 0.3 + 0.7 * build, alternate: 0.1 + 0.3 * build }
    case 'predrop': return { lift: -0.32, chase: 0.04, alternate: 0 }
    case 'drop': return { lift: 0.18, chase: 1, alternate: 0.75 }
    case 'breakdown': return { lift: -0.28, chase: 0.12, alternate: 0 }
    case 'outro': return { lift: -0.08 - 0.3 * section, chase: 0.3 * (1 - section), alternate: 0 }
    default: return { lift: 0, chase: 0.55, alternate: 0.3 }
  }
}

export interface Cinema2AtlHoePhrasePosition {
  readonly bar: number
  readonly phrase: number
  readonly movement: 'statement' | 'answer' | 'lift' | 'fill'
  /** 0 to 1 across the last bar of the phrase, 0 elsewhere. */
  readonly fill: number
}

export function readCinema2AtlHoePhrasePosition(beats: number): Cinema2AtlHoePhrasePosition {
  const safe = Number.isFinite(beats) ? Math.max(0, beats) : 0
  const absoluteBar = Math.floor(safe / 4)
  const bar = absoluteBar % 8
  const movement = bar === 7 ? 'fill' : bar === 6 ? 'lift' : bar >= 4 ? 'answer' : 'statement'
  const inBar = fract(safe / 4)
  return { bar, phrase: Math.floor(absoluteBar / 8), movement,
    fill: bar === 7 ? smoothstep(0, 0.2, inBar) * (1 - smoothstep(0.85, 1, inBar)) : 0 }
}

/** Ease times per role: a drop and the pre-drop hush arrive quickly, everything else crossfades. */
export class Cinema2AtlHoeShapeFollower {
  private shape: Cinema2AtlHoeShape | null = null

  update(target: Cinema2AtlHoeShape, role: Cinema2AtlHoeSongRole, deltaTimeSec: number): Cinema2AtlHoeShape {
    const tau = role === 'drop' ? 0.08 : role === 'predrop' ? 0.2 : 0.8
    const current = this.shape ?? target
    const amount = 1 - Math.exp(-Math.max(0, deltaTimeSec) / tau)
    const step = (from: number, to: number) => from + (to - from) * amount
    this.shape = Object.freeze({ lift: step(current.lift, target.lift), chase: step(current.chase, target.chase), alternate: step(current.alternate, target.alternate) })
    return this.shape
  }

  reset(): void { this.shape = null }
}

// Attack and release, in seconds. Low end snaps and hangs; detail bands are quicker to fall; section-level readings move slowly.
const LOW = [0.035, 0.22] as const
const DETAIL = [0.055, 0.16] as const
const SLOW = [0.6, 1.2] as const
const FOLLOWED = Object.freeze({
  sub: LOW, bass: LOW, mid: DETAIL, high: DETAIL, flux: DETAIL, vocal: [0.08, 0.22] as const,
  energy: SLOW, significance: SLOW, momentum: SLOW,
})

/** Asymmetric envelopes for the continuous signals. Hits, phase and build progress are passed through untouched. */
export class Cinema2AtlHoeSignalFollower {
  private values: Partial<Record<keyof typeof FOLLOWED, number>> = {}

  update(signals: Readonly<Cinema2AtlHoePatternSignals>, deltaTimeSec: number): Readonly<Cinema2AtlHoePatternSignals> {
    const followed = { ...signals }
    for (const key of Object.keys(FOLLOWED) as (keyof typeof FOLLOWED)[]) {
      const target = signals[key]
      const from = this.values[key] ?? target
      const [attack, release] = FOLLOWED[key]
      const next = from + (target - from) * (1 - Math.exp(-Math.max(0, deltaTimeSec) / (target > from ? attack : release)))
      this.values[key] = next
      followed[key] = next
    }
    return Object.freeze(followed)
  }

  reset(): void { this.values = {} }
}

export function arrangeCinema2AtlHoeFrame(
  frame: Readonly<Cinema2AtlHoePatternFrame>,
  shape: Readonly<Cinema2AtlHoeShape>,
  role: Cinema2AtlHoeSongRole,
  signals: Readonly<Cinema2AtlHoePatternSignals>,
): Readonly<Cinema2AtlHoePatternFrame> {
  const position = readCinema2AtlHoePhrasePosition(frame.beats)
  const { lift, chase, alternate } = shape
  const fill = position.fill * chase
  const scale = 1 + lift
  const beatHit = Math.exp(-4 * fract(frame.beats))
  // Neighbouring zones take turns over two bars.
  const swap = Math.cos(Math.PI * frame.beats / 4)
  // The last bar of a phrase runs a column of light across the city, left to right and back on the next phrase.
  const travel = position.phrase % 2 === 0 ? fract(frame.beats / 4) : 1 - fract(frame.beats / 4)
  const column = (index: number) => Math.max(0, 1 - Math.abs(index - travel * 6))
  const zoneWeights = Object.freeze(frame.zoneWeights.map((weight, index) =>
    clamp01(weight * (1 + 0.45 * alternate * swap * (index % 2 === 0 ? 1 : -1)) + 0.6 * fill * column(index)))) as unknown as Cinema2AtlHoeZoneWeights

  const bass = clamp01(signals.bass)
  const roleGains = Object.freeze(frame.roleGains.map((gain, index) => {
    // The sign is the anchor: it only breathes a little with the arrangement.
    if (index === 0) return clamp01(gain * (1 + 0.2 * lift))
    // Lightning stays with the storm program and its strikes.
    if (index === 7) return gain
    const broad = index === 1 || index === 5 ? 0.14 * chase * bass : 0
    const pulse = index === 4 || index === 5 ? 0.16 * chase * beatHit : 0
    return clamp01(gain * scale + broad + pulse)
  })) as unknown as Cinema2AtlHoeRoleGains

  // Every other phrase the chases run the other way.
  const reverse = position.phrase % 2 === 1
  const direct = (front: number) => (reverse ? fract(1 - front) : front)
  const directAll = (fronts: Cinema2AtlHoePacked4) => Object.freeze(fronts.map(direct)) as unknown as Cinema2AtlHoePacked4
  const width = 0.6 + 0.8 * chase + 0.5 * fill
  const widen = (values: Cinema2AtlHoePacked4) => Object.freeze(values.map(value => clamp01(value * width))) as unknown as Cinema2AtlHoePacked4
  const gain = (value: number) => clamp01(value * scale)
  const city = frame.city
  const environment = city.environment

  return Object.freeze({
    ...frame,
    roleGains,
    zoneWeights,
    routeFronts: directAll(frame.routeFronts),
    routeWidths: widen(frame.routeWidths),
    // A build fills the towers from the street up; the hush before the drop lets them go.
    buildingLevel: role === 'build' ? Math.max(frame.buildingLevel, clamp01(signals.buildProgress)) : role === 'predrop' ? frame.buildingLevel * chase : frame.buildingLevel,
    atmosphereGain: clamp01(frame.atmosphereGain * (1 + 0.5 * lift)),
    practicalLightGain: clamp01(frame.practicalLightGain * scale),
    sky: Object.freeze({ ...frame.sky, starBrightness: clamp01(frame.sky.starBrightness * (1 + 0.5 * lift)) }),
    city: Object.freeze({
      ...city,
      heroVerticalFronts: directAll(city.heroVerticalFronts),
      heroHorizontalFronts: directAll(city.heroHorizontalFronts),
      heroGains: Object.freeze(city.heroGains.map((value, index) =>
        clamp01(value * scale * (1 + 0.35 * alternate * swap * (index % 2 === 0 ? 1 : -1)) + 0.4 * fill * column(index * 2)))) as unknown as Cinema2AtlHoePacked4,
      streetlightFront: direct(city.streetlightFront),
      streetlightGain: clamp01(city.streetlightGain * scale + 0.18 * chase * beatHit),
      // Traffic keeps running one way; only its brightness changes.
      roadGain: clamp01(city.roadGain * scale + 0.12 * chase * beatHit),
      crownGain: gain(city.crownGain),
      lowFacadeGain: gain(city.lowFacadeGain),
      windowSparkle: gain(city.windowSparkle),
      environment: Object.freeze({
        ...environment,
        signSpill: clamp01(environment.signSpill * (1 + 0.2 * lift)),
        citySpills: Object.freeze(environment.citySpills.map(gain)) as unknown as readonly [number, number, number],
        roadPools: Object.freeze(environment.roadPools.map(gain)) as unknown as readonly [number, number],
        crownFlash: environment.crownFlash,
        foliageRim: gain(environment.foliageRim),
      }),
    }),
  })
}
