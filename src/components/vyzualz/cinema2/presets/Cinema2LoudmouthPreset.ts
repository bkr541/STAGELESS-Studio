import { cinema2NamespacedId, cinema2Ref, cinema2StableId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2PresetId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_LOUDMOUTH_MODULE_TYPE_ID } from '../modules/Cinema2LoudmouthNativeModule'
import { LOUDMOUTH_PATTERNS } from '../modules/loudmouth/LoudmouthPerformance'
import { CINEMA2_REDLINE_PRESET_MANIFEST } from './Cinema2RedlinePreset'

export const CINEMA2_LOUDMOUTH_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.loudmouth')
// Namespace shared contracts; the module, geometry and eight choreography
// programs are authored independently from REDLINE's acoustic chamber.
const family = JSON.parse(JSON.stringify(CINEMA2_REDLINE_PRESET_MANIFEST).replaceAll('redline-', 'loudmouth-')) as Cinema2NativePresetManifest
const defaults: Record<string, unknown> = {
  pattern: 'call-response', text: 'LOUDMOUTH', style: 'color', 'camera-distance': 10.35, 'camera-motion': .18,
  background: [.002, .003, .006, 1], metal: [.048, .055, .068, 1], titanium: [.16, .19, .24, 1], carbon: [.012, .015, .020, 1],
  core: [.85, .92, 1, 1], conduit: [.73, .83, 1, 1], rim: [.86, .91, 1, 1], accent: [.55, .68, 1, 1],
  separation: .08, motion: .7, rotation: .5, aperture: .45, relay: .8, 'radial-lighting': .75, 'reactor-lighting': .7,
  key: .72, reflection: .85, bloom: .32, finish: .78,
}
const names: Record<string, [string, string]> = {
  rotation: ['Choreography Rate', 'Rate of the native cabinet, screen and arm sequences.'],
  piston: ['Arm Travel', 'Bounded articulation of the overhead wash and display support arms.'],
  aperture: ['Screen Hinge', 'Amount of physical yaw and folding on the screen wings.'],
  relay: ['Liquid Flow', 'Movement and activity of the procedural liquid-marble displays.'],
  compression: ['Cabinet Pressure', 'Move the sound-wall wings toward the central woofer.'],
  'camera-distance': ['Camera Distance', 'A low architectural view, bounded to preserve the hero and screen stack.'],
  'radial-lighting': ['Structural Lighting', 'LED speaker rim, white screen framing bars and footlights.'],
  'reactor-lighting': ['Wash Lighting', 'Overhead articulated wash panels and ceiling lights.'],
  'core-media': ['Screen Media', 'Shared managed image, video, SVG or pool on ten displays.'],
  core: ['Liquid Ink', 'Bright veins of the flowing monochrome field.'], conduit: ['Structure Lights', 'Segmented LED speaker rim, framing bars, footlights and screen edges.'],
  rim: ['Wash Lights', 'Robotic wash panels, cool fill and dark liquid highlights.'], accent: ['Impact Ink', 'Short accents mixed into the structural light on shared snare/drop events.'],
}
const parameters = family.parameters!.map(parameter => {
  const key = parameter.id.replace('loudmouth-', '')
  let next = { ...parameter, ...(key in defaults ? { defaultValue: defaults[key] } : {}) } as typeof parameter
  if (names[key]) next = { ...next, label: names[key][0], description: names[key][1] }
  if (key === 'mode') next = { ...next, description: 'Content on the ten liquid display surfaces.' }
  if (key === 'pattern' && next.type === 'enum') next = { ...next, options: LOUDMOUTH_PATTERNS }
  if (key === 'camera-distance' && next.type === 'float') next = { ...next, min: 8.7, max: 12.5 }
  return next
})
export const CINEMA2_LOUDMOUTH_PRESET_MANIFEST: Cinema2NativePresetManifest = {
  ...family, id: CINEMA2_LOUDMOUTH_PRESET_ID,
  metadata: { ...family.metadata, name: 'LOUDMOUTH', description: 'A close monochrome sound wall: fifteen recessed drivers, ten flowing liquid screens, robotic wash arms and white structural light, with eight independent kinetic performance programs.', tags: ['3d', 'mechanical', 'industrial', 'media', 'audio-reactive', 'speaker-wall', 'monochrome'] },
  parameters,
  modules: family.modules!.map(module => ({
    ...module, typeId: CINEMA2_LOUDMOUTH_MODULE_TYPE_ID,
    parameterBindings: { ...module.parameterBindings, reactivity: cinema2Ref(cinema2StableId<Cinema2ParameterId>('loudmouth-reactivity')) },
    parameters: { reactivity: .75, ...Object.fromEntries(Object.entries(module.parameters ?? {}).filter(([key]) => key !== 'redline' && key !== 'orbital')), ...Object.fromEntries(Object.entries(module.parameterBindings ?? {}).map(([key, binding]) => [key, parameters.find(p => p.id === (binding as { $ref: string }).$ref)!.defaultValue])) },
  })),
  scene: family.scene && { ...family.scene, nodes: family.scene.nodes.map(node => node.id === 'loudmouth-aim' ? { ...node, transform: { position: [0, 2.8, 0] } } : node) },
  cameras: family.cameras!.map(camera => ({ ...camera, label: 'Industrial Sound Wall', fovDegrees: 50, transform: { position: [0, 1.95, 10.35] }, rig: camera.rig?.kind === 'orbit' ? { ...camera.rig, radius: 10.35, elevationDegrees: -4.7 } : camera.rig, motion: { drift: { position: .08, target: .015, rollDegrees: .12, fovDegrees: .12, speed: .08, seed: 823 } }, safety: { minPosition: [-1.4, 1.25, 8.2], maxPosition: [1.4, 3.0, 13], maxTargetOffset: [.05, .05, .05], minFovDegrees: 49, maxFovDegrees: 51 } })),
  environment: { ...family.environment, backgroundColor: defaults.background as [number, number, number, number] },
  effects: family.effects!.map(effect => ({ ...effect, parameters: { ...effect.parameters, ...(effect.id === 'loudmouth-bloom' ? { intensity: .32, threshold: .95, knee: .3 } : { mix: .78, saturation: .8, contrast: 1.23, temperature: -.09, vignette: .18, grain: .008 }) } })),
}
