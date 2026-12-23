import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2MediaSlotId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CARDSTORM_MODULE_VERSION } from '../modules/Cinema2CardstormNativeModule'
import {
  CARDSTORM_CAMERA_BOUNDS, CARDSTORM_FOV_RANGE, CARDSTORM_HERO_FOV, CARDSTORM_PALETTE, CARDSTORM_PATTERNS, CARDSTORM_VIEWS,
  CINEMA2_CARDSTORM_MODULE_TYPE_ID, CS_MAX_CARDS, CS_MIN_CARDS, type CardstormView,
} from '../modules/cardstorm/CardstormDomain'
import { CARDSTORM_MUSICAL_AUTHORING } from '../modules/cardstorm/CardstormMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_CARDSTORM_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.cardstorm')
export const CINEMA2_CARDSTORM_MODULE_ID = cinema2StableId<Cinema2ModuleId>('cardstorm-world')
export const CINEMA2_CARDSTORM_CAMERA_ID = cinema2StableId<Cinema2CameraId>('cardstorm-camera')
export const CINEMA2_CARDSTORM_MEDIA_SLOT = cinema2StableId<Cinema2MediaSlotId>('cardstorm-suit-art')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`cardstorm-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('cardstorm-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('cardstorm-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('cardstorm-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('cardstorm-bloom')
const EDGES = cinema2StableId<Cinema2EffectId>('cardstorm-anti-aliasing')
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

const CAMERA_VIEWS: readonly { value: CardstormView; label: string }[] = [
  { value: 'hero', label: 'Hero Front' }, { value: 'alternate', label: 'Alternate Right' }, { value: 'low', label: 'Low Left' },
  { value: 'high', label: 'High Right' }, { value: 'close', label: 'Inside the Storm' },
]
const PALETTE_LABELS = [
  ['background', 'Background', 'Void'], ['face', 'Card Face', 'Void'], ['cyan', 'Neon Cyan', 'Neon'], ['violet', 'Neon Violet', 'Neon'],
  ['pink', 'Neon Pink', 'Neon'], ['mint', 'Neon Mint', 'Neon'], ['amber', 'Neon Amber', 'Neon'], ['blue', 'Neon Blue', 'Neon'], ['highlight', 'Foil Highlight', 'Neon'],
] as const

export const CINEMA2_CARDSTORM_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  // Master Controls
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose the pattern cadence and drive the show.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Lock card travel and pattern timing to the shared beat clock. Off counts at a fixed tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 0.9, 0, 1, 'Brightness of the whole deck: faces, neon edges and foil.'),
  slider('motion', 'Motion Amount', 'master-controls', 'Playback', 4, 0.65, 0, 1, 'How far the cards travel within each pattern. Zero holds the composition.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 5, 0.8, 0, 1, 'Strength of band, rhythm and structural responses.'),
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 6, true, 'Allow the camera to drift, sway with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 7, 0.45, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'void-drift', CARDSTORM_PATTERNS, 'How the deck moves.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'hero', CAMERA_VIEWS, 'Five authored views of the storm.'),
    metadata: cinema2CameraViewMetadata({ calm: ['hero', 'alternate'], driving: ['alternate', 'low', 'hero'], tense: ['low', 'high', 'close'], peak: ['close', 'high', 'low'] }),
  },
  // Design > Deck
  { ...base('card-count', 'Card Count', 'design', 'Deck', 1, 'How many cards are in the storm. The large foreground cards stay longest.'), type: 'integer', defaultValue: CS_MAX_CARDS, min: CS_MIN_CARDS, max: CS_MAX_CARDS, step: 1 },
  slider('card-size', 'Card Size', 'design', 'Deck', 2, 1, 0.6, 1.3, 'Size of every card.'),
  slider('suit-size', 'Suit Size', 'design', 'Deck', 3, 1, 0.6, 1.5, 'Size of the suit pips, including your own SVG.'),
  slider('spread', 'Storm Spread', 'design', 'Deck', 4, 1, 0.6, 1.5, 'How widely the free-flying cards are scattered.'),
  // Design > Motion
  slider('flow-speed', 'Flow Speed', 'design', 'Motion', 1, 1, 0.25, 2.5, 'Speed of each pattern. 1 is one unit of travel per beat.'),
  slider('tumble', 'Tumble', 'design', 'Motion', 2, 0.45, 0, 1, 'How much the cards turn as they float.'),
  slider('beat-punch', 'Beat Punch', 'design', 'Motion', 3, 0.6, 0, 1, 'How hard a kick shoves the deck toward the lens.'),
  // Effects
  slider('edge-glow', 'Neon Edge Glow', 'effects', 'Light', 1, 1, 0, 2, 'Brightness of the neon rims and the glow around each card.'),
  slider('holo-shift', 'Holographic Shift', 'effects', 'Light', 2, 0.5, 0, 1, 'How fast the foil spectrum travels across the suits.'),
  slider('diffraction', 'Diffraction Lines', 'effects', 'Light', 3, 0.6, 0, 1, 'Depth of the diagonal grating lines in the foil.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.3, 0, 0.8, 'HDR bloom around the neon rims and foil.'),
  slider('haze', 'Haze', 'effects', 'Optical', 2, 0.2, 0, 0.6, 'Colored fog around the cards, and depth haze that sinks far cards into the void.'),
  slider('fov', 'Field of View', 'effects', 'Camera', 3, Math.round(CARDSTORM_HERO_FOV * 10) / 10, CARDSTORM_FOV_RANGE.min, CARDSTORM_FOV_RANGE.max, 'Vertical lens angle in degrees. The default is the reference 36 mm lens.', 0.1),
  // Palette
  ...PALETTE_LABELS.map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: CARDSTORM_PALETTE[name] })),
]

const moduleKeys = [
  'auto-performance', 'bpm-sync', 'intensity', 'motion', 'reactivity', 'pattern', 'pattern-change', 'trigger', 'card-count', 'card-size', 'suit-size', 'spread',
  'flow-speed', 'tumble', 'beat-punch', 'edge-glow', 'holo-shift', 'diffraction', 'haze', ...PALETTE_LABELS.map(([name]) => `${name}-color`),
]
const signalKeys = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_CARDSTORM_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`cardstorm-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`cardstorm-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_CARDSTORM_CAMERA_ID), property })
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
const held = (view: CardstormView) => {
  const { position, target } = CARDSTORM_VIEWS[view]
  const fov = CARDSTORM_HERO_FOV
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k), target: vec3(target[0], target[1], target[2]), fovDegrees: fov })
  return { kind: 'path' as const, durationSeconds: 24, loop: true, points: [at(0), at(0.018), at(0)] }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_CARDSTORM_CAMERA_ID, label: 'Hero Front', projection: 'perspective', fovDegrees: CARDSTORM_HERO_FOV, minAspect: 16 / 9, near: 0.5, far: 220,
  transform: { position: vec3(...CARDSTORM_VIEWS.hero.position) }, target: vec3(...CARDSTORM_VIEWS.hero.target), rig: { kind: 'static' },
  rigVariants: { hero: held('hero'), alternate: held('alternate'), low: held('low'), high: held('high'), close: held('close') },
  smoothingMs: 240,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.08, bob: 0.04, roll: 0.3, fov: 0.35, punch: 1 } } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), tempoSync: ref('bpm-sync'), fovDegrees: ref('fov') },
  safety: { minPosition: vec3(...CARDSTORM_CAMERA_BOUNDS.min), maxPosition: vec3(...CARDSTORM_CAMERA_BOUNDS.max), maxTargetOffset: vec3(1, 1, 1), minFovDegrees: CARDSTORM_FOV_RANGE.min - 2, maxFovDegrees: CARDSTORM_FOV_RANGE.max + 3 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`cardstorm-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`cardstorm-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`cardstorm-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, from: string, fromSlot: string, effect: Cinema2EffectId, output: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(from))], effect: cinema2Ref(effect),
  inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(from)), output: slot(fromSlot) }, attachment: 'color' as const }],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_CARDSTORM_PRESET_ID, revision: 1,
  metadata: {
    name: 'CARDSTORM', author: 'STAGELESS', category: 'Abstract',
    description: 'A holographic deck adrift in the void: forty-five obsidian playing cards with neon rims and angle-shifting foil suits. Choose your own SVG to become the suit on every card. Eight patterns, five camera views and nine colors.',
    tags: ['3d', 'cards', 'holographic', 'neon', 'user-media', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native instanced 3D deck.' })),
    ...(['render.hdr', 'media.svg', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport, media and finishing services.' })),
  ],
  parameters: CINEMA2_CARDSTORM_PARAMETERS,
  mediaSlots: [{ id: CINEMA2_CARDSTORM_MEDIA_SLOT, label: 'Suit Artwork', accepts: ['svg'] }],
  modules: [{
    id: CINEMA2_CARDSTORM_MODULE_ID, typeId: CINEMA2_CARDSTORM_MODULE_TYPE_ID, version: CINEMA2_CARDSTORM_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_CARDSTORM_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
    media: { suitArt: cinema2Ref(CINEMA2_CARDSTORM_MEDIA_SLOT) },
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'CARDSTORM deck', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_CARDSTORM_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: CARDSTORM_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 0.86, knee: 0.3, intensity: 0.3, spread: 0.55, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: CARDSTORM_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_CARDSTORM_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, scaled by Music Reactivity, and zero stays zero. */
export const CINEMA2_CARDSTORM_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'cardstorm-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'flow-build', target: drive('flow-speed'), source: 'mood.build', operation: 'multiply', value: 1.5 },
    { id: 'flow-drive', target: drive('flow-speed'), source: 'mood.drive', operation: 'multiply', value: 1.2 },
    { id: 'tumble-tension', target: drive('tumble'), source: 'mood.tension', operation: 'multiply', value: 1.4 },
    { id: 'punch-peak', target: drive('beat-punch'), source: 'mood.peak', operation: 'multiply', value: 1.35 },
    { id: 'spread-peak', target: drive('spread'), source: 'mood.peak', operation: 'multiply', value: 1.12 },
    { id: 'spread-calm', target: drive('spread'), source: 'mood.calm', operation: 'multiply', value: 0.92 },
    { id: 'edge-energy', target: drive('edge-glow'), source: 'mood.energy', operation: 'multiply', value: 1.35 },
    { id: 'holo-momentum', target: drive('holo-shift'), source: 'mood.momentum', operation: 'multiply', value: 1.45 },
    { id: 'haze-calm', target: drive('haze'), source: 'mood.calm', operation: 'multiply', value: 1.25 },
    { id: 'intensity-shock', target: drive('intensity'), source: 'mood.shock', operation: 'multiply', value: 1.12 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
  ],
})
