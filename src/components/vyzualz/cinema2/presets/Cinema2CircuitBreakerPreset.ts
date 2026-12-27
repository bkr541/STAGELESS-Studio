import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath,
  type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2Color, type Cinema2DesignParentGroup, type Cinema2EffectId,
  type Cinema2EffectTypeId, type Cinema2LayerId, type Cinema2MediaSlotId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId,
  type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId,
  type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CIRCUIT_BREAKER_MODULE_TYPE_ID, CINEMA2_CIRCUIT_BREAKER_MODULE_VERSION } from '../modules/Cinema2CircuitBreakerNativeModule'
import { CIRCUIT_DEFAULT_CONTROLS, CIRCUIT_PATTERNS } from '../modules/circuitBreaker/CircuitBreakerChoreography'
import { CIRCUIT_DEFAULT_COLORS } from '../modules/circuitBreaker/CircuitBreakerPerformance'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

/** CIRCUIT BREAKER: a black circuit board where saturated red signals fill and drain along wired paths between chips, pads and edge ports. */
export const CINEMA2_CIRCUIT_BREAKER_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.circuit-breaker')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`circuit-breaker-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
export const CINEMA2_CIRCUIT_BREAKER_MODULE_ID = cinema2StableId<Cinema2ModuleId>('circuit-breaker-board')
export const CINEMA2_CIRCUIT_BREAKER_CAMERA_ID = cinema2StableId<Cinema2CameraId>('circuit-breaker-camera')
export const CINEMA2_CIRCUIT_BREAKER_MEDIA_SLOT = cinema2StableId<Cinema2MediaSlotId>('circuit-breaker-chip-art')
const ROOT = cinema2StableId<Cinema2SceneNodeId>('circuit-breaker-root-node')
const BOARD = cinema2StableId<Cinema2SceneNodeId>('circuit-breaker-board-node')
const LAYER = cinema2StableId<Cinema2LayerId>('circuit-breaker-world')
const effect = (name: string) => cinema2StableId<Cinema2EffectId>(`circuit-breaker-${name}`)
const BLOOM = effect('bloom'), FINISH = effect('finish')
const vec3 = (x: number, y: number, z: number): Cinema2Vector3 => Object.freeze([x, y, z])
const color = (r: number, g: number, b: number, a = 1): Cinema2Color => Object.freeze([r, g, b, a])

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design', designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
  modulatable: false, choreographable: false, automatable: false,
})
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, value: number, description: string): Cinema2ParameterManifest => ({
  ...base(name, label, parent, group, order, description), type: 'float', defaultValue: value, min: 0, max: 1, step: 0.01,
})
const swatch = (name: string, label: string, order: number, value: Cinema2Color, description: string): Cinema2ParameterManifest => ({
  ...base(name, label, 'palette', 'Board', order, description), type: 'color', defaultValue: value,
})

export const CINEMA2_CIRCUIT_BREAKER_PARAMETERS: readonly Cinema2ParameterManifest[] = Object.freeze([
  CINEMA2_QUALITY_MODE_PARAMETER,
  { ...base('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, 'Lets the music choose the program: Core Return through a build, Full Breaker on a drop, and otherwise programs that suit how the passage feels.'), type: 'boolean', defaultValue: true },
  slider('master-intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 1, 'Brightness of the traveling signals. At 0 only the resting board shows.'),
  { ...base('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, 'On: signals fill and drain in the track\'s beats. Off: they run at a steady 120 BPM.'), type: 'boolean', defaultValue: true },
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 4, 0.2, 'Slow drift over the board, a push in through a build and a pull back on a drop. At 0 the view is locked, like the reference.'),
  { ...base('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 5, 'A small lens punch on every kick.'), type: 'boolean', defaultValue: false },
  { ...base('pattern', 'Pattern', 'design', 'Routing', 1, 'Where signals start, which paths they take and where they end.'), type: 'enum', defaultValue: 'corner-surge', options: CIRCUIT_PATTERNS },
  { ...base('pattern-change', 'Pattern Change', 'design', 'Routing', 2, 'Advances to another program when the selected Trigger occurs.'), type: 'boolean', defaultValue: false },
  { ...base('trigger', 'Trigger', 'design', 'Routing', 3, 'The musical event that advances the program while Pattern Change is enabled.'), type: 'enum', defaultValue: 'bar4', options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  slider('board-visibility', 'Board Visibility', 'design', 'Board', 4, 0.4, 'How much of the unlit metal catches light around the chips. At 0 only lit signals and the chips show.'),
  slider('signal-speed', 'Signal Speed', 'effects', 'Signals', 1, CIRCUIT_DEFAULT_CONTROLS.speed, 'How quickly a signal fills its path and drains out of it.'),
  slider('signal-length', 'Signal Length', 'effects', 'Signals', 2, CIRCUIT_DEFAULT_CONTROLS.length, 'How long a path stays full before it drains.'),
  slider('route-density', 'Route Density', 'effects', 'Signals', 3, CIRCUIT_DEFAULT_CONTROLS.density, 'How many paths of a program take part in each hit.'),
  slider('drop-intensity', 'Drop Intensity', 'effects', 'Signals', 4, CIRCUIT_DEFAULT_CONTROLS.dropIntensity, 'Strength of the full-board release on a drop. At 0 a drop adds none.'),
  slider('glow', 'Glow', 'effects', 'Light', 5, 0.55, 'The red spill around lit wires.'),
  slider('flicker', 'Flicker', 'effects', 'Light', 6, CIRCUIT_DEFAULT_CONTROLS.flicker, 'How often individual lit wires stutter.'),
  swatch('signal-color', 'Signal Color', 1, CIRCUIT_DEFAULT_COLORS.signal, 'Traveling signals, lit pads and chip frames.'),
  swatch('chip-color', 'Chip Color', 2, CIRCUIT_DEFAULT_COLORS.chip, 'The resting glow of the chips and their dies.'),
  swatch('metal-color', 'Metal Color', 3, CIRCUIT_DEFAULT_COLORS.metal, 'The highlight on unlit pins, wires and board details.'),
  swatch('background-color', 'Background', 4, CIRCUIT_DEFAULT_COLORS.background, 'The board itself.'),
])

const BINDINGS = Object.freeze({
  autoPerformance: ref('auto-performance'), masterIntensity: ref('master-intensity'), bpmSync: ref('bpm-sync'),
  pattern: ref('pattern'), patternChange: ref('pattern-change'), trigger: ref('trigger'), boardVisibility: ref('board-visibility'),
  signalSpeed: ref('signal-speed'), signalLength: ref('signal-length'), routeDensity: ref('route-density'), dropIntensity: ref('drop-intensity'),
  glow: ref('glow'), flicker: ref('flicker'),
  signalColor: ref('signal-color'), chipColor: ref('chip-color'), metalColor: ref('metal-color'), backgroundColor: ref('background-color'),
})
const DEFAULTS = Object.fromEntries(Object.entries(BINDINGS).map(([key, binding]) => [key, CINEMA2_CIRCUIT_BREAKER_PARAMETERS.find(p => p.id === binding.$ref)!.defaultValue!]))

const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`circuit-breaker-${name}`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`circuit-breaker-${name}`)
/** Continuous canonical signals read by the module. Discrete events come from the shared event identities. */
const signal = (name: string, path: Cinema2ChoreographyContinuousSourcePath, capability: Cinema2CapabilityId, smoothingMs: number): Cinema2ChoreographyRuleManifest => ({
  id: ruleId(`read-${name}`), priority: 15, source: { signal: 'continuous', path, capability, clamp: [0, 1], smoothingMs },
  conditions: [{ kind: 'not-silent' }],
  actions: [{ id: actionId(`read-${name}`), target: { kind: 'module', ref: cinema2Ref(CINEMA2_CIRCUIT_BREAKER_MODULE_ID), property: name }, operation: 'replace' }],
})
const camera = cinema2Ref(CINEMA2_CIRCUIT_BREAKER_CAMERA_ID)
const CHOREOGRAPHY: readonly Cinema2ChoreographyRuleManifest[] = Object.freeze([
  signal('energy', 'audio.features.overallEnergy', 'audio.features', 145),
  signal('bass', 'audio.bands.bass', 'audio.bands', 95),
  signal('mid', 'audio.bands.mid', 'audio.bands', 110),
  signal('high', 'audio.bands.high', 'audio.bands', 70),
  signal('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
  signal('transient', 'audio.features.transientEnergy', 'audio.features', 60),
  signal('build', 'director.build', 'visual-director.significance', 160),
  {
    id: ruleId('camera-build'), priority: 40, strengthParameter: ref('camera-movement'),
    source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', clamp: [0, 1], smoothingMs: 400 },
    conditions: [{ kind: 'not-silent' }],
    actions: [{ id: actionId('camera-build-approach'), target: { kind: 'camera', ref: camera, property: 'transform.position' }, operation: 'add', value: [0, 0, -2.2] }],
  },
  {
    id: ruleId('camera-drop'), priority: 110, strengthParameter: ref('camera-movement'),
    source: { signal: 'drop', capability: 'music.drop' }, conditions: [{ kind: 'once-per-event' }],
    actions: [{ id: actionId('camera-drop-pull'), target: { kind: 'camera', ref: camera, property: 'transform.position' }, operation: 'envelope', composition: 'add', value: [0, 0, 2.4], envelope: { attack: 0.35, hold: 0.5, release: 3, unit: 'seconds' }, retrigger: 'restart' }],
  },
])

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`circuit-breaker-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`circuit-breaker-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`circuit-breaker-${name}`)
const viewport = (name: string, depth = false) => ({
  id: target(name), ownership: 'transient' as const,
  descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) },
})
const effectType = (name: string) => cinema2StableId<Cinema2EffectTypeId>(name)

const AUTHORED: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID,
  schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  id: CINEMA2_CIRCUIT_BREAKER_PRESET_ID,
  revision: 1,
  metadata: {
    name: 'Circuit Breaker', author: 'STAGELESS', category: 'Technology',
    description: 'A black circuit board where red signals fill and drain along wired paths between a central processor, satellite chips, pads and edge ports. Choose your own SVG to light up on the processor.',
    tags: ['3d', 'circuit', 'led', 'neon', 'audio-reactive', 'network', 'user-media'],
  },
  capabilities: [
    { id: 'render.webgl2', requirement: 'required', purpose: 'Native Cinema Stage rendering of the board.' },
    { id: 'render.depth', requirement: 'required', purpose: 'Raised chips sit over the wires.' },
    { id: 'scene.3d', requirement: 'required', purpose: 'The board, chips and wires are real geometry in shallow depth.' },
    { id: 'camera.world', requirement: 'required', purpose: 'Shared world camera facing the board.' },
    { id: 'audio.bands', requirement: 'optional', purpose: 'Bass widens the spill, mids lift the dies, highs sparkle the dot grids.' },
    { id: 'audio.features', requirement: 'optional', purpose: 'Energy, vocal presence and transients shape brightness, density and chip detail.' },
    { id: 'music.beat', requirement: 'optional', purpose: 'The beat launches signals when the track gives no kick events.' },
    { id: 'music.rhythm-events', requirement: 'optional', purpose: 'Kicks launch signals; snares answer with short runs elsewhere.' },
    { id: 'music.downbeat', requirement: 'optional', purpose: 'Downbeats flare the chips.' },
    { id: 'music.bar', requirement: 'optional', purpose: 'Bars change which chip micro traces are lit.' },
    { id: 'music.phrase', requirement: 'optional', purpose: 'Phrases reverse the order of a program.' },
    { id: 'music.section', requirement: 'optional', purpose: 'Section changes reverse the order of a program.' },
    { id: 'music.build', requirement: 'optional', purpose: 'Builds add off-beat signals.' },
    { id: 'music.vocal-presence', requirement: 'optional', purpose: 'Vocal passages thin the paths.' },
    { id: 'music.drop', requirement: 'optional', purpose: 'A full-board release.' },
    { id: 'visual-director.significance', requirement: 'optional', purpose: 'Build progress for the signals and the camera.' },
    { id: 'media.svg', requirement: 'optional', purpose: 'The user\'s artwork on the processor.' },
  ],
  parameters: CINEMA2_CIRCUIT_BREAKER_PARAMETERS,
  mediaSlots: [{ id: CINEMA2_CIRCUIT_BREAKER_MEDIA_SLOT, label: 'Chip Logo', accepts: ['svg'] }],
  modules: [{
    id: CINEMA2_CIRCUIT_BREAKER_MODULE_ID, typeId: CINEMA2_CIRCUIT_BREAKER_MODULE_TYPE_ID, version: CINEMA2_CIRCUIT_BREAKER_MODULE_VERSION, enabled: true,
    parameters: { ...DEFAULTS, energy: 0, bass: 0, mid: 0, high: 0, vocal: 0, transient: 0, build: 0 },
    parameterBindings: BINDINGS,
    media: { chipArt: cinema2Ref(CINEMA2_CIRCUIT_BREAKER_MEDIA_SLOT) },
  }],
  scene: {
    nodes: [
      { id: ROOT, kind: 'group', coordinateSpace: 'world' },
      { id: BOARD, kind: 'module', parent: cinema2Ref(ROOT), module: cinema2Ref(CINEMA2_CIRCUIT_BREAKER_MODULE_ID) },
    ],
    roots: [cinema2Ref(ROOT)],
  },
  layers: [{ id: LAYER, label: 'Circuit Board', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{
    id: CINEMA2_CIRCUIT_BREAKER_CAMERA_ID, label: 'Board', projection: 'perspective', fovDegrees: 30,
    // Composed at 16:9 (about x ±8, y ±4.5 on the board); narrower Stages keep the width down to 4:3.
    minAspect: 4 / 3, near: 0.1, far: 80,
    transform: { position: vec3(0, 0, 16.8) }, target: vec3(0, 0, 0), rig: { kind: 'static' },
    motion: cinema2CinematicMotion('gentle', { overrides: {
      drift: { position: 0.35, target: 0.12, rollDegrees: 0.2, fovDegrees: 0.4, speed: 0.06, seed: 4119 },
      tempo: { referenceBpm: 120, flightSpeed: false, weave: 0.25, bob: 0.08, roll: 0.08, fov: 0.5, punch: 1.2 },
    } }),
    controls: { motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
    safety: { minPosition: vec3(-1, -0.7, 13), maxPosition: vec3(1, 0.7, 20), maxTargetOffset: vec3(0.4, 0.3, 0.2), minFovDegrees: 27, maxFovDegrees: 33 },
  }],
  defaults: { camera },
  environment: { backgroundColor: color(0, 0, 0), exposure: 1 },
  effects: [
    { id: BLOOM, typeId: effectType('hdr-bloom'), version: 1, enabled: true, order: 0, scope: 'output',
      parameters: { mix: 1, threshold: 0.8, knee: 0.3, intensity: 0.55, spread: 0.5, levels: 6 } },
    { id: FINISH, typeId: effectType('cinematic-finish'), version: 1, enabled: true, order: 1, scope: 'output',
      parameters: { mix: 1, toneMap: 2, exposure: 1, temperature: 0, vignette: 0.12, grain: 0, aberration: 0, contrast: 1, saturation: 1 } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules: CHOREOGRAPHY },
  render: {
    targets: [viewport('scene', true), viewport('bloom')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      { id: pass('bloom'), kind: 'fullscreen', dependsOn: [cinema2Ref(pass('scene'))], effect: cinema2Ref(BLOOM),
        inputs: [{ id: slot('bloom-color-input'), source: { pass: cinema2Ref(pass('scene')), output: slot('scene-color') }, attachment: 'color' }],
        outputs: [{ id: slot('bloom-output'), target: cinema2Ref(target('bloom')), attachment: 'color' }] },
      { id: pass('finish'), kind: 'fullscreen', dependsOn: [cinema2Ref(pass('bloom'))], effect: cinema2Ref(FINISH),
        inputs: [{ id: slot('finish-color-input'), source: { pass: cinema2Ref(pass('bloom')), output: slot('bloom-output') }, attachment: 'color' }] },
    ],
    outputPass: cinema2Ref(pass('finish')),
  },
  output: { renderPass: cinema2Ref(pass('finish')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const moduleTarget = (property: string) => cinema2AutoTargets.module(CINEMA2_CIRCUIT_BREAKER_MODULE_ID as string, property)
/** With Auto Performance on, the shared Mood Conductor moves the signals around their authored values; saved values are never written. */
export const CINEMA2_CIRCUIT_BREAKER_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = withCinema2MoodDrives(AUTHORED, {
  idPrefix: 'circuit-breaker-auto',
  enabledParameter: id('auto-performance'),
  strengthParameter: id('master-intensity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'density-activity', target: moduleTarget('routeDensity'), source: 'mood.activity', operation: 'add', value: 0.25 },
    { id: 'density-calm', target: moduleTarget('routeDensity'), source: 'mood.calm', operation: 'add', value: -0.2 },
    { id: 'speed-peak', target: moduleTarget('signalSpeed'), source: 'mood.peak', operation: 'add', value: 0.2 },
    { id: 'speed-calm', target: moduleTarget('signalSpeed'), source: 'mood.calm', operation: 'add', value: -0.15 },
    { id: 'length-calm', target: moduleTarget('signalLength'), source: 'mood.calm', operation: 'add', value: 0.2 },
    { id: 'glow-peak', target: moduleTarget('glow'), source: 'mood.peak', operation: 'add', value: 0.2 },
    { id: 'glow-calm', target: moduleTarget('glow'), source: 'mood.calm', operation: 'add', value: -0.15 },
    { id: 'flicker-tense', target: moduleTarget('flicker'), source: 'mood.tense', operation: 'add', value: 0.12 },
  ],
})
