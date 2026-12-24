import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest,
  type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightGroupId, type Cinema2LightId,
  type Cinema2ModuleId, type Cinema2NativePresetManifest,
  type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId,
  type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId,
  type Cinema2SceneNodeId,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { cinema2LightRigHit, cinema2LightRigRamp } from './Cinema2LightRigAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import {
  CINEMA2_OPENDECKS_DEFAULT_TEXT, CINEMA2_OPENDECKS_FONTS, CINEMA2_OPENDECKS_MODULE_TYPE_ID, CINEMA2_OPENDECKS_TEXT_MAX_CHARACTERS,
} from '../modules/Cinema2OpendecksTextModule'
import { CINEMA2_THREE_SEGMENT_PATTERNS, type Cinema2ThreeSegmentPattern } from '../modules/three/Cinema2ThreeSegmentLighting'
import { CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from '../modules/three/Cinema2ThreeEnvironmentRegistry'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'

export const CINEMA2_OPENDECKS_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.opendecks')
export const CINEMA2_OPENDECKS_ASSET_ID = 'cinema2-opendecks'
export const opendecksParameterId = (name: string) => cinema2StableId<Cinema2ParameterId>(`opendecks-${name}`)

/** The model's part (mesh) names: the black outline slab, then the colour layers in the order they stack, the USB with its typed text, then the backdrop. */
export const CINEMA2_OPENDECKS_PARTS = Object.freeze(['outline', 'sunburst', 'open', 'decks', 'cable', 'bulldog', 'usb', 'text', 'granite', 'rings', 'dots'] as const)
/** The USB outline and the typed letters take part in the choreography: the outline is a feed (energy enters at the plug and runs along the stick), the letters its core. */
export const CINEMA2_OPENDECKS_TEXT_PARTS = Object.freeze(['usb', 'text'] as const)
const FONT_LABELS: Readonly<Record<typeof CINEMA2_OPENDECKS_FONTS[number], string>> = Object.freeze({ anton: 'Anton', stageless: 'STAGELESS', moka: 'Moka' })

/** The lit background: the LED dot grid and the concentric LED rings, both lit one segment at a time by the shared segment lighting. */
export const CINEMA2_OPENDECKS_LIGHT_PARTS = Object.freeze(['dots', 'rings'] as const)
export const CINEMA2_OPENDECKS_DEFAULT_PATTERN: Cinema2ThreeSegmentPattern = 'energyFlow'
export const CINEMA2_OPENDECKS_DEFAULT_LIGHT_COLOR = Object.freeze([.98, .79, 0, 1] as const)
export const CINEMA2_OPENDECKS_LIGHT_STRENGTH = 3.2
const PATTERN_LABELS: Readonly<Record<Cinema2ThreeSegmentPattern, string>> = Object.freeze({
  energyFlow: 'Outward Pulse', ringChase: 'Ring Chase', split: 'Split', pulse: 'Pulse', coreDischarge: 'Core Discharge', routeRelay: 'Route Relay',
})

const moduleId = cinema2StableId<Cinema2ModuleId>('opendecks-scene')
const root = cinema2StableId<Cinema2SceneNodeId>('opendecks-root')
const lightTarget = cinema2StableId<Cinema2SceneNodeId>('opendecks-light-target')
const model = cinema2StableId<Cinema2SceneNodeId>('opendecks-model')
const layer = cinema2StableId<Cinema2LayerId>('opendecks-world')
const camera = cinema2StableId<Cinema2CameraId>('opendecks-camera')
const finish = cinema2StableId<Cinema2EffectId>('opendecks-finish')
const target = cinema2StableId<Cinema2RenderTargetId>('opendecks-scene-target')
const scenePass = cinema2StableId<Cinema2RenderPassId>('opendecks-scene-pass')
const finishPass = cinema2StableId<Cinema2RenderPassId>('opendecks-finish-pass')
const sceneColor = cinema2StableId<Cinema2RenderSlotId>('opendecks-scene-color')
const sceneDepth = cinema2StableId<Cinema2RenderSlotId>('opendecks-scene-depth')
const finishInput = cinema2StableId<Cinema2RenderSlotId>('opendecks-finish-input')
const ref = (name: string) => cinema2Ref(opendecksParameterId(name))
const keyGroup = cinema2StableId<Cinema2LightGroupId>('opendecks-key-light')
const accentGroup = cinema2StableId<Cinema2LightGroupId>('opendecks-accent-lights')
const keyLightId = cinema2StableId<Cinema2LightId>('opendecks-key')
const rimLightId = cinema2StableId<Cinema2LightId>('opendecks-rim')
const fillLightId = cinema2StableId<Cinema2LightId>('opendecks-fill')
const ruleId = (value: string) => cinema2StableId<Cinema2ChoreographyRuleId>(value)
const actionId = (value: string) => cinema2StableId<Cinema2ChoreographyActionId>(value)
export const CINEMA2_OPENDECKS_AUTO_PERFORMANCE_ID = opendecksParameterId('auto-performance')
export const CINEMA2_OPENDECKS_BPM_SYNC_ID = opendecksParameterId('bpm-sync')
export const CINEMA2_OPENDECKS_REACTIVITY_ID = opendecksParameterId('reactivity')

/**
 * The resting light is dim and the music brings it up: the key spot (which raises the logo layers, the USB and its letters off the black wall) and the
 * cool rim rest low, so the scene sits almost black, and the choreography swells them on the beat, through a build and on a drop.
 */
const REST_LIGHT = Object.freeze({ key: .08, rim: .02, fill: .015 })

const base = { section: 'Design', exposure: 'primary', persistence: 'preset', reset: 'authored-default' } as const
function number(name: string, label: string, group: Cinema2ParameterManifest['designParentGroup'], value: number, min: number, max: number, order: number): Cinema2ParameterManifest {
  return { ...base, id: opendecksParameterId(name), label, type: 'float', defaultValue: value, min, max, step: .01, designParentGroup: group, order }
}

/** A spot lighting the logo's centre; the flagged one casts shadows (medium and high quality only). */
function spot(name: string, position: readonly [number, number, number], intensity: number, color: readonly [number, number, number, number], coneAngleDegrees: number, shadow = false) {
  return {
    id: cinema2StableId<Cinema2LightId>(name), type: 'spot' as const, color, intensity, transform: { position },
    targetNode: cinema2Ref(lightTarget),
    config: { coneAngleDegrees, penumbra: .8, range: 60, ...(shadow ? { threeShadow: true } : {}) },
  }
}

const popTarget = Object.freeze({ kind: 'module' as const, ref: cinema2Ref(moduleId), property: 'letterPop' })
const popRule = (name: string, signal: 'kick' | 'drop' | 'downbeat', capability: 'music.rhythm-events' | 'music.drop' | 'music.downbeat', peak: number, hold: number, release: number, priority: number): Cinema2ChoreographyRuleManifest => Object.freeze({
  id: ruleId(`opendecks-pop-${name}`), priority, strengthParameter: ref('reactivity'),
  source: Object.freeze({ signal, capability }),
  conditions: Object.freeze([{ kind: 'once-per-event' as const }]),
  actions: Object.freeze([Object.freeze({
    id: actionId(`opendecks-pop-${name}-envelope`), target: popTarget, operation: 'envelope' as const, composition: 'add' as const,
    value: peak, envelope: Object.freeze({ attack: 0, hold, release, unit: 'beats' as const }), retrigger: 'restart' as const,
  })]),
})

/**
 * Choreography: selective illumination. The key light swells on each downbeat, lifts through a build and with the song's intensity, and flares on a
 * drop, so the logo layers, the USB and its letters are lit when the music calls for it and fall back toward black between. The USB outline and its
 * letters also stand forward on every kick and drop (`letterPop`), on top of their own segment lighting (feed and core of the background's patterns).
 */
const choreographyRules: readonly Cinema2ChoreographyRuleManifest[] = Object.freeze([
  ...cinema2LightRigHit({ id: 'opendecks-key', group: keyGroup, signal: 'downbeat', peak: .18, attack: 0, hold: .05, release: .9, priority: 40, strengthParameter: ref('reactivity') }),
  ...cinema2LightRigHit({ id: 'opendecks-key-drop', group: keyGroup, signal: 'drop', peak: .4, attack: 0, hold: 1, release: 1.5, priority: 60, strengthParameter: ref('reactivity') }),
  ...cinema2LightRigRamp({ id: 'opendecks-key-build', groups: [keyGroup], source: 'director.build', lift: .16, priority: 30, strengthParameter: ref('reactivity') }),
  ...cinema2LightRigRamp({ id: 'opendecks-key-level', groups: [keyGroup], source: 'director.intensity', lift: .1, priority: 20, strengthParameter: ref('reactivity') }),
  ...cinema2LightRigHit({ id: 'opendecks-rim', group: accentGroup, signal: 'downbeat', peak: .1, attack: 0, hold: .05, release: .9, priority: 40, strengthParameter: ref('reactivity') }),
  popRule('kick', 'kick', 'music.rhythm-events', .55, .05, .6, 50),
  popRule('drop', 'drop', 'music.drop', 1, 1, 1.5, 70),
])

const moduleTarget = (property: string) => cinema2AutoTargets.module(moduleId as string, property)

/**
 * First pass: the supplied OPENDECKS logo as a front-facing relief. The black outline stands proud of a granite wall, the yellow sunburst and cream lettering
 * rise from it, and the microphone plug and bulldog rise highest. The scene rests almost black and is lit selectively by the music (see the
 * choreography), with Auto Performance, BPM Sync and Reactivity as its Master Controls.
 */
const CINEMA2_OPENDECKS_AUTHORED_MANIFEST: Readonly<Cinema2NativePresetManifest> = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  id: CINEMA2_OPENDECKS_PRESET_ID, revision: 1,
  metadata: {
    name: 'OPENDECKS',
    description: 'The OPENDECKS logo as a front-facing relief on polished granite: the black outline, sunburst, lettering, microphone plug and bulldog are real volumes at different heights, so a raking light drops shadows between them. A yellow USB stick below the logo holds your typed text, which changes over on the beat, and the wall, stick and letters light up with the music.',
    author: 'STAGELESS',
    tags: ['3d', 'logo', 'relief', 'granite'],
  },
  capabilities: [
    { id: 'render.webgl2', requirement: 'required', purpose: 'Render the extruded logo and granite wall.' },
    { id: 'render.depth', requirement: 'required', purpose: 'Resolve the stacked layers of the relief.' },
    { id: 'scene.3d', requirement: 'required', purpose: 'Place the relief in a world-space scene.' },
    { id: 'camera.world', requirement: 'required', purpose: 'Frame the relief with an adjustable orbit camera.' },
    { id: 'lighting', requirement: 'required', purpose: 'Light the relief so its raised layers, edges and shadows read as depth.' },
    { id: 'music.downbeat', requirement: 'optional', purpose: 'The key and rim lights swell on each downbeat.' },
    { id: 'music.rhythm-events', requirement: 'optional', purpose: 'Kicks push the USB outline and its letters forward.' },
    { id: 'music.drop', requirement: 'optional', purpose: 'A drop flares the key light and throws the USB and its letters forward.' },
  ],
  parameters: [
    number('exposure', 'Exposure', 'master-controls', 1, .1, 3, 0),
    {
      ...base, id: CINEMA2_OPENDECKS_AUTO_PERFORMANCE_ID, label: 'Auto Performance', type: 'boolean', defaultValue: true, designParentGroup: 'master-controls', order: 1,
      modulatable: false, choreographable: false, automatable: false,
      description: 'Lets the music run the show: it picks the background lighting pattern (a drop fires Core Discharge, a quiet passage breathes with Pulse, a build flows outward, otherwise the patterns rotate every four bars), lifts the key light and the USB and its letters on the beat, and moves the Design and Effects controls with the mood. Off: your Pattern stays and the controls hold their values.',
    },
    {
      ...base, id: CINEMA2_OPENDECKS_REACTIVITY_ID, label: 'Reactivity', type: 'float', defaultValue: 1, min: 0, max: 1, step: .01, designParentGroup: 'master-controls', order: 2,
      modulatable: false, choreographable: false, automatable: false,
      description: 'How hard the scene reacts to the music: the background lights, the key light, and the USB outline and its letters. At 0 everything holds its resting glow.',
    },
    {
      ...base, id: CINEMA2_OPENDECKS_BPM_SYNC_ID, label: 'BPM Sync', type: 'boolean', defaultValue: true, designParentGroup: 'master-controls', order: 3,
      modulatable: false, choreographable: false, automatable: false,
      description: 'On: the lighting patterns, the beat lighting and the text changes lock to the track\'s beat grid. Off: they run at a steady 120 BPM.',
    },
    {
      ...base, id: opendecksParameterId('text'), label: 'Text', type: 'string', defaultValue: CINEMA2_OPENDECKS_DEFAULT_TEXT, designParentGroup: 'design', order: 0,
      description: `The text held by the USB stick, up to ${CINEMA2_OPENDECKS_TEXT_MAX_CHARACTERS} characters. A change lands on the next beat (Animate Text Changes), never instantly.`,
      metadata: { sourceInput: 'text' }, modulatable: false, choreographable: false,
    },
    {
      ...base, id: opendecksParameterId('font'), label: 'Font', type: 'enum', defaultValue: 'anton', designParentGroup: 'design', order: 1,
      description: 'The bundled letter outlines used for the USB text.',
      options: Object.freeze(CINEMA2_OPENDECKS_FONTS.map(value => Object.freeze({ value, label: FONT_LABELS[value] }))),
      metadata: { sourceInput: 'font' },
    },
    { ...number('distance', 'Camera Distance', 'design', 18, 6, 40, 10), group: 'Camera' },
    { ...number('heading', 'Camera Heading', 'design', 0, -35, 35, 11), group: 'Camera' },
    { ...number('elevation', 'Camera Elevation', 'design', 0, -35, 35, 12), group: 'Camera' },
    {
      ...base, id: opendecksParameterId('pattern'), label: 'Pattern', type: 'enum', defaultValue: CINEMA2_OPENDECKS_DEFAULT_PATTERN, designParentGroup: 'design', group: 'Lighting', order: 13,
      description: 'How the background dots and rings light up. Outward Pulse sends a ring of light out from the logo on every beat; Ring Chase circles comets round the rings, neighbouring rings in opposite directions; Split trades left and right; Pulse breathes with the beat; Core Discharge charges inward then fires outward; Route Relay hands accents between bands of dots.',
      options: Object.freeze(CINEMA2_THREE_SEGMENT_PATTERNS.map(value => Object.freeze({ value, label: PATTERN_LABELS[value] }))),
    },
    number('light-strength', 'Light Strength', 'effects', CINEMA2_OPENDECKS_LIGHT_STRENGTH, 0, 8, 19),
    number('contrast', 'Contrast', 'effects', 1, .5, 1.5, 20),
    number('saturation', 'Saturation', 'effects', 1, 0, 2, 21),
    number('temperature', 'Color Temperature', 'palette', 0, -1, 1, 30),
    number('tint', 'Color Tint', 'palette', 0, -1, 1, 31),
    { ...base, id: opendecksParameterId('light-color'), label: 'Light Color', type: 'color', defaultValue: CINEMA2_OPENDECKS_DEFAULT_LIGHT_COLOR, designParentGroup: 'palette', group: 'Lighting', order: 32, description: 'The color of the lit dots and rings.' },
    CINEMA2_QUALITY_MODE_PARAMETER,
  ],
  modules: [{
    id: moduleId, typeId: CINEMA2_OPENDECKS_MODULE_TYPE_ID, version: 1, enabled: true,
    parameters: {
      segmentPattern: CINEMA2_OPENDECKS_DEFAULT_PATTERN, segmentAuto: true, segmentSync: true, segmentFlicker: .12, segmentReactivity: 1, segmentContrast: 2.6, letterPop: 0, environmentIntensity: .1,
      segmentRouteDensity: .55, segmentPulseWidth: .7, segmentDropIntensity: 1,
      segmentStrength: CINEMA2_OPENDECKS_LIGHT_STRENGTH, segmentColor: CINEMA2_OPENDECKS_DEFAULT_LIGHT_COLOR,
      text: CINEMA2_OPENDECKS_DEFAULT_TEXT, font: 'anton',
    },
    parameterBindings: {
      segmentPattern: ref('pattern'), segmentAuto: ref('auto-performance'), segmentSync: ref('bpm-sync'), segmentReactivity: ref('reactivity'), segmentStrength: ref('light-strength'), segmentColor: ref('light-color'), text: ref('text'), font: ref('font'),
    },
    config: {
      instances: [{ asset: CINEMA2_OPENDECKS_ASSET_ID, node: model }],
      parts: CINEMA2_OPENDECKS_PARTS,
      // The dots and rings are the lit field: the segment lighting drives their emission, outward from the logo.
      // The USB outline feeds energy along the stick and its letters are the core it arrives in.
      segments: { dots: 'field', rings: 'field', usb: 'feed', text: 'core' },
      // Every layer shadows the layers below it; the granite and slab catch the shadows.
      shadows: {
        cast: ['outline', 'sunburst', 'open', 'decks', 'cable', 'bulldog', 'usb', 'text'],
        receive: ['granite', 'outline', 'sunburst', 'open', 'decks', 'cable', 'bulldog', 'usb', 'text'],
      },
      environment: CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID,
    },
  }],
  scene: { nodes: [
    { id: root, kind: 'group', coordinateSpace: 'world' },
    { id: model, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId), transform: { scale: [1, 1, 1], position: [0, 0, 0] } },
    // Lights aim a little in front of the wall, at the relief's centre.
    { id: lightTarget, kind: 'group', parent: cinema2Ref(root), transform: { position: [0, -1, .4] } },
  ], roots: [cinema2Ref(root)] },
  layers: [{ id: layer, label: 'OPENDECKS', source: cinema2Ref(root), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{
    id: camera, label: 'Front', projection: 'perspective', fovDegrees: 40, minAspect: 16 / 9, minAspectAnchor: 0,
    near: .1, far: 120, target: [0, -1, .4],
    rig: { kind: 'orbit', radius: 18, azimuthDegrees: 0, elevationDegrees: 0, angularVelocityDegreesPerSecond: 0 },
    controls: { orbitRadius: ref('distance'), orbitAzimuthDegrees: ref('heading'), orbitElevationDegrees: ref('elevation') },
  }],
  environment: { backgroundColor: [.004, .004, .005, 1] },
  lighting: {
    // The key and rim are choreographed groups: they rest low and the music lifts them. The fill stays barely there so the faces never go fully black.
    groups: [
      { id: keyGroup, label: 'Key Light', lights: [cinema2Ref(keyLightId)] },
      { id: accentGroup, label: 'Rim Light', lights: [cinema2Ref(rimLightId)] },
    ],
    lights: [
      // A raking key from the upper left throws each layer's shadow down and to the right; a cool rim and a soft frontal fill keep the faces readable.
      spot('opendecks-key', [-11, 9, 12], REST_LIGHT.key, [1, .96, .9, 1], 46, true),
      spot('opendecks-rim', [12, -6, 9], REST_LIGHT.rim, [.7, .82, 1, 1], 55),
      spot('opendecks-fill', [0, 1, 20], REST_LIGHT.fill, [.9, .91, .93, 1], 50),
    ],
  },
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules: choreographyRules },
  effects: [{
    id: finish, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output',
    parameters: { mix: 1, toneMap: 0, exposure: 1, contrast: 1, saturation: 1, temperature: 0, tint: 0, vignette: .3, grain: 0, aberration: 0 },
    parameterBindings: { exposure: ref('exposure'), contrast: ref('contrast'), saturation: ref('saturation'), temperature: ref('temperature'), tint: ref('tint') },
  }],
  render: {
    targets: [{ id: target, descriptor: { size: { kind: 'viewport' }, colorFormat: 'rgba8', depthFormat: 'depth24' }, ownership: 'transient' }],
    passes: [
      { id: scenePass, kind: 'scene', layers: [cinema2Ref(layer)], outputs: [{ id: sceneColor, target: cinema2Ref(target), attachment: 'color' }, { id: sceneDepth, target: cinema2Ref(target), attachment: 'depth' }] },
      { id: finishPass, kind: 'fullscreen', effect: cinema2Ref(finish), dependsOn: [cinema2Ref(scenePass)], inputs: [{ id: finishInput, source: { pass: cinema2Ref(scenePass), output: sceneColor }, attachment: 'color' }] },
    ], outputPass: cinema2Ref(finishPass),
  },
  defaults: { camera: cinema2Ref(camera) },
  output: { renderPass: cinema2Ref(finishPass), colorSpace: 'srgb', alphaMode: 'opaque' },
}

/**
 * With Auto Performance on, the passage's mood also moves the background routing and how far the USB and its letters stand forward: a peak lifts
 * them and widens the pulses, a calm passage thins the routes. The lighting pattern itself is chosen by the segment lighting (segmentAuto).
 */
export const CINEMA2_OPENDECKS_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = withCinema2MoodDrives(Object.freeze(CINEMA2_OPENDECKS_AUTHORED_MANIFEST), {
  idPrefix: 'opendecks-auto',
  enabledParameter: CINEMA2_OPENDECKS_AUTO_PERFORMANCE_ID,
  strengthParameter: CINEMA2_OPENDECKS_REACTIVITY_ID,
  drives: [
    { id: 'pop-peak', target: moduleTarget('letterPop'), source: 'mood.peak', operation: 'add', value: .3 },
    { id: 'density-activity', target: moduleTarget('segmentRouteDensity'), source: 'mood.activity', operation: 'add', value: .2 },
    { id: 'density-calm', target: moduleTarget('segmentRouteDensity'), source: 'mood.calm', operation: 'add', value: -.15 },
    { id: 'width-peak', target: moduleTarget('segmentPulseWidth'), source: 'mood.peak', operation: 'add', value: .15 },
    { id: 'flicker-tense', target: moduleTarget('segmentFlicker'), source: 'mood.tense', operation: 'add', value: .1 },
  ],
})
