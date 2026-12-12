import type { MusicalChoreographyAuthoring } from '../choreography/musical/types'
import { cinema2NamespacedId, cinema2StableId, type Cinema2Color, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2PresetId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_OVERDRIVE_PRESET_MANIFEST } from './Cinema2OverdrivePreset'

export const CINEMA2_LIMIT_BREAK_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.limit-break')

const overdriveParameter = (name: string) => cinema2StableId<Cinema2ParameterId>(`overdrive-${name}`)

/**
 * LIMIT BREAK's look, as Overdrive parameter defaults: a dark gunmetal and carbon machine lit by a strong neutral key, with purple kept
 * to the core and sparse accents (the owner's reference render). Every value stays editable in the inspector.
 */
const LOOK: Record<string, number | Cinema2Color> = {
  background: [.028, .030, .038, 1], metal: [.20, .21, .245, 1], titanium: [.60, .62, .67, 1], carbon: [.095, .10, .118, 1],
  core: [.80, .22, 1, 1], conduit: [.62, .16, .92, 1], rim: [.80, .84, 1, 1], accent: [.92, .86, 1, 1],
  key: 1.0, spill: .42, 'radial-lighting': .55, 'reactor-lighting': .6, 'blackout-depth': .3,
  roughness: .36, reflection: 1.1, detail: 1, bloom: .55, finish: .92,
  // Close, wide perspective into the funnel (see the camera below).
  'camera-distance': 6.6,
}

/** Native arrangement override: authored addresses of the existing module's physical LED sectors. */
export const LIMIT_BREAK_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1, autoPerformanceParameterId: 'overdrive-auto-performance', defaultPatternHoldBars: 4, beatsPerBar: 4, safeFallback: 'existing-runtime',
  camera: { id: 'overdrive-camera', maxDolly: .18, maxOrbitDegrees: 1.2 },
  preferredParentPatternsByRole: { intro: ['core-lock'], groove: ['energy-relay','piston-wave'], build: ['compression'], chorus: ['acoustic-array','counterforce'], drop: ['overload','expansion'], contrast: ['iris'], outro: ['core-lock'], rest: ['blackout'] },
  bindings: [
    { id:'primary-bearings',role:'primary',targetKind:'light',targetIds:Array.from({length:10},(_,i)=>`inner:${i}`),lanes:['low','percussion'],supportedSequences:['forward','alternating','opposing'],intensityMin:.25,intensityMax:.95,attackSec:.015,releaseSec:.22,blend:'max',priority:40,allowRestSuppression:true },
    { id:'secondary-spokes',role:'secondary',targetKind:'light',targetIds:Array.from({length:10},(_,i)=>`spoke:${i}`),lanes:['tonal','low'],supportedSequences:['reverse','center_out','edges_in'],intensityMin:.15,intensityMax:.8,attackSec:.04,releaseSec:.3,blend:'max',priority:30,allowRestSuppression:true },
    { id:'percussive-speakers',role:'accent',targetKind:'light',targetIds:Array.from({length:10},(_,i)=>`speaker:${i}`),lanes:['percussion'],supportedSequences:['forward','opposing'],intensityMin:.1,intensityMax:.75,attackSec:.01,releaseSec:.14,blend:'max',priority:20,allowRestSuppression:true },
    { id:'impact-rings',role:'impact',targetKind:'light',targetIds:['inner','spoke','speaker','ring','core'].flatMap(zone=>Array.from({length:10},(_,i)=>`${zone}:${i}`)),lanes:[],supportedSequences:['all'],intensityMin:.2,intensityMax:1,attackSec:.01,releaseSec:.31,blend:'max',priority:80,allowRestSuppression:true },
    { id:'atmosphere-rear',role:'atmosphere',targetKind:'light',targetIds:Array.from({length:10},(_,i)=>`rear:${i}`),lanes:[],supportedSequences:['all'],intensityMin:.08,intensityMax:.3,attackSec:.2,releaseSec:.5,blend:'max',priority:5,allowRestSuppression:false },
    { id:'camera-perspective',role:'camera',targetKind:'camera',targetIds:['overdrive-camera'],lanes:[],supportedSequences:['all'],intensityMin:0,intensityMax:1,attackSec:.2,releaseSec:.4,blend:'replace',priority:50,allowRestSuppression:true },
  ],
}

// Overdrive's bloom passes are left out, so Limit Break renders as it did before they were added.
const { render: _render, output: _output, ...base } = CINEMA2_OVERDRIVE_PRESET_MANIFEST
const overriddenIds = new Map(Object.entries(LOOK).map(([name, value]) => [overdriveParameter(name) as string, value]))

/**
 * System Cinema 2.0 preset (a private user preset until migration 0070), built on Overdrive's machine and choreography but rendered as a
 * deep perspective chamber: the ribbed core recessed at the centre, the inner bank behind the tilted acoustic bank, barrel speaker cans,
 * chains and struts, octagonal bearing caps with choreographed LED centres, a strong key light, depth haze and floating specks (OverdriveScene `limitBreak`).
 * In Automatic content mode the centre sphere shows the STAGELESS mark until media is chosen.
 */
export const CINEMA2_LIMIT_BREAK_PRESET_MANIFEST: Cinema2NativePresetManifest = {
  ...base,
  id: CINEMA2_LIMIT_BREAK_PRESET_ID,
  musicalChoreography: LIMIT_BREAK_MUSICAL_AUTHORING,
  metadata: {
    ...base.metadata,
    name: 'LIMIT BREAK',
    description: 'A deep cybernetic chamber: a ribbed LED core recessed at the centre of tilted acoustic cans, pistons, chains and octagonal bearings, lit by a hard key light through drifting haze.',
  },
  parameters: base.parameters?.map(parameter => {
    if (!overriddenIds.has(parameter.id)) return parameter
    const value = overriddenIds.get(parameter.id)!
    if (parameter.id === overdriveParameter('camera-distance') && parameter.type === 'float') return { ...parameter, defaultValue: value as number, min: 5.8, max: 7.6 }
    return { ...parameter, defaultValue: value } as typeof parameter
  }),
  modules: base.modules?.map(module => {
    const parameters: Record<string, unknown> = { ...module.parameters, limitBreak: true, bearingLeds: true, musicalChoreography: LIMIT_BREAK_MUSICAL_AUTHORING, musicalPresetId: CINEMA2_LIMIT_BREAK_PRESET_ID }
    for (const [key, binding] of Object.entries(module.parameterBindings ?? {})) {
      const ref = (binding as { $ref?: string }).$ref
      if (ref && overriddenIds.has(ref)) parameters[key] = overriddenIds.get(ref)
    }
    return { ...module, parameters: parameters as typeof module.parameters }
  }),
  // Wide lens close to the machine: near hardware looms large and everything converges on the recessed core.
  cameras: base.cameras?.map(camera => ({
    ...camera,
    fovDegrees: 72,
    transform: { ...camera.transform, position: [0, 0, 6.6] },
    rig: camera.rig?.kind === 'orbit' ? { ...camera.rig, radius: 6.6 } : camera.rig,
    safety: { ...camera.safety, minPosition: [-2, -.5, 5.6], maxPosition: [2, .5, 7.8], minFovDegrees: 71, maxFovDegrees: 73 },
  })),
  // The shared shadow key becomes the main light, so the hardware casts real contact shadows into the funnel.
  lighting: base.lighting && {
    ...base.lighting,
    lights: base.lighting.lights?.map(light => ({ ...light, intensity: 1.15, transform: { ...light.transform, position: [-4, 6, 8] } })),
  },
  effects: base.effects?.map(effect => {
    if (effect.id === cinema2StableId('overdrive-bloom')) return { ...effect, parameters: { ...effect.parameters, threshold: 1.35, intensity: .55 } }
    if (effect.id === cinema2StableId('overdrive-finish')) return { ...effect, parameters: { ...effect.parameters, mix: .92, contrast: 1.22, saturation: .74, temperature: -.04, vignette: .46, vignetteSoftness: .62, grain: .022 } }
    return effect
  }),
}
