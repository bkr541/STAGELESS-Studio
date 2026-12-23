import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_RAWR_MODULE_VERSION } from '../modules/Cinema2RawrNativeModule'
import {
  CINEMA2_RAWR_MODULE_TYPE_ID, RAWR_BANYAN_ASSET_ID, RAWR_CHOMP_MODES, RAWR_FOLIAGE_ASSET_ID, RAWR_FOV, RAWR_FOV_RANGE, RAWR_LIGHTS, RAWR_LOOK_HEIGHT,
  RAWR_PALETTE, RAWR_PATTERNS, RAWR_TREX_ASSET_ID, RAWR_VIEW_KEYS, RAWR_VIEWS, type RawrView,
} from '../modules/rawr/RawrDomain'
import { RAWR_MUSICAL_AUTHORING } from '../modules/rawr/RawrMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_RAWR_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.rawr')
export const CINEMA2_RAWR_MODULE_ID = cinema2StableId<Cinema2ModuleId>('rawr-clearing-module')
export const CINEMA2_RAWR_CAMERA_ID = cinema2StableId<Cinema2CameraId>('rawr-camera')

const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`rawr-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('rawr-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('rawr-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('rawr-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('rawr-bloom')
const EDGES = cinema2StableId<Cinema2EffectId>('rawr-anti-aliasing')

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
})
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string, step = 0.01): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step, modulatable: true, choreographable: true })
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue })
const choice = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: string, options: readonly { value: string; label: string }[], description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'enum', defaultValue, options })

const CAMERA_VIEWS = RAWR_VIEW_KEYS.map(value => ({ value, label: RAWR_VIEWS[value].label }))
const PALETTE_LABELS = [
  ['sun', 'Sunlight', 'Sky'], ['haze', 'Jungle Haze', 'Sky'], ['canopy', 'Leaves', 'Jungle'],
  ['ground', 'Ground', 'Jungle'], ['rim', 'Rim Light', 'Accents'], ['pollen', 'Fireflies', 'Accents'],
] as const

export const CINEMA2_RAWR_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  // Master Controls
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose the behaviour, the view and drive the show.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Time bites and behaviour on the shared beat clock. Off counts at a fixed tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 0.9, 0, 1, 'Brightness of the clearing.'),
  slider('motion', 'Motion Amount', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'How much the T-Rex shifts and breathes between bites.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 5, 0.8, 0, 1, 'Strength of hits, bands and structural responses. Zero stops the music making it bite.'),
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 6, true, 'Sway and orbit the camera slowly, move with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 7, 0.35, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'prowl', RAWR_PATTERNS, 'What the T-Rex is doing.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'eye', CAMERA_VIEWS, 'Five angles on the clearing.'),
    metadata: cinema2CameraViewMetadata({ calm: ['eye', 'canopy'], driving: ['flank', 'ground', 'eye'], tense: ['ground', 'jaws'], peak: ['jaws', 'ground', 'eye'] }),
  },
  // Design > T-Rex
  choice('chomp-on', 'Chomp On', 'design', 'T-Rex', 1, 'impacts', RAWR_CHOMP_MODES, 'Which moments make it lunge and bite at the camera.'),
  slider('aggression', 'Stare', 'design', 'T-Rex', 2, 0.7, 0, 1, 'How hard the head stays locked on the camera.'),
  slider('lunge', 'Lunge Reach', 'design', 'T-Rex', 3, 0.8, 0, 1, 'How close the jaws come to the lens.'),
  slider('prowl-speed', 'Prowl Speed', 'design', 'T-Rex', 4, 1, 0, 2, 'How fast it moves between bites.', 0.05),
  slider('trex-size', 'Size', 'design', 'T-Rex', 5, 1, 0.8, 1.2, 'How big it stands.'),
  // Design > Jungle
  choice('light', 'Time of Day', 'design', 'Jungle', 1, 'dusk', RAWR_LIGHTS, 'A low warm sun or a high bright one.'),
  slider('density', 'Jungle Density', 'design', 'Jungle', 2, 0.8, 0.3, 1, 'How many trees, plants and leaves are drawn.'),
  slider('mist', 'Mist', 'design', 'Jungle', 3, 0.5, 0, 1, 'Haze between you and the far trees.'),
  // Effects
  slider('sun-shafts', 'Sun Shafts', 'effects', 'Light', 1, 0.6, 0, 1, 'Light falling through the canopy.'),
  slider('rim-light', 'Rim Light', 'effects', 'Light', 2, 0.6, 0, 1, 'Edge light on the T-Rex.'),
  slider('pollen', 'Fireflies', 'effects', 'Light', 3, 0.5, 0, 1, 'Drifting motes that answer the music.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.25, 0, 1, 'HDR bloom around bright light.'),
  slider('fov', 'Field of View', 'effects', 'Camera', 1, RAWR_FOV, RAWR_FOV_RANGE.min, RAWR_FOV_RANGE.max, 'Vertical lens angle in degrees.', 0.1),
  // Palette
  ...PALETTE_LABELS.map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: RAWR_PALETTE[name] })),
]

const moduleKeys = [
  'auto-performance', 'bpm-sync', 'intensity', 'motion', 'reactivity', 'camera-motion', 'camera-motion-intensity', 'pattern', 'pattern-change', 'trigger',
  'chomp-on', 'aggression', 'lunge', 'prowl-speed', 'trex-size', 'light', 'density', 'mist', 'sun-shafts', 'rim-light', 'pollen',
  ...PALETTE_LABELS.map(([name]) => `${name}-color`),
]
const signalKeys = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_RAWR_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`rawr-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`rawr-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_RAWR_CAMERA_ID), property })
/** The lens tightens on a build and opens on a drop, which reads the same from every view. Behind the Camera Motion permission. */
const cameraRules: readonly Cinema2ChoreographyRuleManifest[] = [
  {
    id: ruleId('camera-build'), priority: 40, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', clamp: [0, 1], smoothingMs: 400 },
    conditions: [{ kind: 'not-silent' }],
    actions: [{ id: actionId('camera-tighten'), target: cameraTarget('fovDegrees'), operation: 'add', value: -2.5 }],
  },
  {
    id: ruleId('camera-drop'), priority: 110, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'drop', capability: 'music.drop' }, conditions: [{ kind: 'once-per-event' }],
    actions: [{ id: actionId('camera-lens'), target: cameraTarget('fovDegrees'), operation: 'envelope', composition: 'add', value: 5, envelope: { attack: 0.14, hold: 0.2, release: 1.4, unit: 'seconds' }, retrigger: 'restart' }],
  },
]
const rules: readonly Cinema2ChoreographyRuleManifest[] = [
  continuous('sub', 'audio.bands.sub', 'audio.bands', 140),
  continuous('bass', 'audio.bands.bass', 'audio.bands', 110),
  continuous('mid', 'audio.bands.mid', 'audio.bands', 160),
  continuous('high', 'audio.bands.high', 'audio.bands', 90),
  continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180),
  continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
  continuous('build', 'director.build', 'visual-director.significance', 200),
  event('kick', 'kick', 'music.rhythm-events', 0.02, 0.02, 0.24),
  event('snare', 'snare', 'music.rhythm-events', 0.02, 0.02, 0.18),
  event('downbeat', 'downbeat', 'music.downbeat', 0.06, 0.06, 0.45),
  event('bar', 'bar', 'music.bar', 0.04, 0, 0.9),
  event('phrase', 'phrase', 'music.phrase', 0.15, 0.1, 0.8),
  event('drop', 'drop', 'music.drop', 0.05, 0.1, 1.2),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
  ...cameraRules,
]

const rig = (view: RawrView) => {
  const { azimuth, elevation, radius } = RAWR_VIEWS[view]
  return { kind: 'orbit' as const, radius, azimuthDegrees: azimuth, elevationDegrees: elevation, angularVelocityDegreesPerSecond: 0 }
}
const front = RAWR_VIEWS.eye

const camera: Cinema2CameraManifest = {
  id: CINEMA2_RAWR_CAMERA_ID, label: 'Eye to Eye', projection: 'perspective', fovDegrees: RAWR_FOV, minAspect: 16 / 9, near: 0.1, far: 260,
  transform: { position: [0, RAWR_LOOK_HEIGHT, front.radius] }, target: [0, RAWR_LOOK_HEIGHT, 0], rig: rig('eye'),
  rigVariants: Object.fromEntries(RAWR_VIEW_KEYS.map(view => [view, rig(view)])),
  smoothingMs: 260,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.08, bob: 0.05, roll: 0.3, fov: 0.35, punch: 1 } } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), tempoSync: ref('bpm-sync'), fovDegrees: ref('fov') },
  // Never below the floor, never out as far as the first trees.
  safety: { minPosition: [-19, 0.5, -19], maxPosition: [19, 13, 19], maxTargetOffset: [0.5, 0.5, 0.5], minFovDegrees: RAWR_FOV_RANGE.min - 3, maxFovDegrees: RAWR_FOV_RANGE.max + 5 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`rawr-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`rawr-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`rawr-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, from: string, fromSlot: string, effect: Cinema2EffectId, output: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(from))], effect: cinema2Ref(effect),
  inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(from)), output: slot(fromSlot) }, attachment: 'color' as const }],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_RAWR_PRESET_ID, revision: 1,
  metadata: {
    name: 'RAWR', author: 'STAGELESS. T-Rex by LasquetiSpice, banyan and jungle floor by iGauravRajput, plant textures by Kat_Cheese (CC BY 4.0).', category: 'Architecture',
    description: 'A T-Rex holds a jungle clearing, turns on the camera and lunges to snap its jaws shut on the drop.',
    tags: ['3d', 'dinosaur', 'jungle', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native 3D jungle clearing and T-Rex.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_RAWR_PARAMETERS,
  modules: [{
    id: CINEMA2_RAWR_MODULE_ID, typeId: CINEMA2_RAWR_MODULE_TYPE_ID, version: CINEMA2_RAWR_MODULE_VERSION, enabled: true,
    config: { instances: [{ asset: RAWR_TREX_ASSET_ID }, { asset: RAWR_BANYAN_ASSET_ID }, { asset: RAWR_FOLIAGE_ASSET_ID }] },
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_RAWR_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'RAWR clearing', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_RAWR_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: RAWR_PALETTE.haze, exposure: 1, controls: { backgroundColor: ref('haze-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.05, knee: 0.3, intensity: 0.25, spread: 0.55, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: RAWR_MUSICAL_AUTHORING,
  render: {
    targets: [viewport('scene', true), viewport('bloom')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      fullscreen('bloom', 'scene', 'scene-color', BLOOM, true),
      fullscreen('edges', 'bloom', 'bloom-output', EDGES, false),
    ],
    outputPass: cinema2Ref(pass('edges')),
  },
  output: { renderPass: cinema2Ref(pass('edges')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_RAWR_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, scaled by Music Reactivity, and zero stays zero. */
export const CINEMA2_RAWR_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'rawr-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'stare-tension', target: drive('aggression'), source: 'mood.tension', operation: 'multiply', value: 1.3 },
    { id: 'lunge-peak', target: drive('lunge'), source: 'mood.peak', operation: 'multiply', value: 1.2 },
    { id: 'prowl-drive', target: drive('prowl-speed'), source: 'mood.drive', operation: 'multiply', value: 1.5 },
    { id: 'prowl-calm', target: drive('prowl-speed'), source: 'mood.calm', operation: 'multiply', value: 0.6 },
    { id: 'mist-calm', target: drive('mist'), source: 'mood.calm', operation: 'multiply', value: 1.4 },
    { id: 'shaft-energy', target: drive('sun-shafts'), source: 'mood.energy', operation: 'multiply', value: 1.35 },
    { id: 'rim-peak', target: drive('rim-light'), source: 'mood.peak', operation: 'multiply', value: 1.4 },
    { id: 'pollen-momentum', target: drive('pollen'), source: 'mood.momentum', operation: 'multiply', value: 1.4 },
    { id: 'intensity-shock', target: drive('intensity'), source: 'mood.shock', operation: 'multiply', value: 1.1 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
  ],
})
