import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_POP_MODULE_VERSION } from '../modules/Cinema2PopNativeModule'
import {
  CINEMA2_POP_MODULE_TYPE_ID, POP_CAMERA_BOUNDS, POP_DEFAULT_WORDS, POP_HERO, POP_LOOK_MIX, POP_LOOK_OPTIONS, POP_MAX_WORD_LENGTH, POP_PALETTE, POP_PATTERNS,
} from '../modules/pop/PopDomain'
import { POP_MUSICAL_AUTHORING } from '../modules/pop/PopMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_POP_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.pop')
export const CINEMA2_POP_MODULE_ID = cinema2StableId<Cinema2ModuleId>('pop-page')
export const CINEMA2_POP_CAMERA_ID = cinema2StableId<Cinema2CameraId>('pop-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`pop-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('pop-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('pop-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('pop-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('pop-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('pop-finish')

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
const word = (n: number): Cinema2ParameterManifest => ({
  ...base(`line-${n}`, `Word ${n}`, 'design', 'Words', 4 + n, `Word ${n} of the sound effects. A phrase counts as several words; five are shown in all, up to ${POP_MAX_WORD_LENGTH} characters each.`),
  type: 'string', defaultValue: POP_DEFAULT_WORDS[n - 1]!, metadata: { sourceInput: 'line' }, modulatable: false, choreographable: false, automatable: false,
})
const inPalette = [{ kind: 'parameter-equals' as const, parameterId: id('color-mode'), value: 'palette' }]

export const CINEMA2_POP_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose pattern cadence and drive the page.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 2, 0.75, 0, 1, 'Brightness of the page. The default shows every look in its own colours.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 3, true, 'Lock word pops and pattern timing to the track\'s beat clock.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'Strength of band, rhythm and structural responses.'),
  slider('camera-movement', 'Camera Movement', 'master-controls', 'Playback', 5, 0.5, 0, 1, 'Each view\'s track and drift. Zero holds the composition still.'),
  choice('camera-mode', 'Camera View', 'master-controls', 'Playback', 6, 'hero', [{ value: 'hero', label: 'Front On' }, { value: 'angle', label: 'Three-Quarter' }, { value: 'low', label: 'Low Angle' }, { value: 'swing', label: 'Swing' }, { value: 'push', label: 'Push In' }], 'Where the page is seen from. The angled views show the depth between the layers.'),
  toggle('zoom-on-kick', 'Zoom on Kick', 'master-controls', 'Playback', 7, false, 'Allow the shared camera rig to accent kicks.'),
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'solo', POP_PATTERNS, 'How the words take the stage.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  { ...choice('line-mode', 'Word Count', 'design', 'Words', 1, 'five', [{ value: 'one', label: 'One Word' }, { value: 'two', label: 'Two Words' }, { value: 'three', label: 'Three Words' }, { value: 'four', label: 'Four Words' }, { value: 'five', label: 'Five Words' }], 'How many typed fields are in use.'), metadata: { sourceInput: 'line-count' } },
  choice('look', 'Look', 'design', 'Words', 2, POP_LOOK_MIX, POP_LOOK_OPTIONS, 'One comic look for every word, or Mix: a new one for each pop.'),
  choice('pop-timing', 'Pop Timing', 'design', 'Words', 3, 'beat2', [{ value: 'kick', label: 'Kick' }, { value: 'beat', label: 'Every Beat' }, { value: 'beat2', label: 'Every 2 Beats' }, { value: 'beat4', label: 'Every 4 Beats' }, { value: 'bar', label: 'Bar' }], 'When the next word takes its turn.'),
  slider('word-size', 'Word Size', 'design', 'Words', 4, 1, 0.6, 1.3, 'Size of each word and its burst.'),
  ...[1, 2, 3, 4, 5].map(word),
  slider('layer-spread', 'Layer Depth', 'design', 'Sticker', 1, 0.45, 0, 1, 'Distance between the burst layers.'),
  slider('burst-size', 'Burst Size', 'design', 'Sticker', 2, 1, 0.6, 1.4, 'Size of the explosion shapes behind the letters.'),
  slider('burst-spin', 'Burst Motion', 'design', 'Sticker', 3, 0.35, 0, 1, 'How much the burst layers rock against each other.'),
  slider('accents', 'Flying Accents', 'design', 'Sticker', 4, 0.7, 0, 1, 'Amount of stars, hearts, bolts, drops and debris on the looks that have them.'),
  slider('letter-bounce', 'Letter Bounce', 'design', 'Sticker', 5, 0.6, 0, 1, 'How far the letters hop with the music.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.3, 0, 0.8, 'Glow around the brightest ink, strongest on the neon look.'),
  slider('color-fringe', 'Color Fringe', 'effects', 'Optical', 2, 0.2, 0, 1, 'Printed misregistration toward the edges of the frame.'),
  slider('finish', 'Edge Vignette', 'effects', 'Optical', 3, 0.1, 0, 0.8, 'Extra darkening of the frame edges.'),
  choice('color-mode', 'Color Mode', 'palette', 'POP!', 1, 'look', [{ value: 'look', label: 'Look Colors' }, { value: 'palette', label: 'My Palette' }], 'Keep each look\'s own colors, or recolor every look with yours.'),
  ...([['bg', 'Background'], ['letter', 'Lettering'], ['burst', 'Burst'], ['core', 'Burst Core'], ['outline', 'Outline']] as const).map(([name, label], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', 'POP!', i + 2, `${label} color of the page.`), type: 'color', defaultValue: POP_PALETTE[name], visibleWhen: inPalette })),
]

const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'camera-movement', 'camera-mode', 'pattern', 'pattern-change', 'trigger', 'line-mode', 'look', 'pop-timing', 'word-size', 'line-1', 'line-2', 'line-3', 'line-4', 'line-5', 'layer-spread', 'burst-size', 'burst-spin', 'accents', 'letter-bounce', 'color-mode', 'bg-color', 'letter-color', 'burst-color', 'core-color', 'outline-color']
const signalKeys = ['bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_POP_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`pop-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`pop-${name}`)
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
  continuous('bass', 'audio.bands.bass', 'audio.bands', 110),
  continuous('mid', 'audio.bands.mid', 'audio.bands', 160),
  continuous('high', 'audio.bands.high', 'audio.bands', 100),
  continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180),
  continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
  continuous('build', 'director.build', 'visual-director.significance', 200),
  event('kick', 'kick', 'music.rhythm-events', 0.02, 0.02, 0.2),
  event('snare', 'snare', 'music.rhythm-events', 0.02, 0.02, 0.18),
  event('downbeat', 'downbeat', 'music.downbeat', 0.05, 0.05, 0.35),
  event('bar', 'bar', 'music.bar', 0.08, 0.06, 0.4),
  event('phrase', 'phrase', 'music.phrase', 0.12, 0.1, 0.8),
  event('drop', 'drop', 'music.drop', 0.1, 0.1, 1.2),
  event('section-change', 'section', 'music.section', 0.12, 0.1, 0.8),
]

const path = (durationSeconds: number, points: readonly (readonly [Cinema2Vector3, Cinema2Vector3])[]) =>
  ({ kind: 'path' as const, durationSeconds, loop: true, points: points.map(([position, target]) => ({ position, target })) })
const center: Cinema2Vector3 = [0, 0, 0]

const camera: Cinema2CameraManifest = {
  id: CINEMA2_POP_CAMERA_ID, label: 'Front On', projection: 'perspective', fovDegrees: POP_HERO.fov, minAspect: 16 / 9, near: 0.3, far: 200,
  transform: { position: [...POP_HERO.position] }, target: [...POP_HERO.target], rig: { kind: 'static' },
  rigVariants: {
    hero: { kind: 'static' },
    angle: path(24, [[[-7.6, -0.6, 14], center], [[-6.6, 0.4, 14.6], center], [[-7.6, -0.6, 14], center]]),
    low: path(26, [[[-2.6, -6.4, 14], [0, 0.4, 0]], [[2.6, -6.4, 14], [0, 0.4, 0]], [[-2.6, -6.4, 14], [0, 0.4, 0]]]),
    swing: path(32, [[[-8, 1, 14], center], [[0, 2.2, 16.5], center], [[8, 1, 14], center], [[0, -1.8, 16.5], center], [[-8, 1, 14], center]]),
    push: path(16, [[[0, 0, 20], center], [[0.6, 0.3, 13], center], [[0, 0, 20], center]]),
  },
  smoothingMs: 220,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.1, bob: 0.03, roll: 0.3, fov: 0.6, punch: 1 } } }),
  controls: { rigMode: ref('camera-mode'), motionAmount: ref('camera-movement'), tempoSync: ref('bpm-sync'), kickZoom: ref('zoom-on-kick') },
  safety: { minPosition: [...POP_CAMERA_BOUNDS.min], maxPosition: [...POP_CAMERA_BOUNDS.max], maxTargetOffset: [1, 1, 1], minFovDegrees: 34, maxFovDegrees: 46 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`pop-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`pop-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`pop-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_POP_PRESET_ID, revision: 1,
  metadata: { name: 'POP!', author: 'STAGELESS', category: 'Typography', description: 'Your words as 3D comic-book sound effects: layered bursts, chunky extruded letters and flying stars, popping to the beat in fourteen looks.', tags: ['3d', 'comic', 'typography', 'pop-art', 'text', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native layered lettering.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_POP_PARAMETERS,
  modules: [{
    id: CINEMA2_POP_MODULE_ID, typeId: CINEMA2_POP_MODULE_TYPE_ID, version: CINEMA2_POP_MODULE_VERSION, enabled: true, config: {},
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_POP_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'Comic page', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_POP_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: [0.28, 0.54, 0.65, 1], exposure: 1 },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.08, knee: 0.1, intensity: 0.3, spread: 0.5, levels: 5, clampMax: 4 }, parameterBindings: { intensity: ref('bloom') } },
    // No tone mapping or grade: the inks must reach the screen as authored.
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, toneMap: 0, exposure: 1, temperature: 0, vignette: 0.1, grain: 0, aberration: 0.2, contrast: 1, saturation: 1 }, parameterBindings: { vignette: ref('finish'), aberration: ref('color-fringe') } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: POP_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_POP_MODULE_ID, name)
export const CINEMA2_POP_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'pop-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'burst-peak', target: drive('burst-size'), source: 'mood.peak', operation: 'multiply', value: 1.15 },
    { id: 'burst-calm', target: drive('burst-size'), source: 'mood.calm', operation: 'multiply', value: 0.9 },
    { id: 'accent-activity', target: drive('accents'), source: 'mood.activity', operation: 'multiply', value: 1.3 },
    { id: 'accent-calm', target: drive('accents'), source: 'mood.calm', operation: 'multiply', value: 0.6 },
    { id: 'bounce-activity', target: drive('letter-bounce'), source: 'mood.activity', operation: 'multiply', value: 1.3 },
    { id: 'spread-tension', target: drive('layer-spread'), source: 'mood.tension', operation: 'multiply', value: 1.4 },
    { id: 'spin-momentum', target: drive('burst-spin'), source: 'mood.momentum', operation: 'multiply', value: 1.4 },
    { id: 'fringe-shock', target: cinema2AutoTargets.effect(FINISH, 'aberration'), source: 'mood.shock', operation: 'multiply', value: 1.8 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ],
})
