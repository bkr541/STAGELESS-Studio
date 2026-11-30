import { cinema2NamespacedId, cinema2StableId, cinema2Ref, type Cinema2NativePresetManifest, type Cinema2PresetId, type Cinema2EffectId, type Cinema2RenderTargetId, type Cinema2RenderPassId, type Cinema2RenderSlotId } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_OVERDRIVE_MODULE_TYPE_ID } from '../modules/Cinema2OverdriveNativeModule'
import { CINEMA2_OVERDRIVE_PRESET_MANIFEST } from './Cinema2OverdrivePreset'

export const CINEMA2_REDLINE_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.redline')

// Isolate saved controls, targets, effects and choreography while retaining the
// family's shared performance implementation and generic Inspector contracts.
const family = JSON.parse(JSON.stringify(CINEMA2_OVERDRIVE_PRESET_MANIFEST).replaceAll('overdrive-', 'redline-')) as Cinema2NativePresetManifest
const labels: Record<string, string> = {
  'core-lock': 'Standby', 'piston-wave': 'Ignition', counterforce: 'Crossfire', compression: 'Pressure', expansion: 'Release',
  'acoustic-array': 'Bassline', 'core-fracture': 'Signal Split', 'energy-relay': 'Signal Chase', iris: 'Shutter', vortex: 'Turbine', overload: 'Redline', blackout: 'Cooldown',
}
const defaults: Record<string, unknown> = {
  intensity: .9, size: 1, separation: .15, rotation: .45, compression: .1, piston: .45, speaker: .7, aperture: .35, relay: .65,
  text: 'REDLINE', style: 'raster', 'camera-distance': 10.5, 'camera-motion': .18,
  background: [.003, .004, .006, 1], metal: [.045, .052, .065, 1], titanium: [.22, .26, .30, 1], carbon: [.012, .015, .021, 1],
  core: [1, .065, .018, 1], conduit: [1, .035, .008, 1], rim: [.76, .87, 1, 1], accent: [1, .35, .06, 1],
  key: .7, spill: .65, 'radial-lighting': .8, 'reactor-lighting': .7, 'blackout-depth': .25, roughness: .36, reflection: .85, bloom: .32, finish: .78,
}
const names: Record<string, [string, string]> = {
  size: ['Hero Speaker Size', 'Scale the central woofer and its mounting bezel.'],
  separation: ['Wall Spread', 'Separate the side speaker banks without changing the center stack.'],
  rotation: ['Head Sweep Rate', 'Rate of the suspended lighting-head sweeps.'],
  compression: ['Cabinet Pressure', 'Move the side banks inward around the walkway.'],
  piston: ['Hydraulic Travel', 'Amount of visible piston movement on the side braces.'],
  speaker: ['Speaker Displacement', 'Bounded bass-driven cone excursion and vibration.'],
  aperture: ['Beam Spread', 'Width of the moving-head light cones.'],
  relay: ['Screen Activity', 'Amount of signal graphics on the diagnostic displays.'],
  brightness: ['Screen Intensity', 'Screen exposure. Full Color media at 1 preserves source RGB independently of reactive room lighting.'],
  'radial-lighting': ['Red Accent Lighting', 'Output of the floor, cabinet and truss strips.'],
  'reactor-lighting': ['Stage Lighting', 'Output of overhead fixtures, beam cones and low haze.'],
  detail: ['Grille Detail', 'Visibility of the cabinet and walkway grille inserts.'],
}
const parameters = family.parameters!.map(parameter => {
  const key = parameter.id.replace('redline-', '')
  let next = { ...parameter, ...(key in defaults ? { defaultValue: defaults[key] } : {}) } as typeof parameter
  if (next.group === 'Core Display') next = { ...next, group: 'Room Displays' }
  if (next.group === 'Core') next = { ...next, group: 'Speaker Wall' }
  if (next.group === 'Machine Palette') next = { ...next, group: 'Chamber Palette' }
  if (key === 'mode') next = { ...next, description: 'Source for the eight diagnostic displays.' }
  if (key === 'core-media') next = { ...next, label: 'Screen Media', description: 'Choose an image, SVG or video for the diagnostic screens in Source.' }
  if (key === 'camera-distance') next = { ...next, description: 'Dolly along the central walkway within safe room bounds.' }
  if (names[key]) next = { ...next, label: names[key][0], description: names[key][1] }
  if (key === 'pattern' && next.type === 'enum') next = { ...next, options: next.options!.map(option => ({ ...option, label: labels[option.value]! })) }
  if (key === 'camera-distance' && next.type === 'float') next = { ...next, min: 9, max: 14 }
  return next
})

const target = (name:string) => cinema2StableId<Cinema2RenderTargetId>(`redline-${name}-target`)
const pass = (name:string) => cinema2StableId<Cinema2RenderPassId>(`redline-${name}-pass`)
const slot = (name:string) => cinema2StableId<Cinema2RenderSlotId>(`redline-${name}-color`)

export const CINEMA2_REDLINE_PRESET_MANIFEST: Cinema2NativePresetManifest = {
  ...family,
  id: CINEMA2_REDLINE_PRESET_ID,
  metadata: {
    ...family.metadata, name: 'REDLINE', category: 'Architecture',
    description: 'An industrial sound chamber: a monumental woofer, layered speaker walls, eight signal displays, overhead moving heads and a red-lit steel walkway through low haze.',
    tags: ['3d', 'mechanical', 'industrial', 'media', 'audio-reactive', 'speaker-chamber'],
  },
  parameters,
  modules: family.modules!.map(module => ({
    ...module, typeId: CINEMA2_OVERDRIVE_MODULE_TYPE_ID,
    parameters: {
      ...module.parameters, orbital: false, redline: true,
      ...Object.fromEntries(Object.entries(module.parameterBindings ?? {}).map(([key, binding]) => [key, parameters.find(p => p.id === (binding as { $ref: string }).$ref)!.defaultValue])),
    },
  })),
  scene: family.scene && { ...family.scene, nodes: family.scene.nodes.map(node => node.id === 'redline-aim' ? { ...node, transform: { position: [0, 2.4, 0] } } : node) },
  cameras: family.cameras!.map(camera => ({
    ...camera, label: 'Sound Chamber', fovDegrees: 54, transform: { position: [0, 2.4, 10.5] },
    rig: camera.rig?.kind === 'orbit' ? { ...camera.rig, radius: 10.5 } : camera.rig,
    motion: { drift: { position: .12, target: .02, rollDegrees: .2, fovDegrees: .15, speed: .1, seed: 729 } },
    safety: { minPosition: [-1.5, 1.7, 8.5], maxPosition: [1.5, 3.1, 14.5], maxTargetOffset: [.06, .06, .06], minFovDegrees: 53, maxFovDegrees: 55 },
  })),
  lighting: family.lighting && { ...family.lighting, lights: family.lighting.lights.map(light => ({ ...light, intensity: 1.1, transform: { position: [-4, 8, 7] }, config: { ...light.config, range: 35, coneAngleDegrees: 75 } })) },
  environment: { ...family.environment, backgroundColor: defaults.background as [number, number, number, number] },
  // Explicit shared render graph: declaring effects alone does not schedule
  // their passes. Keep the room in HDR through bloom and cinematic finishing.
  render: {
    targets: ['scene', 'bloom', 'finish'].map(name => ({ id: target(name), descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(name === 'scene' ? { depthFormat: 'depth24' as const } : {}) } })),
    passes: [
      { id: pass('scene'), kind: 'scene', scene: cinema2Ref(cinema2StableId('redline-root')), outputs: [{ id: slot('scene'), target: cinema2Ref(target('scene')), attachment: 'color' }] },
      ...(['bloom', 'finish'] as const).map((name, i) => ({ id: pass(name), kind: 'fullscreen' as const, effect: cinema2Ref(cinema2StableId<Cinema2EffectId>(`redline-${name}`)), dependsOn: [cinema2Ref(pass(i ? 'bloom' : 'scene'))], inputs: [{ id: slot(`${name}-input`), source: { pass: cinema2Ref(pass(i ? 'bloom' : 'scene')), output: slot(i ? 'bloom' : 'scene') }, attachment: 'color' as const }], outputs: [{ id: slot(name), target: cinema2Ref(target(name)), attachment: 'color' as const }] })),
      { id: pass('output'), kind: 'output', inputs: [{ id: slot('output'), source: { pass: cinema2Ref(pass('finish')), output: slot('finish') }, attachment: 'color' }] },
    ],
    outputPass: cinema2Ref(pass('output')),
  },
  output: { renderPass: cinema2Ref(pass('output')), colorSpace: 'srgb', alphaMode: 'opaque' },
  effects: family.effects!.map(effect => ({ ...effect, parameters: { ...effect.parameters, ...(effect.id === 'redline-bloom' ? { intensity: .32, threshold: .8, knee: .25 } : { mix: .78, contrast: 1.12, saturation: .92, temperature: -.04, vignette: .22, grain: .009 }) } })),
}
