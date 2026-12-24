import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_FIVE_AM_MODULE_VERSION } from '../modules/Cinema2FiveAmNativeModule'
import {
  CINEMA2_FIVE_AM_MODULE_TYPE_ID, FIVE_AM_CAMERA_BOUNDS, FIVE_AM_DRIFT, FIVE_AM_PALETTE, FIVE_AM_PATTERNS, FIVE_AM_SCHEMES, FIVE_AM_TYPES, FIVE_AM_TYPE_LABELS, FIVE_AM_VIEWS,
} from '../modules/fiveAm/FiveAmDomain'
import { FIVE_AM_MUSICAL_AUTHORING } from '../modules/fiveAm/FiveAmMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_FIVE_AM_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.five-am')
export const CINEMA2_FIVE_AM_MODULE_ID = cinema2StableId<Cinema2ModuleId>('five-am-world')
export const CINEMA2_FIVE_AM_CAMERA_ID = cinema2StableId<Cinema2CameraId>('five-am-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`five-am-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('five-am-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('five-am-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('five-am-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('five-am-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('five-am-finish')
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

export const CINEMA2_FIVE_AM_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose pattern cadence, and hold Drop Flood through each drop.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 0.85, 0, 1, 'Brightness of every lighting element and of the light they throw into the hall.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, true, 'Lock chases and pattern timing to the shared beat clock.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'Strength of band, rhythm and structural responses.'),
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 5, 0.6, 0, 1, 'Each view\'s drift and the music\'s camera rules. Zero holds the reference composition.'),
  toggle('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 7, false, 'Allow the shared camera rig to accent kicks.'),
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'chase', FIVE_AM_PATTERNS, 'How light travels the tunnel. Kicks, snares and downbeats fire their own runs on top of every pattern except Blackout Re-Hit.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-mode', 'Camera View', 'design', 'Camera', 1, 'nave', [
      { value: 'nave', label: 'Tunnel' }, { value: 'aisle', label: 'Low Aisle' }, { value: 'truss', label: 'Truss Look-Up' },
      { value: 'cross', label: 'Cross Hall' }, { value: 'rear', label: 'Far End Reverse' }, { value: 'drift', label: 'Slow Push' },
    ], 'Five authored views inside the hall, or a slow push down the aisle.'),
    metadata: cinema2CameraViewMetadata({ calm: ['drift', 'aisle', 'cross'], driving: ['nave', 'truss', 'cross'], tense: ['aisle', 'truss', 'nave'], peak: ['nave', 'truss', 'rear'] }),
  },
  slider('visibility', 'Room Visibility', 'design', 'Lighting', 1, 0.1, 0, 0.35, 'How much of the hall shows with every lighting element off. The default is the authored ten percent.'),
  slider('spill', 'Light Spill', 'design', 'Lighting', 2, 1, 0, 2, 'How strongly the lit elements light the room around them. The drop reaches about seventy percent at 1.'),
  ...FIVE_AM_TYPES.map((type, order): Cinema2ParameterManifest => toggle(`show-${type}`, FIVE_AM_TYPE_LABELS[type], 'design', 'Lighting Elements', order + 1, true, `Show or hide the ${FIVE_AM_TYPE_LABELS[type].toLowerCase()}.`)),
  slider('haze', 'Haze', 'effects', 'Optical', 1, 0.35, 0, 1, 'Atmospheric haze: it softens the far end, takes on the colour of the lit rig and carries the blinders.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 2, 0.35, 0, 0.65, 'HDR bloom around the lit tubes, bars and panels.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Optical', 3, 0.4, 0, 1, 'Filmic tone and vignette.'),
  choice('scheme', 'Color Scheme', 'palette', 'Lighting', 1, 'tunnel', FIVE_AM_SCHEMES, 'The colors of the lighting elements. Tunnel moves through blue, violet and cyan every four bars and opens pale on a drop. Custom uses the three colors below.'),
  ...([['primary', 'Primary Tubes'], ['secondary', 'Secondary Wash'], ['accent', 'Accent Strobe']] as const).map(([name, label], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', 'Lighting', i + 2, `${label} color for the Custom scheme.`), type: 'color', defaultValue: FIVE_AM_PALETTE[name], visibleWhen: custom })),
  { ...base('background-color', 'Background', 'palette', 'Hall', 1, 'Haze and background color.'), type: 'color', defaultValue: FIVE_AM_PALETTE.background },
]

const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'camera-movement', 'camera-mode', 'pattern', 'pattern-change', 'trigger', 'visibility', 'spill', 'haze', 'scheme', 'primary-color', 'secondary-color', 'accent-color', 'background-color', ...FIVE_AM_TYPES.map(type => `show-${type}`)]
const signalKeys = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_FIVE_AM_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`five-am-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`five-am-${name}`)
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
  event('downbeat', 'downbeat', 'music.downbeat', 0.05, 0.05, 0.4),
  event('bar', 'bar', 'music.bar', 0.08, 0.06, 0.4),
  event('phrase', 'phrase', 'music.phrase', 0.15, 0.1, 0.8),
  // The drop is the one big event: it lights every type for about a second and a half.
  event('drop', 'drop', 'music.drop', 0.06, 0.55, 1.1),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
]

/** A held view that drifts a few centimetres toward its subject and back. */
const held = (view: keyof typeof FIVE_AM_VIEWS) => {
  const { position, target, fov } = FIVE_AM_VIEWS[view]
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k), target: vec3(target[0], target[1], target[2]), fovDegrees: fov })
  return { kind: 'path' as const, durationSeconds: 24, loop: true, points: [at(0), at(0.012), at(0)] }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_FIVE_AM_CAMERA_ID, label: 'Tunnel', projection: 'perspective', fovDegrees: FIVE_AM_VIEWS.nave.fov, minAspect: 16 / 9, near: 0.1, far: 160,
  transform: { position: vec3(...FIVE_AM_VIEWS.nave.position) }, target: vec3(...FIVE_AM_VIEWS.nave.target), rig: { kind: 'static' },
  rigVariants: {
    nave: held('nave'), aisle: held('aisle'), truss: held('truss'), cross: held('cross'), rear: held('rear'),
    drift: { kind: 'path', durationSeconds: 80, loop: true, points: FIVE_AM_DRIFT.map(position => ({ position: vec3(...position), target: vec3(96, position[1] + 1.4, 0), fovDegrees: 62 })) },
  },
  smoothingMs: 240,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.05, bob: 0.015, roll: 0.06, fov: 0.4, punch: 1 } } }),
  controls: { rigMode: ref('camera-mode'), motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
  safety: { minPosition: vec3(...FIVE_AM_CAMERA_BOUNDS.min), maxPosition: vec3(...FIVE_AM_CAMERA_BOUNDS.max), maxTargetOffset: vec3(1, 1, 1), minFovDegrees: 45, maxFovDegrees: 78 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`five-am-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`five-am-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`five-am-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_FIVE_AM_PRESET_ID, revision: 1,
  metadata: {
    name: '5AM', author: 'STAGELESS', category: 'Environment',
    description: 'A long steel warehouse at five in the morning, seen down its length: nearly dark but for the high windows until its 158 lighting elements wake. Column tubes, diagonals, A-frames, portal gates, overhead bars and bar clusters, hanging rings, walkway strips, window backlights, floor lines and end slits are choreographed as one show: light travels from one end of the tunnel to the other, the overhead bars leading and the side installations answering, with builds that charge the hall and drops that open the blinders. Seven patterns, five camera views and five color schemes.',
    tags: ['environment', '5am', 'warehouse', '3d'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Warehouse geometry, lighting elements and light pool.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and director signals drive the lighting patterns.' })),
  ],
  parameters: CINEMA2_FIVE_AM_PARAMETERS,
  modules: [{
    id: CINEMA2_FIVE_AM_MODULE_ID, typeId: CINEMA2_FIVE_AM_MODULE_TYPE_ID, version: CINEMA2_FIVE_AM_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_FIVE_AM_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: '5AM warehouse', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_FIVE_AM_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: FIVE_AM_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.1, knee: 0.3, intensity: 0.35, spread: 0.5, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 0.4, toneMap: 2, exposure: 1, temperature: -0.04, vignette: 0.3, grain: 0.04, aberration: 0, contrast: 1.06, saturation: 1 }, parameterBindings: { mix: ref('finish') } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: FIVE_AM_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_FIVE_AM_MODULE_ID, name)
export const CINEMA2_FIVE_AM_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'five-am-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'intensity-activity', target: drive('intensity'), source: 'mood.activity', operation: 'multiply', value: 1.15 },
    { id: 'intensity-calm', target: drive('intensity'), source: 'mood.calm', operation: 'multiply', value: 0.75 },
    { id: 'haze-shock', target: drive('haze'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ],
})
