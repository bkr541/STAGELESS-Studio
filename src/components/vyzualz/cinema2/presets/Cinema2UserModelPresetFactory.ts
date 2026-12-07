import { CINEMA2_HOLOGRAM_TRANSITIONS } from '../model/Cinema2HologramTransition'
import { cinema2ModelPresetChoreography } from './Cinema2ModelPresetChoreography'
import { createCinema2ModelCinematicGraph } from './Cinema2ModelCinematicAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2ModuleId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId } from '../contracts/Cinema2NativePresetManifest'
import { createCinema2UserModelBaseEnvironment, createCinema2UserModelParameter } from '../model/Cinema2UserModelBaseEnvironment'
import { CINEMA2_USER_MODEL_PREVIEWS, type Cinema2UserModelPreviewKind } from '../model/Cinema2UserModelPreviewPatterns'
import { CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID } from '../modules/three/Cinema2ThreeEnvironmentRegistry'
import { CINEMA2_STAGELESS_LOGO_ASSET_ID } from '../modules/three/Cinema2ThreeAssetManifest'
import { CINEMA2_THREE_SCENE_MODULE_TYPE_ID } from '../modules/Cinema2ThreeSceneModule'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { CINEMA2_TYPED_MODEL_DEFAULT_TEXT, CINEMA2_TYPED_MODEL_FONTS, CINEMA2_TYPED_MODEL_MAX_CHARACTERS } from '../model/Cinema2TypedModelContent'
export const CINEMA2_USER_MODEL_PREVIEW_DESCRIPTIONS = {
  form: 'Original saved PBR materials under neutral studio reflections, with six bounded whole-model choreographies.',
  shatter: 'The intact model fractures into moving geometry and reassembles to the original logo.',
  dust: 'The original model dissolves into flowing particles with charged lightning accents, gathers and reforms.',
  hologram: 'The original model transitions into a holographic projection and resolves back to its original surfaces.',
  slices: 'The intact model separates into material-preserving sections and returns to its original geometry.',
  voxel: 'Mesh-intersecting voxel grids fill closed models; open models use an explicitly diagnosed surface shell.',
} as const
const PRESET_ELEMENTS_DESCRIPTION: Partial<Record<Cinema2UserModelPreviewKind, string>> = {
  dust: 'Embers drift around the model and a vortex forms in builds. Lightning charges through builds and bursts on drops; Halo Orbit flows around a particle envelope.',
  hologram: 'A floor projector with its light cone, rising rings and data rain. Snares glitch the hologram, the drop flashes and scans it, and a breakdown flickers it.',
  shatter: 'Glints around the model, sparks on kicks and floor debris. The shards slow to near stillness just before the drop, then burst apart on it.',
  slices: 'A laser plane sweeping through the model, light from the cuts and floor stripes. A build stacks the slices; the drop opens them with laser fans.',
}
export function cinema2UserModelPreviewParameterId(kind: Cinema2UserModelPreviewKind, property: string): Cinema2ParameterId { return cinema2StableId<Cinema2ParameterId>(`user-model-${kind}-${property.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())}`) }
export function createCinema2UserModelPreset(kind: Cinema2UserModelPreviewKind): Readonly<Cinema2NativePresetManifest> {
  const prefix = `user-model-${kind}`, moduleId = cinema2StableId<Cinema2ModuleId>(`${prefix}-scene`), base = createCinema2UserModelBaseEnvironment(moduleId, prefix)
  const id = (property: string) => cinema2UserModelPreviewParameterId(kind, property)
  const parameter = (property: string, label: string, type: Cinema2ParameterManifest['type'], value: Cinema2ParameterManifest['defaultValue'], parent: Cinema2ParameterManifest['designParentGroup'], extra: Partial<Cinema2ParameterManifest> = {}): Cinema2ParameterManifest => ({ id: id(property), label, type, defaultValue: value, section: 'Design', designParentGroup: parent, exposure: 'primary', persistence: 'preset', reset: 'authored-default', modulatable: type==='float'||type==='integer', choreographable:type==='float'||type==='integer', automatable:type==='float'||type==='integer', ...extra })
  // Each preview exposes only controls for its own representation. No operator-facing
  // representation switches, modulation matrix, look macros or competing cycle controls.
  const typedTextParameters = (): Cinema2ParameterManifest[] => {
    const typed = [{ kind: 'parameter-equals' as const, parameterId: id('contentType'), value: 'text' }]
    const line = (property: string, label: string, value: string, order: number) => parameter(property, label, 'string', value, 'design', {
      order, metadata: { sourceInput: 'line' }, visibleWhen: typed,
      description: `Typed 3D text, up to ${CINEMA2_TYPED_MODEL_MAX_CHARACTERS} characters per line and two lines. It dissolves and reforms exactly like the model, and a change lands on the next beat.`,
    })
    return [
      parameter('contentType', 'Content', 'enum', 'model', 'design', { exposure: 'hidden', order: 0, options: [{ value: 'model', label: '3D Model' }, { value: 'text', label: 'Typed Text' }], description: 'Which content is on stage: the 3D model or the typed text. The other stays saved.' }),
      line('text', 'Line 1', CINEMA2_TYPED_MODEL_DEFAULT_TEXT, 0),
      line('line2', 'Line 2', '', 1),
      parameter('font', 'Font', 'enum', 'anton', 'design', { order: 2, metadata: { sourceInput: 'font' }, visibleWhen: typed, options: CINEMA2_TYPED_MODEL_FONTS.map(value => ({ value, label: value === 'anton' ? 'Anton' : 'STAGELESS' })), description: 'The bundled letter outlines used for typed text.' }),
    ]
  }
  const representationParameters: Record<Cinema2UserModelPreviewKind, Cinema2ParameterManifest[]> = {
    form: [
      parameter('formDeformation', 'Surface Flex', 'float', 0, 'effects', { order: 1, min: 0, max: 0.15, step: 0.005 }),
      parameter('tintModel', 'Tint Model from Palette', 'boolean', false, 'effects', { order: 10 }),
    ],
    shatter: [
      parameter('shatterSpread', 'Shard Spread', 'float', 1, 'effects', { order: 1, min: .05, max: 1, step: .01 }),
      parameter('shardMotion', 'Shard Rotation', 'float', 1, 'effects', { order: 2, min: 0, max: 1, step: .01 }),
      parameter('shardDebris', 'Secondary Debris', 'float', 0.35, 'effects', { order: 3, min: 0, max: 1, step: 0.01 }),
      parameter('tintModel', 'Tint Model from Palette', 'boolean', false, 'effects', { order: 10 }),
    ],
    dust: [
      parameter('dustDensity', 'Particle Density', 'float', 1, 'effects', { order: 0, min: .1, max: 1, step: .01 }),
      parameter('dustDrift', 'Particle Drift', 'float', .35, 'effects', { order: 1, min: 0, max: 1, step: .01 }),
      parameter('dustSize', 'Particle Size', 'float', 1.4, 'effects', { order: 3, min: 0.25, max: 3, step: 0.01 }),
      parameter('dustTurbulence', 'Particle Turbulence', 'float', 0.5, 'effects', { order: 4, min: 0, max: 2, step: 0.01 }),
      parameter('dustArcIntensity', 'Lightning Intensity', 'float', .5, 'effects', { order: 5, min: 0, max: 1, step: .01, description: 'Electrical filaments between model particles. Charges during builds and bursts on drops; 0 hides lightning.' }),
    ],
    hologram: [
      parameter('hologramTransition', 'Logo Transition', 'enum', '16', 'effects', { group: 'Transition', order: 1, options: CINEMA2_HOLOGRAM_TRANSITIONS, description: 'Dissolve into a glowing grid with edge sparks and re-form on the shared beat clock. Off uses the original projection patterns.' }),
      parameter('hologramTransitionDepth', 'Transition Depth', 'float', 1, 'effects', { group: 'Transition', order: 2, min: 0, max: 1, step: .01 }),
      parameter('hologramWireGlow', 'Wireframe Glow', 'float', .8, 'effects', { group: 'Transition', order: 3, min: 0, max: 1, step: .01 }),
      parameter('hologramEdgeSparks', 'Edge Sparks', 'float', .8, 'effects', { group: 'Transition', order: 4, min: 0, max: 1, step: .01 }),
      parameter('hologramColor', 'Hologram', 'color', [.42, .95, 1, 1], 'palette', { order: 4 }),
      parameter('hologramLines', 'Structural / Scan Line Density', 'float', 1, 'effects', { order: 2, min: .25, max: 2, step: .01 }),
      parameter('hologramThickness', 'Structural Line Thickness', 'float', 1, 'effects', { order: 3, min: 0.25, max: 3, step: 0.01 }),
      parameter('hologramScanSpeed', 'Scan Speed', 'float', 1, 'effects', { order: 6, min: 0, max: 3, step: 0.01 }),
    ],
    slices: [
      parameter('sliceSeparation', 'Slice Separation', 'float', 1, 'effects', { order: 0, min: .05, max: 1, step: .01 }),
      parameter('sliceCount', 'Slice Count', 'float', 14, 'effects', { order: 2, min: 2, max: 24, step: 1 }),
      parameter('sliceAxis', 'Cut Orientation', 'enum', 'y', 'effects', { order: 3, options: [{ value: 'x', label: 'Vertical' }, { value: 'y', label: 'Horizontal' }, { value: 'z', label: 'Depth' }] }),
      parameter('tintModel', 'Tint Model from Palette', 'boolean', false, 'effects', { order: 10 }),
    ],
    voxel: [
      parameter('voxelSeparation', 'Block Separation', 'float', 1, 'effects', { order: 1, min: .05, max: 1, step: .01 }),
      parameter('voxelRotation', 'Block Rotation', 'float', 0.5, 'effects', { order: 2, min: 0, max: 1, step: 0.01 }),
      parameter('voxelVariation', 'Block Size Variation', 'float', 0.2, 'effects', { order: 3, min: 0, max: 1, step: 0.01 }),
      parameter('tintModel', 'Tint Model from Palette', 'boolean', false, 'effects', { order: 10 }),
    ],
  }
  const parameters: Cinema2ParameterManifest[] = [CINEMA2_QUALITY_MODE_PARAMETER,
    parameter('intensity', 'Master Intensity', 'float', 1, 'master-controls', { min: 0, max: 2, step: .01, order: 1 }),
    parameter('bpmSync', 'BPM Sync', 'boolean', true, 'master-controls', { order: 2, description: 'Motion follows the shared track grid/tempo; OFF uses a steady 120 BPM reference. Rhythm triggers continue following musical events.' }),
    parameter('autoPerformance', 'Auto Performance', 'boolean', false, 'master-controls', { order: 3, description: 'Uses the shared Mood Conductor and the selected representation’s own patterns. Saved settings are not overwritten.' }),
    { ...createCinema2UserModelParameter(id('model')), order: 0 },
    parameter('pattern', 'Pattern', 'enum', CINEMA2_USER_MODEL_PREVIEWS[kind][0], 'design', { group: 'Performance Pattern', order: 1, options: CINEMA2_USER_MODEL_PREVIEWS[kind].map(label => ({ value: label, label })) }),
    parameter('patternChange', 'Pattern Change', 'boolean', false, 'design', { group: 'Performance Pattern', order: 2 }),
    parameter('trigger', 'Trigger', 'enum', 'beat', 'design', { group: 'Performance Pattern', order: 3, options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, visibleWhen: [{ kind: 'parameter-equals', parameterId: id('patternChange'), value: true }] }),
    parameter('movement', 'Movement Amount', 'float', .35, 'design', { order: 4, min: 0, max: .8, step: .01 }),
    parameter('speed', 'Movement Speed', 'float', 1, 'design', { order: 5, min: 0, max: 3, step: .01 }),
    parameter('modelYaw', 'Model Rotation', 'float', 0, 'design', { order: 6, min: -180, max: 180, step: 1, unit: '°' }),
    parameter('modelScale', 'Model Scale', 'float', 1, 'design', { order: 7, min: .5, max: 1.2, step: .01 }),
    parameter('cameraZoom', 'Camera Distance', 'float', Math.hypot(.35, 5.8), 'design', { group: 'Camera', order: 2, min: 3, max: 12 }),
    // Shared atmosphere (Cinema2PreviewStage): fog and off-camera lights. The ids keep their earlier names so saved settings still apply.
    parameter('stageIntensity', 'Atmosphere Intensity', 'float', 1, 'design', { group: 'Atmosphere', order: 1, min: 0, max: 1.5, step: .01, description: 'Brightness of the fog and every light around the logo. 0 leaves only the background colour.' }),
    parameter('stageSectionLighting', 'Section Lighting', 'boolean', true, 'design', { group: 'Atmosphere', order: 2, description: 'Dim in intros, rising fog and light in builds, a blackout just before the drop, every light at full power with a pressure wave through the fog on the drop, and a single spotlight in breakdowns.' }),
    parameter('stageHaze', 'Fog', 'float', .5, 'design', { group: 'Atmosphere', order: 3, min: 0, max: 1, step: .01, description: 'Drifting smoke behind and in front of the logo, in the palette colours. The lights are only visible where there is fog.' }),
    parameter('stageWall', 'Overhead Light', 'float', .6, 'design', { group: 'Atmosphere', order: 4, min: 0, max: 1, step: .01, description: 'An off-camera light above the logo: a shaft through the fog and highlights on the top of the logo. It flares on drops.' }),
    parameter('stageBeams', 'Side Lights', 'float', .7, 'design', { group: 'Atmosphere', order: 5, min: 0, max: 1, step: .01, description: 'Off-camera lights from the left and right that rim-light the logo. They sweep through builds and fan wide on drops.' }),
    parameter('stageReflection', 'Underlight', 'float', .5, 'design', { group: 'Atmosphere', order: 6, min: 0, max: 1, step: .01, description: 'An off-camera light below the logo, lighting the fog and the underside of the logo. It pulses on kicks.' }),
    // Per-preset elements and moments (Cinema2PreviewStageExtras and Cinema2PreviewChoreography).
    parameter('stagePresetElements', 'Preset Elements', 'float', .8, 'design', { group: 'Atmosphere', order: 7, min: 0, max: 1, step: .01, description: PRESET_ELEMENTS_DESCRIPTION[kind] ?? 'Stage elements and section moments that belong to this preset.' }),
    parameter('cinematicBloom', 'Glow', 'float', kind === 'dust' || kind === 'hologram' ? .35 : .15, 'effects', { order: 0, min: 0, max: 1.5, step: .01 }),
    parameter('background', 'Background', 'color', [.025, .035, .045, 1], 'palette', { order: 0 }),
    parameter('primary', 'Primary', 'color', kind === 'dust' || kind === 'hologram' ? [.4,.8,1,1] : [1,.96,.9,1], 'palette', { order: 1 }),
    parameter('secondary', 'Secondary', 'color', kind === 'dust' ? [.8,.3,.85,1] : [.55,.65,1,1], 'palette', { order: 2 }),
    parameter('accent', 'Accent', 'color', [.15,.95,.65,1], 'palette', { order: 3 }),
    // Typed 3D text instead of a model (3D DUST). The user has a model or typed text, never both: Content says which is on stage and the other stays saved.
    ...(kind === 'dust' ? typedTextParameters() : []),
    parameter('reactivity', 'Reactive Strength', 'float', .6, 'master-controls', { section: 'Design', order: 0, min: 0, max: 1, step: .01 }),
    parameter('response', 'Response Decay', 'float', .35, 'effects', { section: 'Design', order: 1, min: .05, max: 1.5, step: .01, unit: 's' }),
    ...representationParameters[kind],
  ]
  const moduleParameters = Object.fromEntries(parameters.filter(p => !['model', 'background', 'cameraZoom', 'cinematicBloom'].some(key => id(key) === p.id) && p.id !== CINEMA2_QUALITY_MODE_PARAMETER.id).map(p => [String(p.id).slice(prefix.length + 1).replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), p.defaultValue!]))
  const bindings = Object.fromEntries(Object.keys(moduleParameters).map(property => [property, cinema2Ref(id(property))]))
  // Preview-only constants are not parameter definitions and cannot be restored from a saved Inspector state.
  const manifest: Cinema2NativePresetManifest = {
    schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
    id: cinema2NamespacedId<Cinema2PresetId>(`drmvyz.cinema2.${prefix}`), revision: 1,
    metadata: { name: `3D ${kind.toUpperCase()}`, description: `Native model performance: ${CINEMA2_USER_MODEL_PREVIEW_DESCRIPTIONS[kind]} Uses the shipped logo or a model selected in Source${kind === 'dust' ? ', or up to two lines of typed 3D text' : ''}; each pattern reveals, transforms and restores the model with musical timing.`, tags: ['reference', 'user-model', '3d', kind] },
    capabilities: [{ id: 'render.webgl2', requirement: 'required', purpose: 'The shared Three.js world render path.' }, { id: 'render.depth', requirement: 'required', purpose: 'Depth-tested model effects.' }, { id: 'scene.3d', requirement: 'required', purpose: 'Model placement in the shared Scene Graph.' }, { id: 'camera.world', requirement: 'required', purpose: 'Neutral stage framing.' }, { id: 'lighting', requirement: 'required', purpose: 'PBR model lighting.' },...(['audio.transport','audio.features','audio.bands','music.beat','music.rhythm-events','music.downbeat','music.bar','music.phrase','music.section','music.drop','visual-director.significance'] as const).map(id=>({id,requirement:'optional' as const,purpose:'Shared musical facts, structure and choreography; no scene-local detection.'}))],
    ...base.authored,
    cameras: base.authored.cameras?.map(camera => ({ ...camera, fovDegrees: 38, transform: { position: [0, 1.45, 5.8] as [number, number, number] }, rig: { kind: 'orbit' as const, radius: Math.hypot(.35, 5.8), azimuthDegrees: 0, elevationDegrees: Math.atan2(.35, 5.8) * 180 / Math.PI, angularVelocityDegreesPerSecond: 0 }, controls: { orbitRadius: cinema2Ref(id('cameraZoom')) } })),
    lighting: { lights: [
      { id: cinema2StableId(`${prefix}-ambient`), type: 'ambient', color: [1,1,1,1], intensity: .12 },
      { id: cinema2StableId(`${prefix}-key`), type: 'directional', color: [1,.96,.9,1], intensity: .55, targetNode: cinema2Ref(base.node), transform: { position: [3,6,4] }, controls: { color: cinema2Ref(id('primary')) } },
      { id: cinema2StableId(`${prefix}-fill`), type: 'directional', color: [.55,.65,1,1], intensity: .22, targetNode: cinema2Ref(base.node), transform: { position: [-4,2,2] }, controls: { color: cinema2Ref(id('secondary')) } },
      { id: cinema2StableId(`${prefix}-rim`), type: 'directional', color: [.15,.95,.65,1], intensity: .35, targetNode: cinema2Ref(base.node), transform: { position: [-3,2,-3] }, controls: { color: cinema2Ref(id('accent')) } },
    ] },
    environment: { ...base.authored.environment!, fog: { mode: 'exponential', color: [0,0,0,1], density: 0 }, controls: { backgroundColor: cinema2Ref(id('background')) } },
    parameters,
    modules: [{ id: moduleId, typeId: CINEMA2_THREE_SCENE_MODULE_TYPE_ID, version: 1, parameters: { ...moduleParameters, standardChoreography:true,choreographyRate:1,shardImpulse:0,dustImpulse:0,dustSparkle:0,...(kind==='dust'?{dustArcCharge:0}:{}),hologramInterference:0,hologramDistortion:0,hologramFlash:0,sliceImpulse:0,stageBackground: [.025, .035, .045, 1], userModel: 'default-model', effectPose: 'logo-cycle', emission: kind === 'dust' || kind === 'hologram' ? .45 : 0, opacity: kind === 'hologram' ? .65 : 1 }, parameterBindings: { ...bindings, userModel: cinema2Ref(id('model')), stageBackground: cinema2Ref(id('background')) }, config: { ...base.moduleConfig, environment: CINEMA2_STUDIO_NEUTRAL_ENVIRONMENT_ASSET_ID, userModel: { ...base.moduleConfig.userModel, neutralFloor: false, defaultAsset: CINEMA2_STAGELESS_LOGO_ASSET_ID, ...(kind === 'dust' ? { typed: true } : {}) }, userModelPreview: kind, hdr: true } }],
    ...createCinema2ModelCinematicGraph(prefix, id, base.root, true),
    choreography:{tempoSyncParameter:cinema2Ref(id('bpmSync')),rules:cinema2ModelPresetChoreography(prefix,moduleId,kind)},
  }
  // Standard shared Auto Performance policy; the six native pattern engines own the visual choreography.
  return withCinema2MoodDrives(manifest, { idPrefix: prefix, enabledParameter: id('autoPerformance'), strengthParameter:id('reactivity'),drives: [{id:'motion',target:{kind:'module',ref:cinema2Ref(moduleId),property:'movement'},source:'mood.momentum',operation:'multiply',value:1.25},{id:'stage',target:{kind:'module',ref:cinema2Ref(moduleId),property:'stageIntensity'},source:'mood.energy',operation:'multiply',value:1.3},{id:'glow',target:{kind:'effect',ref:cinema2Ref(cinema2StableId(`${prefix}-bloom-effect`)),property:'intensity'},source:'mood.peak',operation:'multiply',value:1.3}], patternControls: { patternChange: id('patternChange'), trigger: id('trigger') } })
}
