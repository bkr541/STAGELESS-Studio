/**
 * Time-based traversal of a scanned point path: acceleration-limited travel,
 * dwell, loop/ping-pong and retrace blanking. Afterhours drives its beam motion
 * from this, so changing the maths changes how that world moves.
 */

export const SCANNER_CORE_VERSION = 1

export interface ScannerVec3 {
  x: number
  y: number
  z: number
}

export interface ScannerColorChannels {
  r: number
  g: number
  b: number
  a: number
}

export type ScanInterpolation = 'linear' | 'arc' | 'bezier'

export type ScanRepeatMode = 'loop' | 'pingPong' | 'once'

export type ScanDirection = 'forward' | 'reverse' | 'alternating'

export type ScanCornerBehavior = 'continuous' | 'dwell' | 'blank'

export type ScannerPresentationMode = 'scannedPath' | 'intentionalRays' | 'heldRay'

export type ScannerCompatibilityMode = 'native' | 'legacy-converted' | 'mixed' | 'inactive'

export type ScannerConversionKind =
  | 'held'
  | 'fan'
  | 'polygon'
  | 'circle'
  | 'wave'
  | 'lattice'
  | 'cross'
  | 'corridor'
  | 'burst-scan'
  | 'burst-diffraction'
  | 'ordered-targets'

export interface ScannerHead {
  schemaVersion: typeof SCANNER_CORE_VERSION
  id: string
  fixtureId: string
  apertureIndex: number
  physicalApertureCount?: number
  scanRatePps: number
  maximumAngularVelocity: number
  maximumAngularAcceleration: number
  pointDwellMicros: number
  cornerDwellMicros: number
  blankingDelayMicros: number
  retraceBlanking: boolean
  shutterExposureSeconds: number
  scanPhase: number
  /** Energy and transform assigned to the direct optical output. Defaults preserve Patch 1 projects. */
  directIntensityScale?: number
  directRotationDeg?: number
  directPitchDeg?: number
  directOriginOffset?: ScannerVec3
  directSpectralChannel?: 'full' | 'red' | 'green' | 'blue'
}

export interface ScanPoint {
  id: string
  position: ScannerVec3
  blanked: boolean
  dwellMicros: number
  cornerDwellMicros?: number
  intensity: number
  color: ScannerColorChannels
  cornerBehavior?: ScanCornerBehavior
  sourceTargetId?: string
  /** Stable programmed slot used to aggregate exposure without changing topology. */
  intendedRaySlotId?: string
}

export interface ScanPath {
  schemaVersion: typeof SCANNER_CORE_VERSION
  id: string
  fixtureId: string
  scannerHeadId: string
  points: ScanPoint[]
  closed: boolean
  interpolation: ScanInterpolation
  repeatMode: ScanRepeatMode
  scanDirection: ScanDirection
  durationBeats?: number
  conversionKind: ScannerConversionKind | 'native'
  compatibilityMode: Exclude<ScannerCompatibilityMode, 'inactive'>
  validationErrors: string[]
  migrationWarnings: string[]
  macroControlled?: boolean
  cueFrameId?: string
  topologyId?: string
  topologyRevision?: number
  topologyCacheKey?: string
  exposureAggregation?: 'none' | 'intendedSlots'
  intendedRaySlots?: Array<{ id: string; target: ScannerVec3 }>
  totalDutyCycle?: number
  clearTemporalHistory?: boolean
  presentationMode?: ScannerPresentationMode
  cueId?: string
  macroId?: string
  lifecycleState?: 'off' | 'attack' | 'movement' | 'hold' | 'release' | 'blackout'
  patternAnimationActive?: boolean
  fixtureMovementActive?: boolean
  movementProgress?: number
  ownedParameters?: string[]
}

interface ScanTimelineEvent {
  kind: 'dwell' | 'travel'
  startSec: number
  endSec: number
  from: ScanPoint
  to: ScanPoint
  fromIndex: number
  toIndex: number
  blanked: boolean
  velocityRatio: number
  retrace: boolean
}

interface ScanTimeline {
  events: ScanTimelineEvent[]
  durationSec: number
  terminalPointIndex: number
}

interface ScannerEvaluation {
  target: ScannerVec3
  color: ScannerColorChannels
  intensity: number
  blanked: boolean
  pathId: string
  pointIndex: number
  velocityRatio: number
  accelerationRatio: number
  segmentLength: number
  eventDurationSec: number
  eventKind: 'dwell' | 'travel'
  retrace: boolean
  dwellWeight: number
  scannerFramePhase: number
  intendedRaySlotId?: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min))
}

function clamp01(value: number): number {
  return clamp(value, 0, 1)
}

function distance(a: ScannerVec3, b: ScannerVec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, (b.z - a.z) * 0.7)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function interpolate(
  a: ScannerVec3,
  b: ScannerVec3,
  t: number,
  mode: ScanInterpolation,
): ScannerVec3 {
  const progress = mode === 'linear'
    ? clamp01(t)
    : mode === 'arc'
      ? (1 - Math.cos(clamp01(t) * Math.PI)) * 0.5
      : clamp01(t) * clamp01(t) * (3 - 2 * clamp01(t))
  return {
    x: lerp(a.x, b.x, progress),
    y: lerp(a.y, b.y, progress),
    z: lerp(a.z, b.z, progress),
  }
}

function interpolateColor(
  a: ScannerColorChannels,
  b: ScannerColorChannels,
  t: number,
): ScannerColorChannels {
  const progress = clamp01(t)
  return {
    r: lerp(a.r, b.r, progress),
    g: lerp(a.g, b.g, progress),
    b: lerp(a.b, b.b, progress),
    a: lerp(a.a, b.a, progress),
  }
}

function cornerAngleDegrees(points: readonly ScanPoint[], index: number, closed: boolean): number {
  if (points.length < 3) return 0
  const previous = points[index - 1] ?? (closed ? points[points.length - 1] : null)
  const current = points[index]
  const next = points[index + 1] ?? (closed ? points[0] : null)
  if (!previous || !current || !next) return 0
  const ax = previous.position.x - current.position.x
  const ay = previous.position.y - current.position.y
  const az = (previous.position.z - current.position.z) * 0.7
  const bx = next.position.x - current.position.x
  const by = next.position.y - current.position.y
  const bz = (next.position.z - current.position.z) * 0.7
  const denominator = Math.hypot(ax, ay, az) * Math.hypot(bx, by, bz)
  if (denominator <= 1e-8) return 0
  return Math.acos(clamp((ax * bx + ay * by + az * bz) / denominator, -1, 1)) * 180 / Math.PI
}

function pointDwellSeconds(
  head: ScannerHead,
  path: ScanPath,
  pointIndex: number,
): number {
  const point = path.points[pointIndex]
  if (!point) return 0
  const base = Math.max(0, point.dwellMicros || head.pointDwellMicros)
  const cornerAngle = cornerAngleDegrees(path.points, pointIndex, path.closed)
  const cornerDwellMicros = point.cornerDwellMicros ?? head.cornerDwellMicros
  const cornerDwell = point.cornerBehavior === 'dwell' || cornerAngle < 145
    ? cornerDwellMicros * clamp01((145 - cornerAngle) / 120)
    : 0
  return (base + cornerDwell) / 1_000_000
}

function travelDurationSeconds(
  head: ScannerHead,
  from: ScanPoint,
  to: ScanPoint,
): { durationSec: number; velocityRatio: number } {
  const angularDistance = Math.max(0, distance(from.position, to.position) * 90)
  if (angularDistance <= 1e-7) return { durationSec: 1 / Math.max(1, head.scanRatePps), velocityRatio: 0 }
  const pointRateBound = 1 / Math.max(1, head.scanRatePps)
  const velocityBound = angularDistance / Math.max(1, head.maximumAngularVelocity)
  const accelerationBound = 2 * Math.sqrt(angularDistance / Math.max(1, head.maximumAngularAcceleration))
  const durationSec = Math.max(pointRateBound, velocityBound, accelerationBound)
  const achievedVelocity = angularDistance / Math.max(durationSec, 1e-9)
  return {
    durationSec,
    velocityRatio: clamp01(achievedVelocity / Math.max(1, head.maximumAngularVelocity)),
  }
}

function traversalIndices(path: ScanPath, reversed: boolean): number[] {
  const indices = path.points.map((_, index) => index)
  return reversed ? indices.reverse() : indices
}

function buildTimeline(
  head: ScannerHead,
  path: ScanPath,
  reversed: boolean,
  bpm: number,
): ScanTimeline {
  const indices = traversalIndices(path, reversed)
  if (indices.length === 0) return { events: [], durationSec: 0, terminalPointIndex: 0 }
  if (indices.length === 1) {
    const point = path.points[indices[0]!]!
    const durationSec = Math.max(1 / Math.max(1, head.scanRatePps), pointDwellSeconds(head, path, indices[0]!))
    return {
      events: [{
        kind: 'dwell',
        startSec: 0,
        endSec: durationSec,
        from: point,
        to: point,
        fromIndex: indices[0]!,
        toIndex: indices[0]!,
        blanked: point.blanked,
        velocityRatio: 0,
        retrace: false,
      }],
      durationSec,
      terminalPointIndex: indices[0]!,
    }
  }

  const events: ScanTimelineEvent[] = []
  let cursor = 0
  const appendDwell = (index: number) => {
    const point = path.points[index]!
    const durationSec = Math.max(1 / Math.max(1, head.scanRatePps), pointDwellSeconds(head, path, index))
    events.push({
      kind: 'dwell', startSec: cursor, endSec: cursor + durationSec,
      from: point, to: point, fromIndex: index, toIndex: index,
      blanked: point.blanked, velocityRatio: 0, retrace: false,
    })
    cursor += durationSec
  }
  const appendTravel = (fromIndex: number, toIndex: number, retrace = false) => {
    const from = path.points[fromIndex]!
    const to = path.points[toIndex]!
    const travel = travelDurationSeconds(head, from, to)
    const blanked = from.blanked || to.blanked || from.cornerBehavior === 'blank' || to.cornerBehavior === 'blank' || (retrace && head.retraceBlanking)
    const blankingPadding = blanked ? head.blankingDelayMicros / 1_000_000 : 0
    const durationSec = travel.durationSec + blankingPadding
    events.push({
      kind: 'travel', startSec: cursor, endSec: cursor + durationSec,
      from, to, fromIndex, toIndex, blanked, velocityRatio: travel.velocityRatio, retrace,
    })
    cursor += durationSec
  }

  appendDwell(indices[0]!)
  for (let index = 1; index < indices.length; index += 1) {
    appendTravel(indices[index - 1]!, indices[index]!)
    appendDwell(indices[index]!)
  }
  if (path.closed) {
    appendTravel(indices[indices.length - 1]!, indices[0]!)
  } else if (path.repeatMode === 'loop') {
    appendTravel(indices[indices.length - 1]!, indices[0]!, true)
  } else if (path.repeatMode === 'pingPong') {
    for (let index = indices.length - 2; index >= 0; index -= 1) {
      appendTravel(indices[index + 1]!, indices[index]!)
      appendDwell(indices[index]!)
    }
  }

  const requestedDurationSec = path.durationBeats != null && bpm > 0
    ? path.durationBeats * 60 / bpm
    : null
  if (requestedDurationSec != null && requestedDurationSec > cursor) {
    const scale = requestedDurationSec / Math.max(cursor, 1e-9)
    events.forEach(event => {
      event.startSec *= scale
      event.endSec *= scale
      if (event.kind === 'travel') event.velocityRatio = clamp01(event.velocityRatio / scale)
    })
    cursor = requestedDurationSec
  }

  return { events, durationSec: cursor, terminalPointIndex: indices[indices.length - 1]! }
}

function evaluateTimeline(
  head: ScannerHead,
  path: ScanPath,
  audioTimeSec: number,
  bpm: number,
): ScannerEvaluation | null {
  if (path.points.length === 0) return null
  const forwardTimeline = buildTimeline(head, path, path.scanDirection === 'reverse', bpm)
  if (forwardTimeline.durationSec <= 0 || forwardTimeline.events.length === 0) return null
  const phaseOffsetSec = head.scanPhase * forwardTimeline.durationSec
  const absolute = Math.max(0, audioTimeSec) + phaseOffsetSec
  const baseCycleIndex = Math.floor(absolute / forwardTimeline.durationSec)
  const alternatingReverse = path.scanDirection === 'alternating' && baseCycleIndex % 2 === 1
  const timeline = alternatingReverse ? buildTimeline(head, path, true, bpm) : forwardTimeline
  const localTime = path.repeatMode === 'once'
    ? Math.min(absolute, Math.max(0, timeline.durationSec - 1e-9))
    : ((absolute % timeline.durationSec) + timeline.durationSec) % timeline.durationSec
  const event = timeline.events.find(candidate => localTime >= candidate.startSec && localTime < candidate.endSec)
    ?? timeline.events[timeline.events.length - 1]
  if (!event) return null
  const duration = Math.max(1e-9, event.endSec - event.startSec)
  const linearProgress = event.kind === 'dwell' ? 0 : clamp01((localTime - event.startSec) / duration)
  // Galvanometer travel is acceleration limited. Smoothstep prevents the
  // renderer from treating every interpolation step as equal-speed motion.
  const progress = event.kind === 'dwell'
    ? 0
    : linearProgress * linearProgress * (3 - 2 * linearProgress)
  const velocityEnvelope = event.kind === 'dwell'
    ? 0
    : clamp01(4 * linearProgress * (1 - linearProgress))
  const accelerationRatio = event.kind === 'dwell'
    ? 0
    : clamp01(Math.abs(1 - 2 * linearProgress))
  const target = event.kind === 'dwell'
    ? { ...event.to.position }
    : interpolate(event.from.position, event.to.position, progress, path.interpolation)
  const directSlotId = event.kind === 'dwell'
    ? event.to.intendedRaySlotId
    : event.from.intendedRaySlotId === event.to.intendedRaySlotId
      ? event.from.intendedRaySlotId
      : undefined
  const intendedRaySlotId = directSlotId ?? (path.exposureAggregation === 'intendedSlots'
    ? path.intendedRaySlots?.reduce<{ id: string; distance: number } | null>((nearest, slot) => {
      const slotDistance = distance(target, slot.target)
      return !nearest || slotDistance < nearest.distance ? { id: slot.id, distance: slotDistance } : nearest
    }, null)?.id
    : undefined)
  return {
    target,
    color: event.kind === 'dwell'
      ? { ...event.to.color }
      : interpolateColor(event.from.color, event.to.color, progress),
    intensity: event.kind === 'dwell'
      ? event.to.intensity
      : lerp(event.from.intensity, event.to.intensity, progress),
    blanked: event.blanked,
    pathId: path.id,
    pointIndex: event.kind === 'dwell' ? event.toIndex : event.fromIndex,
    velocityRatio: clamp01(event.velocityRatio * velocityEnvelope),
    accelerationRatio,
    segmentLength: event.kind === 'dwell' ? 0 : distance(event.from.position, event.to.position),
    eventDurationSec: duration,
    eventKind: event.kind,
    retrace: event.retrace,
    dwellWeight: event.kind === 'dwell'
      ? clamp(1 + duration * Math.max(1, head.scanRatePps) * 0.08, 1, 1.8)
      : 1,
    scannerFramePhase: clamp01(localTime / Math.max(timeline.durationSec, 1e-9)),
    intendedRaySlotId,
  }
}

export function evaluateScannerAtTime(
  head: ScannerHead,
  path: ScanPath,
  audioTimeSec: number,
  bpm: number,
): ScannerEvaluation | null {
  return evaluateTimeline(head, path, audioTimeSec, bpm)
}
