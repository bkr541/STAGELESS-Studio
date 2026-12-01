import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { CINEMA2_ROBOTIC_BIRTH_ASSET_ID, CINEMA2_ROBOTIC_BIRTH_MODULE_TYPE_ID, ROBOTIC_BIRTH_CAMERA, ROBOTIC_BIRTH_PALETTE } from '../modules/roboticBirth/RoboticBirthDomain'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

/**
 * ROBOTIC BIRTH: two articulated chrome prosthetic hands (the shipped Etherium Hand Prosthetic, CC BY 4.0) cradling a newborn core of
 * light, in haze. This pass is the 3D element and its
 * beat-locked idle performance; pattern programs and Audio Intelligence choreography come next (see docs/cinema2-robotic-birth.md).
 */
export const CINEMA2_ROBOTIC_BIRTH_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.robotic-birth')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`robotic-birth-${name}`)
const bind = (name: string) => cinema2Ref(id(name))
const moduleId = cinema2StableId<Cinema2ModuleId>('robotic-birth-system')
const root = cinema2StableId<Cinema2SceneNodeId>('robotic-birth-root'), node = cinema2StableId<Cinema2SceneNodeId>('robotic-birth-hands')
const layer = cinema2StableId<Cinema2LayerId>('robotic-birth-world'), camera = cinema2StableId<Cinema2CameraId>('robotic-birth-camera')
const effectId = (name: string) => cinema2StableId<Cinema2EffectId>(`robotic-birth-${name}`)
const bloom = effectId('bloom'), finish = effectId('finish'), atmosphere = effectId('atmosphere')

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({ id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order, exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const })
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string, manual = false): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step: .01, modulatable: !manual, choreographable: !manual })
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue })

const COLORS = { background: 'Background', joints: 'Joint Lights', core: 'Core' } as const
const parameters: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor move the controls with the music.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Lock the hands and the core heartbeat to the track tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, .85, 0, 1, 'Overall brightness of the core and the joint lights.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, .75, 0, 1, 'Strength of the musical contributions.', true),
  slider('reach', 'Reach', 'design', 'Hands', 1, .6, 0, 1, 'How close the two hands come to the core.'),
  slider('finger-curl', 'Finger Curl', 'design', 'Hands', 2, .55, 0, 1, 'How tightly the fingers close around the core.'),
  slider('finger-motion', 'Finger Motion', 'design', 'Hands', 3, .6, 0, 1, 'Ripple of the fingers opening and closing one after another.'),
  slider('wrist-motion', 'Wrist Motion', 'design', 'Hands', 4, .5, 0, 1, 'Slow roll and bend of both wrists.'),
  slider('animation-rate', 'Animation Rate', 'design', 'Hands', 5, 1, .25, 2, 'Speed of the beat-locked performance.'),
  slider('core-size', 'Core Size', 'design', 'Core', 1, 1, .6, 1.5, 'Size of the core of light between the hands.'),
  slider('core-pulse', 'Core Pulse', 'design', 'Core', 2, .7, 0, 1, 'Heartbeat of the core on every beat, stronger on each bar.'),
  slider('core-rays', 'Core Rays', 'design', 'Core', 3, .6, 0, 1, 'Light rays turning around the core.'),
  slider('core-light', 'Core Light', 'effects', 'Lighting', 1, .8, 0, 1, 'Warm light the core casts on the hands, and its halo.'),
  slider('joint-lights', 'Joint Lights', 'effects', 'Lighting', 2, .7, 0, 1, 'Amber lights in the joints, fingertips and forearms.'),
  slider('reflection', 'Reflection', 'effects', 'Lighting', 3, .8, 0, 1, 'Studio reflections on the chrome.'),
  slider('bloom', 'Bloom', 'effects', 'Finish', 1, .5, 0, 1, 'Glow around the core and the joint lights.'),
  slider('atmosphere', 'Atmosphere', 'effects', 'Finish', 3, .3, 0, 1, 'Haze and light shafts around the hands.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Finish', 2, .7, 0, 1, 'Contrast, vignette and grain.'),
  ...Object.entries(COLORS).map(([key, label], i): Cinema2ParameterManifest => ({ ...base(key, label, 'palette', 'Colors', i + 1, `${label} colour.`), type: 'color', defaultValue: ROBOTIC_BIRTH_PALETTE[key as keyof typeof ROBOTIC_BIRTH_PALETTE] })),
]
const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'reach', 'finger-curl', 'finger-motion', 'wrist-motion', 'animation-rate', 'core-size', 'core-pulse', 'core-rays', 'core-light', 'joint-lights', 'reflection', 'background', 'joints', 'core']
const bindings = Object.fromEntries(moduleKeys.map(key => [key, bind(key)]))

const targetId = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`robotic-birth-${name}-target`)
const passId = (name: string) => cinema2StableId<Cinema2RenderPassId>(`robotic-birth-${name}-pass`)
const slotId = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`robotic-birth-${name}`)
const viewportTarget = (name: string, depth = false) => ({ id: targetId(name), descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) }, ownership: 'transient' as const })
const effectPass = (name: string, after: string, output: boolean, depth = false) => ({ id: passId(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(passId(after))], effect: cinema2Ref(effectId(name)), inputs: [{ id: slotId(`${name}-color-input`), source: { pass: cinema2Ref(passId(after)), output: slotId(`${after}-color`) }, attachment: 'color' as const }, ...(depth ? [{ id: slotId(`${name}-depth-input`), source: { pass: cinema2Ref(passId('scene')), output: slotId('scene-depth') }, attachment: 'depth' as const }] : [])], ...(output ? { outputs: [{ id: slotId(`${name}-color`), target: cinema2Ref(targetId(name)), attachment: 'color' as const }] } : {}) })

const manifest: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_ROBOTIC_BIRTH_PRESET_ID, revision: 1,
  metadata: { name: 'ROBOTIC BIRTH', author: 'STAGELESS', category: 'Architecture', description: 'Two articulated chrome prosthetic hands, one reaching down and one reaching up, cradling a pulsing core of warm light in haze.', tags: ['3d', 'procedural', 'mechanical', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(capability => ({ id: capability, requirement: 'required' as const, purpose: 'World-space prosthetic hands and their core of light.' })),
    ...(['render.hdr', 'audio.transport', 'music.beat'] as const).map(capability => ({ id: capability, requirement: 'optional' as const, purpose: 'HDR glow and the shared tempo the performance follows.' })),
  ],
  parameters,
  modules: [{ id: moduleId, typeId: CINEMA2_ROBOTIC_BIRTH_MODULE_TYPE_ID, version: 1, config: { asset: CINEMA2_ROBOTIC_BIRTH_ASSET_ID }, parameters: Object.fromEntries(moduleKeys.map(key => [key, parameters.find(p => p.id === id(key))!.defaultValue!])), parameterBindings: bindings }],
  scene: { roots: [cinema2Ref(root)], nodes: [{ id: root, kind: 'group', coordinateSpace: 'world' }, { id: node, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId) }] },
  layers: [{ id: layer, label: 'Robotic hands', source: cinema2Ref(root), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{ id: camera, label: 'Birth close-up', projection: 'perspective', fovDegrees: ROBOTIC_BIRTH_CAMERA.fovDegrees, minAspect: 16 / 9, near: .1, far: 60, transform: { position: ROBOTIC_BIRTH_CAMERA.position }, target: ROBOTIC_BIRTH_CAMERA.target, rig: { kind: 'static' }, motion: { idleMotion: true, tempo: { referenceBpm: 120, weave: .03, bob: .02 }, drift: { position: .12, target: .02, rollDegrees: .15, fovDegrees: .3, speed: .08, seed: 417 } }, controls: { tempoSync: bind('bpm-sync') }, safety: { minPosition: [.3, -.95, 4.1], maxPosition: [1.3, 0, 4.9], maxTargetOffset: [.1, .1, .1], minFovDegrees: 32, maxFovDegrees: 36 } }],
  defaults: { camera: cinema2Ref(camera) },
  environment: { backgroundColor: ROBOTIC_BIRTH_PALETTE.background, exposure: 1, controls: { backgroundColor: bind('background') } },
  lighting: { lights: [
    // Low cool fill, a soft cool key from high left with shadows, a cool rim behind for chrome edges, and a hazy shaft from above.
    { id: cinema2StableId<Cinema2LightId>('robotic-birth-fill'), type: 'ambient', color: [.55, .64, .76, 1], intensity: .06 },
    { id: cinema2StableId<Cinema2LightId>('robotic-birth-key'), type: 'spot', color: [.82, .88, 1, 1], intensity: .8, transform: { position: [-4, 6, 4] }, targetNode: cinema2Ref(root), config: { range: 20, coneAngleDegrees: 40, penumbra: .9, threeShadow: true } },
    { id: cinema2StableId<Cinema2LightId>('robotic-birth-rim'), type: 'point', color: [.55, .72, 1, 1], intensity: 1.2, transform: { position: [3, 2.5, -3.5] }, config: { range: 14 } },
    { id: cinema2StableId<Cinema2LightId>('robotic-birth-shaft'), type: 'spot', color: [1, .78, .55, 1], intensity: .5, transform: { position: [-1.5, 8, -2] }, targetNode: cinema2Ref(root), config: { range: 22, coneAngleDegrees: 30, penumbra: .85, scatter: true } },
  ] },
  effects: [
    { id: atmosphere, typeId: CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: .3, density: .02, beamIntensity: .55, mistAmount: .08, mistHeight: 1.2, mistFloor: -4, floorY: -4, floorReflection: 0, anisotropy: .45, occlusion: .8, ambientHaze: .02, noiseScale: .45, noiseStrength: .3, drift: .04, maxDistance: 30, reactivity: 0 }, parameterBindings: { mix: bind('atmosphere') } },
    { id: bloom, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: 1, threshold: 1, knee: .3, intensity: .5, spread: .7, levels: 4, clampMax: 10 }, parameterBindings: { intensity: bind('bloom') } },
    { id: finish, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 2, scope: 'output', parameters: { mix: .7, exposure: 1, contrast: 1.22, saturation: .88, vignette: .42, grain: .014, aberration: 0 }, parameterBindings: { mix: bind('finish') } },
  ],
  choreography: { tempoSyncParameter: bind('bpm-sync'), rules: [] },
  render: {
    targets: [viewportTarget('scene', true), viewportTarget('atmosphere'), viewportTarget('bloom')],
    passes: [
      { id: passId('scene'), kind: 'scene', layers: [cinema2Ref(layer)], outputs: [{ id: slotId('scene-color'), target: cinema2Ref(targetId('scene')), attachment: 'color' }, { id: slotId('scene-depth'), target: cinema2Ref(targetId('scene')), attachment: 'depth' }] },
      effectPass('atmosphere', 'scene', true, true), effectPass('bloom', 'atmosphere', true), effectPass('finish', 'bloom', false),
    ],
    outputPass: cinema2Ref(passId('finish')),
  },
  output: { renderPass: cinema2Ref(passId('finish')), colorSpace: 'srgb', alphaMode: 'opaque' },
}

const mod = (key: string) => cinema2AutoTargets.module(moduleId, key)
/** Auto Performance: the hands close in through builds and the core flares on peaks; the catalog's coverage step drives the rest. */
export const CINEMA2_ROBOTIC_BIRTH_PRESET_MANIFEST = withCinema2MoodDrives(manifest, { idPrefix: 'robotic-birth-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'), drives: [
  { id: 'reach', target: mod('reach'), source: 'mood.build', operation: 'multiply', value: 1.3 },
  { id: 'curl', target: mod('finger-curl'), source: 'mood.tension', operation: 'multiply', value: 1.3 },
  { id: 'core', target: mod('core-light'), source: 'mood.peak', operation: 'multiply', value: 1.4 },
  { id: 'silence', target: mod('intensity'), source: 'mood.silence', operation: 'multiply', value: .3 },
] })
