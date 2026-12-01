import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_LIL_BOY_MODULE_TYPE_ID, LIL_BOY_CAMERA, LIL_BOY_PALETTE } from '../modules/lilBoy/LilBoyDomain'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

/**
 * LIL BOY (first pass): a faceted grinning skull mech with a spinner, a twin cannon and three thrusters, hovering over a lit pad.
 * This pass is the 3D element and its beat-locked idle performance; pattern programs and Audio Intelligence choreography come next
 * (see docs/cinema2-lil-boy.md).
 */
export const CINEMA2_LIL_BOY_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.lil-boy')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`lil-boy-${name}`)
const bind = (name: string) => cinema2Ref(id(name))
const moduleId = cinema2StableId<Cinema2ModuleId>('lil-boy-system')
const root = cinema2StableId<Cinema2SceneNodeId>('lil-boy-root'), node = cinema2StableId<Cinema2SceneNodeId>('lil-boy-mech')
const layer = cinema2StableId<Cinema2LayerId>('lil-boy-world'), camera = cinema2StableId<Cinema2CameraId>('lil-boy-camera')
const effectId = (name: string) => cinema2StableId<Cinema2EffectId>(`lil-boy-${name}`)
const bloom = effectId('bloom'), finish = effectId('finish')

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({ id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order, exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const })
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string, manual = false): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step: .01, modulatable: !manual, choreographable: !manual })
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue })

const COLORS = { background: 'Background', body: 'Body', trim: 'Trim', glow: 'Lights', flame: 'Thruster Flame' } as const
const parameters: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor move the controls with the music.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Lock the hover, the grin, the guns and the lights to the track tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, .85, 0, 1, 'Overall brightness of the lights, eyes and thruster flames.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, .75, 0, 1, 'Strength of the musical contributions.', true),
  slider('hover', 'Hover', 'design', 'Mech', 1, .6, 0, 1, 'Height of the slow bob over the pad.'),
  slider('sway', 'Look Around', 'design', 'Mech', 2, .5, 0, 1, 'How far the skull turns and tilts as it looks around.'),
  slider('animation-rate', 'Animation Rate', 'design', 'Mech', 3, 1, .25, 2, 'Speed of the beat-locked performance.'),
  slider('gun-spin', 'Spinner Speed', 'design', 'Weapons', 1, .6, 0, 1, 'Turn speed of the six-barrel spinner.'),
  slider('recoil', 'Cannon Recoil', 'design', 'Weapons', 2, .6, 0, 1, 'Kick of the twin cannon barrels (upper on the bar, lower two beats later).'),
  slider('flame-length', 'Flame Length', 'design', 'Thrusters', 1, 1, .3, 1.6, 'Length of the three thruster flames.'),
  slider('eye-glow', 'Eye Glow', 'effects', 'Lighting', 1, .6, 0, 1, 'Light deep in the eye sockets, pulsing on the beat.'),
  slider('panel-lights', 'Panel Lights', 'effects', 'Lighting', 2, .7, 0, 1, 'The collar light slots.'),
  slider('pad-light', 'Pad Light', 'effects', 'Lighting', 3, .7, 0, 1, 'The hover pad ring, pulsing on the beat.'),
  slider('reflection', 'Reflection', 'effects', 'Lighting', 4, .25, 0, 1, 'Studio reflections on the body.'),
  slider('bloom', 'Bloom', 'effects', 'Finish', 1, .45, 0, 1, 'Glow around the lights and flames.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Finish', 2, .6, 0, 1, 'Contrast, vignette and grain.'),
  ...Object.entries(COLORS).map(([key, label], i): Cinema2ParameterManifest => ({ ...base(key, label, 'palette', 'Colors', i + 1, `${label} colour.`), type: 'color', defaultValue: LIL_BOY_PALETTE[key as keyof typeof LIL_BOY_PALETTE] })),
]
const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'hover', 'sway', 'animation-rate', 'gun-spin', 'recoil', 'flame-length', 'eye-glow', 'panel-lights', 'pad-light', 'reflection', 'background', 'body', 'trim', 'glow', 'flame']
const bindings = Object.fromEntries(moduleKeys.map(key => [key, bind(key)]))

const targetId = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`lil-boy-${name}-target`)
const passId = (name: string) => cinema2StableId<Cinema2RenderPassId>(`lil-boy-${name}-pass`)
const slotId = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`lil-boy-${name}`)
const viewportTarget = (name: string, depth = false) => ({ id: targetId(name), descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) }, ownership: 'transient' as const })
const effectPass = (name: string, after: string, output: boolean) => ({ id: passId(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(passId(after))], effect: cinema2Ref(effectId(name)), inputs: [{ id: slotId(`${name}-color-input`), source: { pass: cinema2Ref(passId(after)), output: slotId(`${after}-color`) }, attachment: 'color' as const }], ...(output ? { outputs: [{ id: slotId(`${name}-color`), target: cinema2Ref(targetId(name)), attachment: 'color' as const }] } : {}) })

const manifest: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_LIL_BOY_PRESET_ID, revision: 1,
  metadata: { name: 'LIL BOY', author: 'STAGELESS', category: 'Architecture', description: 'A chunky faceted skull mech in a cap, grinning, with a six-barrel spinner, a twin cannon and three thrusters holding it over a lit pad.', tags: ['3d', 'procedural', 'mechanical', 'character', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(capability => ({ id: capability, requirement: 'required' as const, purpose: 'Native world-space skull mech and hover pad.' })),
    ...(['render.hdr', 'audio.transport', 'music.beat'] as const).map(capability => ({ id: capability, requirement: 'optional' as const, purpose: 'HDR glow and the shared tempo the performance follows.' })),
  ],
  parameters,
  modules: [{ id: moduleId, typeId: CINEMA2_LIL_BOY_MODULE_TYPE_ID, version: 1, config: { geometry: 'procedural-mech' }, parameters: Object.fromEntries(moduleKeys.map(key => [key, parameters.find(p => p.id === id(key))!.defaultValue!])), parameterBindings: bindings }],
  scene: { roots: [cinema2Ref(root)], nodes: [{ id: root, kind: 'group', coordinateSpace: 'world' }, { id: node, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId) }] },
  layers: [{ id: layer, label: 'Skull mech', source: cinema2Ref(root), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{ id: camera, label: 'Hangar front', projection: 'perspective', fovDegrees: LIL_BOY_CAMERA.fovDegrees, minAspect: 16 / 9, near: .1, far: 60, transform: { position: LIL_BOY_CAMERA.position }, target: LIL_BOY_CAMERA.target, rig: { kind: 'static' }, motion: { idleMotion: true, tempo: { referenceBpm: 120, weave: .03, bob: .02 }, drift: { position: .12, target: .02, rollDegrees: .1, fovDegrees: .3, speed: .08, seed: 529 } }, controls: { tempoSync: bind('bpm-sync') }, safety: { minPosition: [-.6, -.4, 7.3], maxPosition: [.6, .4, 8.5], maxTargetOffset: [.1, .1, .1], minFovDegrees: 38, maxFovDegrees: 42 } }],
  defaults: { camera: cinema2Ref(camera) },
  environment: { backgroundColor: LIL_BOY_PALETTE.background, exposure: 1, controls: { backgroundColor: bind('background') } },
  lighting: { lights: [
    { id: cinema2StableId<Cinema2LightId>('lil-boy-fill'), type: 'ambient', color: [1, 1, 1, 1], intensity: .14 },
    { id: cinema2StableId<Cinema2LightId>('lil-boy-key'), type: 'spot', color: [1, 1, 1, 1], intensity: .75, transform: { position: [-3, 6, 6] }, targetNode: cinema2Ref(root), config: { range: 22, coneAngleDegrees: 50, penumbra: .9, threeShadow: true } },
    { id: cinema2StableId<Cinema2LightId>('lil-boy-rim'), type: 'point', color: [.9, .95, 1, 1], intensity: .8, transform: { position: [4, 3, -3] }, config: { range: 14 } },
  ] },
  effects: [
    { id: bloom, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.2, knee: .3, intensity: .45, spread: .6, levels: 4, clampMax: 10 }, parameterBindings: { intensity: bind('bloom') } },
    { id: finish, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: .6, exposure: 1, contrast: 1.1, saturation: .9, vignette: .3, grain: .01, aberration: 0 }, parameterBindings: { mix: bind('finish') } },
  ],
  choreography: { tempoSyncParameter: bind('bpm-sync'), rules: [] },
  render: {
    targets: [viewportTarget('scene', true), viewportTarget('bloom')],
    passes: [
      { id: passId('scene'), kind: 'scene', layers: [cinema2Ref(layer)], outputs: [{ id: slotId('scene-color'), target: cinema2Ref(targetId('scene')), attachment: 'color' }, { id: slotId('scene-depth'), target: cinema2Ref(targetId('scene')), attachment: 'depth' }] },
      effectPass('bloom', 'scene', true), effectPass('finish', 'bloom', false),
    ],
    outputPass: cinema2Ref(passId('finish')),
  },
  output: { renderPass: cinema2Ref(passId('finish')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const mod = (key: string) => cinema2AutoTargets.module(moduleId, key)
/** Auto Performance: the spinner speeds up with momentum, the flames grow with energy, the eyes flare on peaks; the catalog's coverage step drives the rest. */
export const CINEMA2_LIL_BOY_PRESET_MANIFEST = withCinema2MoodDrives(manifest, { idPrefix: 'lil-boy-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'), drives: [
  { id: 'spin', target: mod('gun-spin'), source: 'mood.momentum', operation: 'multiply', value: 1.4 },
  { id: 'flame', target: mod('flame-length'), source: 'mood.energy', operation: 'multiply', value: 1.3 },
  { id: 'eyes', target: mod('eye-glow'), source: 'mood.peak', operation: 'multiply', value: 1.5 },
  { id: 'silence', target: mod('intensity'), source: 'mood.silence', operation: 'multiply', value: .3 },
] })
