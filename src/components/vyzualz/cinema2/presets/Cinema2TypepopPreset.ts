import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_AMBIENT_OCCLUSION_EFFECT_TYPE_ID } from '../effects/Cinema2AmbientOcclusionEffect'
import { CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID } from '../effects/Cinema2AntiAliasingEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { createCinema2TypedModelParameters } from '../model/Cinema2TypedModelContent'
import { createCinema2UserModelParameter } from '../model/Cinema2UserModelBaseEnvironment'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { CINEMA2_TYPEPOP_MODULE_VERSION } from '../modules/Cinema2TypepopNativeModule'
import { CINEMA2_TYPEPOP_MODULE_TYPE_ID, TYPEPOP_FOV, TYPEPOP_PALETTE, TYPEPOP_PATTERNS, TYPEPOP_PRESET_KEY, TYPEPOP_VIEW_KEYS, TYPEPOP_VIEWS, type TypepopView } from '../modules/typepop/TypepopDomain'
import { TYPEPOP_MUSICAL_AUTHORING } from '../modules/typepop/TypepopMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_TYPEPOP_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>(TYPEPOP_PRESET_KEY)
export const CINEMA2_TYPEPOP_MODULE_ID = cinema2StableId<Cinema2ModuleId>('typepop-wall')
export const CINEMA2_TYPEPOP_CAMERA_ID = cinema2StableId<Cinema2CameraId>('typepop-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`typepop-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('typepop-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('typepop-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('typepop-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('typepop-bloom')
const OCCLUSION = cinema2StableId<Cinema2EffectId>('typepop-occlusion')
const EDGES = cinema2StableId<Cinema2EffectId>('typepop-anti-aliasing')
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

const CAMERA_VIEWS = TYPEPOP_VIEW_KEYS.map(value => ({ value, label: TYPEPOP_VIEWS[value].label }))
const PALETTE_LABELS = [
  ['background', 'Background', 'Wall'], ['body', 'Block Body', 'Wall'], ['primary', 'Face Light', 'Lights'],
  ['secondary', 'Edge Light', 'Lights'], ['accent', 'Hit Light', 'Lights'], ['pool', 'Light Pool', 'Lights'],
] as const
/** The shared typed-text settings, with this scene's own words: the typed phrase is what is on stage until the Model card is chosen. */
const TYPED = createCinema2TypedModelParameters(property => id(property === 'contentType' ? 'content-type' : property === 'line2' ? 'line-2' : property), 'Each letter is its own block in the wall.')
  .map((parameter): Cinema2ParameterManifest => {
    const value = parameter.id === id('content-type') ? 'text' : parameter.id === id('text') ? 'TYPE' : parameter.id === id('line-2') ? 'POP' : parameter.id === id('font') ? 'stageless' : null
    return value === null ? parameter : { ...parameter, defaultValue: value } as Cinema2ParameterManifest
  })

export const CINEMA2_TYPEPOP_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  ...TYPED,
  { ...createCinema2UserModelParameter(id('model')), exposure: 'hidden' },
  // Master Controls
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose the pattern, the view and drive the wall.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Step the wall on the shared beat clock. Off counts at a fixed tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 0.8, 0, 1, 'Overall brightness of the wall.'),
  slider('motion', 'Motion Amount', 'master-controls', 'Playback', 4, 0.7, 0, 1, 'How far the blocks travel. Zero holds the wall flat.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 5, 0.8, 0, 1, 'Strength of band, rhythm and structural responses.'),
  { ...choice('motion-safety', 'Motion Safety', 'master-controls', 'Playback', 8, 'full', [{ value: 'full', label: 'Full Motion' }, { value: 'reduced', label: 'Reduced Motion' }, { value: 'lockoff', label: 'Lock Off' }], 'Reduced shortens the push; Lock Off holds the wall still.'), exposure: 'hidden' as const },
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 6, true, 'Allow the camera to drift, sway with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 7, 0.3, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'pistons', TYPEPOP_PATTERNS, 'Which blocks push out and light, and when.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'front', CAMERA_VIEWS, 'Head on, from the floor, overhead, from the left side, or close up from the right.'),
    metadata: cinema2CameraViewMetadata({ calm: ['front', 'high'], driving: ['front', 'left', 'right'], tense: ['low', 'left', 'right'], peak: ['low', 'front', 'high'] }),
  },
  // Design > Wall
  slider('letter-size', 'Block Size', 'design', 'Wall', 1, 1, 0.7, 1.3, 'Size of the letters or model blocks.'),
  slider('pop-depth', 'Pop Depth', 'design', 'Wall', 2, 1, 0, 1.5, 'How far a block pushes toward the camera.'),
  choice('model-surface', 'Model Surface', 'design', 'Wall', 3, 'finish', [{ value: 'finish', label: 'Scene Finish' }, { value: 'original', label: 'Original Materials' }], 'Surface of the 3D model in the middle of the wall (Model source only).'),
  // Effects
  slider('illumination', 'Face Illumination', 'effects', 'Light', 1, 1, 0, 2, 'Brightness of the lit faces.'),
  slider('edge-light', 'Edge Light', 'effects', 'Light', 2, 1, 0, 2, 'LED trim around every block face.'),
  slider('circuit', 'Side Circuits', 'effects', 'Light', 3, 1, 0, 2, 'Light running down the sides of the blocks.'),
  slider('pools', 'Light Pools', 'effects', 'Light', 4, 0.5, 0, 1, 'Coloured light drifting across the wall.'),
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.55, 0, 1, 'HDR bloom around the lit blocks.'),
  slider('fov', 'Field of View', 'effects', 'Camera', 2, TYPEPOP_FOV, 40, 66, 'Vertical lens angle in degrees.', 0.1),
  // Palette
  ...PALETTE_LABELS.map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: TYPEPOP_PALETTE[name] })),
]

const moduleKeys = [
  'auto-performance', 'bpm-sync', 'intensity', 'motion', 'reactivity', 'motion-safety', 'pattern', 'pattern-change', 'trigger', 'letter-size', 'pop-depth', 'model-surface',
  'illumination', 'edge-light', 'circuit', 'pools', ...PALETTE_LABELS.map(([name]) => `${name}-color`),
]
const bindings = {
  ...Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  userModel: ref('model'), contentType: ref('content-type'), text: ref('text'), line2: ref('line-2'), font: ref('font'), bpmSync: ref('bpm-sync'),
}
const signalKeys = ['sub', 'bass', 'mid', 'high', 'air', 'energy', 'vocal', 'build', 'impact', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_TYPEPOP_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`typepop-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`typepop-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_TYPEPOP_CAMERA_ID), property })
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
  continuous('sub', 'audio.bands.sub', 'audio.bands', 130),
  continuous('bass', 'audio.bands.bass', 'audio.bands', 90),
  continuous('mid', 'audio.bands.mid', 'audio.bands', 120),
  continuous('high', 'audio.bands.high', 'audio.bands', 70),
  continuous('air', 'audio.bands.air', 'audio.bands', 100),
  continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180),
  continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
  continuous('build', 'director.build', 'visual-director.significance', 200),
  continuous('impact', 'director.impact', 'visual-director.significance', 150),
  event('kick', 'kick', 'music.rhythm-events', 0.02, 0.03, 0.32),
  event('snare', 'snare', 'music.rhythm-events', 0.02, 0.02, 0.22),
  event('downbeat', 'downbeat', 'music.downbeat', 0.05, 0.06, 0.45),
  event('bar', 'bar', 'music.bar', 0.04, 0, 0.9),
  event('phrase', 'phrase', 'music.phrase', 0.15, 0.1, 0.9),
  event('drop', 'drop', 'music.drop', 0.1, 0.15, 1.3),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
  ...cameraRules,
]

/** A held view that drifts a little toward what it looks at and back. */
const held = (view: TypepopView) => {
  const { position, target } = TYPEPOP_VIEWS[view]
  const at = (k: number) => {
    const toward = (axis: 0 | 1 | 2) => position[axis] + (target[axis] - position[axis]) * k
    return { position: vec3(toward(0), toward(1), toward(2)), target: vec3(target[0], target[1], target[2]), fovDegrees: TYPEPOP_FOV }
  }
  return { kind: 'path' as const, durationSeconds: 22, loop: true, points: [at(0), at(0.025), at(0)] }
}
const camera: Cinema2CameraManifest = {
  id: CINEMA2_TYPEPOP_CAMERA_ID, label: 'Head On', projection: 'perspective', fovDegrees: TYPEPOP_FOV, minAspect: 16 / 9, near: 0.5, far: 200,
  transform: { position: vec3(...TYPEPOP_VIEWS.front.position) }, target: vec3(0, 0, 0), rig: { kind: 'static' },
  rigVariants: Object.fromEntries(TYPEPOP_VIEW_KEYS.map(view => [view, held(view)])),
  smoothingMs: 160,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.06, bob: 0.04, roll: 0.2, fov: 0.35, punch: 1 } } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), tempoSync: ref('bpm-sync'), fovDegrees: ref('fov') },
  safety: { minPosition: vec3(-10, -10, 8), maxPosition: vec3(10, 10, 24), maxTargetOffset: vec3(1, 1, 1), minFovDegrees: 37, maxFovDegrees: 72 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`typepop-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`typepop-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`typepop-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })
const fullscreen = (name: string, from: string, fromSlot: string, effect: Cinema2EffectId, output: boolean) => ({
  id: pass(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(pass(from))], effect: cinema2Ref(effect),
  inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(from)), output: slot(fromSlot) }, attachment: 'color' as const }],
  ...(output ? { outputs: [{ id: slot(`${name}-output`), target: cinema2Ref(target(name)), attachment: 'color' as const }] } : {}),
})

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_TYPEPOP_PRESET_ID, revision: 1,
  metadata: {
    name: 'TYPEPOP', author: 'STAGELESS', category: 'Architecture',
    description: 'A wall of deeply extruded letters with light running down their sides, pushing out toward you with the music. Type up to two lines, or pick a 3D model that stands front-on in relief. Eight patterns and five camera views.',
    tags: ['3d', 'typography', 'model', 'lighting', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native lit 3D blocks.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_TYPEPOP_PARAMETERS,
  modules: [{
    id: CINEMA2_TYPEPOP_MODULE_ID, typeId: CINEMA2_TYPEPOP_MODULE_TYPE_ID, version: CINEMA2_TYPEPOP_MODULE_VERSION, enabled: true,
    config: { userModel: { node: null, neutralFloor: false, spin: false, typed: true } },
    parameters: { ...Object.fromEntries(Object.entries(bindings).map(([key, binding]) => [key, CINEMA2_TYPEPOP_PARAMETERS.find(p => p.id === binding.$ref)!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: bindings,
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'TYPEPOP wall', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_TYPEPOP_CAMERA_ID) },
  // Only a model shown with its Original Materials is lit by these; the blocks shade themselves.
  lighting: { lights: [
    { id: cinema2StableId<Cinema2LightId>('typepop-fill'), type: 'ambient', color: [0.62, 0.68, 1, 1], intensity: 0.7 },
    { id: cinema2StableId<Cinema2LightId>('typepop-key'), type: 'directional', color: [1, 0.96, 0.92, 1], intensity: 1.6, transform: { position: [-6, 9, 12] } },
  ] },
  environment: { backgroundColor: TYPEPOP_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: OCCLUSION, typeId: CINEMA2_AMBIENT_OCCLUSION_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, radius: 1.1, intensity: 1.5, power: 1.2, emissiveProtect: 0.85 } },
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, threshold: 0.68, knee: 0.3, intensity: 0.55, spread: 0.85, levels: 5, clampMax: 6 }, parameterBindings: { intensity: ref('bloom') } },
    { id: EDGES, typeId: CINEMA2_ANTI_ALIASING_EFFECT_TYPE_ID, version: 1, enabled: true, order: 2, scope: 'output', parameters: { mix: 1, mode: 'auto' } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: TYPEPOP_MUSICAL_AUTHORING,
  render: {
    targets: [viewport('scene', true), viewport('occlusion'), viewport('bloom')],
    passes: [
      { id: pass('scene'), kind: 'scene', layers: [cinema2Ref(LAYER)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      { ...fullscreen('occlusion', 'scene', 'scene-color', OCCLUSION, true), inputs: [
        { id: slot('occlusion-input'), source: { pass: cinema2Ref(pass('scene')), output: slot('scene-color') }, attachment: 'color' as const },
        { id: slot('occlusion-depth'), source: { pass: cinema2Ref(pass('scene')), output: slot('scene-depth') }, attachment: 'depth' as const },
      ] },
      fullscreen('bloom', 'occlusion', 'occlusion-output', BLOOM, true),
      fullscreen('edges', 'bloom', 'bloom-output', EDGES, false),
    ],
    outputPass: cinema2Ref(pass('edges')),
  },
  output: { renderPass: cinema2Ref(pass('edges')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_TYPEPOP_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, scaled by Music Reactivity, and zero stays zero. */
export const CINEMA2_TYPEPOP_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'typepop-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'push-peak', target: drive('pop-depth'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
    { id: 'push-calm', target: drive('pop-depth'), source: 'mood.calm', operation: 'multiply', value: 0.7 },
    { id: 'motion-energy', target: drive('motion'), source: 'mood.energy', operation: 'multiply', value: 1.25 },
    { id: 'glow-energy', target: drive('illumination'), source: 'mood.energy', operation: 'multiply', value: 1.2 },
    { id: 'edge-tension', target: drive('edge-light'), source: 'mood.tension', operation: 'multiply', value: 1.35 },
    { id: 'circuit-build', target: drive('circuit'), source: 'mood.build', operation: 'multiply', value: 1.6 },
    { id: 'pool-calm', target: drive('pools'), source: 'mood.calm', operation: 'multiply', value: 1.3 },
    { id: 'intensity-shock', target: drive('intensity'), source: 'mood.shock', operation: 'multiply', value: 1.12 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
  ],
})
