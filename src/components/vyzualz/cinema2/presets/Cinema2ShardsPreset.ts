import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_SHARDS_MODULE_VERSION } from '../modules/Cinema2ShardsNativeModule'
import {
  CINEMA2_SHARDS_MEDIA_SLOT, CINEMA2_SHARDS_MODULE_TYPE_ID, SH_FOV, SH_FOV_RANGE, SHARDS_ASSET_ID, SHARDS_GLASS_MODES, SHARDS_MEDIA_FILLS, SHARDS_PALETTE,
  SHARDS_PATTERNS, SHARDS_VIEW_KEYS, SHARDS_VIEWS, type ShardsView,
} from '../modules/shards/ShardsDomain'
import { SHARDS_MUSICAL_AUTHORING } from '../modules/shards/ShardsMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_SHARDS_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.shards')
export const CINEMA2_SHARDS_MODULE_ID = cinema2StableId<Cinema2ModuleId>('shards-window-module')
export const CINEMA2_SHARDS_CAMERA_ID = cinema2StableId<Cinema2CameraId>('shards-camera')

const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`shards-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('shards-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('shards-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('shards-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('shards-bloom')
const EDGES = cinema2StableId<Cinema2EffectId>('shards-anti-aliasing')

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
})
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string, step = 0.01): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step, modulatable: true, choreographable: true })
const count = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'integer', defaultValue, min, max, step: 1 })
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue })
const choice = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: string, options: readonly { value: string; label: string }[], description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, parent, group, order, description), type: 'enum', defaultValue, options })

const CAMERA_VIEWS = SHARDS_VIEW_KEYS.map(value => ({ value, label: SHARDS_VIEWS[value].label }))
const PALETTE_LABELS = [
  ['background', 'Background', 'Room'], ['glow', 'City Lights', 'Room'], ['tint', 'Glass Tint', 'Glass'],
  ['crack', 'Crack Light', 'Glass'], ['edge', 'Shard Edges', 'Glass'], ['accent', 'Accent', 'Room'],
] as const

export const CINEMA2_SHARDS_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  // Master Controls
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose the formation, the view and drive the show.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Time the break, float and reassembly on the shared beat clock. Off counts at a fixed tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 0.9, 0, 1, 'Brightness of the picture in the glass.'),
  slider('motion', 'Motion Amount', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'How fast and hard the loose shards move. Zero holds each formation still.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 5, 0.8, 0, 1, 'Strength of hits, bands and structural responses.'),
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 6, true, 'Allow the camera to drift, sway with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 7, 0.35, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'burst', SHARDS_PATTERNS, 'The formation the loose shards float in.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'front', CAMERA_VIEWS, 'Six views, from square on to a full orbit.'),
    metadata: cinema2CameraViewMetadata({ calm: ['front', 'quarter'], driving: ['quarter', 'low', 'orbit'], tense: ['inside', 'side', 'low'], peak: ['orbit', 'inside', 'quarter'] }),
  },
  // Design > Glass
  choice('glass', 'Glass', 'design', 'Glass', 1, 'music', SHARDS_GLASS_MODES, 'Let the music break the window, or hold it whole or shattered to set up a look.'),
  slider('glass-blur', 'Glass Blur', 'design', 'Glass', 2, 0.4, 0, 1, 'How soft the media looks through the whole pane.'),
  slider('crack-speed', 'Crack Speed', 'design', 'Glass', 3, 1, 0.25, 3, 'How quickly hits and builds wear the glass toward breaking. A drop always breaks it.', 0.05),
  count('float-bars', 'Float Length (Bars)', 'design', 'Glass', 4, 8, 2, 16, 'Longest the shards float before closing. A phrase or section change can close them sooner.'),
  count('reassembly-beats', 'Reassembly (Beats)', 'design', 'Glass', 5, 4, 1, 16, 'Beats the shards take to close back into one pane.'),
  // Design > Shard Media
  { ...base('shard-media', 'Window Media', 'design', 'Shard Media', 0, 'Choose the picture or video behind the glass in the Source tab. A selected media pool adds pictures to the mini screens.'), type: 'media', defaultValue: null, mediaSlot: cinema2Ref(CINEMA2_SHARDS_MEDIA_SLOT) },
  choice('media-fill', 'Media Fill', 'design', 'Shard Media', 1, 'both', SHARDS_MEDIA_FILLS, 'Puzzle pieces of one picture, mini screens with their own, one then the other, or glitching between them.'),
  { ...slider('glitch-rate', 'Glitch Rate', 'design', 'Shard Media', 2, 1, 0.5, 4, 'Swaps per two beats while Glitch Swap is chosen.', 0.5), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('media-fill'), value: 'glitch' }] },
  slider('media-brightness', 'Media Brightness', 'design', 'Shard Media', 3, 1, 0, 2, 'Exposure of the chosen media.'),
  // Design > Motion
  slider('spread', 'Spread', 'design', 'Motion', 1, 1, 0.6, 1.4, 'How wide the formations open.'),
  slider('spin-speed', 'Spin Speed', 'design', 'Motion', 2, 1, 0, 3, 'How fast the formations turn and travel.', 0.05),
  slider('punch', 'Beat Punch', 'design', 'Motion', 3, 0.6, 0, 1, 'How hard a kick jolts the loose shards outward.'),
  // Effects
  slider('edge-glow', 'Edge Glow', 'effects', 'Light', 1, 1, 0, 2, 'Light along the edges of the shards.'),
  slider('reflections', 'Reflections', 'effects', 'Light', 2, 0.5, 0, 1, 'Sheen across the face of the glass.'),
  slider('backdrop', 'Backdrop After Break', 'effects', 'Light', 3, 0.14, 0, 1, 'How much of the media stays behind the window once it is gone.'),
  slider('glitch-strength', 'Glitch Strength', 'effects', 'Optical', 1, 0.7, 0, 1, 'Tearing and color split when a shard swaps its picture.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 2, 0.3, 0, 1, 'HDR bloom around cracks and edges.'),
  slider('fov', 'Field of View', 'effects', 'Camera', 1, SH_FOV, SH_FOV_RANGE.min, SH_FOV_RANGE.max, 'Vertical lens angle in degrees.', 0.1),
  // Palette
  ...PALETTE_LABELS.map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: SHARDS_PALETTE[name] })),
]

const moduleKeys = [
  'auto-performance', 'bpm-sync', 'intensity', 'motion', 'reactivity', 'pattern', 'pattern-change', 'trigger', 'glass', 'glass-blur', 'crack-speed', 'float-bars',
  'reassembly-beats', 'media-fill', 'glitch-rate', 'media-brightness', 'spread', 'spin-speed', 'punch', 'edge-glow', 'reflections', 'backdrop', 'glitch-strength',
  ...PALETTE_LABELS.map(([name]) => `${name}-color`),
]
const signalKeys = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_SHARDS_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`shards-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`shards-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_SHARDS_CAMERA_ID), property })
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
    actions: [{ id: actionId('camera-lens'), target: cameraTarget('fovDegrees'), operation: 'envelope', composition: 'add', value: 7, envelope: { attack: 0.18, hold: 0.25, release: 1.8, unit: 'seconds' }, retrigger: 'restart' }],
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

const rig = (view: ShardsView) => {
  const { azimuth, elevation, radius, speed } = SHARDS_VIEWS[view]
  return { kind: 'orbit' as const, radius, azimuthDegrees: azimuth, elevationDegrees: elevation, angularVelocityDegreesPerSecond: speed }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_SHARDS_CAMERA_ID, label: 'Front Window', projection: 'perspective', fovDegrees: SH_FOV, minAspect: 16 / 9, near: 0.1, far: 120,
  transform: { position: [0, 0, SHARDS_VIEWS.front.radius] }, target: [0, 0, 0], rig: rig('front'),
  rigVariants: Object.fromEntries(SHARDS_VIEW_KEYS.map(view => [view, rig(view)])),
  smoothingMs: 220,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.08, bob: 0.05, roll: 0.35, fov: 0.35, punch: 1 } } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), tempoSync: ref('bpm-sync'), fovDegrees: ref('fov') },
  safety: { minPosition: [-20, -12, -20], maxPosition: [20, 16, 20], maxTargetOffset: [0.5, 0.5, 0.5], minFovDegrees: SH_FOV_RANGE.min - 3, maxFovDegrees: SH_FOV_RANGE.max + 7 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`shards-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`shards-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`shards-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, from: string, fromSlot: string, effect: Cinema2EffectId, output: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(from))], effect: cinema2Ref(effect),
  inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(from)), output: slot(fromSlot) }, attachment: 'color' as const }],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_SHARDS_PRESET_ID, revision: 1,
  metadata: {
    name: 'SHARDS', author: 'STAGELESS. Breaking Glass Window by cyberhirsch (CC BY 4.0).', category: 'Architecture',
    description: 'Your media behind a pane of glass that cracks to the music, shatters on the drop, floats as media-filled shards and closes again.',
    tags: ['3d', 'glass', 'fractured-media', 'media', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native 3D glass window and shards.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance', 'media.image', 'media.video', 'media.svg'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared media, musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_SHARDS_PARAMETERS,
  mediaSlots: [{ id: CINEMA2_SHARDS_MEDIA_SLOT, label: 'Window Media', accepts: ['image', 'video', 'svg'] }],
  modules: [{
    id: CINEMA2_SHARDS_MODULE_ID, typeId: CINEMA2_SHARDS_MODULE_TYPE_ID, version: CINEMA2_SHARDS_MODULE_VERSION, enabled: true,
    config: { instances: [{ asset: SHARDS_ASSET_ID }] },
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_SHARDS_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
    media: { windowMedia: cinema2Ref(CINEMA2_SHARDS_MEDIA_SLOT) },
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'SHARDS window', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_SHARDS_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: SHARDS_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.05, knee: 0.3, intensity: 0.3, spread: 0.55, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: SHARDS_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_SHARDS_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, scaled by Music Reactivity, and zero stays zero. */
export const CINEMA2_SHARDS_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'shards-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'crack-build', target: drive('crack-speed'), source: 'mood.build', operation: 'multiply', value: 1.5 },
    { id: 'crack-calm', target: drive('crack-speed'), source: 'mood.calm', operation: 'multiply', value: 0.7 },
    { id: 'spread-energy', target: drive('spread'), source: 'mood.energy', operation: 'multiply', value: 1.2 },
    { id: 'spin-drive', target: drive('spin-speed'), source: 'mood.drive', operation: 'multiply', value: 1.5 },
    { id: 'spin-calm', target: drive('spin-speed'), source: 'mood.calm', operation: 'multiply', value: 0.6 },
    { id: 'punch-peak', target: drive('punch'), source: 'mood.peak', operation: 'multiply', value: 1.35 },
    { id: 'edge-peak', target: drive('edge-glow'), source: 'mood.peak', operation: 'multiply', value: 1.4 },
    { id: 'glitch-tension', target: drive('glitch-strength'), source: 'mood.tension', operation: 'multiply', value: 1.3 },
    { id: 'reflect-momentum', target: drive('reflections'), source: 'mood.momentum', operation: 'multiply', value: 1.3 },
    { id: 'intensity-shock', target: drive('intensity'), source: 'mood.shock', operation: 'multiply', value: 1.1 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
  ],
})
