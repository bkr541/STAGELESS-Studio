import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2MediaSlotId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AMBIENT_OCCLUSION_EFFECT_TYPE_ID } from '../effects/Cinema2AmbientOcclusionEffect'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_REFLECTIVE_FLOOR_EFFECT_TYPE_ID } from '../effects/Cinema2ReflectiveFloorEffect'
import { CINEMA2_METROPOLIS_MODULE_VERSION } from '../modules/Cinema2MetropolisNativeModule'
import {
  CINEMA2_METROPOLIS_MODULE_TYPE_ID, METROPOLIS_BUILD_LENGTHS, METROPOLIS_BUILD_MODES, METROPOLIS_CAMERA_BOUNDS, METROPOLIS_PALETTE, METROPOLIS_PATTERNS,
  METROPOLIS_PRESET_KEY, METROPOLIS_SCHEMES, METROPOLIS_SIGN_MAX, METROPOLIS_VIEWS,
} from '../modules/metropolis/MetropolisDomain'
import { METROPOLIS_MUSICAL_AUTHORING } from '../modules/metropolis/MetropolisMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_METROPOLIS_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>(METROPOLIS_PRESET_KEY)
export const CINEMA2_METROPOLIS_MODULE_ID = cinema2StableId<Cinema2ModuleId>('metropolis-city')
export const CINEMA2_METROPOLIS_CAMERA_ID = cinema2StableId<Cinema2CameraId>('metropolis-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`metropolis-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('metropolis-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('metropolis-city-node')
const LAYER = cinema2StableId<Cinema2LayerId>('metropolis-city')
const BLOOM = cinema2StableId<Cinema2EffectId>('metropolis-bloom')
const OCCLUSION = cinema2StableId<Cinema2EffectId>('metropolis-occlusion')
const FLOOR = cinema2StableId<Cinema2EffectId>('metropolis-floor')
const EDGES = cinema2StableId<Cinema2EffectId>('metropolis-anti-aliasing')
export const CINEMA2_METROPOLIS_MEDIA_SLOT = cinema2StableId<Cinema2MediaSlotId>('metropolis-screen-media')
const FINISH = cinema2StableId<Cinema2EffectId>('metropolis-finish')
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

const text = (name: string, label: string, order: number, description: string): Cinema2ParameterManifest =>
  ({ ...base(name, label, 'design', 'Typography', order, description), type: 'string', defaultValue: '', metadata: { sourceInput: 'text' }, modulatable: false, choreographable: false })

export const CINEMA2_METROPOLIS_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose pattern cadence, and switch to Overload through each drop.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 0.85, 0, 1, 'Brightness of the whole city.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, true, 'Lock construction and pattern timing to the shared beat clock.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'Strength of band, rhythm and structural responses.'),
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 5, 0.6, 0, 1, 'Each view\'s drift and the music\'s camera moves. The city\'s orbit has its own control.'),
  toggle('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 7, false, 'Allow the shared camera rig to accent kicks.'),
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'skyline', METROPOLIS_PATTERNS, 'How light moves through the LED strips and screens.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-mode', 'Camera View', 'design', 'Camera', 1, 'poster', [
      { value: 'poster', label: 'Poster' }, { value: 'street', label: 'Street' }, { value: 'corner', label: 'Corner' }, { value: 'skyline', label: 'Skyline' }, { value: 'vertigo', label: 'Vertigo' },
    ], 'Poster faces the city from low down; Street stands close under it; Corner looks across from the right; Skyline takes in the whole city; Vertigo looks almost straight up.'),
    metadata: cinema2CameraViewMetadata({ calm: ['skyline', 'poster'], driving: ['poster', 'corner', 'street'], tense: ['street', 'vertigo'], peak: ['vertigo', 'street', 'poster'] }),
  },
  slider('orbit', 'Orbit', 'design', 'Camera', 2, 16, 0, 30, 'How far, in degrees either side, the city slowly turns before the camera. Zero holds it still.'),
  choice('build-mode', 'Construction', 'design', 'Construction', 1, 'cycle', METROPOLIS_BUILD_MODES, 'Build and Rebuild raises the city from the ground while music plays, holds it, takes it down and starts again.'),
  { ...choice('build-length', 'Build Length', 'design', 'Construction', 2, '16', METROPOLIS_BUILD_LENGTHS, 'How long the city takes to rise. It then stands finished for as long again. A drop finishes it at once.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('build-mode'), value: 'cycle' }] },
  slider('leds', 'LED Brightness', 'design', 'Lighting', 1, 1, 0, 2, 'Brightness of the LED strips and screen frames.'),
  slider('screens', 'Screen Brightness', 'design', 'Lighting', 2, 1, 0, 2, 'Brightness of the four media screens.'),
  slider('windows', 'Windows', 'design', 'Lighting', 3, 1, 0, 2, 'How many facade windows are lit, and how brightly.'),
  slider('spotlight', 'Spotlight', 'design', 'Lighting', 4, 0.8, 0, 1, 'On a finished city and on drops, how far the rest dims around one screen at a time.'),
  { ...base('screen-media', 'Screen Media', 'design', 'Media Presentation', 1, 'Images, video or SVG from the Source tab. A media pool puts a different item on each screen.'), type: 'media', defaultValue: null, mediaSlot: cinema2Ref(CINEMA2_METROPOLIS_MEDIA_SLOT) },
  slider('media-tint', 'Media Tint', 'design', 'Media Presentation', 2, 0.6, 0, 1, 'How far your media takes on the neon color. Zero shows it as it is.'),
  text('sign-1', 'Headline', 1, `The big sign running up the tower. Up to ${METROPOLIS_SIGN_MAX} characters; leave empty for the city's name.`),
  text('sign-2', 'Street Sign', 2, 'The wide sign low on the front. Leave empty for METROPOLIS.'),
  text('sign-3', 'Spire Sign', 3, 'The narrow sign up the far spire. Leave empty for AFTER DARK.'),
  slider('haze', 'Haze', 'effects', 'Optical', 1, 0.5, 0, 1, 'Distance haze and the red glow pooling in the streets.'),
  slider('reflection', 'Wet Street', 'effects', 'Optical', 2, 0.72, 0, 1, 'How strongly the ground mirrors the city.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 3, 0.42, 0, 0.8, 'HDR bloom around the LEDs, screens and type.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Optical', 4, 0.5, 0, 1, 'Filmic tone and vignette.'),
  choice('scheme', 'Color Scheme', 'palette', 'Lighting', 1, 'ember', METROPOLIS_SCHEMES, 'Neon and typography colors. Custom uses the two colors below.'),
  ...([['neon', 'Neon'], ['type', 'Typography']] as const).map(([name, label], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', 'Lighting', i + 2, `${label} color for the Custom scheme.`), type: 'color', defaultValue: METROPOLIS_PALETTE[name], visibleWhen: custom })),
  { ...base('background-color', 'Night Sky', 'palette', 'City', 1, 'Color of the sky and distant haze.'), type: 'color', defaultValue: METROPOLIS_PALETTE.background },
]

const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'camera-movement', 'camera-mode', 'pattern', 'pattern-change', 'trigger', 'orbit', 'build-mode', 'build-length', 'leds', 'screens', 'windows', 'spotlight', 'media-tint', 'sign-1', 'sign-2', 'sign-3', 'haze', 'scheme', 'neon-color', 'type-color', 'background-color']
const signalKeys = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_METROPOLIS_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`metropolis-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`metropolis-${name}`)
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

/** A held view that drifts a little toward its subject and back. The slow orbit itself is the city turning (see the module). */
const held = (view: keyof typeof METROPOLIS_VIEWS) => {
  const { position, target, fov } = METROPOLIS_VIEWS[view]
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k * 0.3, position[2] + (target[2] - position[2]) * k), target: vec3(target[0], target[1], target[2]), fovDegrees: fov })
  return { kind: 'path' as const, durationSeconds: 28, loop: true, points: [at(0), at(0.025), at(0)] }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_METROPOLIS_CAMERA_ID, label: 'Poster', projection: 'perspective', fovDegrees: METROPOLIS_VIEWS.poster.fov, minAspect: 16 / 9, near: 0.3, far: 400,
  transform: { position: vec3(...METROPOLIS_VIEWS.poster.position) }, target: vec3(...METROPOLIS_VIEWS.poster.target), rig: { kind: 'static' },
  rigVariants: { poster: held('poster'), street: held('street'), corner: held('corner'), skyline: held('skyline'), vertigo: held('vertigo') },
  smoothingMs: 420,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.1, bob: 0.03, roll: 0.08, fov: 0.5, punch: 0.9 } } }),
  controls: { rigMode: ref('camera-mode'), motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
  safety: { minPosition: vec3(...METROPOLIS_CAMERA_BOUNDS.min), maxPosition: vec3(...METROPOLIS_CAMERA_BOUNDS.max), maxTargetOffset: vec3(1.2, 1.2, 1.2), minFovDegrees: 40, maxFovDegrees: 84 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`metropolis-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`metropolis-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`metropolis-${name}`)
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
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_METROPOLIS_PRESET_ID, revision: 1,
  metadata: {
    name: 'METROPOLIS', author: 'STAGELESS', category: 'Architecture',
    description: 'A night city that builds itself floor by floor around a slowly orbiting low camera: four giant screens for your media, condensed neon type running up the towers, and LED strips that answer the music. Drops spotlight one screen at a time. Five camera views and five color schemes.',
    tags: ['3d', 'city', 'media', 'typography', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'City geometry and lighting.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance', 'media.image', 'media.video', 'media.svg'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport, director and media services.' })),
  ],
  parameters: CINEMA2_METROPOLIS_PARAMETERS,
  mediaSlots: [{ id: CINEMA2_METROPOLIS_MEDIA_SLOT, label: 'Screen Media', accepts: ['image', 'video', 'svg'] }],
  modules: [{
    id: CINEMA2_METROPOLIS_MODULE_ID, typeId: CINEMA2_METROPOLIS_MODULE_TYPE_ID, version: CINEMA2_METROPOLIS_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_METROPOLIS_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
    media: { screenMedia: cinema2Ref(CINEMA2_METROPOLIS_MEDIA_SLOT) },
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'METROPOLIS city', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_METROPOLIS_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: METROPOLIS_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: OCCLUSION, typeId: CINEMA2_AMBIENT_OCCLUSION_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, radius: 1.3, intensity: 1.4, power: 1.2, emissiveProtect: 0.92 } },
    { id: FLOOR, typeId: CINEMA2_REFLECTIVE_FLOOR_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, floorY: 0, reflectivity: 0.72, roughness: 0.34, fresnel: 2.2, albedo: 0.03, poolIntensity: 0, specular: 0, fadeDistance: 90, maxReflection: 90, thickness: 4, baseColor: [0.012, 0.01, 0.016, 1], skyColor: METROPOLIS_PALETTE.background, grit: 0.45, gritScale: 7, streak: 0.4, samplingStability: 1, edgeFallback: 0.5 }, parameterBindings: { reflectivity: ref('reflection'), skyColor: ref('background-color') } },
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 2, scope: 'output', parameters: { mix: 1, threshold: 0.72, knee: 0.35, intensity: 0.42, spread: 0.72, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 3, scope: 'output', parameters: { mix: 0.5, toneMap: 2, exposure: 1, temperature: 0, vignette: 0.3, grain: 0.035, aberration: 0, contrast: 1.07, saturation: 1.04 }, parameterBindings: { mix: ref('finish') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 4, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: METROPOLIS_MUSICAL_AUTHORING,
  render: {
    targets: [viewport('scene', true), viewport('occlusion'), viewport('floor'), viewport('bloom'), viewport('finish')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      fullscreen('occlusion', 'scene', 'scene-color', OCCLUSION, true, true),
      fullscreen('floor', 'occlusion', 'occlusion-output', FLOOR, true, true),
      fullscreen('bloom', 'floor', 'floor-output', BLOOM, true),
      fullscreen('finish', 'bloom', 'bloom-output', FINISH, true),
      fullscreen('edges', 'finish', 'finish-output', EDGES, false),
    ],
    outputPass: cinema2Ref(pass('edges')),
  },
  output: { renderPass: cinema2Ref(pass('edges')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_METROPOLIS_MODULE_ID, name)
export const CINEMA2_METROPOLIS_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'metropolis-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'intensity-activity', target: drive('intensity'), source: 'mood.activity', operation: 'multiply', value: 1.15 },
    { id: 'intensity-calm', target: drive('intensity'), source: 'mood.calm', operation: 'multiply', value: 0.8 },
    { id: 'haze-shock', target: drive('haze'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
    { id: 'windows-momentum', target: drive('windows'), source: 'mood.momentum', operation: 'multiply', value: 1.3 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ],
})
