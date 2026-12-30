import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath,
  type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId,
} from '../contracts/Cinema2NativePresetManifest'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_BRIARSTORM_MODULE_VERSION } from '../modules/Cinema2BriarstormNativeModule'
import {
  CINEMA2_BRIARSTORM_MODULE_TYPE_ID, BRIARSTORM_CAMERA_BOUNDS, BRIARSTORM_FOV_RANGE, BRIARSTORM_LADDER, BRIARSTORM_PALETTE, BRIARSTORM_PATTERNS, BRIARSTORM_QUANTIZE, BRIARSTORM_ALTERNATION,
  BRIARSTORM_VIEW_KEYS, BRIARSTORM_VIEWS, type BriarstormView,
} from '../modules/briarstorm/BriarstormDomain'
import { BRIARSTORM_MUSICAL_AUTHORING } from '../modules/briarstorm/BriarstormMusicalAuthoring'
import { BRIARSTORM_NUMBERS, type BriarstormNumber } from '../modules/briarstorm/BriarstormPerformance'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_BRIARSTORM_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.briarstorm')
export const CINEMA2_BRIARSTORM_MODULE_ID = cinema2StableId<Cinema2ModuleId>('briarstorm-clearing-module')
export const CINEMA2_BRIARSTORM_CAMERA_ID = cinema2StableId<Cinema2CameraId>('briarstorm-camera')

const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`briarstorm-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('briarstorm-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('briarstorm-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('briarstorm-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('briarstorm-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('briarstorm-finish')
const EDGES = cinema2StableId<Cinema2EffectId>('briarstorm-anti-aliasing')

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
})
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string, step = 0.01): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step, modulatable: true, choreographable: true })
/** A slider whose range and default the performance owns. */
const number = (name: BriarstormNumber, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string, step = 0.01) => {
  const [defaultValue, min, max] = BRIARSTORM_NUMBERS[name]
  return slider(name, label, parent, group, order, defaultValue, min, max, description, step)
}
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue })
const choice = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: string, options: readonly { value: string; label: string }[], description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'enum', defaultValue, options })

const CAMERA_VIEWS = BRIARSTORM_VIEW_KEYS.map(value => ({ value, label: BRIARSTORM_VIEWS[value].label }))
const PALETTE_LABELS = [
  ['violet', 'Violet Poison', 'Living Light'], ['magenta', 'Magenta Rim', 'Living Light'], ['spore', 'Pale Spore', 'Living Light'],
  ['bark', 'Blackened Bark', 'Clearing'], ['forest', 'Forest Shadow', 'Clearing'],
] as const

export const CINEMA2_BRIARSTORM_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the music choose the behaviour and the view: intro, build, drop, peak and breakdown each have their own.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Time strikes and behaviour on the shared beat clock. Off counts at a fixed tempo.'),
  number('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 'Brightness of the clearing and the vines.'),
  number('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 'Strength of hits, bands and structural responses. Zero stops the music moving it.'),
  { ...choice('motion-safety', 'Motion Safety', 'master-controls', 'Playback', 5, 'full', [{ value: 'full', label: 'Full Motion' }, { value: 'reduced', label: 'Reduced Motion' }, { value: 'lockoff', label: 'Lock Off' }], 'Bounds or freezes movement.'), exposure: 'hidden' as const },
  toggle('reduced-flash', 'Reduced Flash & Motion', 'master-controls', 'Playback', 6, false, 'Softer light pulses, fewer spores and smaller movements.'),
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 7, true, 'Drift slowly, move with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 8, 0.45, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'cross', BRIARSTORM_PATTERNS, 'What the vines are doing.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  choice('trigger-ladder', 'Trigger Ladder', 'design', 'Pattern', 4, 'auto', BRIARSTORM_LADDER, 'The strongest response a hit may cause. Closure also needs a drop or a phrase.'),
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'establish', CAMERA_VIEWS, 'Five angles on the clearing.'),
    metadata: cinema2CameraViewMetadata({ calm: ['establish', 'overhead'], driving: ['establish', 'oblique', 'low'], tense: ['low', 'thorn', 'oblique'], peak: ['thorn', 'low', 'establish'] }),
  },
  // Design > Vines
  number('motion-scale', 'Motion Scale', 'design', 'Vines', 1, 'Size of every movement.'),
  number('attack-reach', 'Attack Reach', 'design', 'Vines', 2, 'How far a slash carries.'),
  number('vine-flex', 'Vine Flex', 'design', 'Vines', 3, 'How deeply the vines bow.'),
  number('strike-speed', 'Strike Speed', 'design', 'Vines', 4, 'Speed of a slash, in metres a second.', 0.5),
  number('thorn-tilt', 'Thorn Tilt', 'design', 'Vines', 5, 'How far the hooks rake toward the tip, in degrees.', 0.5),
  number('closure-depth', 'Closure Depth', 'design', 'Vines', 6, 'How far in the forest closes. Tips always stop short of the lens.'),
  choice('alternation', 'Group Alternation', 'design', 'Vines', 7, 'sequence', BRIARSTORM_ALTERNATION, 'Which vine groups answer single strikes.'),
  // Design > Audio Response
  number('kick-sensitivity', 'Kick Sensitivity', 'design', 'Audio Response', 1, 'How hard low hits drive the vines.'),
  number('snare-sensitivity', 'Snare Sensitivity', 'design', 'Audio Response', 2, 'How hard snares flex the hooks and throw splinters.'),
  number('treble-sensitivity', 'Treble Sensitivity', 'design', 'Audio Response', 3, 'How much high end sends sap fronts and spores.'),
  number('onset-threshold', 'Onset Threshold', 'design', 'Audio Response', 4, 'The weakest hit that moves anything.'),
  choice('quantize', 'Beat Quantization', 'design', 'Audio Response', 5, 'auto', BRIARSTORM_QUANTIZE, 'A hit just ahead of the chosen grid waits for it. Never more than 45 ms.'),
  number('attack', 'Attack Speed', 'design', 'Audio Response', 6, 'How fast a strike lands.', 0.05),
  number('release', 'Release Speed', 'design', 'Audio Response', 7, 'How fast it recoils.', 0.05),
  // Design > Clearing
  number('environment-response', 'Environment Response', 'design', 'Clearing', 1, 'Light spilled on the floor and trees, spore bursts and foliage recoil.'),
  number('fog', 'Fog Density', 'design', 'Clearing', 2, 'Haze between you and the far trees.'),
  number('backlight', 'Backlight', 'design', 'Clearing', 3, 'The magenta rim, the light behind the vines and the glow in the sky.'),
  number('motes', 'Drifting Spores', 'design', 'Clearing', 4, 'Spores hanging in the air.'),
  // Effects
  number('sap-intensity', 'Sap Intensity', 'effects', 'Light', 1, 'Light from the violet sap.', 0.1),
  number('splinter-count', 'Splinter Count', 'effects', 'Light', 2, 'Bark splinters thrown by hard strikes, from a pool of 64.', 1),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.55, 0, 1.5, 'HDR bloom around bright light.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Optical', 2, 0.6, 0, 1, 'Contrast and vignette grade.'),
  number('camera-impact', 'Camera Impact', 'effects', 'Camera', 1, 'A short jolt on kicks.'),
  // Palette
  ...PALETTE_LABELS.map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: BRIARSTORM_PALETTE[name] })),
]

const moduleKeys = [
  'auto-performance', 'bpm-sync', 'motion-safety', 'reduced-flash', 'camera-motion', 'camera-motion-intensity', 'pattern', 'pattern-change', 'trigger', 'trigger-ladder', 'quantize', 'alternation',
  ...Object.keys(BRIARSTORM_NUMBERS),
  ...PALETTE_LABELS.map(([name]) => `${name}-color`),
]
const signalKeys = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_BRIARSTORM_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`briarstorm-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`briarstorm-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_BRIARSTORM_CAMERA_ID), property })
/** The shared camera runtime owns permission, safety and smoothing. Offsets are small and relative, so they read from every view. */
const cameraRules: readonly Cinema2ChoreographyRuleManifest[] = [
  {
    id: ruleId('camera-build'), priority: 40, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', clamp: [0, 1], smoothingMs: 400 },
    conditions: [{ kind: 'not-silent' }],
    actions: [{ id: actionId('camera-approach'), target: cameraTarget('transform.position'), operation: 'add', value: [0, -0.2, -1.4] }],
  },
  {
    id: ruleId('camera-kick'), priority: 60, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-impact'),
    source: { signal: 'kick', capability: 'music.rhythm-events' }, conditions: [{ kind: 'once-per-event' }, { kind: 'not-silent' }],
    actions: [{ id: actionId('camera-jolt'), target: cameraTarget('transform.position'), operation: 'envelope', composition: 'add', value: [0, -0.12, 0], envelope: { attack: 0.02, hold: 0.02, release: 0.16, unit: 'seconds' }, retrigger: 'restart' }],
  },
  {
    id: ruleId('camera-drop'), priority: 110, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'drop', capability: 'music.drop' }, conditions: [{ kind: 'once-per-event' }],
    actions: [{ id: actionId('camera-lens'), target: cameraTarget('fovDegrees'), operation: 'envelope', composition: 'add', value: 4, envelope: { attack: 0.14, hold: 0.2, release: 1.4, unit: 'seconds' }, retrigger: 'restart' }],
  },
]
const rules: readonly Cinema2ChoreographyRuleManifest[] = [
  continuous('sub', 'audio.bands.sub', 'audio.bands', 140),
  continuous('bass', 'audio.bands.bass', 'audio.bands', 110),
  continuous('mid', 'audio.bands.mid', 'audio.bands', 90),
  continuous('high', 'audio.bands.high', 'audio.bands', 90),
  continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180),
  continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
  continuous('build', 'director.build', 'visual-director.significance', 200),
  event('kick', 'kick', 'music.rhythm-events', 0.01, 0.03, 0.14),
  event('snare', 'snare', 'music.rhythm-events', 0.01, 0.03, 0.12),
  event('downbeat', 'downbeat', 'music.downbeat', 0.02, 0.04, 0.3),
  event('bar', 'bar', 'music.bar', 0.04, 0, 0.6),
  event('phrase', 'phrase', 'music.phrase', 0.05, 0.1, 0.6),
  event('drop', 'drop', 'music.drop', 0.02, 0.1, 1.2),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
  ...cameraRules,
]

/** A held view that swings a little round its subject and creeps toward it. */
const held = (view: BriarstormView) => {
  const { position, target, fovDegrees } = BRIARSTORM_VIEWS[view]
  const at = (turn: number, closer: number) => {
    const x = position[0] - target[0], z = position[2] - target[2], c = Math.cos(turn), s = Math.sin(turn), k = 1 - closer
    return { position: [target[0] + (x * c + z * s) * k, position[1] + (target[1] - position[1]) * closer, target[2] + (z * c - x * s) * k] as const, target, fovDegrees }
  }
  return { kind: 'path' as const, durationSeconds: 34, loop: true, points: [at(0, 0), at(0.06, 0.025), at(0, 0.045), at(-0.06, 0.025), at(0, 0)] }
}
const front = BRIARSTORM_VIEWS.establish

const camera: Cinema2CameraManifest = {
  id: CINEMA2_BRIARSTORM_CAMERA_ID, label: front.label, projection: 'perspective', fovDegrees: front.fovDegrees, minAspect: 16 / 9, near: 0.3, far: 260,
  transform: { position: front.position }, target: front.target, rig: { kind: 'static' },
  rigVariants: Object.fromEntries(BRIARSTORM_VIEW_KEYS.map(view => [view, held(view)])),
  smoothingMs: 260,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 145, weave: 0.2 }, fovRateLimitDegreesPerSecond: 12 } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), motionSafety: ref('motion-safety'), tempoSync: ref('bpm-sync') },
  safety: { minPosition: BRIARSTORM_CAMERA_BOUNDS.min, maxPosition: BRIARSTORM_CAMERA_BOUNDS.max, maxTargetOffset: [1, 1, 1], minFovDegrees: BRIARSTORM_FOV_RANGE.min, maxFovDegrees: BRIARSTORM_FOV_RANGE.max },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`briarstorm-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`briarstorm-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`briarstorm-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, from: string, fromSlot: string, effect: Cinema2EffectId, output: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(from))], effect: cinema2Ref(effect),
  inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(from)), output: slot(fromSlot) }, attachment: 'color' as const }],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_BRIARSTORM_PRESET_ID, revision: 1,
  metadata: {
    name: 'BRIARSTORM', author: 'STAGELESS. Bark and forest floor textures from Poly Haven (CC0).', category: 'Environment',
    description: 'Immense thorned vines slash across a violet-misted clearing: they cross on the kick, throw splinters on the snare and close the forest over on the drop. Seven patterns and five camera views.',
    tags: ['3d', 'vines', 'forest', 'dubstep', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native 3D forest clearing and thorned vines.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_BRIARSTORM_PARAMETERS,
  modules: [{
    id: CINEMA2_BRIARSTORM_MODULE_ID, typeId: CINEMA2_BRIARSTORM_MODULE_TYPE_ID, version: CINEMA2_BRIARSTORM_MODULE_VERSION, enabled: true,
    config: {},
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_BRIARSTORM_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'BRIARSTORM clearing', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_BRIARSTORM_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: [0.025, 0.022, 0.045, 1], exposure: 1 },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1, knee: 0.35, intensity: 0.55, spread: 0.55, levels: 5, clampMax: 8 }, parameterBindings: { intensity: ref('bloom') } },
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 0.6, exposure: 1, contrast: 1.14, saturation: 1.06, vignette: 0.3, grain: 0, aberration: 0 }, parameterBindings: { mix: ref('finish') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 2, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: BRIARSTORM_MUSICAL_AUTHORING,
  render: {
    targets: [viewport('scene', true), viewport('bloom'), viewport('finish')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      fullscreen('bloom', 'scene', 'scene-color', BLOOM, true),
      fullscreen('finish', 'bloom', 'bloom-output', FINISH, true),
      fullscreen('edges', 'finish', 'finish-output', EDGES, false),
    ],
    outputPass: cinema2Ref(pass('edges')),
  },
  output: { renderPass: cinema2Ref(pass('edges')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_BRIARSTORM_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, and zero stays zero. */
export const CINEMA2_BRIARSTORM_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'briarstorm-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'reach-peak', target: drive('attack-reach'), source: 'mood.peak', operation: 'multiply', value: 1.15 },
    { id: 'tilt-tension', target: drive('thorn-tilt'), source: 'mood.tension', operation: 'multiply', value: 1.3 },
    { id: 'sap-peak', target: drive('sap-intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
    { id: 'response-energy', target: drive('environment-response'), source: 'mood.energy', operation: 'multiply', value: 1.3 },
    { id: 'fog-calm', target: drive('fog'), source: 'mood.calm', operation: 'multiply', value: 1.4 },
    { id: 'flex-tension', target: drive('vine-flex'), source: 'mood.tension', operation: 'multiply', value: 1.2 },
    { id: 'speed-drive', target: drive('strike-speed'), source: 'mood.drive', operation: 'multiply', value: 1.25 },
    { id: 'motion-momentum', target: drive('motion-scale'), source: 'mood.momentum', operation: 'multiply', value: 1.2 },
    { id: 'motes-momentum', target: drive('motes'), source: 'mood.momentum', operation: 'multiply', value: 1.5 },
    { id: 'splinter-peak', target: drive('splinter-count'), source: 'mood.peak', operation: 'multiply', value: 1.5 },
    { id: 'backlight-tension', target: drive('backlight'), source: 'mood.tension', operation: 'multiply', value: 1.3 },
    { id: 'intensity-silence', target: drive('intensity'), source: 'mood.silence', operation: 'add', value: -0.2 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
  ],
})
