import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_CROSSVAULT_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('crossvault-native')
export const CROSSVAULT_PATTERNS = [
  { value: 'docked', label: 'Docked' }, { value: 'crossfire', label: 'Crossfire' },
  { value: 'relay', label: 'Relay' }, { value: 'compression', label: 'Compression' },
  { value: 'breakout', label: 'Breakout' }, { value: 'counterphase', label: 'Counterphase' },
  { value: 'throat', label: 'Throat' }, { value: 'service', label: 'Service' },
] as const
export type CrossvaultPattern = typeof CROSSVAULT_PATTERNS[number]['value']
const hex = (value: string) => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1] as const
export const CROSSVAULT_PALETTE = {
  background: hex('0b1220'), armor: hex('4a5a75'), trim: hex('9aa9bc'), primary: hex('dce8ff'), secondary: hex('ffa24d'), service: hex('8fb6ff'),
} as const
export type CrossvaultColor = keyof typeof CROSSVAULT_PALETTE
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
export interface CrossvaultInput {
  pattern: CrossvaultPattern; previousPattern?: CrossvaultPattern; blend: number
  phase: number; routePhase: number; safety: number; amount: number
  articulation: number; deployment: number; armor: number; jaw: number; rear: number
  bass: number; mid: number; kick: number; snare: number; build: number; drop: number; vocal: number
}
export interface CrossvaultPose { travel: number; hinge: number; elbow: number; jaw: number; rear: number; light: number }
function pose(index: number, p: CrossvaultInput): CrossvaultPose {
  const t = p.phase * Math.PI / 2, wave = .5 + .5 * Math.sin(t - index * Math.PI / 4)
  const diagonal = index % 2 === 0 ? 1 : -1, vertical = index % 4 < 2 ? 1 : -1
  let travel = 0, hinge = 0, elbow = 0, jaw = 0, rear = 0, light = .15
  switch (p.pattern) {
    case 'docked': travel = .04 * Math.sin(t * .23); hinge = .035 * wave; break
    case 'crossfire': travel = .65 * Math.sin(t) * diagonal; elbow = .35 * Math.cos(t) * diagonal; hinge = .5 * wave; light = .5 + .5 * Math.sin(t) * diagonal; break
    case 'relay': travel = .95 * wave ** 4; elbow = -.42 * wave ** 2; hinge = .7 * wave ** 3; jaw = .35 * Math.sin(t * .5); light = wave ** 5; break
    case 'compression': travel = -.27 - .12 * wave; elbow = .28; hinge = -.15; jaw = -.2; rear = .25 + .2 * wave; light = .3 + .3 * wave; break
    case 'breakout': travel = .85 + .14 * wave; elbow = -.45; hinge = .8 * wave; jaw = .95; rear = -.65 * wave; light = .9 * (1 - wave); break
    case 'counterphase': travel = .75 * Math.sin(t * .5) * vertical; hinge = .7 * Math.cos(t * .5) * vertical; elbow = .35 * wave; jaw = .4 * Math.sin(t); light = .5 + .5 * Math.sin(t * .5) * vertical; break
    case 'throat': travel = .08 * Math.sin(t * .25); hinge = .08; rear = 1.7 * Math.sin(t * .4 - index * .4); light = .15; break
    case 'service': travel = .2 * Math.sin(t * .25 - index); hinge = .95 * wave; elbow = .22 * Math.cos(t * .25); rear = -.15; light = wave ** 7; break
  }
  const motion = p.safety * p.amount * (1 - .45 * p.vocal)
  const impulse = index % 2 === 0 ? p.kick : p.snare
  return {
    travel: clamp01(p.deployment + motion * (travel + .12 * p.bass + .15 * impulse - .22 * p.build + .55 * p.drop)),
    hinge: (p.armor + motion * (hinge + .12 * p.mid + .25 * impulse)) * .45,
    elbow: clamp01(p.articulation + motion * (elbow + .18 * p.bass + .12 * impulse)),
    jaw: clamp01(p.jaw + motion * (jaw - .2 * p.build + .5 * p.drop)),
    rear: Math.max(-.6, Math.min(.6, p.rear * (.45 + motion * (rear + .2 * p.mid + .2 * p.build - .4 * p.drop)))),
    light: clamp01(light + .45 * impulse + .7 * p.drop),
  }
}
export function crossvaultPose(index: number, input: CrossvaultInput): CrossvaultPose {
  const next = pose(index, input)
  if (!input.previousPattern || input.previousPattern === input.pattern || input.blend >= 1) return next
  const from = pose(index, { ...input, pattern: input.previousPattern }), t = clamp01(input.blend), k = t * t * (3 - 2 * t)
  return { travel: from.travel + (next.travel - from.travel) * k, hinge: from.hinge + (next.hinge - from.hinge) * k,
    elbow: from.elbow + (next.elbow - from.elbow) * k, jaw: from.jaw + (next.jaw - from.jaw) * k,
    rear: from.rear + (next.rear - from.rear) * k, light: from.light + (next.light - from.light) * k }
}

/** Tunnel and core layout (metres, Y up, the tunnel runs along Z and the camera looks toward -Z). */
export const CV_FACES = 8
export const CV_APOTHEM = 6.2
export const CV_RING_PITCH = 3
export const CV_RING_FIRST = 18
export const CV_RINGS = 22
export const CV_ZONES = 6
export const CV_CORE_RADIUS = 2.2
/** Front of the dock that carries the etched plate. */
export const CV_DOCK_Z = 2.6
export const CV_GATES = 4
export const crossvaultRingZ = (ring: number) => CV_RING_FIRST - ring * CV_RING_PITCH
/** Depth zone 0 (nearest the camera) to CV_ZONES - 1 (the far dark end) of a point on the Z axis. */
export const crossvaultZone = (z: number) => Math.max(0, Math.min(CV_ZONES - 1, Math.floor((CV_RING_FIRST + 1.5 - z) / ((CV_RINGS * CV_RING_PITCH) / CV_ZONES))))

/** Camera views (position, target, vertical FOV, roll in degrees), all aimed at the etched dock. */
export const CROSSVAULT_VIEWS = {
  hero: { position: [-2.9, 2.1, 12.2], target: [0, 0, 0.6], fov: 50, roll: -4 },
  axial: { position: [0, 0, 13.6], target: [0, 0, 0.4], fov: 46, roll: 0 },
  low: { position: [3.6, -3.2, 10.6], target: [0, 0.2, 0.8], fov: 54, roll: 5 },
  high: { position: [-3.8, 3.7, 10.2], target: [0, -0.1, 0.6], fov: 54, roll: -6 },
  etch: { position: [1.1, 0.4, 7.6], target: [0, 0, 2.5], fov: 42, roll: 0 },
} as const satisfies Record<string, { position: readonly [number, number, number]; target: readonly [number, number, number]; fov: number; roll: number }>
export const CROSSVAULT_CAMERA_BOUNDS = { min: [-5.5, -4.8, 6.2], max: [5.5, 4.8, 15.5] } as const
