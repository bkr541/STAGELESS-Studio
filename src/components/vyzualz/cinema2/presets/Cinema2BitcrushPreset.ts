import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2CameraManifest, type Cinema2CapabilityId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath, type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2ModuleId,
  type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId, type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_BITCRUSH_MODULE_VERSION } from '../modules/Cinema2BitcrushNativeModule'
import { BITCRUSH_CAMERA_BOUNDS, BITCRUSH_FOV_RANGE, BITCRUSH_HERO_FOV, BITCRUSH_PALETTE, BITCRUSH_PATTERNS, BITCRUSH_VIEWS, CINEMA2_BITCRUSH_MODULE_TYPE_ID, type BitcrushView } from '../modules/bitcrush/BitcrushDomain'
import { BITCRUSH_MUSICAL_AUTHORING } from '../modules/bitcrush/BitcrushMusicalAuthoring'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { cinema2CameraViewMetadata } from '../conductor/Cinema2MoodPolicy'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

export const CINEMA2_BITCRUSH_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.bitcrush')
export const CINEMA2_BITCRUSH_MODULE_ID = cinema2StableId<Cinema2ModuleId>('bitcrush-world')
export const CINEMA2_BITCRUSH_CAMERA_ID = cinema2StableId<Cinema2CameraId>('bitcrush-camera')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`bitcrush-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
const ROOT = cinema2StableId<Cinema2SceneNodeId>('bitcrush-root')
const WORLD = cinema2StableId<Cinema2SceneNodeId>('bitcrush-world-node')
const LAYER = cinema2StableId<Cinema2LayerId>('bitcrush-world')
const BLOOM = cinema2StableId<Cinema2EffectId>('bitcrush-bloom')
const FINISH = cinema2StableId<Cinema2EffectId>('bitcrush-finish')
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

const CAMERA_VIEWS: readonly { value: BitcrushView; label: string }[] = [
  { value: 'hero', label: 'Hero Front' }, { value: 'raster', label: 'Raster Ascent Low' }, { value: 'jaw', label: 'Jaw Snap Right' },
  { value: 'corruption', label: 'Total Corruption High' }, { value: 'respawn', label: 'Respawn Left' },
]

export const CINEMA2_BITCRUSH_PARAMETERS: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  // Master Controls
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor and arrangement choose the pattern cadence and drive the show.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Lock raster rows, ticks and pattern timing to the shared beat clock.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 0.85, 0, 1, 'Brightness of the eyes, core, rails, fragments, windows and the light they throw.'),
  slider('motion', 'Motion Amount', 'master-controls', 'Playback', 4, 0.65, 0, 1, 'How far each pattern moves the idol and its fragments. Zero holds the assembled idol.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 5, 0.8, 0, 1, 'Strength of band, rhythm and structural responses, including every attack.'),
  toggle('camera-motion', 'Camera Motion', 'master-controls', 'Camera', 6, true, 'Allow the camera to drift, sway with the beat and push on builds and drops. Off holds the chosen view exactly.'),
  { ...slider('camera-motion-intensity', 'Camera Motion Intensity', 'master-controls', 'Camera', 7, 0.45, 0, 1, 'How much the camera moves while Camera Motion is on.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('camera-motion'), value: true }] },
  // Design > Pattern and Camera
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'raster-ascent', BITCRUSH_PATTERNS, 'Which program the idol, its rows and its world run.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a fresh shared musical event.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'Shared event for advancing patterns.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  {
    ...choice('camera-view', 'Camera View', 'design', 'Camera', 1, 'hero', CAMERA_VIEWS, 'Five authored views of the idol: the hero front, and the shot made for each of the four actions.'),
    metadata: cinema2CameraViewMetadata({ calm: ['hero', 'respawn', 'raster'], driving: ['raster', 'jaw', 'hero'], tense: ['jaw', 'corruption', 'raster'], peak: ['corruption', 'jaw', 'hero'] }),
  },
  // Design > Raster
  slider('row-displacement', 'Row Displacement', 'design', 'Raster', 1, 0.45, 0, 1, 'How far whole rows of blocks slide sideways and push forward.'),
  slider('raster-speed', 'Raster Speed', 'design', 'Raster', 2, 1, 0.25, 2, 'Speed of the scan, the row steps and the orbiting currents. 1 is one scan sweep every two bars.'),
  // Design > Jaw
  slider('charge-intensity', 'Charge Intensity', 'design', 'Jaw', 1, 0.55, 0, 1, 'How strongly a build charges the eyes, core and shell before an attack.'),
  toggle('jaw-attacks', 'Jaw Attacks', 'design', 'Jaw', 2, true, 'Allow the lower jaw to snap. Off keeps it shut in every pattern and on every hit.'),
  slider('attack-force', 'Attack Force', 'design', 'Jaw', 3, 0.65, 0, 1, 'How hard a jaw snap bites and how large its pressure answer is.'),
  toggle('pressure-waves', 'Pressure Waves', 'design', 'Jaw', 4, true, 'Allow the pressure windows and floor waves that follow an attack.'),
  slider('wave-extent', 'Wave Extent', 'design', 'Jaw', 5, 0.65, 0, 1, 'How many pressure windows can be open at once and how wide they are.'),
  // Design > Corruption
  toggle('total-corruption', 'Total Corruption', 'design', 'Corruption', 1, true, 'Allow the shell to burst into rotated cuboids, on a drop and in the Total Corruption pattern.'),
  slider('fracture-extent', 'Fracture Extent', 'design', 'Corruption', 2, 0.65, 0, 1, 'How far the shell blocks fly when it bursts.'),
  slider('respawn-speed', 'Respawn Speed', 'design', 'Corruption', 3, 1, 0.5, 1.75, 'How quickly the idol rebuilds after a burst.'),
  // Design > World
  slider('packet-density', 'Packet Density', 'design', 'World', 1, 0.55, 0, 1, 'How many data packets run from the pylons to the idol.'),
  slider('world-signal', 'World Signal Intensity', 'design', 'World', 2, 0.55, 0, 1, 'Brightness of the pylons, raster strips and orbiting cubes.'),
  slider('core-glow', 'Core Glow', 'design', 'World', 3, 0.62, 0, 1, 'Brightness of the hot core in the mouth and the lattice behind the face.'),
  slider('ground-response', 'Ground Response', 'design', 'World', 4, 0.55, 0, 1, 'How strongly the floor rails and circuit lines answer sub bass and pressure waves.'),
  // Effects
  slider('bloom', 'Bloom', 'effects', 'Optical', 1, 0.28, 0, 0.65, 'HDR bloom around the eyes, core, rails and fragments.'),
  slider('haze', 'Haze', 'effects', 'Optical', 2, 0.2, 0, 0.45, 'Atmospheric haze that fades the far pylons and strips.'),
  slider('fov', 'Field of View', 'effects', 'Camera', 3, Math.round(BITCRUSH_HERO_FOV * 10) / 10, BITCRUSH_FOV_RANGE.min, BITCRUSH_FOV_RANGE.max, 'Vertical lens angle in degrees, shared by every view. The default is the hero shot\'s 40 mm lens.', 0.1),
  // Palette
  ...([['shell', 'Shell', 'Idol'], ['eye', 'Eye / Charge', 'Idol'], ['teeth', 'Teeth', 'Idol'], ['core', 'Core Highlight', 'Idol'], ['corruption', 'Corruption', 'Landscape'], ['signal', 'Data Signal', 'Landscape'], ['background', 'Background', 'Landscape']] as const).map(([name, label, group], i): Cinema2ParameterManifest =>
    ({ ...base(`${name}-color`, label, 'palette', group, i + 1, `${label} color.`), type: 'color', defaultValue: BITCRUSH_PALETTE[name] })),
]

const moduleKeys = [
  'auto-performance', 'bpm-sync', 'intensity', 'motion', 'reactivity', 'pattern', 'pattern-change', 'trigger', 'row-displacement', 'raster-speed', 'charge-intensity', 'jaw-attacks',
  'attack-force', 'pressure-waves', 'wave-extent', 'total-corruption', 'fracture-extent', 'respawn-speed', 'packet-density', 'world-signal', 'core-glow', 'ground-response', 'haze',
  'shell-color', 'eye-color', 'teeth-color', 'core-color', 'corruption-color', 'signal-color', 'background-color',
]
const signalKeys = ['sub', 'bass', 'mid', 'high', 'energy', 'vocal', 'build', 'kick', 'snare', 'downbeat', 'bar', 'phrase', 'drop', 'section']

const module = cinema2Ref(CINEMA2_BITCRUSH_MODULE_ID)
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`bitcrush-${name}-rule`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`bitcrush-${name}`)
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
const cameraTarget = (property: string) => ({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_BITCRUSH_CAMERA_ID), property })
/** The camera's own rules: a slow push on a build and a short push on a drop. Both are gated by the Camera Motion permission and scaled by its intensity. */
const cameraRules: readonly Cinema2ChoreographyRuleManifest[] = [
  {
    id: ruleId('camera-build'), priority: 40, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'continuous', path: 'director.build', capability: 'visual-director.significance', clamp: [0, 1], smoothingMs: 400 },
    conditions: [{ kind: 'not-silent' }],
    actions: [{ id: actionId('camera-approach'), target: cameraTarget('transform.position'), operation: 'add', value: [0, -0.1, -1.6] }],
  },
  {
    id: ruleId('camera-drop'), priority: 110, enabledParameter: ref('camera-motion'), strengthParameter: ref('camera-motion-intensity'),
    source: { signal: 'drop', capability: 'music.drop' }, conditions: [{ kind: 'once-per-event' }],
    actions: [
      { id: actionId('camera-dolly'), target: cameraTarget('transform.position'), operation: 'envelope', composition: 'add', value: [0, -0.15, -2.2], envelope: { attack: 0.3, hold: 0.25, release: 1.9, unit: 'seconds' }, retrigger: 'restart' },
      { id: actionId('camera-lens'), target: cameraTarget('fovDegrees'), operation: 'envelope', composition: 'add', value: -1.2, envelope: { attack: 0.3, hold: 0.25, release: 1.9, unit: 'seconds' }, retrigger: 'restart' },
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
  event('kick', 'kick', 'music.rhythm-events', 0.03, 0.025, 0.24),
  event('snare', 'snare', 'music.rhythm-events', 0.02, 0.02, 0.18),
  event('downbeat', 'downbeat', 'music.downbeat', 0.055, 0.05, 0.38),
  event('bar', 'bar', 'music.bar', 0.08, 0.06, 0.4),
  event('phrase', 'phrase', 'music.phrase', 0.15, 0.1, 0.8),
  event('drop', 'drop', 'music.drop', 0.17, 0.1, 1.23),
  event('section-change', 'section', 'music.section', 0.15, 0.1, 0.8),
  ...cameraRules,
]

/** A held view that drifts a few centimetres toward its subject and back. */
const held = (view: BitcrushView) => {
  const { position, target, fov } = BITCRUSH_VIEWS[view]
  const at = (k: number) => ({ position: vec3(position[0] + (target[0] - position[0]) * k, position[1] + (target[1] - position[1]) * k, position[2] + (target[2] - position[2]) * k), target: vec3(target[0], target[1], target[2]), fovDegrees: fov })
  return { kind: 'path' as const, durationSeconds: 24, loop: true, points: [at(0), at(0.012), at(0)] }
}

const camera: Cinema2CameraManifest = {
  id: CINEMA2_BITCRUSH_CAMERA_ID, label: 'Hero Front', projection: 'perspective', fovDegrees: BITCRUSH_HERO_FOV, minAspect: 16 / 9, near: 0.15, far: 250,
  transform: { position: vec3(...BITCRUSH_VIEWS.hero.position) }, target: vec3(...BITCRUSH_VIEWS.hero.target), rig: { kind: 'static' },
  rigVariants: { hero: held('hero'), raster: held('raster'), jaw: held('jaw'), corruption: held('corruption'), respawn: held('respawn') },
  smoothingMs: 240,
  motion: cinema2CinematicMotion('gentle', { overrides: { tempo: { referenceBpm: 128, flightSpeed: false, weave: 0.06, bob: 0.02, roll: 0.08, fov: 0.35, punch: 1 } } }),
  controls: { rigMode: ref('camera-view'), motionEnabled: ref('camera-motion'), motionAmount: ref('camera-motion-intensity'), tempoSync: ref('bpm-sync'), fovDegrees: ref('fov') },
  safety: { minPosition: vec3(...BITCRUSH_CAMERA_BOUNDS.min), maxPosition: vec3(...BITCRUSH_CAMERA_BOUNDS.max), maxTargetOffset: vec3(1, 1, 1), minFovDegrees: BITCRUSH_FOV_RANGE.min - 2, maxFovDegrees: BITCRUSH_FOV_RANGE.max + 2 },
}

const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`bitcrush-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`bitcrush-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`bitcrush-${name}`)
const viewport = (name: string, depth = false) => ({ id: target(name), ownership: 'transient' as const, descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) } })

const authored: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_BITCRUSH_PRESET_ID, revision: 1,
  metadata: {
    name: 'BITCRUSH', author: 'STAGELESS', category: 'Arcade',
    description: 'A colossal arcade idol built from over a thousand individually moving blocks stands in an open data landscape. Raster rows scan up its face, its jaw snaps on the kick and throws pressure windows, a drop can burst the whole shell into spinning cuboids before it respawns row by row, and floor rails, pylons and data packets answer the sub bass. Eight patterns, five camera views and seven colors.',
    tags: ['3d', 'arcade', 'voxel', 'idol', 'bitcrush', 'audio-reactive'],
  },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native block idol, data landscape and lighting.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'audio.melodic', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical, transport and finishing services.' })),
  ],
  parameters: CINEMA2_BITCRUSH_PARAMETERS,
  modules: [{
    id: CINEMA2_BITCRUSH_MODULE_ID, typeId: CINEMA2_BITCRUSH_MODULE_TYPE_ID, version: CINEMA2_BITCRUSH_MODULE_VERSION, enabled: true,
    parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, CINEMA2_BITCRUSH_PARAMETERS.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(signalKeys.map(key => [key, 0])) },
    parameterBindings: Object.fromEntries(moduleKeys.map(key => [key, ref(key)])),
  }],
  scene: { roots: [cinema2Ref(ROOT)], nodes: [{ id: ROOT, kind: 'group', coordinateSpace: 'world' }, { id: WORLD, kind: 'module', parent: cinema2Ref(ROOT), module }] },
  layers: [{ id: LAYER, label: 'BITCRUSH idol and landscape', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [camera],
  defaults: { camera: cinema2Ref(CINEMA2_BITCRUSH_CAMERA_ID) },
  lighting: { lights: [] },
  environment: { backgroundColor: BITCRUSH_PALETTE.background, exposure: 1, controls: { backgroundColor: ref('background-color') } },
  effects: [
    { id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 0.85, knee: 0.4, intensity: 0.28, spread: 0.6, levels: 5, clampMax: 8 }, parameterBindings: { intensity: ref('bloom') } },
    // A fixed filmic shoulder so the bright cores roll to white instead of clipping; it has no control of its own.
    { id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 0.4, toneMap: 2, exposure: 1, temperature: 0, vignette: 0.22, grain: 0, aberration: 0, contrast: 1.06, saturation: 1.04 } },
  ],
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  musicalChoreography: BITCRUSH_MUSICAL_AUTHORING,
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

const drive = (name: string) => cinema2AutoTargets.module(CINEMA2_BITCRUSH_MODULE_ID, name)
/** The Mood Conductor's drives: baseline-relative, bounded by each control's own range, scaled by Music Reactivity, and zero stays zero. */
export const CINEMA2_BITCRUSH_PRESET_MANIFEST = withCinema2MoodDrives(authored, {
  idPrefix: 'bitcrush-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'raster-build', target: drive('raster-speed'), source: 'mood.build', operation: 'multiply', value: 1.45 },
    { id: 'raster-drive', target: drive('raster-speed'), source: 'mood.drive', operation: 'multiply', value: 1.18 },
    { id: 'rows-tension', target: drive('row-displacement'), source: 'mood.tension', operation: 'multiply', value: 1.35 },
    { id: 'charge-build', target: drive('charge-intensity'), source: 'mood.build', operation: 'multiply', value: 1.6 },
    { id: 'packets-activity', target: drive('packet-density'), source: 'mood.activity', operation: 'multiply', value: 1.35 },
    { id: 'attack-peak', target: drive('attack-force'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
    { id: 'fracture-tense', target: drive('fracture-extent'), source: 'mood.tense', operation: 'multiply', value: 1.1 },
    { id: 'fracture-peak', target: drive('fracture-extent'), source: 'mood.peak', operation: 'multiply', value: 1.25 },
    { id: 'signal-momentum', target: drive('world-signal'), source: 'mood.momentum', operation: 'multiply', value: 1.4 },
    { id: 'core-energy', target: drive('core-glow'), source: 'mood.energy', operation: 'multiply', value: 1.35 },
    { id: 'haze-calm', target: drive('haze'), source: 'mood.calm', operation: 'multiply', value: 1.15 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect(BLOOM, 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.22 },
  ],
})
