import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId,
  type Cinema2ModuleId, type Cinema2NativePresetManifest,
  type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId,
  type Cinema2RenderPassId, type Cinema2RenderSlotId, type Cinema2RenderTargetId,
  type Cinema2SceneNodeId,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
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
const FONT_LABELS: Readonly<Record<typeof CINEMA2_OPENDECKS_FONTS[number], string>> = Object.freeze({ anton: 'Anton', stageless: 'STAGELESS' })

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

/**
 * First pass: the supplied OPENDECKS logo as a front-facing relief. The black outline stands proud of a granite wall, the yellow sunburst and cream lettering
 * rise from it, and the microphone plug and bulldog rise highest. Only framing, exposure and colour controls exist; no audio, choreography or Auto
 * Performance behaviour is authored yet.
 */
const CINEMA2_OPENDECKS_AUTHORED_MANIFEST: Readonly<Cinema2NativePresetManifest> = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  id: CINEMA2_OPENDECKS_PRESET_ID, revision: 1,
  metadata: {
    name: 'OPENDECKS',
    description: 'The OPENDECKS logo as a front-facing relief on polished granite: the black outline, sunburst, lettering, microphone plug and bulldog are real volumes at different heights, so a raking light drops shadows between them. A yellow USB stick below the logo holds your typed text, which changes over on the beat, and the wall, stick and letters light up with the music.',
    author: 'STAGELESS',
    // 'reference' + 'static': a first-pass preview with no musical behaviour, so it carries no BPM Sync or Auto Performance toggle yet.
    tags: ['3d', 'logo', 'relief', 'granite', 'reference', 'static'],
  },
  capabilities: [
    { id: 'render.webgl2', requirement: 'required', purpose: 'Render the extruded logo and granite wall.' },
    { id: 'render.depth', requirement: 'required', purpose: 'Resolve the stacked layers of the relief.' },
    { id: 'scene.3d', requirement: 'required', purpose: 'Place the relief in a world-space scene.' },
    { id: 'camera.world', requirement: 'required', purpose: 'Frame the relief with an adjustable orbit camera.' },
    { id: 'lighting', requirement: 'required', purpose: 'Light the relief so its raised layers, edges and shadows read as depth.' },
  ],
  parameters: [
    number('exposure', 'Exposure', 'master-controls', 1, .1, 3, 0),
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
    number('distance', 'Camera Distance', 'design', 18, 6, 40, 10),
    number('heading', 'Camera Heading', 'design', 0, -35, 35, 11),
    number('elevation', 'Camera Elevation', 'design', 0, -35, 35, 12),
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
      segmentPattern: CINEMA2_OPENDECKS_DEFAULT_PATTERN, segmentSync: true, segmentFlicker: .12, segmentReactivity: 1,
      segmentRouteDensity: .55, segmentPulseWidth: .7, segmentDropIntensity: 1,
      segmentStrength: CINEMA2_OPENDECKS_LIGHT_STRENGTH, segmentColor: CINEMA2_OPENDECKS_DEFAULT_LIGHT_COLOR,
      text: CINEMA2_OPENDECKS_DEFAULT_TEXT, font: 'anton',
    },
    parameterBindings: {
      segmentPattern: ref('pattern'), segmentStrength: ref('light-strength'), segmentColor: ref('light-color'), text: ref('text'), font: ref('font'),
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
    { id: lightTarget, kind: 'group', parent: cinema2Ref(root), transform: { position: [0, -1.4, .4] } },
  ], roots: [cinema2Ref(root)] },
  layers: [{ id: layer, label: 'OPENDECKS', source: cinema2Ref(root), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{
    id: camera, label: 'Front', projection: 'perspective', fovDegrees: 40, minAspect: 16 / 9, minAspectAnchor: 0,
    near: .1, far: 120, target: [0, -1.4, .4],
    rig: { kind: 'orbit', radius: 18, azimuthDegrees: 0, elevationDegrees: 0, angularVelocityDegreesPerSecond: 0 },
    controls: { orbitRadius: ref('distance'), orbitAzimuthDegrees: ref('heading'), orbitElevationDegrees: ref('elevation') },
  }],
  environment: { backgroundColor: [.012, .013, .016, 1] },
  lighting: { lights: [
    // A raking key from the upper left throws each layer's shadow down and to the right; a cool rim and a soft frontal fill keep the faces readable.
    spot('opendecks-key', [-11, 9, 12], 1.5, [1, .96, .9, 1], 46, true),
    spot('opendecks-rim', [12, -6, 9], .3, [.7, .82, 1, 1], 55),
    spot('opendecks-fill', [0, 1, 20], .3, [.9, .91, .93, 1], 50),
  ] },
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

export const CINEMA2_OPENDECKS_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = Object.freeze(CINEMA2_OPENDECKS_AUTHORED_MANIFEST)
