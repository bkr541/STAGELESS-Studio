import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2CameraId, type Cinema2DesignParentGroup, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_LIL_BOY_MODULE_TYPE_ID, LIL_BOY_CAMERA, LIL_BOY_PALETTE } from '../modules/lilBoy/LilBoyDomain'
import { LIL_BOY_PATTERNS } from '../modules/lilBoy/LilBoyPatterns'
import { LIL_BOY_AUDIO_CHANNELS, lilBoyChoreography } from './Cinema2LilBoyChoreography'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'

/** Production combat choreography: original mech, paired sentinels, five pooled rays and shared musical authority. */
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

const choice = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: string, options: readonly { value: string; label: string }[], description: string): Cinema2ParameterManifest => ({ ...base(name, label, parent, group, order, description), type: 'enum', defaultValue, options })

const COLORS = { background: 'Background', body: 'Body', trim: 'Trim', glow: 'Lights', flame: 'Silver Metal' } as const
const parameters: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let the shared Mood Conductor move the controls with the music.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Lock the hover, the grin, the guns and the lights to the track tempo.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, .85, 0, 1, 'Brightness of the red inlays, eyes and local spill sources.'),
  slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, .75, 0, 1, 'Strength of the musical contributions.', true),
  {...choice('motion-safety', 'Motion Safety', 'master-controls', 'Playback', 5, 'full', [{ value: 'full', label: 'Full Motion' }, { value: 'reduced', label: 'Reduced Motion' }, { value: 'lockoff', label: 'Lock Off' }], 'Bound character travel and the shared camera; Lock Off holds geometry and disables moving rays.'),exposure:'hidden' as const},
  choice('pattern', 'Pattern', 'design', 'Pattern', 1, 'patrol', LIL_BOY_PATTERNS, 'Choose a native combat, formation and laser program.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance only on a new shared musical event; manual Pattern selection remains immediate.'),
  { ...choice('trigger', 'Trigger', 'design', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'The shared musical event that advances the base pattern.'), visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  slider('hover', 'Hover', 'design', 'Mech', 1, .6, 0, 1, 'Height of the slow bob over the pad.'),
  slider('sway', 'Look Around', 'design', 'Mech', 2, .5, 0, 1, 'How far the skull turns and tilts as it looks around.'),
  slider('grin', 'Grin Motion', 'design', 'Mech', 4, 1, 0, 1, 'Mechanical chomp amount, accented by snares; zero holds the jaw.'),
  slider('face-motion', 'Face Motion', 'design', 'Mech', 5, .75, 0, 1, 'Independent head, eye-tracking and brow expression; zero holds a neutral face.'),
  toggle('blinking', 'Blinking', 'design', 'Mech', 6, true, 'Physical eyelids briefly close on the shared performance phase. Face Motion zero also disables blinking.'),
  slider('animation-rate', 'Animation Rate', 'design', 'Mech', 3, 1, .25, 2, 'Speed of the beat-locked performance.'),
  slider('gun-spin', 'Spinner Speed', 'design', 'Weapons', 1, .6, 0, 1, 'Turn speed of the six-barrel spinner.'),
  slider('recoil', 'Cannon Recoil', 'design', 'Weapons', 2, .6, 0, 1, 'Kick of the twin cannon barrels (upper on the bar, lower two beats later).'),
  slider('weapon-aim', 'Weapon Tracking', 'design', 'Weapons', 3, 1, 0, 1, 'Physical gun-mount tracking; zero keeps the authored outward gun angles.'),
  toggle('main-lasers', 'Main Lasers', 'design', 'Weapons', 4, true, 'Allow the main guns to fire on musical kick, snare and downbeat accents.'),
  choice('camera-mode', 'Camera View', 'design', 'Camera', 1, 'orbit', [{ value: 'orbit', label: 'Orbit' }, { value: 'home', label: 'Front' }, { value: 'manual', label: 'Manual' }], 'Circle the complete 3D flight bay, hold the original front view, or choose a manual orbit angle.'),
  slider('camera-distance', 'Distance', 'design', 'Camera', 4, 9.2, 7.5, 14, 'Manual orbit distance around the complete formation.', true),
  slider('camera-heading', 'Heading', 'design', 'Camera', 5, 0, -180, 180, 'Manual world-space heading.', true),
  slider('camera-elevation', 'Elevation', 'design', 'Camera', 6, 10, -5, 35, 'Manual elevation above the docking pads.', true),
  toggle('camera-motion', 'Camera Motion', 'design', 'Camera', 2, true, 'Authorize the shared orbit camera and musical build/drop accents.'),
  slider('camera-amount', 'Camera Amount', 'design', 'Camera', 3, .4, 0, 1, 'Bounds shared camera travel and lens accents; zero holds the camera.'),
  slider('flame-length', 'Thruster Extension', 'design', 'Thrusters', 1, 1, .3, 1.6, 'Extension of the three brushed metal thruster cones.'),
  toggle('sentinels-visible', 'Sentinels Visible', 'design', 'Sentinels', 1, true, 'Show the two hovering companions on either side of LIL BOY.'),
  slider('sentinel-scale', 'Sentinel Size', 'design', 'Sentinels', 2, .60, .45, .70, 'Size of both armored sentinels and their landing rings.'),
  slider('sentinel-spread', 'Sentinel Spacing', 'design', 'Sentinels', 3, 3.75, 3.45, 3.95, 'Distance from the main creature, clear of its weapons.'),
  slider('sentinel-motion', 'Sentinel Motion', 'design', 'Sentinels', 4, .60, 0, 1, 'Aiming, hovering and firing recoil on the shared musical phase; zero holds both bodies still.'),
  toggle('sentinel-lasers', 'Sentinel Lasers', 'design', 'Sentinels', 5, true, 'Allow the hovering sentinels to charge and fire toward the camera and across the stage.'),
  slider('laser-power', 'Laser Power', 'effects', 'Lasers', 1, .75, 0, 1, 'Brightness of the world-space beams, muzzle rings and impact sparks; zero extinguishes all attacks.'),
  slider('laser-width', 'Laser Width', 'effects', 'Lasers', 2, 1, .35, 2, 'Thickness of the red beam cores and surrounding light sheaths.'),
  slider('sentinel-lights', 'Sentinel Lights', 'effects', 'Lighting', 5, .75, 0, 1, 'Red cores, perimeter strips, thrusters and landing rings; zero extinguishes their emitters.'),
  slider('eye-glow', 'Eye Glow', 'effects', 'Lighting', 1, .6, 0, 1, 'Light deep in the eye sockets, pulsing on the beat.'),
  slider('panel-lights', 'Panel Lights', 'effects', 'Lighting', 2, .7, 0, 1, 'Red collar, cap, weapon and thruster inlays, and the war bay light channels.'),
  slider('pad-light', 'Pad Light', 'effects', 'Lighting', 3, .7, 0, 1, 'The hover pad ring, pulsing on the beat.'),
  slider('reflection', 'Reflection', 'effects', 'Lighting', 4, .12, 0, 1, 'Studio reflections on the body.'),
  slider('bloom', 'Bloom', 'effects', 'Finish', 1, .26, 0, 1, 'Restrained halo around the red energy sources.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Finish', 2, .6, 0, 1, 'Contrast, vignette and grain.'),
  ...Object.entries(COLORS).map(([key, label], i): Cinema2ParameterManifest => ({ ...base(key, label, 'palette', 'Colors', i + 1, `${label} colour.`), type: 'color', defaultValue: LIL_BOY_PALETTE[key as keyof typeof LIL_BOY_PALETTE] })),
]
const moduleKeys = ['auto-performance', 'bpm-sync', 'intensity', 'reactivity', 'motion-safety', 'pattern', 'pattern-change', 'trigger', 'grin', 'face-motion', 'blinking', 'weapon-aim', 'main-lasers', 'hover', 'sway', 'animation-rate', 'gun-spin', 'recoil', 'flame-length', 'sentinels-visible', 'sentinel-scale', 'sentinel-spread', 'sentinel-motion', 'sentinel-lights', 'sentinel-lasers', 'laser-power', 'laser-width', 'eye-glow', 'panel-lights', 'pad-light', 'reflection', 'bloom', 'background', 'body', 'trim', 'glow', 'flame']
const bindings = Object.fromEntries(moduleKeys.map(key => [key, bind(key)]))

const targetId = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`lil-boy-${name}-target`)
const passId = (name: string) => cinema2StableId<Cinema2RenderPassId>(`lil-boy-${name}-pass`)
const slotId = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`lil-boy-${name}`)
const viewportTarget = (name: string, depth = false) => ({ id: targetId(name), descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(depth ? { depthFormat: 'depth24' as const } : {}) }, ownership: 'transient' as const })
const effectPass = (name: string, after: string, output: boolean) => ({ id: passId(name), kind: 'fullscreen' as const, dependsOn: [cinema2Ref(passId(after))], effect: cinema2Ref(effectId(name)), inputs: [{ id: slotId(`${name}-color-input`), source: { pass: cinema2Ref(passId(after)), output: slotId(`${after}-color`) }, attachment: 'color' as const }], ...(output ? { outputs: [{ id: slotId(`${name}-color`), target: cinema2Ref(targetId(name)), attachment: 'color' as const }] } : {}) })

const manifest: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_LIL_BOY_PRESET_ID, revision: 1,
  metadata: { name: 'LIL BOY', author: 'STAGELESS', category: 'Architecture', description: 'A chunky faceted skull mech in a cap, grinning, with a six-barrel spinner, a twin cannon and three thrusters holding it over a lit pad inside an armored octagon war bay. It turns to keep watching the camera.', tags: ['3d', 'procedural', 'mechanical', 'character', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(capability => ({ id: capability, requirement: 'required' as const, purpose: 'Native world-space skull mech and hover pad.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(capability => ({ id: capability, requirement: 'optional' as const, purpose: 'HDR glow and the shared tempo the performance follows.' })),
  ],
  parameters,
  modules: [{ id: moduleId, typeId: CINEMA2_LIL_BOY_MODULE_TYPE_ID, version: 1, config: { geometry: 'procedural-mech' }, parameters: { ...Object.fromEntries(moduleKeys.map(key => [key, parameters.find(p => p.id === id(key))!.defaultValue!])), ...Object.fromEntries(LIL_BOY_AUDIO_CHANNELS.map(key => [key, 0])) }, parameterBindings: bindings }],
  scene: { roots: [cinema2Ref(root)], nodes: [{ id: root, kind: 'group', coordinateSpace: 'world' }, { id: node, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId) }] },
  layers: [{ id: layer, label: 'Skull mech', source: cinema2Ref(root), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{
    id: camera, label: 'Flight bay orbit', projection: 'perspective', fovDegrees: LIL_BOY_CAMERA.fovDegrees, minAspect: 16 / 9, near: .1, far: 70,
    transform: { position: LIL_BOY_CAMERA.position }, target: LIL_BOY_CAMERA.target,
    rig: { kind: 'orbit', radius: 9.2, azimuthDegrees: 0, elevationDegrees: 10, angularVelocityDegreesPerSecond: 36 },
    rigVariants: {
      orbit: { kind: 'orbit', radius: 9.2, azimuthDegrees: 0, elevationDegrees: 10, angularVelocityDegreesPerSecond: 36 },
      home: { kind: 'static' },
      manual: { kind: 'orbit', radius: 9.2, azimuthDegrees: 0, elevationDegrees: 10, angularVelocityDegreesPerSecond: 0 },
    },
    motion: { idleMotion: false, tempo: { referenceBpm: 120, minRate: .5, maxRate: 1.5, weave: .025, bob: .015 } },
    smoothingMs: 160,
    controls: { rigMode: bind('camera-mode'), motionSpeed: bind('camera-amount'), orbitRadius: bind('camera-distance'), orbitAzimuthDegrees: bind('camera-heading'), orbitElevationDegrees: bind('camera-elevation'), motionEnabled: bind('camera-motion'), motionAmount: bind('camera-amount'), masterMotionAmount: bind('camera-amount'), motionSafety: bind('motion-safety'), tempoSync: bind('bpm-sync') },
    safety: { minPosition: [-14, -4, -14], maxPosition: [14, 9, 14], maxTargetOffset: [.2, .2, .2], minFovDegrees: 38, maxFovDegrees: 43 },
  }],
  defaults: { camera: cinema2Ref(camera) },
  environment: { backgroundColor: LIL_BOY_PALETTE.background, exposure: 1, controls: { backgroundColor: bind('background') } },
  lighting: { lights: [
    { id: cinema2StableId<Cinema2LightId>('lil-boy-fill'), type: 'ambient', color: [1, 1, 1, 1], intensity: .04 },
    { id: cinema2StableId<Cinema2LightId>('lil-boy-key'), type: 'spot', color: [1, 1, 1, 1], intensity: 1.0, transform: { position: [-3, 4, 5] }, targetNode: cinema2Ref(root), config: { range: 22, coneAngleDegrees: 50, penumbra: .9, threeShadow: true } },
    { id: cinema2StableId<Cinema2LightId>('lil-boy-back-fill'), type: 'point', color: [.72, .79, .9, 1], intensity: .7, transform: { position: [-4, 3, -5] }, config: { range: 16 } },
    { id: cinema2StableId<Cinema2LightId>('lil-boy-rim'), type: 'point', color: [.72, .82, 1, 1], intensity: 1.2, transform: { position: [4, 2, -2] }, config: { range: 14 } },
  ] },
  effects: [
    { id: bloom, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output', parameters: { mix: 1, threshold: 1.05, knee: .25, intensity: .26, spread: .40, levels: 4, clampMax: 10 }, parameterBindings: { intensity: bind('bloom') } },
    { id: finish, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output', parameters: { mix: .6, exposure: 1, contrast: 1.12, saturation: 1.05, vignette: .25, grain: 0, aberration: 0 }, parameterBindings: { mix: bind('finish') } },
  ],
  choreography: { tempoSyncParameter: bind('bpm-sync'), rules: lilBoyChoreography(moduleId, camera) },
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
export const CINEMA2_LIL_BOY_PRESET_MANIFEST = withCinema2MoodDrives(manifest, { idPrefix: 'lil-boy-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'), patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') }, drives: [
  { id: 'spin', target: mod('gun-spin'), source: 'mood.momentum', operation: 'multiply', value: 1.4 },
  { id: 'flame', target: mod('flame-length'), source: 'mood.energy', operation: 'multiply', value: 1.3 },
  { id: 'eyes', target: mod('eye-glow'), source: 'mood.peak', operation: 'multiply', value: 1.5 },
  { id: 'face', target: mod('face-motion'), source: 'mood.activity', operation: 'multiply', value: 1.25 },
  { id: 'escort', target: mod('sentinel-motion'), source: 'mood.activity', operation: 'multiply', value: 1.3 },
  { id: 'hover', target: mod('hover'), source: 'mood.energy', operation: 'multiply', value: 1.25 },
  { id: 'rays', target: mod('laser-power'), source: 'mood.shock', operation: 'multiply', value: 1.4 },
  { id: 'bloom', target: cinema2AutoTargets.effect(bloom, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.3 },
  ...['gun-spin','hover','sentinel-motion','flame-length','eye-glow','laser-power','intensity'].map(key => ({ id: `quiet-${key}`, target: mod(key), source: 'mood.silence' as const, operation: 'multiply' as const, value: .1 })),
  { id: 'quiet-bloom', target: cinema2AutoTargets.effect(bloom, 'intensity'), source: 'mood.silence', operation: 'multiply', value: .1 },
  { id: 'silence', target: mod('intensity'), source: 'mood.silence', operation: 'multiply', value: .3 },
] })
