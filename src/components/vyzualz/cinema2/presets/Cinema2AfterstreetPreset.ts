import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AMBIENT_OCCLUSION_EFFECT_TYPE_ID } from '../effects/Cinema2AmbientOcclusionEffect'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_AFTERSTREET_MODULE_VERSION } from '../modules/Cinema2AfterstreetNativeModule'
import {
  AFTERSTREET_CAMERA_BOUNDS, AFTERSTREET_DEFAULT_TEXT, AFTERSTREET_HERO, AFTERSTREET_PALETTE, AFTERSTREET_PATTERNS,
  AFTERSTREET_TEXT_MAX_CHARACTERS, CINEMA2_AFTERSTREET_MODULE_TYPE_ID,
} from '../modules/afterstreet/AfterstreetDomain'
import { AFTERSTREET_MUSICAL_AUTHORING } from '../modules/afterstreet/AfterstreetMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_AFTERSTREET_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.afterstreet')
export const CINEMA2_AFTERSTREET_MODULE_ID = cinema2StableId<Cinema2ModuleId>('afterstreet-block')
export const CINEMA2_AFTERSTREET_CAMERA_ID = cinema2StableId<Cinema2CameraId>('afterstreet-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`afterstreet-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('afterstreet-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('afterstreet-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('afterstreet-world')
const OCCLUSION = cinema2StableId<Cinema2EffectId>('afterstreet-occlusion')
const EDGES = cinema2StableId<Cinema2EffectId>('afterstreet-edges')
const BLOOM = cinema2StableId<Cinema2EffectId>('afterstreet-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('afterstreet-finish')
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

export const CINEMA2_AFTERSTREET_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose pattern cadence and drive the block.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 0.75, 0, 1, 'Brightness of the windows, floodlights, neon and practical lights.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, true, 'Lock propagation and pattern timing to the shared beat clock.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 0.65, 0, 1, 'Strength of band, rhythm and structural responses.'),
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 5, 0.65, 0, 1, 'Each pattern\'s camera track and drift. Zero holds the reference composition.'),
  toggle('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 7, false, 'Allow the shared camera rig to accent kicks.'),
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'street-pulse', AFTERSTREET_PATTERNS, 'How hits and musical structure move across the buildings, the painted wall and the street.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  choice('camera-mode', 'Camera View', 'design', 'Camera', 1, 'hero', [{ value: 'hero', label: 'Street Level' }, { value: 'approach', label: 'Street Approach' }, { value: 'tracking', label: 'Lateral Track' }, { value: 'reveal', label: 'Upward Reveal' }, { value: 'tag', label: 'Tag Close' }], 'The whole wall, a walk up the alley, a sideways track, a rise from the pavement to the sky, or a close view of the paint.'),
  slider('wave-speed', 'Wave Speed', 'design', 'Propagation', 1, 1, 0.25, 2, 'How fast a hit travels down the street.'),
  slider('window-light', 'Window Lighting', 'design', 'Buildings', 1, 1, 0, 1, 'Musical light in the apartment windows.'),
  slider('warm-windows', 'Warm Windows', 'design', 'Buildings', 2, 0.55, 0, 1, 'The steady warm glow of the lit apartments.'),
  slider('floods', 'Floodlights', 'design', 'Wall', 1, 1, 0, 1, 'The gooseneck lamps over the painted wall.'),
  slider('neon', 'Neon Accents', 'design', 'Street', 1, 1, 0, 1, 'Ledge strips, road edges and the colored street light.'),
  slider('text-size', 'Text Size', 'design', 'Graffiti', 2, 1, 0.5, 1.15, 'Size of the piece painted from your words.'),
  slider('text-glow', 'Text Glow', 'design', 'Graffiti', 3, 0.8, 0, 1, 'How brightly the paint glows with the music.'),
  { ...choice('line-mode', 'Line Mode', 'design', 'Graffiti', 4, 'one', [{ value: 'one', label: 'One Line' }, { value: 'two', label: 'Two Lines' }], 'Use one or two typed lines.'), metadata: { sourceInput: 'line-count' } },
  { ...base('line-1', 'Line 1', 'design', 'Graffiti', 5, `Painted across the end wall: letters, numbers and punctuation, up to ${AFTERSTREET_TEXT_MAX_CHARACTERS} characters. Clear it to leave the wall bare.`), type: 'string', defaultValue: AFTERSTREET_DEFAULT_TEXT, metadata: { sourceInput: 'line' }, modulatable: false, choreographable: false, automatable: false },
  { ...base('line-2', 'Line 2', 'design', 'Graffiti', 6, `Second line of graffiti lettering, up to ${AFTERSTREET_TEXT_MAX_CHARACTERS} characters.`), type: 'string', defaultValue: '', metadata: { sourceInput: 'line' }, modulatable: false, choreographable: false, automatable: false, visibleWhen: [{ kind: 'parameter-equals', parameterId: id('line-mode'), value: 'two' }] },
  slider('reflection', 'Wet Ground', 'effects', 'Optical', 0, 0.65, 0, 1, 'How wet the pavement is: the strength of its reflections.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.24, 0, 0.65, 'HDR bloom around the lamps, neon and glowing paint.'),
  slider('haze', 'Haze', 'effects', 'Optical', 2, 0.2, 0, 1, 'Night haze over the far blocks.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Optical', 3, 0.35, 0, 1, 'Filmic tone and vignette.'),
  ...([['blue', 'Blue Light'], ['pink', 'Pink Light'], ['warm', 'Warm Window'], ['paint', 'Tag Paint'], ['sky', 'Night Sky']] as const).map(([name, label], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', 'Afterstreet', i + 1, `${label} of the block.`), type: 'color', defaultValue: AFTERSTREET_PALETTE[name] })),
]

const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'camera-movement', 'camera-mode', 'pattern', 'pattern-change', 'trigger', 'wave-speed', 'window-light', 'warm-windows', 'floods', 'neon', 'text-size', 'text-glow', 'line-mode', 'line-1', 'line-2', 'haze', 'reflection', 'blue-color', 'pink-color', 'warm-color', 'paint-color', 'sky-color']
const signalKeys = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_AFTERSTREET_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`afterstreet-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`afterstreet-${name}`)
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
]

const hero = AFTERSTREET_HERO
const path = (durationSeconds: number, points: readonly (readonly [Cinema2Vector3, Cinema2Vector3])[]) =>
  ({ kind: 'path' as const, durationSeconds, loop: true, points: points.map(([position, target]) => ({ position, target })) })

const camera: Cinema2CameraManifest = {
  id: CINEMA2_AFTERSTREET_CAMERA_ID, label: 'Street Level', projection: 'perspective', fovDegrees: hero.fov, minAspect: 16 / 9, near: 0.15, far: 200,
  transform: { position: vec3(...hero.position) }, target: vec3(...hero.target), rig: { kind: 'static' },
  rigVariants: {
    hero: { kind: 'static' },
    approach: path(36, [[vec3(0, 1.9, 21), vec3(0, 3.5, 0)], [vec3(0.4, 2.1, 15.5), vec3(0, 3.35, 0)], [vec3(0, 2.3, 10), vec3(0, 3.25, 0)], [vec3(-0.4, 2.1, 15.5), vec3(0, 3.35, 0)], [vec3(0, 1.9, 21), vec3(0, 3.5, 0)]]),
    tracking: path(30, [[vec3(-3.4, 2.2, 11.6), vec3(-1, 3.3, 0)], [vec3(0, 2.5, 12.2), vec3(0, 3.4, 0)], [vec3(3.4, 2.2, 11.6), vec3(1, 3.3, 0)], [vec3(0, 2.5, 12.2), vec3(0, 3.4, 0)], [vec3(-3.4, 2.2, 11.6), vec3(-1, 3.3, 0)]]),
    reveal: path(28, [[vec3(1.4, 1.1, 8.6), vec3(0, 2.2, 0)], [vec3(0.6, 2.2, 11.5), vec3(0, 3.8, 0)], [vec3(0, 3.4, 15), vec3(0, 6, -1)], [vec3(0.6, 2.2, 11.5), vec3(0, 3.8, 0)], [vec3(1.4, 1.1, 8.6), vec3(0, 2.2, 0)]]),
    tag: path(20, [[vec3(-1.6, 2, 9.4), vec3(-0.7, 3.2, 0)], [vec3(1.6, 2.4, 9.2), vec3(0.7, 3.3, 0)], [vec3(-1.6, 2, 9.4), vec3(-0.7, 3.2, 0)]]),
  },
  smoothingMs: 220,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.08, bob: 0.02, roll: 0.1, fov: 0.5, punch: 1 } } }),
  controls: { rigMode: ref('camera-mode'), motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
  safety: { minPosition: vec3(...AFTERSTREET_CAMERA_BOUNDS.min), maxPosition: vec3(...AFTERSTREET_CAMERA_BOUNDS.max), maxTargetOffset: vec3(0.8, 0.8, 1), minFovDegrees: 40, maxFovDegrees: 56 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`afterstreet-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`afterstreet-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`afterstreet-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, after: string, afterSlot: string, effect: Cinema2EffectId, produces: boolean, depth = false) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(after))], effect: cinema2Ref(effect),
  inputs: [
    { id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(after)), output: slot(afterSlot) }, attachment: 'color' as const },
    ...(depth ? [{ id: slot(`${name}-depth`), source: { pass: cinema2Ref(pass('scene')), output: slot('scene-depth') }, attachment: 'depth' as const }] : []),
  ],
  ...(produces ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_AFTERSTREET_PRESET_ID, revision: 1,
  metadata: { name: 'Afterstreet', author: 'STAGELESS', category: 'Environment', description: 'A night alley closed by a brick wall with your words sprayed across it, lit by floodlights, while the windows either side pass every hit down the street.', tags: ['3d', 'urban', 'graffiti', 'environment', 'typography', 'selective-lighting', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native alley geometry, painted wall and lighting.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_AFTERSTREET_PARAMETERS,
  modules: [{
    id: CINEMA2_AFTERSTREET_MODULE_ID, typeId: CINEMA2_AFTERSTREET_MODULE_TYPE_ID, version: CINEMA2_AFTERSTREET_MODULE_VERSION, enabled: true, config: {},
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_AFTERSTREET_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'Night block', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_AFTERSTREET_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: AFTERSTREET_PALETTE.sky, exposure: 1, controls: { backgroundColor: ref('sky-color') } },
  effects: [
    { id: OCCLUSION, typeId: CINEMA2_AMBIENT_OCCLUSION_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, radius: 0.8, intensity: 1.3, power: 1.3, emissiveProtect: 0.9 } },
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, threshold: 1, knee: 0.35, intensity: 0.3, spread: 0.55, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 2, scope: 'output', parameters: { mix: 0.5, toneMap: 2, exposure: 1, temperature: -0.01, vignette: 0.3, grain: 0.03, aberration: 0, contrast: 1.1, saturation: 1.04 }, parameterBindings: { mix: ref('finish') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 3, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: AFTERSTREET_MUSICAL_AUTHORING,
  render: {
    targets: [viewport('scene', true), viewport('occlusion'), viewport('bloom'), viewport('finish')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      fullscreen('occlusion', 'scene', 'scene-color', OCCLUSION, true, true),
      fullscreen('bloom', 'occlusion', 'occlusion-output', BLOOM, true),
      fullscreen('finish', 'bloom', 'bloom-output', FINISH, true),
      fullscreen('edges', 'finish', 'finish-output', EDGES, false),
    ],
    outputPass: cinema2Ref(pass('edges')),
  },
  output: { renderPass: cinema2Ref(pass('edges')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_AFTERSTREET_MODULE_ID, name)
export const CINEMA2_AFTERSTREET_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'afterstreet-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'wave-momentum', target: drive('wave-speed'), source: 'mood.momentum', operation: 'multiply', value: 1.35 },
    { id: 'windows-calm', target: drive('window-light'), source: 'mood.calm', operation: 'multiply', value: 0.65 },
    { id: 'floods-calm', target: drive('floods'), source: 'mood.calm', operation: 'multiply', value: 0.65 },
    { id: 'warm-settle', target: drive('warm-windows'), source: 'mood.calm', operation: 'multiply', value: 1.2 },
    { id: 'neon-peak', target: drive('neon'), source: 'mood.peak', operation: 'multiply', value: 1.2 },
    { id: 'neon-calm', target: drive('neon'), source: 'mood.calm', operation: 'multiply', value: 0.7 },
    { id: 'glow-peak', target: drive('text-glow'), source: 'mood.peak', operation: 'multiply', value: 1.2 },
    { id: 'haze-shock', target: drive('haze'), source: 'mood.shock', operation: 'multiply', value: 1.25 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ],
})
