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
  key: 1.25, spill: .42, 'radial-lighting': .55, 'reactor-lighting': .6, 'blackout-depth': .3,
  roughness: .36, reflection: 1.1, detail: 1, bloom: .26, finish: .92,
  // Close, wide perspective into the funnel (see the camera below).
  'camera-distance': 6.6,
}

const base = CINEMA2_OVERDRIVE_PRESET_MANIFEST
const overriddenIds = new Map(Object.entries(LOOK).map(([name, value]) => [overdriveParameter(name) as string, value]))

/**
 * Owner-only Cinema 2.0 preset (private user preset, see migration 0068), built on Overdrive's machine and choreography but rendered as a
 * deep perspective chamber: the ribbed core recessed at the centre, the inner bank behind the tilted acoustic bank, barrel speaker cans,
 * chains and struts, octagonal bearing caps, a strong key light, depth haze and floating specks (OverdriveScene `limitBreak`).
 */
export const CINEMA2_LIMIT_BREAK_PRESET_MANIFEST: Cinema2NativePresetManifest = {
  ...base,
  id: CINEMA2_LIMIT_BREAK_PRESET_ID,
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
    const parameters: Record<string, unknown> = { ...module.parameters, limitBreak: true, bearingLeds: false }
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
    if (effect.id === cinema2StableId('overdrive-bloom')) return { ...effect, parameters: { ...effect.parameters, threshold: 1.35, intensity: .26 } }
    if (effect.id === cinema2StableId('overdrive-finish')) return { ...effect, parameters: { ...effect.parameters, mix: .92, contrast: 1.22, saturation: .74, temperature: -.04, vignette: .46, vignetteSoftness: .62, grain: .022 } }
    return effect
  }),
}
