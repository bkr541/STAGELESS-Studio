import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath,
  type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2Color, type Cinema2DesignParentGroup, type Cinema2EffectId,
  type Cinema2EffectTypeId, type Cinema2LayerId, type Cinema2LightGroupId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest,
  type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId,
  type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_SUBSTATION_MODULE_TYPE_ID, CINEMA2_SUBSTATION_MODULE_VERSION } from '../modules/Cinema2SubstationNativeModule'
import { SUBSTATION_PATTERNS } from '../modules/substation/SubstationChoreography'
import { SUBSTATION_DEFAULT_ENERGY_COLOR } from '../modules/substation/SubstationPerformance'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2LightRigRamp } from './Cinema2LightRigAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

/**
 * SUBSTATION: a distributed power facility. Five independent equipment towers of different size stand staggered across a dark industrial
 * room, joined by recessed floor channels and overhead busbars; every LED row, channel window, busbar window and junction is lit by the
 * preset's own routing choreography (modules/substation), so energy only ever travels along hardware that physically connects two places.
 *
 * Six programs: Sector Relay, Load Balance, Grid Sweep, Frequency Routing, Blackout Recovery and Power Surge. Kick drives floor routes,
 * snare answers overhead, bars and phrases move leadership and direction, a build connects more sectors and charges the junctions, and a
 * drop stages distributed feeds, concentration at separate junctions, tower climbs, overhead transfer and a broad release with afterglow.
 *
 * Geometry is procedural and deterministic (SubstationScene / SubstationNetwork): no binary assets, nothing fetched at runtime.
 */
export const CINEMA2_SUBSTATION_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.substation')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`substation-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
export const CINEMA2_SUBSTATION_MODULE_ID = cinema2StableId<Cinema2ModuleId>('substation-facility')
export const CINEMA2_SUBSTATION_CAMERA_ID = cinema2StableId<Cinema2CameraId>('substation-camera')
const ROOT = cinema2StableId<Cinema2SceneNodeId>('substation-root-node')
const FACILITY = cinema2StableId<Cinema2SceneNodeId>('substation-facility-node')
const AIM = cinema2StableId<Cinema2SceneNodeId>('substation-aim')
const WALL_AIM = cinema2StableId<Cinema2SceneNodeId>('substation-wall-aim')
const LAYER = cinema2StableId<Cinema2LayerId>('substation-world')
const KEY = cinema2StableId<Cinema2LightId>('substation-key')
const WALL_WASH = cinema2StableId<Cinema2LightId>('substation-wall-wash')
const AMBIENT = cinema2StableId<Cinema2LightId>('substation-ambient')
const ROOM_GROUP = cinema2StableId<Cinema2LightGroupId>('substation-room-lights')
const effect = (name: string) => cinema2StableId<Cinema2EffectId>(`substation-${name}`)
const FLOOR = effect('floor'), HAZE = effect('haze'), BLOOM = effect('bloom'), FINISH = effect('finish')
const vec3 = (x: number, y: number, z: number): Cinema2Vector3 => Object.freeze([x, y, z])
const color = (r: number, g: number, b: number, a = 1): Cinema2Color => Object.freeze([r, g, b, a])
const FLOOR_Y = 0
const BACKGROUND = color(0.012, 0.014, 0.018)

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design', designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
  modulatable: false, choreographable: false, automatable: false,
})
const slider = (name: string, label: string, group: string, order: number, value: number, description: string): Cinema2ParameterManifest => ({
  ...base(name, label, 'effects', group, order, description), type: 'float', defaultValue: value, min: 0, max: 1, step: 0.01,
})
const turnsAutoOff = Object.freeze({ userEditSetParameters: Object.freeze({ [id('auto-performance')]: false }) })

export const CINEMA2_SUBSTATION_PARAMETERS: readonly Cinema2ParameterManifest[] = Object.freeze([
  CINEMA2_QUALITY_MODE_PARAMETER,
  { ...base('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, 'Lets the music choose the program: Power Surge after a drop, Grid Sweep through a build, Load Balance in quiet or vocal passages, Blackout Recovery in a breakdown, and otherwise a rotation of all six. Choosing a Pattern or enabling Pattern Change turns it off.'), type: 'boolean', defaultValue: true },
  { ...base('master-intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 'How strongly the network reacts to the music. At 0 the room holds its steady service lighting with no audio-driven light.'), type: 'float', defaultValue: 1, min: 0, max: 1, step: 0.01 },
  { ...base('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, 'On: routed pulses and the camera sway follow the track\'s beat grid. Off: they run at a steady 120 BPM.'), type: 'boolean', defaultValue: true },
  { ...base('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 4, 'How far the camera dollies across the tower bank, pushes in through a build and pulls back on a drop. At 0 it holds still (Zoom on Kick works on its own).'), type: 'float', defaultValue: 0.5, min: 0, max: 1, step: 0.01 },
  { ...base('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 5, 'A small lens punch on every kick (on the beat when the track gives no kick events).'), type: 'boolean', defaultValue: true },
  { ...base('pattern', 'Pattern', 'design', 'Routing', 1, 'How energy moves through the network. Choosing a Pattern turns Auto Performance off.'), type: 'enum', defaultValue: 'sector-relay', options: SUBSTATION_PATTERNS, metadata: turnsAutoOff },
  { ...base('pattern-change', 'Pattern Change', 'design', 'Routing', 2, 'Advances through all six programs when the selected Trigger occurs. Enabling it turns Auto Performance off.'), type: 'boolean', defaultValue: false, metadata: turnsAutoOff },
  { ...base('trigger', 'Trigger', 'design', 'Routing', 3, 'The musical event that advances the program while Pattern Change is enabled.'), type: 'enum', defaultValue: 'bar4', options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  slider('route-density', 'Route Density', 'Energy Routing', 1, 0.55, 'How many neighbouring branches join a routed pulse along its path.'),
  slider('pulse-width', 'Pulse Width', 'Energy Routing', 2, 0.45, 'The physical length of each travelling energy front.'),
  slider('drop-intensity', 'Drop Intensity', 'Energy Routing', 3, 1, 'Scales the drop\'s distributed feeds, tower climbs, overhead transfer, grid release and afterglow. At 0 a drop adds nothing.'),
  slider('flicker', 'Flicker', 'Energy Routing', 4, 0.15, 'How often lit segments stutter, each on its own. At 0 they stay steady.'),
  slider('sector-activity', 'Sector Activity', 'Network', 5, 0.65, 'How many of the five towers take part. At 0 one tower leads at a time; the rest keep their service light.'),
  slider('distribution-density', 'Distribution Density', 'Network', 6, 0.55, 'How many branch paths each musical event launches at once.'),
  { ...base('energy-color', 'Energy Color', 'palette', 'Energy', 1, 'The color of every energy LED and of the light it spills onto the metal, the floor and the haze. Utility lighting stays neutral white.'), type: 'color', defaultValue: SUBSTATION_DEFAULT_ENERGY_COLOR },
])

const BINDINGS = Object.freeze({
  autoPerformance: ref('auto-performance'), masterIntensity: ref('master-intensity'), bpmSync: ref('bpm-sync'),
  pattern: ref('pattern'), patternChange: ref('pattern-change'), trigger: ref('trigger'),
  routeDensity: ref('route-density'), pulseWidth: ref('pulse-width'), dropIntensity: ref('drop-intensity'), flicker: ref('flicker'),
  sectorActivity: ref('sector-activity'), distributionDensity: ref('distribution-density'), energyColor: ref('energy-color'),
})
const DEFAULTS = Object.fromEntries(Object.entries(BINDINGS).map(([key, binding]) => [key, CINEMA2_SUBSTATION_PARAMETERS.find(p => p.id === binding.$ref)!.defaultValue!]))

const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`substation-${name}`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`substation-${name}`)
/** Continuous canonical signals read by the module (smoothed, clamped). Discrete events come from the shared event identities. */
const signal = (name: string, path: Cinema2ChoreographyContinuousSourcePath, capability: Cinema2CapabilityId, smoothingMs: number): Cinema2ChoreographyRuleManifest => ({
  id: ruleId(`read-${name}`), priority: 15, source: { signal: 'continuous', path, capability, clamp: [0, 1], smoothingMs },
  conditions: [{ kind: 'not-silent' }],
  actions: [{ id: actionId(`read-${name}`), target: { kind: 'module', ref: cinema2Ref(CINEMA2_SUBSTATION_MODULE_ID), property: name }, operation: 'replace' }],
})
const camera = cinema2Ref(CINEMA2_SUBSTATION_CAMERA_ID)
const CHOREOGRAPHY: readonly Cinema2ChoreographyRuleManifest[] = Object.freeze([
  signal('energy', 'audio.features.overallEnergy', 'audio.features', 145),
  signal('bass', 'audio.bands.bass', 'audio.bands', 95),
  signal('mid', 'audio.bands.mid', 'audio.bands', 110),
  signal('high', 'audio.bands.high', 'audio.bands', 70),
  signal('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
  signal('transient', 'audio.features.transientEnergy', 'audio.features', 60),
  signal('build', 'director.build', 'visual-director.significance', 160),
  // Build: a push-in across the active sector bank. Drop: widen and pull back to show the whole network, then settle.
  {
    id: ruleId('camera-build'), priority: 40, strengthParameter: ref('camera-movement'),
    source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', clamp: [0, 1], smoothingMs: 400 },
    conditions: [{ kind: 'not-silent' }],
    actions: [{ id: actionId('camera-build-approach'), target: { kind: 'camera', ref: camera, property: 'transform.position' }, operation: 'add', value: [0.5, -0.3, -2.1] }],
  },
  {
    id: ruleId('camera-drop'), priority: 110, strengthParameter: ref('camera-movement'),
    source: { signal: 'drop', capability: 'music.drop' }, conditions: [{ kind: 'once-per-event' }],
    actions: [
      { id: actionId('camera-drop-pull'), target: { kind: 'camera', ref: camera, property: 'transform.position' }, operation: 'envelope', composition: 'add', value: [-0.4, 0.35, 1.8], envelope: { attack: 0.4, hold: 0.6, release: 3, unit: 'seconds' }, retrigger: 'restart' },
      { id: actionId('camera-drop-lens'), target: { kind: 'camera', ref: camera, property: 'fovDegrees' }, operation: 'envelope', composition: 'add', value: 4, envelope: { attack: 0.4, hold: 0.6, release: 3, unit: 'seconds' }, retrigger: 'restart' },
    ],
  },
  // The room's neutral key rises a little with the song's intensity, so a breakdown sits darker than a drop.
  ...cinema2LightRigRamp({ id: 'substation-room', groups: [ROOM_GROUP], source: 'director.intensity', lift: 0.18, priority: 20, strengthParameter: ref('master-intensity') }),
  // Haze catches a little more light on the downbeat; a drop leaves a delayed floor pool and haze afterglow.
  {
    id: ruleId('downbeat-haze'), priority: 30, strengthParameter: ref('master-intensity'),
    source: { signal: 'downbeat', capability: 'music.downbeat' },
    actions: [{ id: actionId('downbeat-haze-swell'), target: { kind: 'effect', ref: cinema2Ref(HAZE), property: 'beamIntensity' }, operation: 'envelope', composition: 'add', value: 0.25, envelope: { attack: 0, hold: 0.05, release: 0.9, unit: 'beats' }, retrigger: 'restart' }],
  },
  {
    id: ruleId('drop-floor-afterglow'), priority: 82, strengthParameter: ref('drop-intensity'),
    source: { signal: 'drop', capability: 'music.drop' },
    actions: [{ id: actionId('drop-floor-afterglow'), target: { kind: 'effect', ref: cinema2Ref(FLOOR), property: 'poolIntensity' }, operation: 'envelope', composition: 'add', value: 0.3, delayBeats: 3, envelope: { attack: 0.2, hold: 0.5, release: 5, unit: 'beats' }, retrigger: 'restart' }],
  },
  {
    id: ruleId('drop-haze-afterglow'), priority: 83, strengthParameter: ref('drop-intensity'),
    source: { signal: 'drop', capability: 'music.drop' },
    actions: [{ id: actionId('drop-haze-afterglow'), target: { kind: 'effect', ref: cinema2Ref(HAZE), property: 'beamIntensity' }, operation: 'envelope', composition: 'add', value: 0.45, delayBeats: 3, envelope: { attack: 0.15, hold: 0.4, release: 5, unit: 'beats' }, retrigger: 'restart' }],
  },
])

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`substation-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`substation-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`substation-${name}`)
const viewport = (name: string, depth = false) => ({
  id: target(name), ownership: 'transient' as const,
  descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) },
})
const effectPass = (name: string, after: string, afterOutput: string, fx: Cinema2EffectId, output: boolean, withDepth: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(after))], effect: cinema2Ref(fx),
  inputs: [
    { id: slot(`${name}-color-input`), source: { pass: cinema2Ref(pass(after)), output: slot(afterOutput) }, attachment: 'color' as const },
    ...(withDepth ? [{ id: slot(`${name}-depth-input`), source: { pass: cinema2Ref(pass('scene')), output: slot('scene-depth') }, attachment: 'depth' as const }] : []),
  ],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})
const effectType = (name: string) => cinema2StableId<Cinema2EffectTypeId>(name)

const AUTHORED: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID,
  schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  id: CINEMA2_SUBSTATION_PRESET_ID,
  revision: 1,
  metadata: {
    name: 'SUBSTATION', author: 'STAGELESS', category: 'Architecture',
    description: 'A distributed power facility: five staggered equipment towers joined by floor channels and overhead busbars, with segmented cyan LEDs that route energy between sectors through relays, load balancing, grid sweeps, frequency routing, blackout recovery and power surges.',
    tags: ['3d', 'industrial', 'mechanical', 'led', 'audio-reactive', 'power', 'network'],
  },
  capabilities: [
    { id: 'render.webgl2', requirement: 'required', purpose: 'Native Cinema 2.0 Stage rendering and the 3D facility.' },
    { id: 'render.depth', requirement: 'required', purpose: 'Depth-tested towers, the reflective floor and depth-aware haze.' },
    { id: 'scene.3d', requirement: 'required', purpose: 'Towers, busbars, floor channels and cooling units are real 3D geometry.' },
    { id: 'camera.world', requirement: 'required', purpose: 'Shared world camera in an elevated three-quarter view of the tower bank.' },
    { id: 'lighting', requirement: 'required', purpose: 'A neutral key with contact shadows, a wall wash and Energy-colored spill at each tower.' },
    { id: 'audio.bands', requirement: 'optional', purpose: 'Bass, mid and high energy drive separate route and row families in Frequency Routing.' },
    { id: 'audio.features', requirement: 'optional', purpose: 'Energy, vocal presence and transients shape participation, density and junction detail.' },
    { id: 'music.beat', requirement: 'optional', purpose: 'The beat drives primary floor routes when the track gives no kick events.' },
    { id: 'music.rhythm-events', requirement: 'optional', purpose: 'Kicks launch floor routes; snares answer with overhead transfers.' },
    { id: 'music.downbeat', requirement: 'optional', purpose: 'Downbeats charge the junctions and swell the haze.' },
    { id: 'music.bar', requirement: 'optional', purpose: 'Bars move sector leadership, alternate load-balanced subsets and launch grid sweeps.' },
    { id: 'music.phrase', requirement: 'optional', purpose: 'Phrases reorder the leading sectors and reverse the sweep direction.' },
    { id: 'music.section', requirement: 'optional', purpose: 'Section changes rearrange the active network like a phrase.' },
    { id: 'music.build', requirement: 'optional', purpose: 'Build progress connects more sectors and fills tower rows.' },
    { id: 'music.vocal-presence', requirement: 'optional', purpose: 'Vocal passages thin the branch density and the flicker.' },
    { id: 'music.drop', requirement: 'optional', purpose: 'The multi-stage drop signature and its afterglow.' },
    { id: 'visual-director.significance', requirement: 'optional', purpose: 'Build progress and intensity for the network, the camera and the room light.' },
  ],
  parameters: CINEMA2_SUBSTATION_PARAMETERS,
  modules: [{
    id: CINEMA2_SUBSTATION_MODULE_ID, typeId: CINEMA2_SUBSTATION_MODULE_TYPE_ID, version: CINEMA2_SUBSTATION_MODULE_VERSION, enabled: true,
    parameters: { ...DEFAULTS, energy: 0, bass: 0, mid: 0, high: 0, vocal: 0, transient: 0, build: 0 },
    parameterBindings: BINDINGS,
  }],
  scene: {
    nodes: [
      { id: ROOT, kind: 'group', coordinateSpace: 'world' },
      { id: FACILITY, kind: 'module', parent: cinema2Ref(ROOT), module: cinema2Ref(CINEMA2_SUBSTATION_MODULE_ID) },
      { id: AIM, kind: 'group', parent: cinema2Ref(ROOT), transform: { position: vec3(-0.4, 2.8, -2.4) } },
      { id: WALL_AIM, kind: 'group', parent: cinema2Ref(ROOT), transform: { position: vec3(0, 4.5, -7.4) } },
    ],
    roots: [cinema2Ref(ROOT)],
  },
  layers: [{ id: LAYER, label: 'SUBSTATION World', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{
    id: CINEMA2_SUBSTATION_CAMERA_ID, label: 'Substation Three-Quarter', projection: 'perspective', fovDegrees: 46,
    // Composed at 16:9; a narrower Stage widens vertically so all five towers and the network stay in frame.
    minAspect: 16 / 9, near: 0.1, far: 80,
    transform: { position: vec3(-4.4, 5.1, 12.4) }, target: vec3(-0.4, 2.8, -2.4), rig: { kind: 'static' },
    // A wide lateral weave over two bars reveals the towers' depth separation; Camera Movement scales it (0 = locked off).
    motion: cinema2CinematicMotion('gentle', { overrides: {
      drift: { position: 0.22, target: 0.06, rollDegrees: 0.25, fovDegrees: 0.5, speed: 0.07, seed: 2207 },
      tempo: { referenceBpm: 120, flightSpeed: false, weave: 0.9, bob: 0.03, roll: 0.4, fov: 1.2, punch: 3 },
    } }),
    controls: { motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
    safety: { minPosition: vec3(-6.6, 4.2, 9.8), maxPosition: vec3(-2.6, 6.2, 15.2), maxTargetOffset: vec3(0.3, 0.2, 0.3), minFovDegrees: 43, maxFovDegrees: 52 },
  }],
  defaults: { camera: camera },
  lighting: {
    groups: [{ id: ROOM_GROUP, label: 'Room Lights', lights: [cinema2Ref(KEY), cinema2Ref(WALL_WASH)] }],
    // Low quality keeps the first two: the shadowed key that models the towers and the wall wash that separates them from the room.
    lights: [
      { id: KEY, type: 'spot', color: color(0.96, 0.97, 1), intensity: 0.85, transform: { position: vec3(-7, 9.6, 8.5) }, node: cinema2Ref(ROOT), targetNode: cinema2Ref(AIM), config: { coneAngleDegrees: 58, penumbra: 0.75, range: 32, threeShadow: true } },
      { id: WALL_WASH, type: 'spot', color: color(0.88, 0.92, 1), intensity: 0.14, transform: { position: vec3(2, 9.2, 2.5) }, node: cinema2Ref(ROOT), targetNode: cinema2Ref(WALL_AIM), config: { coneAngleDegrees: 62, penumbra: 0.95, range: 26 } },
      { id: AMBIENT, type: 'ambient', color: color(0.9, 0.94, 1), intensity: 0.06 },
    ],
  },
  environment: { backgroundColor: BACKGROUND, exposure: 1 },
  effects: [
    // Darker than the emitters: localized reflected pools under lit routes and towers, not a mirror.
    { id: FLOOR, typeId: effectType('reflective-floor'), version: 1, enabled: true, order: 0, scope: 'output',
      parameters: { mix: 1, floorY: FLOOR_Y, reflectivity: 0.2, lowReflectivity: 0.06, mediumReflectivity: 0.11, roughness: 0.42, fresnel: 1.5, albedo: 0.3, poolIntensity: 0.45, specular: 1.3, fadeDistance: 28, maxReflection: 12, thickness: 4, skyColor: color(0.1, 0.11, 0.13), baseColor: color(0.08, 0.09, 0.1), streak: 0.45, samplingStability: 1, edgeFallback: 0.5, grit: 0, gritScale: 6 } },
    { id: HAZE, typeId: effectType('volumetric-atmosphere'), version: 1, enabled: true, order: 1, scope: 'output',
      parameters: { mix: 1, density: 0.0045, beamIntensity: 0.35, mistAmount: 0.22, mistHeight: 0.35, mistFloor: FLOOR_Y, floorY: FLOOR_Y, floorReflection: 0.3, anisotropy: 0.5, occlusion: 0.5, ambientHaze: 0.008, noiseScale: 0.3, noiseStrength: 0.4, drift: 0.07, maxDistance: 34, reactivity: 0.5 } },
    { id: BLOOM, typeId: effectType('hdr-bloom'), version: 1, enabled: true, order: 2, scope: 'output',
      parameters: { mix: 1, threshold: 1.45, knee: 0.45, intensity: 0.75, spread: 0.6, levels: 7 } },
    { id: FINISH, typeId: effectType('cinematic-finish'), version: 1, enabled: true, order: 3, scope: 'output',
      parameters: { mix: 1, toneMap: 1, exposure: 1, temperature: -0.04, vignette: 0.18, grain: 0.02, aberration: 0, contrast: 1.1, saturation: 1.02 } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules: CHOREOGRAPHY },
  render: {
    targets: [viewport('scene', true), viewport('floor'), viewport('haze'), viewport('bloom')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      effectPass('floor', 'scene', 'scene-color', FLOOR, true, true),
      effectPass('haze', 'floor', 'floor-output', HAZE, true, true),
      effectPass('bloom', 'haze', 'haze-output', BLOOM, true, false),
      effectPass('finish', 'bloom', 'bloom-output', FINISH, false, false),
    ],
    outputPass: cinema2Ref(pass('finish')),
  },
  output: { renderPass: cinema2Ref(pass('finish')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const moduleTarget = (property: string) => cinema2AutoTargets.module(CINEMA2_SUBSTATION_MODULE_ID as string, property)
/**
 * SUBSTATION with the shared Mood Conductor: with Auto Performance on, the passage's mood moves the routing around its authored values
 * (denser branches and more sectors when active, fewer and wider fronts when calm, a little more flicker when tense). Pattern Change and
 * Trigger are tagged for the shared pattern authority; their saved values are never overwritten.
 */
export const CINEMA2_SUBSTATION_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = withCinema2MoodDrives(AUTHORED, {
  idPrefix: 'substation-auto',
  enabledParameter: id('auto-performance'),
  strengthParameter: id('master-intensity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'distribution-activity', target: moduleTarget('distributionDensity'), source: 'mood.activity', operation: 'add', value: 0.2 },
    { id: 'distribution-calm', target: moduleTarget('distributionDensity'), source: 'mood.calm', operation: 'add', value: -0.2 },
    { id: 'sectors-peak', target: moduleTarget('sectorActivity'), source: 'mood.peak', operation: 'add', value: 0.25 },
    { id: 'sectors-calm', target: moduleTarget('sectorActivity'), source: 'mood.calm', operation: 'add', value: -0.25 },
    { id: 'width-peak', target: moduleTarget('pulseWidth'), source: 'mood.peak', operation: 'add', value: 0.15 },
    { id: 'width-calm', target: moduleTarget('pulseWidth'), source: 'mood.calm', operation: 'add', value: -0.1 },
    { id: 'density-activity', target: moduleTarget('routeDensity'), source: 'mood.activity', operation: 'add', value: 0.15 },
    { id: 'flicker-tense', target: moduleTarget('flicker'), source: 'mood.tense', operation: 'add', value: 0.08 },
  ],
})
