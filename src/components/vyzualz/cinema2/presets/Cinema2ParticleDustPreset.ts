import {
  cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2ChoreographyActionId, type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest,
  type Cinema2NativePresetManifest, type Cinema2ParameterManifest, type Cinema2ParameterId, type Cinema2PresetId,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_PARTICLE_DUST_MODULE_TYPE_ID } from '../modules/Cinema2ParticleDustNativeModule'
import { PARTICLE_DUST_PATTERNS } from '../modules/particleDust/ParticleDustDomain'
import { CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID } from '../effects/Cinema2VolumetricAtmosphereEffect'
import { CINEMA2_SMOKE_VOLUME_TEXTURE_ASSET_ID } from '../assets/Cinema2TextureAssetManifest'
import { CINEMA2_SAY_IT_AUTHORED_PRESET_MANIFEST } from './Cinema2SayItPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { createCinema2UserModelParameter } from '../model/Cinema2UserModelBaseEnvironment'

export const CINEMA2_PARTICLE_DUST_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.particle-dust')
const id = (name: string) => cinema2StableId<Cinema2ParameterId>(`particle-dust-${name}`)
const ref = (name: string) => cinema2Ref(id(name))
// Keep SAY IT's standard source metadata, geometry, render graph and text persistence.
const template = JSON.parse(JSON.stringify(CINEMA2_SAY_IT_AUTHORED_PRESET_MANIFEST).replaceAll('say-it', 'particle-dust')) as Cinema2NativePresetManifest
const source = template.modules![0]!
const volume = 'particle-dust-focus-effect'
const bloom = 'particle-dust-bloom-effect'
const removed = new Set(['motion-program', 'motion-direction', 'motion-safety', 'glyph-delay', 'axis-x', 'axis-y', 'axis-z', 'random-seed',
  'material-style', 'environment-reflection', 'led-outline', 'highlight-sweep', 'trails', 'focus',
  // Fixed by design: the letter finish is always PARTICLE_DUST_LETTER_ROUGHNESS and the camera always orbits.
  'roughness', 'camera-motion'].map(id))
const PARTICLE_DUST_LETTER_ROUGHNESS = .24
const overrides: Record<string, Partial<Cinema2ParameterManifest>> = {
  text: { defaultValue: 'PARTICLE' }, 'line-2-text': { defaultValue: 'DUST' }, 'line-mode': { defaultValue: 'two' },
  motion: { defaultValue: .8, description: 'Particle travel and musical reactivity. Zero holds the complete solid wordmark or model.' },
  'cycle-seconds': { label: 'Dust Cycle', defaultValue: 12, min: 4, max: 24, description: 'Seconds per dissolve, flow and reassembly at 120 BPM.' },
  spread: { label: 'Flow Spread', defaultValue: .8, min: 0, max: 1, description: 'Travel from the original letters into the surrounding flow field.' },
  'line-spacing': { defaultValue: .95, min: .85, description: 'Vertical separation of the letters; the minimum preserves a clear gap between lines.' },
  'glyph-scale': { label: 'Text Scale', description: 'Size of the typed text. Large sizes can run past the edges of the frame.' },
  'auto-performance': { defaultValue: false, description: 'Let Audio Intelligence shape particle flow, haze, storm accents and pattern timing.' },
  pattern: { defaultValue: 'dispersal', options: PARTICLE_DUST_PATTERNS, designParentGroup: 'design', order: 20, description: 'Select the dust flow that carries released letter grains.' },
  'pattern-change': { designParentGroup: 'design', order: 21 }, trigger: { designParentGroup: 'design', order: 22, description: 'Shared musical event that advances to the next dust flow while Pattern Change is enabled.' },
  bloom: { defaultValue: .4, max: 1.5, description: 'Soft HDR glow around bright highlights, lightning and model dust.' }, finish: { defaultValue: .5 },
  background: { defaultValue: [.002, .004, .008, 1] },
  chrome: { label: 'Letter Color', defaultValue: [.64, .7, .76, 1], description: 'Color of the solid letters and of the dust released from them.' },
  'outline-color': { label: 'Ambient & Model Dust', defaultValue: [.26, .64, .82, 1], description: 'Color of the background dust motes and of dust released from a model. Dust from letters uses Letter Color.' },
}
function slider(name: string, label: string, parent: 'design' | 'effects', initial: number, min: number, max: number, description: string): Cinema2ParameterManifest {
  return { id: id(name), label, description, type: 'float', defaultValue: initial, min, max, step: .01,
    section: 'Design', designParentGroup: parent, group: parent === 'design' ? 'Particles' : 'Atmosphere', order: 30,
    exposure: 'primary', persistence: 'preset', reset: 'authored-default', modulatable: true, choreographable: true }
}
const additions: Cinema2ParameterManifest[] = [
  // The Source tab's Text / 3D Model choice. Hidden: the Source tab draws it. The model parameter holds the pinned model for the 3D Model side.
  createCinema2UserModelParameter(id('model')),
  { id: id('content-type'), label: 'Content', description: 'What floats in the scene: typed text or a model.', type: 'enum', defaultValue: 'text',
    options: [{ value: 'text', label: 'Text' }, { value: 'model', label: 'Model' }], section: 'Design', designParentGroup: 'design', group: 'Source', order: 0,
    exposure: 'hidden', persistence: 'preset', reset: 'authored-default' },
  slider('turbulence', 'Flow Curl', 'design', .5, 0, 1, 'Strength of the smooth curl field around the grains.'),
  slider('density', 'Dust Density', 'design', .8, .1, 1, 'Share of surface grains rendered, within the quality-tier budget.'),
  { ...slider('size', 'Grain Size', 'design', .024, .008, .06, 'World-space diameter of the soft dust grains.'), step: .001 },
  slider('storm', 'Storm Strength', 'effects', .22, 0, 1, 'Distant lightning and thunder illumination. Zero disables both.'),
  slider('haze', 'Haze', 'effects', .45, 0, 1, 'Depth-aware smoky atmosphere surrounding and passing through the letters.'),
  { id: id('atmosphere-color'), label: 'Atmosphere Color', type: 'color', defaultValue: [.12, .19, .28, 1],
    section: 'Design', designParentGroup: 'palette', group: 'Color', order: 4, exposure: 'primary', persistence: 'preset', reset: 'authored-default' },
  { id: id('lightning-color'), label: 'Lightning Color', type: 'color', defaultValue: [.56, .72, 1, 1],
    section: 'Design', designParentGroup: 'palette', group: 'Color', order: 5, exposure: 'primary', persistence: 'preset', reset: 'authored-default' },
]
const target = (property: string) => ({ kind: 'module' as const, ref: cinema2Ref(source.id), property })
const ruleId = (name: string) => cinema2StableId<Cinema2ChoreographyRuleId>(`particle-dust-${name}`)
const actionId = (name: string) => cinema2StableId<Cinema2ChoreographyActionId>(`particle-dust-${name}`)
const active = ref('auto-performance')
const rules: Cinema2ChoreographyRuleManifest[] = [
  ...([['energy', 'audio.features.overallEnergy', 'audio.features'], ['vocal', 'audio.features.vocalPresence', 'audio.features'],
    ['buildAmount', 'director.build', 'visual-director.significance']] as const).map(([property, path, capability]): Cinema2ChoreographyRuleManifest => ({
      id: ruleId(property.toLowerCase()), priority: 20, enabledParameter: active, strengthParameter: ref('motion'),
      source: { signal: 'continuous', path, capability, smoothingMs: 220, clamp: [0, 1] },
      conditions: [{ kind: 'not-silent' }], actions: [{ id: actionId(property.toLowerCase()), target: target(property), operation: 'replace' }],
    })),
  ...(['kick', 'snare', 'drop'] as const).map((signal): Cinema2ChoreographyRuleManifest => ({
    id: ruleId(signal), priority: 30, enabledParameter: active, strengthParameter: ref('motion'),
    source: { signal, capability: signal === 'drop' ? 'music.drop' : 'music.rhythm-events' },
    conditions: [{ kind: 'once-per-event' }, ...(signal === 'drop' ? [] : [{ kind: 'not-silent' as const }])],
    actions: [{ id: actionId(signal), target: target(signal === 'drop' ? 'dropAccent' : signal === 'kick' ? 'ledKick' : 'ledSnare'),
      operation: 'envelope', value: 1, envelope: { attack: .04, hold: .06, release: signal === 'drop' ? 1.6 : .45, unit: 'seconds' }, retrigger: 'restart' }],
  })),
  // Depth-aware haze sees the shared light, so storm illumination is spatial, not a screen flash.
  { id: ruleId('haze-flash'), priority: 40, enabledParameter: active, strengthParameter: ref('motion'),
    source: { signal: 'snare', capability: 'music.rhythm-events' }, conditions: [{ kind: 'once-per-event' }, { kind: 'not-silent' }],
    actions: [{ id: actionId('haze-flash'), target: { kind: 'light', ref: cinema2Ref(template.lighting!.lights[1]!.id), property: 'intensity' },
      operation: 'envelope', composition: 'multiply', value: 4, envelope: { attack: .015, hold: .08, release: .55, unit: 'seconds' }, retrigger: 'restart' }] },
]
const render = template.render!, scenePass = render.passes.find(pass => pass.kind === 'scene')!
const manifest: Cinema2NativePresetManifest = {
  ...template, id: CINEMA2_PARTICLE_DUST_PRESET_ID, revision: 1,
  metadata: { name: 'Particle Dust', description: 'Floating 3D text dissolves into flowing dust and reforms inside a dark storm-lit haze, with a full camera orbit.', tags: ['3d', 'typography', 'particles', 'atmosphere', 'lightning'] },
  capabilities: [...template.capabilities!.filter(c => c.id !== 'render.history'),
    { id: 'audio.features', requirement: 'optional', purpose: 'Shared energy and vocal presence shape dust flow.' }],
  parameters: [...template.parameters!.filter(p => !removed.has(p.id)).map(p => ({ ...p, ...overrides[p.id.slice('particle-dust-'.length)] }) as Cinema2ParameterManifest), ...additions],
  modules: [{ ...source, typeId: CINEMA2_PARTICLE_DUST_MODULE_TYPE_ID,
    config: { ...source.config, userModel: { node: null, neutralFloor: false, spin: false } },
    parameters: { ...source.parameters, line1Text: 'PARTICLE', line2Text: 'DUST', lineSpacing: .95, motionAmount: .8, cycleSeconds: 12, spread: .8,
      materialStyle: 'pearl', roughness: PARTICLE_DUST_LETTER_ROUGHNESS, environmentIntensity: .32, highlightSweep: 0, ledOutline: false, pattern: 'dispersal',
      contentType: 'text', userModel: 'default-model', energy: 0, vocal: 0, autoPerformance: false, turbulence: .5, density: .8, size: .024, storm: .22, lightningColor: [.56, .72, 1, 1] },
    parameterBindings: { ...Object.fromEntries(Object.entries(source.parameterBindings!).filter(([, binding]) => !removed.has(binding.$ref))),
      contentType: ref('content-type'), userModel: ref('model'), autoPerformance: active, turbulence: ref('turbulence'), density: ref('density'), size: ref('size'), storm: ref('storm'), lightningColor: ref('lightning-color') } }],
  cameras: template.cameras!.map(camera => ({ ...camera, label: 'Particle Dust Orbit', transform: { position: [0, 1.2, 10] }, fovDegrees: 40,
    far: 60, minAspect: 1.6, smoothingMs: 180,
    motion: { idleMotion: false, orbit: { angularSpeedDegreesPerSecond: 12, center: [0, 0, 0], beatsPerRevolution: 60 }, tempo: { referenceBpm: 120, flightSpeed: false } },
    controls: { tempoSync: ref('bpm-sync') },
    safety: { minPosition: [-11, -2, -11], maxPosition: [11, 4, 11], minFovDegrees: 38, maxFovDegrees: 42, minNear: .05, maxFar: 80 } })),
  lighting: { ...template.lighting, lights: template.lighting!.lights.map(light => ({ ...light,
    intensity: light.type === 'ambient' ? .3 : .95,
    color: light.type === 'ambient' ? [.45, .55, .7, 1] : [.72, .83, 1, 1],
    ...(light.id === 'particle-dust-rim' ? { controls: { intensity: ref('storm'), color: ref('lightning-color') } } : {}),
    config: { ...light.config, coneAngleDegrees: 65, range: 28, scatter: true },
  })) },
  environment: { ...template.environment, backgroundColor: [.002, .004, .008, 1] },
  choreography: { tempoSyncParameter: ref('bpm-sync'), rules },
  effects: [
    { id: cinema2StableId(volume), typeId: CINEMA2_VOLUMETRIC_ATMOSPHERE_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output',
      parameters: { mix: .45, density: .026, beamIntensity: .22, mistAmount: .12, mistHeight: 5, mistFloor: -5, floorY: -6, floorReflection: 0,
        anisotropy: .25, occlusion: .85, ambientHaze: .065, noiseScale: .3, noiseStrength: .65, drift: .028, maxDistance: 28, reactivity: 0,
        smokeTexture: CINEMA2_SMOKE_VOLUME_TEXTURE_ASSET_ID, smokeStrength: .8, smokeContrast: 1.6, smokeWarp: .7, hazeColor: [.12, .19, .28, 1] },
      parameterBindings: { mix: ref('haze'), hazeColor: ref('atmosphere-color') } },
    ...template.effects!.filter(effect => effect.id === bloom || effect.id === 'particle-dust-finish-effect').map(effect => ({ ...effect,
      parameters: { ...effect.parameters, ...(effect.id === bloom ? { intensity: .4, threshold: 1.2, spread: .4 } : { mix: .5, grain: .006, aberration: 0 }) } })),
  ],
  render: { ...render, targets: render.targets!.filter(target => target.id !== 'particle-dust-trails-target'),
    passes: render.passes.filter(pass => pass.effect?.$ref !== 'particle-dust-trails-effect').map(pass => pass.effect?.$ref === volume
      ? { ...pass, dependsOn: [cinema2Ref(scenePass.id)], inputs: pass.inputs!.map(input => input.attachment === 'color'
        ? { ...input, source: { pass: cinema2Ref(scenePass.id), output: scenePass.outputs!.find(output => output.attachment === 'color')!.id } } : input) } : pass) },
}
export const CINEMA2_PARTICLE_DUST_PRESET_MANIFEST = withCinema2MoodDrives(manifest, {
  idPrefix: 'particle-dust-auto', enabledParameter: id('auto-performance'), strengthParameter: id('motion'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') },
  drives: [
    { id: 'cycle-active', target: cinema2AutoTargets.module(source.id, 'cycleSeconds'), source: 'mood.activity', operation: 'add', value: -2 },
    { id: 'cycle-calm', target: cinema2AutoTargets.module(source.id, 'cycleSeconds'), source: 'mood.calm', operation: 'add', value: 2 },
    { id: 'spread-peak', target: cinema2AutoTargets.module(source.id, 'spread'), source: 'mood.peak', operation: 'multiply', value: 1.25 },
    { id: 'spread-silence', target: cinema2AutoTargets.module(source.id, 'spread'), source: 'mood.silence', operation: 'multiply', value: .5 },
    { id: 'haze-tense', target: cinema2AutoTargets.effect(volume, 'mix'), source: 'mood.tense', operation: 'multiply', value: 1.266667 },
    { id: 'haze-silence', target: cinema2AutoTargets.effect(volume, 'mix'), source: 'mood.silence', operation: 'multiply', value: .6 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect(bloom, 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.5 },
    { id: 'bloom-silence', target: cinema2AutoTargets.effect(bloom, 'intensity'), source: 'mood.silence', operation: 'multiply', value: .5 },
  ],
})
