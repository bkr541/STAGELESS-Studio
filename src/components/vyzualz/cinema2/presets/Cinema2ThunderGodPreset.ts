import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_THUNDER_GOD_MODULE_VERSION } from '../modules/Cinema2ThunderGodNativeModule'
import { CINEMA2_THUNDER_GOD_MODULE_TYPE_ID, TG_CAMERA_BOUNDS, THUNDER_GOD_PALETTE, THUNDER_GOD_PATTERNS, THUNDER_GOD_TOUR, THUNDER_GOD_VIEWS } from '../modules/thunderGod/ThunderGodDomain'
import { THUNDER_GOD_MUSICAL_AUTHORING } from '../modules/thunderGod/ThunderGodMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_THUNDER_GOD_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.thunder-god')
export const CINEMA2_THUNDER_GOD_MODULE_ID = cinema2StableId<Cinema2ModuleId>('thunder-god-sanctuary')
export const CINEMA2_THUNDER_GOD_CAMERA_ID = cinema2StableId<Cinema2CameraId>('thunder-god-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`thunder-god-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('thunder-god-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('thunder-god-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('thunder-god-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('thunder-god-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('thunder-god-finish')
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

export const CINEMA2_THUNDER_GOD_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose pattern cadence and drive the storm.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 0.75, 0, 1, 'Brightness of the lightning, energy channels and practical lights.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, true, 'Lock strikes and pattern timing to the shared beat clock.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 0.65, 0, 1, 'Strength of band, rhythm and structural responses.'),
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 5, 0.65, 0, 1, 'Each pattern\'s camera track and drift. Zero holds the reference composition.'),
  toggle('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 7, false, 'Allow the shared camera rig to accent kicks.'),
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'stormheart', THUNDER_GOD_PATTERNS, 'Which monoliths, ring sectors and bolts answer the music.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  { ...choice('camera-mode', 'Camera View', 'design', 'Camera', 1, 'hero', [{ value: 'hero', label: 'Sanctuary Front' }, { value: 'ascension', label: 'Ascension Low' }, { value: 'sigil', label: 'Sigil Close' }, { value: 'reveal', label: 'Altar Reveal' }, { value: 'reverse', label: 'Reverse Storm' }, { value: 'tour', label: 'Ring Orbit' }], 'Five authored views of the sanctuary, or a slow orbit outside the monoliths.'), metadata: cinema2CameraViewMetadata({ calm: ['reveal', 'hero', 'tour'], driving: ['hero', 'reverse', 'ascension'], tense: ['sigil', 'ascension', 'reveal'], peak: ['ascension', 'reverse', 'sigil'] }) },
  slider('bolt-power', 'Lightning', 'design', 'Storm', 1, 1, 0, 1, 'Brightness of the bolts and the light they cast.'),
  slider('strike-rate', 'Strike Rate', 'design', 'Storm', 2, 1, 0.25, 2, 'How often each bolt finds a new path.'),
  slider('sky-flashes', 'Sky Flashes', 'design', 'Storm', 3, 1, 0, 1, 'Sheet lightning behind the crags on drops and phrases.'),
  slider('energy-channels', 'Energy Channels', 'design', 'Sanctuary', 1, 1, 0, 1, 'Monolith channels and the altar ring.'),
  slider('levitation', 'Levitation', 'design', 'Hammer', 1, 0.5, 0, 1, 'Height of the hammer\'s float and its pattern lift.'),
  slider('hammer-turn', 'Hammer Motion', 'design', 'Hammer', 2, 0.25, 0, 1, 'Slow sway of the hammer around its axis.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.3, 0, 0.65, 'HDR bloom around the lightning and energy.'),
  slider('haze', 'Haze', 'effects', 'Optical', 2, 0.35, 0, 1, 'Storm haze over the distant crags.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Optical', 3, 0.4, 0, 1, 'Filmic tone and vignette.'),
  ...([['lightning', 'Lightning Color'], ['energy', 'Energy'], ['bronze', 'Bronze Trim'], ['stone', 'Stone'], ['sky', 'Storm Sky']] as const).map(([name, label], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', 'Sanctuary', i + 1, `${label} of the sanctuary.`), type: 'color', defaultValue: THUNDER_GOD_PALETTE[name] })),
]

const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'camera-movement', 'camera-mode', 'pattern', 'pattern-change', 'trigger', 'bolt-power', 'strike-rate', 'sky-flashes', 'energy-channels', 'levitation', 'hammer-turn', 'haze', 'lightning-color', 'energy-color', 'bronze-color', 'stone-color', 'sky-color']
const signalKeys = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_THUNDER_GOD_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`thunder-god-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`thunder-god-${name}`)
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

/** A held view that drifts a few centimetres toward its subject and back. */
const held = (view: keyof typeof THUNDER_GOD_VIEWS) => {
  const { position, target } = THUNDER_GOD_VIEWS[view]
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k), target: vec3(target[0], target[1], target[2]) })
  return { kind: 'path' as const, durationSeconds: 24, loop: true, points: [at(0), at(0.03), at(0)] }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_THUNDER_GOD_CAMERA_ID, label: 'Sanctuary Front', projection: 'perspective', fovDegrees: 47, minAspect: 16 / 9, near: 0.15, far: 170,
  transform: { position: vec3(...THUNDER_GOD_VIEWS.hero.position) }, target: vec3(...THUNDER_GOD_VIEWS.hero.target), rig: { kind: 'static' },
  rigVariants: {
    hero: { kind: 'static' },
    ascension: held('ascension'), sigil: held('sigil'), reveal: held('reveal'), reverse: held('reverse'),
    tour: { kind: 'path', durationSeconds: 64, loop: true, points: THUNDER_GOD_TOUR.map(position => ({ position: vec3(...position), target: vec3(0, 3.6, 0) })) },
  },
  smoothingMs: 220,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.08, bob: 0.02, roll: 0.1, fov: 0.5, punch: 1 } } }),
  controls: { rigMode: ref('camera-mode'), motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
  safety: { minPosition: vec3(...TG_CAMERA_BOUNDS.min), maxPosition: vec3(...TG_CAMERA_BOUNDS.max), maxTargetOffset: vec3(1, 1, 1), minFovDegrees: 40, maxFovDegrees: 52 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`thunder-god-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`thunder-god-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`thunder-god-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_THUNDER_GOD_PRESET_ID, revision: 1,
  metadata: { name: 'THUNDER GOD', author: 'STAGELESS', category: 'Environment', description: 'A storm sanctuary in a basin of crags: a rune-carved hammer floats above a three-step altar, throwing lightning to six monoliths whose energy channels answer the music.', tags: ['3d', 'storm', 'environment', 'lightning', 'selective-lighting', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native sanctuary geometry and lighting.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_THUNDER_GOD_PARAMETERS,
  modules: [{
    id: CINEMA2_THUNDER_GOD_MODULE_ID, typeId: CINEMA2_THUNDER_GOD_MODULE_TYPE_ID, version: CINEMA2_THUNDER_GOD_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_THUNDER_GOD_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'Storm sanctuary', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_THUNDER_GOD_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: THUNDER_GOD_PALETTE.sky, exposure: 1, controls: { backgroundColor: ref('sky-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.1, knee: 0.3, intensity: 0.3, spread: 0.45, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 0.4, toneMap: 2, exposure: 1, temperature: -0.03, vignette: 0.24, grain: 0, aberration: 0, contrast: 1.08, saturation: 1 }, parameterBindings: { mix: ref('finish') } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: THUNDER_GOD_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_THUNDER_GOD_MODULE_ID, name)
export const CINEMA2_THUNDER_GOD_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'thunder-god-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'strike-momentum', target: drive('strike-rate'), source: 'mood.momentum', operation: 'multiply', value: 1.35 },
    { id: 'lightning-calm', target: drive('bolt-power'), source: 'mood.calm', operation: 'multiply', value: 0.65 },
    { id: 'channels-calm', target: drive('energy-channels'), source: 'mood.calm', operation: 'multiply', value: 0.65 },
    { id: 'flash-calm', target: drive('sky-flashes'), source: 'mood.calm', operation: 'multiply', value: 0.65 },
    { id: 'lift-anticipation', target: drive('levitation'), source: 'mood.tension', operation: 'multiply', value: 1.3 },
    { id: 'sway-activity', target: drive('hammer-turn'), source: 'mood.activity', operation: 'multiply', value: 1.3 },
    { id: 'haze-shock', target: drive('haze'), source: 'mood.shock', operation: 'multiply', value: 1.25 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ],
})
