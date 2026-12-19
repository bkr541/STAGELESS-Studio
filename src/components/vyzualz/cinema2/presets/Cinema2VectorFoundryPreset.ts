import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_VECTOR_FOUNDRY_MODULE_VERSION } from '../modules/Cinema2VectorFoundryNativeModule'
import { CINEMA2_VECTOR_FOUNDRY_MODULE_TYPE_ID, VECTOR_FOUNDRY_PALETTE, VECTOR_FOUNDRY_PATTERNS } from '../modules/vectorFoundry/VectorFoundryDomain'
import { VECTOR_FOUNDRY_MUSICAL_AUTHORING } from '../modules/vectorFoundry/VectorFoundryMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_VECTOR_FOUNDRY_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.vector-foundry')
export const CINEMA2_VECTOR_FOUNDRY_MODULE_ID = cinema2StableId<Cinema2ModuleId>('vector-foundry-hull')
export const CINEMA2_VECTOR_FOUNDRY_CAMERA_ID = cinema2StableId<Cinema2CameraId>('vector-foundry-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`vector-foundry-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('vector-foundry-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('vector-foundry-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('vector-foundry-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('vector-foundry-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('vector-foundry-finish')
const vec3 = (x: number, y: number, z: number): Cinema2Vector3 => [x, y, z]

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
})
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step: 0.01, modulatable: true, choreographable: true })
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue })
const choice = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: string, options: readonly { value: string; label: string }[], description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'enum', defaultValue, options })

export const CINEMA2_VECTOR_FOUNDRY_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose pattern cadence and drive the induction banks.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 0.75, 0, 1, 'Brightness of the induction cells and practical lights.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, true, 'Lock wave propagation and pattern timing to the shared beat clock.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 0.65, 0, 1, 'Strength of band, rhythm and structural responses.'),
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 5, 0.35, 0, 1, 'Handheld drift, banking and the push and pull on builds and drops. Zero removes them; the flight still travels.'),
  choice('camera-mode', 'Camera View', 'master-controls', 'Playback', 6, 'flight', [{ value: 'flight', label: 'Foundry Flight' }, { value: 'hero', label: 'Reference Hero' }, { value: 'rail', label: 'Keel Run' }, { value: 'center', label: 'Center Bore' }], 'A slow continuous flight through the hull, the still reference framing, a run down the keel, or a symmetrical bore view.'),
  toggle('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 7, false, 'Allow the shared camera rig to accent kicks.'),
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'forward-induction', VECTOR_FOUNDRY_PATTERNS, 'Actuator and lighting program across the two induction banks.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  slider('cell-stroke', 'Cell Stroke', 'design', 'Induction Cells', 1, 1, 0, 1.75, 'How far the actuators travel out of the wall, in metres.'),
  slider('wave-length', 'Wave Length', 'design', 'Induction Cells', 2, 0.55, 0.1, 1, 'Spacing between wave fronts along the tunnel.'),
  slider('phase-offset', 'Phase Offset', 'design', 'Induction Cells', 3, 0.5, 0, 1, 'How far the right bank trails the left.'),
  slider('propagation-rate', 'Propagation Rate', 'design', 'Induction Cells', 4, 1, 0.25, 2, 'Wave travel speed in beat units.'),
  slider('accent-light', 'Perimeter Accents', 'design', 'Lighting', 1, 0.75, 0, 1, 'Rib arches, actuator collars, ceiling, trench, terminus core, keel strips, panel lines and rails.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.42, 0, 0.65, 'HDR bloom around the lit cells.'),
  slider('haze', 'Haze', 'effects', 'Optical', 2, 0.1, 0, 0.35, 'Depth haze toward the terminus.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Optical', 3, 0.4, 0, 1, 'Filmic tone and vignette.'),
  ...([['induction', 'Induction'], ['auxiliary', 'Auxiliary'], ['metal', 'Wall Metal'], ['channel', 'Structural Channel'], ['background', 'Background']] as const).map(([name, label], i): Cinema2ParameterManifest =>
    ({ ...base(name, label, 'palette', 'Foundry', i + 1, `Color of ${label.toLowerCase()}.`), type: 'color', defaultValue: VECTOR_FOUNDRY_PALETTE[name] })),
]

const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'pattern', 'pattern-change', 'trigger', 'cell-stroke', 'wave-length', 'phase-offset', 'propagation-rate', 'accent-light', 'haze', 'induction', 'auxiliary', 'metal', 'channel', 'background']
const signalKeys = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_VECTOR_FOUNDRY_MODULE_ID)
const cameraPosition = { kind: 'camera' as const, ref: cinema2Ref(CINEMA2_VECTOR_FOUNDRY_CAMERA_ID), property: 'transform.position' }
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`vector-foundry-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`vector-foundry-${name}`)
const continuous = (name: string, path: Cinema2ChoreographyContinuousSourcePath, capability: 'audio.features' | 'audio.bands' | 'visual-director.significance', smoothingMs: number): Cinema2ChoreographyRuleManifest => ({
  id: ruleId(name), priority: 12, strengthParameter: ref('reactivity'),
  source: { signal: 'continuous', path, capability, clamp: [0, 1], smoothingMs },
  conditions: [{ kind: 'not-silent' }],
  actions: [{ id: actionId(name), target: { kind: 'module', ref: module, property: name }, operation: 'replace' }],
})
type EventName = 'kick' | 'snare' | 'downbeat' | 'bar' | 'phrase' | 'drop' | 'section-change'
const event = (signal: EventName, property: string, capability: Cinema2CapabilityId, attack: number, hold: number, release: number): Cinema2ChoreographyRuleManifest => ({
  id: ruleId(property), priority: signal === 'drop' ? 70 : 30, strengthParameter: ref('reactivity'),
  source: { signal, capability },
  conditions: [{ kind: 'once-per-event' }, ...(signal === 'drop' ? [] : [{ kind: 'not-silent' as const }])],
  actions: [{ id: actionId(property), target: { kind: 'module', ref: module, property }, operation: 'envelope', value: 1, envelope: { attack, hold, release, unit: 'seconds' }, retrigger: 'restart' }],
})
const rules: readonly Cinema2ChoreographyRuleManifest[] = [
  continuous('bass', 'audio.bands.bass', 'audio.bands', 120),
  continuous('mid', 'audio.bands.mid', 'audio.bands', 160),
  continuous('high', 'audio.bands.high', 'audio.bands', 100),
  continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180),
  continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
  continuous('build', 'director.build', 'visual-director.significance', 200),
  event('kick', 'kick', 'music.rhythm-events', 0.03, 0.025, 0.24),
  event('snare', 'snare', 'music.rhythm-events', 0.02, 0.02, 0.18),
  event('downbeat', 'downbeat', 'music.downbeat', 0.055, 0.05, 0.38),
  event('bar', 'bar', 'music.bar', 0.08, 0.06, 0.4),
  event('phrase', 'phrase', 'music.phrase', 0.15, 0.1, 0.8),
  event('drop', 'drop', 'music.drop', 0.17, 0.1, 1.23),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
  // As in CANOPY: a build leans the camera down the tunnel and a drop pulls it back. Camera Movement scales both.
  {
    id: ruleId('camera-build'), priority: 40, strengthParameter: ref('camera-movement'),
    source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', smoothingMs: 600 },
    conditions: [{ kind: 'not-silent' }],
    actions: [{ id: actionId('camera-build'), target: cameraPosition, operation: 'add', value: vec3(0, 0.08, -0.55) }],
  },
  {
    id: ruleId('camera-drop'), priority: 50, strengthParameter: ref('camera-movement'),
    source: { signal: 'drop', capability: 'music.drop' },
    conditions: [{ kind: 'once-per-event' }],
    actions: [{ id: actionId('camera-drop'), target: cameraPosition, operation: 'envelope', composition: 'add', value: vec3(0, -0.08, 0.7), envelope: { attack: 0.3, hold: 0.2, release: 1.8, unit: 'seconds' }, retrigger: 'restart' }],
  },
]

/**
 * One lap of the default flight: down the right of the tunnel, round near the terminus and back up the left, always looking ahead because
 * the hull is open behind the camera. Every point stays well inside the camera box the actuators stop short of.
 */
const FLIGHT_POINTS: readonly (readonly [Cinema2Vector3, Cinema2Vector3])[] = [
    [[0.6, 2, 8.6], [-0.8, 6.3, -24]], [[1.2, 2.2, 0], [-2.4, 5.8, -30]], [[1.1, 2.5, -14], [-0.8, 5.9, -40]],
    [[0.8, 2.7, -26], [0, 6.4, -50]], [[0, 2.9, -31], [0, 6.7, -54]], [[-0.8, 3.1, -26], [0.4, 6.4, -50]],
    [[-1.2, 3.1, -14], [1.4, 5.4, -38]], [[-1.1, 2.6, 0], [2.4, 5.6, -28]], [[-0.6, 2.2, 7.4], [0.2, 6.2, -24]],
]
export const VECTOR_FOUNDRY_FLIGHT = {
  kind: 'path' as const, durationSeconds: 120, loop: true,
  points: FLIGHT_POINTS.map(([position, target]) => ({ position, target })),
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_VECTOR_FOUNDRY_CAMERA_ID, label: 'Foundry Hero', projection: 'perspective', fovDegrees: 65, minAspect: 16 / 9, near: 0.15, far: 140,
  transform: { position: vec3(1.8, 2, 8.4) }, target: vec3(-1.2, 6.5, -22), rig: VECTOR_FOUNDRY_FLIGHT,
  rigVariants: {
    flight: VECTOR_FOUNDRY_FLIGHT,
    hero: { kind: 'static' },
    rail: { kind: 'path', durationSeconds: 34, loop: true, points: [
      { position: [0.9, 2.1, 8], target: [-0.4, 5.5, -34] }, { position: [-1, 2.6, -8], target: [0.3, 6, -50] },
      { position: [1, 3, -22], target: [-0.2, 6.3, -54] },
    ] },
    center: { kind: 'path', durationSeconds: 28, loop: true, points: [
      { position: [0, 2.9, 9], target: [0, 6.2, -40] }, { position: [0, 3.1, 2], target: [0, 6.4, -46] },
    ] },
  },
  smoothingMs: 180,
  // Half of CANOPY's drift and bank, a steady field of view and no beat sway. The tempo block stays for Zoom on Kick and holds the flight on pause.
  motion: cinema2CinematicMotion('gentle', { splinePath: true, overrides: {
    drift: { position: 0.25, target: 0.07, rollDegrees: 0.15, fovDegrees: 0, speed: 0.06 },
    bank: { maxDegrees: 1.5, gain: 0.5, smoothingMs: 600 },
    tempo: { referenceBpm: 128, flightSpeed: false, weave: 0, bob: 0, roll: 0, fov: 0, punch: 1 },
  } }),
  controls: { rigMode: ref('camera-mode'), motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
  safety: { minPosition: vec3(-1.9, 1.7, -42), maxPosition: vec3(1.9, 3.5, 9), maxTargetOffset: vec3(0.65, 0.55, 1), minFovDegrees: 58, maxFovDegrees: 68 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`vector-foundry-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`vector-foundry-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`vector-foundry-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_VECTOR_FOUNDRY_PRESET_ID, revision: 1,
  metadata: { name: 'VECTOR FOUNDRY', author: 'STAGELESS', category: 'Architecture', description: 'A long angled hull of embedded induction cells over a deep keel. Actuators stroke out of both walls in waves toward a distant ringed terminus.', tags: ['3d', 'industrial', 'environment', 'selective-lighting', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native induction hull geometry and lighting.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_VECTOR_FOUNDRY_PARAMETERS,
  modules: [{
    id: CINEMA2_VECTOR_FOUNDRY_MODULE_ID, typeId: CINEMA2_VECTOR_FOUNDRY_MODULE_TYPE_ID, version: CINEMA2_VECTOR_FOUNDRY_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_VECTOR_FOUNDRY_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'Induction hull', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_VECTOR_FOUNDRY_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: VECTOR_FOUNDRY_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.3, knee: 0.3, intensity: 0.42, spread: 0.36, levels: 5, clampMax: 8 }, parameterBindings: { intensity: ref('bloom') } },
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 0.4, toneMap: 2, exposure: 1, temperature: -0.02, vignette: 0.22, grain: 0, aberration: 0, contrast: 1.12, saturation: 1 }, parameterBindings: { mix: ref('finish') } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: VECTOR_FOUNDRY_MUSICAL_AUTHORING,
  render: {
    targets: [viewport('scene', true), viewport('bloom')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      { id: pass('bloom'), kind: 'fullscreen', dependsOn: [cinema2Ref(pass('scene'))], effect: cinema2Ref(BLOOM), inputs: [{ id: slot('bloom-input'), source: { pass: cinema2Ref(pass('scene')), output: slot('scene-color') }, attachment: 'color' }], outputs: [{ id: slot('bloom-output'), target: cinema2Ref(target('bloom')), attachment: 'color' }] },
      { id: pass('finish'), kind: 'fullscreen', dependsOn: [cinema2Ref(pass('bloom'))], effect: cinema2Ref(FINISH), inputs: [{ id: slot('finish-input'), source: { pass: cinema2Ref(pass('bloom')), output: slot('bloom-output') }, attachment: 'color' }] },
    ],
    outputPass: cinema2Ref(pass('finish')),
  },
  output: { renderPass: cinema2Ref(pass('finish')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_VECTOR_FOUNDRY_MODULE_ID, name)
export const CINEMA2_VECTOR_FOUNDRY_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'vector-foundry-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'stroke-activity', target: drive('cell-stroke'), source: 'mood.activity', operation: 'multiply', value: 1.3 },
    { id: 'stroke-calm', target: drive('cell-stroke'), source: 'mood.calm', operation: 'multiply', value: 0.65 },
    { id: 'rate-momentum', target: drive('propagation-rate'), source: 'mood.momentum', operation: 'multiply', value: 1.35 },
    { id: 'wave-anticipation', target: drive('wave-length'), source: 'mood.tension', operation: 'multiply', value: 1.2 },
    { id: 'accent-peak', target: drive('accent-light'), source: 'mood.peak', operation: 'multiply', value: 1.2 },
    { id: 'haze-shock', target: drive('haze'), source: 'mood.shock', operation: 'multiply', value: 1.25 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ],
})
