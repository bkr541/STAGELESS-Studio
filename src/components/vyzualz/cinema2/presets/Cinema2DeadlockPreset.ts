import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_DEADLOCK_MODULE_VERSION } from '../modules/Cinema2DeadlockNativeModule'
import { CINEMA2_DEADLOCK_MODULE_TYPE_ID, DEADLOCK_CAMERA_BOUNDS, DEADLOCK_PALETTE, DEADLOCK_PATTERNS, DEADLOCK_SCHEMES, DEADLOCK_VIEWS } from '../modules/deadlock/DeadlockDomain'
import { DEADLOCK_MUSICAL_AUTHORING } from '../modules/deadlock/DeadlockMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_DEADLOCK_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.deadlock')
export const CINEMA2_DEADLOCK_MODULE_ID = cinema2StableId<Cinema2ModuleId>('deadlock-world')
export const CINEMA2_DEADLOCK_CAMERA_ID = cinema2StableId<Cinema2CameraId>('deadlock-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`deadlock-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('deadlock-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('deadlock-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('deadlock-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('deadlock-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('deadlock-finish')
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
const custom = [{ kind: 'parameter-equals' as const, parameterId: id('scheme'), value: 'custom' }]

export const CINEMA2_DEADLOCK_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose pattern cadence, and hold Full Lock through each drop.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 0.85, 0, 1, 'Brightness of the X and of the three rear lights.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, true, 'Lock pattern timing to the shared beat clock.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'Strength of band, rhythm and structural responses.'),
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 5, 0.6, 0, 1, 'Each view\'s drift and the music\'s camera moves. Zero holds the authored composition.'),
  toggle('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 7, false, 'Allow the shared camera rig to accent kicks.'),
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'standoff', DEADLOCK_PATTERNS, 'How the bars of the X and the rear lights move. Kicks and downbeats also send a pulse of light down the chamber.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-mode', 'Camera View', 'design', 'Camera', 1, 'drop', [
      { value: 'drop', label: 'Drop' }, { value: 'anchor', label: 'Anchor' }, { value: 'overwatch', label: 'Overwatch' }, { value: 'interlock', label: 'Interlock' },
    ], 'Drop faces the gates dead centre; Anchor looks up from the low corner; Overwatch looks down from high; Interlock stands between the gates.'),
    metadata: cinema2CameraViewMetadata({ calm: ['anchor', 'overwatch'], driving: ['overwatch', 'interlock', 'drop'], tense: ['anchor', 'interlock'], peak: ['drop', 'interlock'] }),
  },
  slider('rear-lights', 'Rear Lights', 'design', 'Lighting', 1, 1, 0, 2, 'Strength of the three rear lights that silhouette the gates and light the walls and floor.'),
  slider('bar-strength', 'X Brightness', 'design', 'Lighting', 2, 1, 0, 2, 'Brightness of the four glowing bars.'),
  slider('pulse', 'Light Pulses', 'design', 'Lighting', 3, 1, 0, 2, 'Strength of the pulses that travel down the chamber on kicks, downbeats and drops.'),
  slider('wall-leds', 'Wall LEDs', 'design', 'Lighting', 4, 1, 0, 2, 'Brightness of the fan rings, hub bulbs and LED sections on the walls.'),
  slider('fan-speed', 'Fan Speed', 'design', 'Lighting', 5, 0.35, 0, 1, 'How fast the wall fans turn with the beat. Zero holds them still.'),
  slider('haze', 'Haze', 'effects', 'Optical', 1, 0.5, 0, 1, 'Glow of the rear lights in the air.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 2, 0.3, 0, 0.65, 'HDR bloom around the bright edges and the X.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Optical', 3, 0.35, 0, 1, 'Filmic tone and vignette.'),
  choice('scheme', 'Color Scheme', 'palette', 'Lighting', 1, 'deadlock', DEADLOCK_SCHEMES, 'Colors of the X and the rear lights. Custom uses the three colors below.'),
  ...([['bar', 'X Bars'], ['core', 'Core Light'], ['side', 'Side Lights']] as const).map(([name, label], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', 'Lighting', i + 2, `${label} color for the Custom scheme.`), type: 'color', defaultValue: DEADLOCK_PALETTE[name], visibleWhen: custom })),
  { ...base('background-color', 'Background', 'palette', 'Chamber', 1, 'Color behind the chamber.'), type: 'color', defaultValue: DEADLOCK_PALETTE.background },
]

const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'camera-movement', 'camera-mode', 'pattern', 'pattern-change', 'trigger', 'rear-lights', 'bar-strength', 'pulse', 'wall-leds', 'fan-speed', 'haze', 'scheme', 'bar-color', 'core-color', 'side-color', 'background-color']
const signalKeys = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_DEADLOCK_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`deadlock-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`deadlock-${name}`)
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
  event('kick', 'kick', 'music.rhythm-events', 0.02, 0.02, 0.22),
  event('snare', 'snare', 'music.rhythm-events', 0.02, 0.02, 0.18),
  event('downbeat', 'downbeat', 'music.downbeat', 0.03, 0.04, 0.35),
  event('bar', 'bar', 'music.bar', 0.08, 0.06, 0.4),
  event('phrase', 'phrase', 'music.phrase', 0.15, 0.1, 0.8),
  event('drop', 'drop', 'music.drop', 0.05, 0.6, 1.2),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
]

/** A held view that drifts a few centimetres toward its subject and back. */
const held = (view: keyof typeof DEADLOCK_VIEWS) => {
  const { position, target, fov } = DEADLOCK_VIEWS[view]
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k), target: vec3(target[0], target[1], target[2]), fovDegrees: fov })
  return { kind: 'path' as const, durationSeconds: 24, loop: true, points: [at(0), at(0.025), at(0)] }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_DEADLOCK_CAMERA_ID, label: 'Drop', projection: 'perspective', fovDegrees: DEADLOCK_VIEWS.drop.fov, minAspect: 16 / 9, near: 0.15, far: 90,
  transform: { position: vec3(...DEADLOCK_VIEWS.drop.position) }, target: vec3(...DEADLOCK_VIEWS.drop.target), rig: { kind: 'static' },
  rigVariants: { drop: held('drop'), anchor: held('anchor'), overwatch: held('overwatch'), interlock: held('interlock') },
  smoothingMs: 240,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.05, bob: 0.015, roll: 0.07, fov: 0.45, punch: 0.9 } } }),
  controls: { rigMode: ref('camera-mode'), motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
  safety: { minPosition: vec3(...DEADLOCK_CAMERA_BOUNDS.min), maxPosition: vec3(...DEADLOCK_CAMERA_BOUNDS.max), maxTargetOffset: vec3(0.6, 0.6, 0.6), minFovDegrees: 38, maxFovDegrees: 60 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`deadlock-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`deadlock-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`deadlock-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_DEADLOCK_PRESET_ID, revision: 1,
  metadata: {
    name: 'DEADLOCK', author: 'STAGELESS', category: 'Architecture',
    description: 'A turbine-lined steel chamber held shut by two diamond truss gates in front of a four-arm energy X, lit from behind. Light runs along the bars of the X, around 28 wall fans and through the bulbs on their hubs, the walls trade blows, the side beams shear the gates\' shadows, and pulses travel down the chamber on the beat. Seven patterns, four camera views and five color schemes.',
    tags: ['3d', 'chamber', 'truss', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Chamber geometry and rear lighting.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and director signals drive the lighting patterns.' })),
  ],
  parameters: CINEMA2_DEADLOCK_PARAMETERS,
  modules: [{
    id: CINEMA2_DEADLOCK_MODULE_ID, typeId: CINEMA2_DEADLOCK_MODULE_TYPE_ID, version: CINEMA2_DEADLOCK_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_DEADLOCK_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'DEADLOCK chamber', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_DEADLOCK_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: DEADLOCK_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 0.6, knee: 0.3, intensity: 0.3, spread: 0.5, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 0.35, toneMap: 2, exposure: 1, temperature: 0, vignette: 0.22, grain: 0.03, aberration: 0, contrast: 1.04, saturation: 1.02 }, parameterBindings: { mix: ref('finish') } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: DEADLOCK_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_DEADLOCK_MODULE_ID, name)
export const CINEMA2_DEADLOCK_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'deadlock-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'intensity-activity', target: drive('intensity'), source: 'mood.activity', operation: 'multiply', value: 1.15 },
    { id: 'intensity-calm', target: drive('intensity'), source: 'mood.calm', operation: 'multiply', value: 0.8 },
    { id: 'haze-shock', target: drive('haze'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
    { id: 'pulse-momentum', target: drive('pulse'), source: 'mood.momentum', operation: 'multiply', value: 1.25 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ],
})
