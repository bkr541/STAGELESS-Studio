import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_WING_IT_MODULE_VERSION } from '../modules/Cinema2WingItNativeModule'
import {
  CINEMA2_WING_IT_MODULE_TYPE_ID, WI_DEFAULT_BUTTERFLIES, WI_MAX_BUTTERFLIES, WI_MIN_BUTTERFLIES, WING_IT_CAMERA_BOUNDS, WING_IT_FOV,
  WING_IT_FOV_RANGE, WING_IT_PALETTE, WING_IT_PATTERNS, WING_IT_VIEWS, type WingItView,
} from '../modules/wingIt/WingItDomain'
import { WING_IT_MUSICAL_AUTHORING } from '../modules/wingIt/WingItMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_WING_IT_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.wing-it')
export const CINEMA2_WING_IT_MODULE_ID = cinema2StableId<Cinema2ModuleId>('wing-it-world')
export const CINEMA2_WING_IT_CAMERA_ID = cinema2StableId<Cinema2CameraId>('wing-it-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`wing-it-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('wing-it-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('wing-it-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('wing-it-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('wing-it-bloom')
const EDGES = cinema2StableId<Cinema2EffectId>('wing-it-anti-aliasing')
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

const CAMERA_VIEWS: readonly { value: WingItView; label: string }[] = [
  { value: 'front', label: 'Front' }, { value: 'left', label: 'Left Quarter' }, { value: 'high', label: 'From Above' },
  { value: 'low', label: 'From Below' }, { value: 'inside', label: 'Inside the Swarm' },
]
const PALETTE_LABELS = [
  ['background', 'Night Sky', 'Sky'], ['space', 'Space (Low End)', 'Species'], ['vocals', 'Vocals', 'Species'],
  ['melodic', 'Melodic', 'Species'], ['highs', 'Highs (Percussion)', 'Species'],
] as const

export const CINEMA2_WING_IT_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  // Master Controls
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose the pattern cadence and drive the show.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Lock wing beats, flight and pattern timing to the shared beat clock. Off flies in seconds.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 0.9, 0, 1, 'Brightness of the whole swarm: bodies and wing lights.'),
  slider('motion', 'Motion Amount', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'How far each butterfly wanders from its place. Zero holds the composition.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 5, 0.8, 0, 1, 'Strength of motif, band, rhythm and structural responses.'),
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 6, true, 'Allow the camera to drift, sway with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 7, 0.45, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'free-flight', WING_IT_PATTERNS, 'How the swarm flies.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'front', CAMERA_VIEWS, 'Five authored views of the swarm.'),
    metadata: cinema2CameraViewMetadata({ calm: ['front', 'left'], driving: ['left', 'low', 'front'], tense: ['low', 'high', 'inside'], peak: ['inside', 'high', 'low'] }),
  },
  // Design > Swarm
  { ...base('butterfly-count', 'Butterfly Count', 'design', 'Swarm', 1, 'How many are always in the air. Others arrive and leave on top of this.'), type: 'integer', defaultValue: WI_DEFAULT_BUTTERFLIES, min: WI_MIN_BUTTERFLIES, max: WI_MAX_BUTTERFLIES, step: 1 },
  slider('butterfly-size', 'Butterfly Size', 'design', 'Swarm', 2, 1, 0.6, 1.5, 'Size of every butterfly.'),
  slider('formations', 'Motif Formations', 'design', 'Swarm', 3, 0.75, 0, 1, 'How tightly a species gathers into the shape its motif draws. Zero leaves them free.'),
  // Design > Motion
  slider('flow-speed', 'Flow Speed', 'design', 'Motion', 1, 1, 0.25, 2.5, 'Speed of each flight pattern.'),
  slider('wingbeat', 'Wing Beat', 'design', 'Motion', 2, 1, 0.4, 2, 'Speed of the wings. 1 is on the beat with BPM Sync.'),
  slider('beat-punch', 'Beat Punch', 'design', 'Motion', 3, 0.6, 0, 1, 'How hard a kick shoves the swarm toward the lens.'),
  // Effects
  slider('wing-glow', 'Wing Light', 'effects', 'Light', 1, 1, 0, 2, 'Brightness of the light patterns on the wings.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.35, 0, 0.8, 'HDR bloom around the wing lights.'),
  slider('haze', 'Depth Fade', 'effects', 'Optical', 2, 0.5, 0, 1, 'How far butterflies sink into the dark with distance.'),
  slider('fov', 'Field of View', 'effects', 'Camera', 3, WING_IT_FOV, WING_IT_FOV_RANGE.min, WING_IT_FOV_RANGE.max, 'Vertical lens angle in degrees.', 0.1),
  // Palette
  ...PALETTE_LABELS.map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: WING_IT_PALETTE[name] })),
]

const moduleKeys = [
  'auto-performance', 'bpm-sync', 'intensity', 'motion', 'reactivity', 'pattern', 'pattern-change', 'trigger', 'butterfly-count', 'butterfly-size', 'formations',
  'flow-speed', 'wingbeat', 'beat-punch', 'wing-glow', 'haze', ...PALETTE_LABELS.map(([name]) => `${name}-color`),
]
const signalKeys = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_WING_IT_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`wing-it-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`wing-it-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_WING_IT_CAMERA_ID), property })
/** A slow push on a build and a short push on a drop, both behind the Camera Motion permission and scaled by its intensity. */
const cameraRules: readonly Cinema2ChoreographyRuleManifest[] = [
  {
    id: ruleId('camera-build'), priority: 40, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', clamp: [0, 1], smoothingMs: 400 },
    conditions: [{ kind: 'not-silent' }],
    actions: [{ id: actionId('camera-approach'), target: cameraTarget('transform.position'), operation: 'add', value: [0, 0, -1.5] }],
  },
  {
    id: ruleId('camera-drop'), priority: 110, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'drop', capability: 'music.drop' }, conditions: [{ kind: 'once-per-event' }],
    actions: [
      { id: actionId('camera-recoil'), target: cameraTarget('transform.position'), operation: 'envelope', composition: 'add', value: [0, 0, 2.4], envelope: { attack: 0.18, hold: 0.2, release: 1.7, unit: 'seconds' }, retrigger: 'restart' },
      { id: actionId('camera-lens'), target: cameraTarget('fovDegrees'), operation: 'envelope', composition: 'add', value: 2.4, envelope: { attack: 0.18, hold: 0.2, release: 1.7, unit: 'seconds' }, retrigger: 'restart' },
    ],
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

/** A held view that drifts a little toward its subject and back. */
const held = (view: WingItView) => {
  const { position, target } = WING_IT_VIEWS[view]
  const fov = WING_IT_FOV
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k), target: vec3(target[0], target[1], target[2]), fovDegrees: fov })
  return { kind: 'path' as const, durationSeconds: 24, loop: true, points: [at(0), at(0.018), at(0)] }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_WING_IT_CAMERA_ID, label: 'Front', projection: 'perspective', fovDegrees: WING_IT_FOV, minAspect: 16 / 9, near: 0.5, far: 220,
  transform: { position: vec3(...WING_IT_VIEWS.front.position) }, target: vec3(...WING_IT_VIEWS.front.target), rig: { kind: 'static' },
  rigVariants: { front: held('front'), left: held('left'), high: held('high'), low: held('low'), inside: held('inside') },
  smoothingMs: 240,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.08, bob: 0.04, roll: 0.3, fov: 0.35, punch: 1 } } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), tempoSync: ref('bpm-sync'), fovDegrees: ref('fov') },
  safety: { minPosition: vec3(...WING_IT_CAMERA_BOUNDS.min), maxPosition: vec3(...WING_IT_CAMERA_BOUNDS.max), maxTargetOffset: vec3(1, 1, 1), minFovDegrees: WING_IT_FOV_RANGE.min - 2, maxFovDegrees: WING_IT_FOV_RANGE.max + 3 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`wing-it-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`wing-it-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`wing-it-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, from: string, fromSlot: string, effect: Cinema2EffectId, output: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(from))], effect: cinema2Ref(effect),
  inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(from)), output: slot(fromSlot) }, attachment: 'color' as const }],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_WING_IT_PRESET_ID, revision: 1,
  metadata: {
    name: 'WING IT', author: 'STAGELESS', category: 'Abstract',
    description: 'A night swarm of glowing butterflies. Four species each answer one kind of sound, and a returning motif brings back the same butterflies, colors, wing patterns and formation. Eight flight patterns, five camera views and five colors.',
    tags: ['3d', 'butterflies', 'bioluminescent', 'motif', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native instanced 3D swarm.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_WING_IT_PARAMETERS,
  modules: [{
    id: CINEMA2_WING_IT_MODULE_ID, typeId: CINEMA2_WING_IT_MODULE_TYPE_ID, version: CINEMA2_WING_IT_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_WING_IT_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'WING IT swarm', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_WING_IT_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: WING_IT_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 0.8, knee: 0.3, intensity: 0.35, spread: 0.6, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: WING_IT_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_WING_IT_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, scaled by Music Reactivity, and zero stays zero. */
export const CINEMA2_WING_IT_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'wing-it-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'flow-build', target: drive('flow-speed'), source: 'mood.build', operation: 'multiply', value: 1.5 },
    { id: 'flow-drive', target: drive('flow-speed'), source: 'mood.drive', operation: 'multiply', value: 1.2 },
    { id: 'wingbeat-tension', target: drive('wingbeat'), source: 'mood.tension', operation: 'multiply', value: 1.25 },
    { id: 'punch-peak', target: drive('beat-punch'), source: 'mood.peak', operation: 'multiply', value: 1.35 },
    { id: 'motion-calm', target: drive('motion'), source: 'mood.calm', operation: 'multiply', value: 0.85 },
    { id: 'glow-energy', target: drive('wing-glow'), source: 'mood.energy', operation: 'multiply', value: 1.35 },
    { id: 'formation-momentum', target: drive('formations'), source: 'mood.momentum', operation: 'multiply', value: 1.2 },
    { id: 'haze-calm', target: drive('haze'), source: 'mood.calm', operation: 'multiply', value: 1.2 },
    { id: 'intensity-shock', target: drive('intensity'), source: 'mood.shock', operation: 'multiply', value: 1.12 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
  ],
})
