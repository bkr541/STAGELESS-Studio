import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_TYPEFAULT_MODULE_VERSION } from '../modules/Cinema2TypefaultNativeModule'
import {
  CINEMA2_TYPEFAULT_MODULE_TYPE_ID, TF_DEFAULT_TEXT, TF_FOV, TF_FOV_RANGE, TYPEFAULT_PALETTE, TYPEFAULT_PATTERNS, TYPEFAULT_VIEW_KEYS, TYPEFAULT_VIEWS,
  typefaultViewPose, type TypefaultView,
} from '../modules/typefault/TypefaultDomain'
import { TYPEFAULT_MUSICAL_AUTHORING } from '../modules/typefault/TypefaultMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_TYPEFAULT_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.typefault')
export const CINEMA2_TYPEFAULT_MODULE_ID = cinema2StableId<Cinema2ModuleId>('typefault-world')
export const CINEMA2_TYPEFAULT_CAMERA_ID = cinema2StableId<Cinema2CameraId>('typefault-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`typefault-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('typefault-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('typefault-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('typefault-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('typefault-bloom')
const EDGES = cinema2StableId<Cinema2EffectId>('typefault-anti-aliasing')
const vec3 = (x: number, y: number, z: number): Cinema2Vector3 => [x, y, z]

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

const CAMERA_VIEWS = TYPEFAULT_VIEW_KEYS.map(value => ({ value, label: TYPEFAULT_VIEWS[value].label }))
const PALETTE_LABELS = [
  ['background', 'Background', 'Fault'], ['basalt', 'Basalt Floor', 'Fault'], ['support', 'Support Stone', 'Fault'], ['fault', 'Fault Light', 'Fault'],
  ['light', 'Letter Light', 'Letters'], ['face', 'Unlit Face', 'Letters'], ['steel', 'Steel Sides', 'Letters'], ['bronze', 'Bronze Sides', 'Letters'],
  ['key', 'Key Light', 'Stage Lights'], ['rim', 'Rim Light', 'Stage Lights'],
] as const

export const CINEMA2_TYPEFAULT_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  // Source > Input
  { ...base('letters', 'Text', 'design', 'Letters', 1, 'The letters standing in the fault. Up to 12; spaces are left out.'), type: 'string', defaultValue: TF_DEFAULT_TEXT, metadata: { sourceInput: 'text' }, modulatable: false, choreographable: false },
  // Master Controls
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose the lighting pattern, the view and drive the show.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Step the lights on the shared beat clock. Off counts at a fixed tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 0.9, 0, 1, 'Brightness of the lit letters.'),
  slider('motion', 'Motion Amount', 'master-controls', 'Playback', 4, 0.6, 0, 1, 'How much the letters rock and hop. Zero keeps them perfectly still.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 5, 0.8, 0, 1, 'Strength of band, rhythm and structural responses.'),
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 6, true, 'Allow the camera to drift, sway with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 7, 0.35, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'faultline', TYPEFAULT_PATTERNS, 'Which letters light, and when.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'rupture', CAMERA_VIEWS, 'Six angles, each with its own arrangement of the letters and stones.'),
    metadata: cinema2CameraViewMetadata({ calm: ['faultline', 'overlook'], driving: ['rupture', 'impact', 'faultline'], tense: ['undercut', 'impact', 'aftershock'], peak: ['impact', 'undercut', 'rupture'] }),
  },
  // Design > Letters
  slider('letter-size', 'Letter Size', 'design', 'Letters', 2, 1, 0.7, 1.25, 'Size of the whole arrangement.'),
  slider('lean', 'Lean Amount', 'design', 'Letters', 3, 1, 0.6, 1.4, 'How far the letters tip back onto their supports.', 0.05),
  // Design > Motion
  slider('light-speed', 'Light Speed', 'design', 'Motion', 1, 1, 0.25, 4, 'Lighting steps per beat.', 0.25),
  slider('knock', 'Beat Knock', 'design', 'Motion', 2, 0.6, 0, 1, 'How hard a kick rocks a letter off its support.'),
  // Effects
  slider('illumination', 'Letter Illumination', 'effects', 'Light', 1, 1, 0, 2, 'Brightness of the lit faces.'),
  slider('spill', 'Light Spill', 'effects', 'Light', 2, 1, 0, 2, 'Light the letters throw onto the floor and supports.'),
  slider('fault', 'Fault Light', 'effects', 'Light', 3, 1, 0, 2, 'Amber light bars on the floor and on the blocks behind the stage.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.45, 0, 1, 'HDR bloom around lit letters and the fault.'),
  slider('fov', 'Field of View', 'effects', 'Camera', 2, TF_FOV, TF_FOV_RANGE.min, TF_FOV_RANGE.max, 'Vertical lens angle in degrees.', 0.1),
  // Palette
  ...PALETTE_LABELS.map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: TYPEFAULT_PALETTE[name] })),
]

const moduleKeys = [
  'letters', 'auto-performance', 'bpm-sync', 'intensity', 'motion', 'reactivity', 'pattern', 'pattern-change', 'trigger', 'letter-size', 'lean',
  'light-speed', 'knock', 'illumination', 'spill', 'fault', ...PALETTE_LABELS.map(([name]) => `${name}-color`),
]
const signalKeys = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_TYPEFAULT_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`typefault-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`typefault-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_TYPEFAULT_CAMERA_ID), property })
/** The lens tightens on a build and opens on a drop, which reads the same from every angle. Behind the Camera Motion permission. */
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
    actions: [{ id: actionId('camera-lens'), target: cameraTarget('fovDegrees'), operation: 'envelope', composition: 'add', value: 5, envelope: { attack: 0.18, hold: 0.2, release: 1.7, unit: 'seconds' }, retrigger: 'restart' }],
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
  event('drop', 'drop', 'music.drop', 0.1, 0.1, 1.2),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
  ...cameraRules,
]

/** A held view that drifts a little toward the stage and back. */
const held = (view: TypefaultView) => {
  const { position, target } = typefaultViewPose(view)
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k), target: vec3(...target), fovDegrees: TF_FOV })
  return { kind: 'path' as const, durationSeconds: 24, loop: true, points: [at(0), at(0.02), at(0)] }
}
const HOME = typefaultViewPose('rupture')

const camera: Cinema2CameraManifest = {
  id: CINEMA2_TYPEFAULT_CAMERA_ID, label: 'Rupture', projection: 'perspective', fovDegrees: TF_FOV, minAspect: 16 / 9, near: 0.5, far: 320,
  transform: { position: vec3(...HOME.position) }, target: vec3(...HOME.target), rig: { kind: 'static' },
  rigVariants: Object.fromEntries(TYPEFAULT_VIEW_KEYS.map(view => [view, held(view)])),
  smoothingMs: 120,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.08, bob: 0.04, roll: 0.3, fov: 0.35, punch: 1 } } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), tempoSync: ref('bpm-sync'), fovDegrees: ref('fov') },
  safety: { minPosition: vec3(-45, 0.6, -45), maxPosition: vec3(45, 45, 45), maxTargetOffset: vec3(1, 1, 1), minFovDegrees: TF_FOV_RANGE.min - 3, maxFovDegrees: TF_FOV_RANGE.max + 5 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`typefault-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`typefault-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`typefault-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, from: string, fromSlot: string, effect: Cinema2EffectId, output: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(from))], effect: cinema2Ref(effect),
  inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(from)), output: slot(fromSlot) }, attachment: 'color' as const }],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_TYPEFAULT_PRESET_ID, revision: 1,
  metadata: {
    name: 'TYPEFAULT', author: 'STAGELESS', category: 'Architecture',
    description: 'Your words as heavy lit letters fallen into a basalt fault, propped on blocks, columns, boulders and walls. Six camera views, each its own arrangement, with eight selective lighting patterns.',
    tags: ['3d', 'typography', 'architecture', 'lighting', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native lit 3D letters and stones.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_TYPEFAULT_PARAMETERS,
  modules: [{
    id: CINEMA2_TYPEFAULT_MODULE_ID, typeId: CINEMA2_TYPEFAULT_MODULE_TYPE_ID, version: CINEMA2_TYPEFAULT_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_TYPEFAULT_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'TYPEFAULT stage', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_TYPEFAULT_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: TYPEFAULT_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.02, knee: 0.3, intensity: 0.45, spread: 0.6, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: TYPEFAULT_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_TYPEFAULT_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, scaled by Music Reactivity, and zero stays zero. */
export const CINEMA2_TYPEFAULT_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'typefault-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'speed-drive', target: drive('light-speed'), source: 'mood.drive', operation: 'multiply', value: 1.5 },
    { id: 'speed-calm', target: drive('light-speed'), source: 'mood.calm', operation: 'multiply', value: 0.6 },
    { id: 'knock-peak', target: drive('knock'), source: 'mood.peak', operation: 'multiply', value: 1.35 },
    { id: 'motion-energy', target: drive('motion'), source: 'mood.energy', operation: 'multiply', value: 1.25 },
    { id: 'glow-energy', target: drive('illumination'), source: 'mood.energy', operation: 'multiply', value: 1.25 },
    { id: 'spill-tension', target: drive('spill'), source: 'mood.tension', operation: 'multiply', value: 1.35 },
    { id: 'fault-build', target: drive('fault'), source: 'mood.build', operation: 'multiply', value: 1.6 },
    { id: 'intensity-shock', target: drive('intensity'), source: 'mood.shock', operation: 'multiply', value: 1.12 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
  ],
})
