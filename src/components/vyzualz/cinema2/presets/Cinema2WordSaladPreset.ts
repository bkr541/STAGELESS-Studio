import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID, CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, cinema2NamespacedId, cinema2Ref, cinema2StableId,
  type Cinema2CameraId, type Cinema2ChoreographyActionId, type Cinema2ChoreographyContinuousSourcePath,
  type Cinema2ChoreographyRuleId, type Cinema2ChoreographyRuleManifest, type Cinema2DesignParentGroup,
  type Cinema2EffectId, type Cinema2LayerId, type Cinema2LightId, type Cinema2ModuleId, type Cinema2NativePresetManifest,
  type Cinema2ParameterId, type Cinema2ParameterManifest, type Cinema2PresetId, type Cinema2RenderPassId,
  type Cinema2RenderSlotId, type Cinema2RenderTargetId, type Cinema2SceneNodeId,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_WORD_SALAD_MODULE_TYPE_ID, WORD_SALAD_PALETTE, WORD_SALAD_PATTERNS } from '../modules/wordSalad/WordSaladGeometry'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'

export const CINEMA2_WORD_SALAD_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.word-salad')
export const wordSaladParameterId = (name: string) => cinema2StableId<Cinema2ParameterId>(`word-salad-${name}`)
const id = wordSaladParameterId, bind = (name: string) => cinema2Ref(id(name))
const moduleId = cinema2StableId<Cinema2ModuleId>('word-salad-sculpture')
const root = cinema2StableId<Cinema2SceneNodeId>('word-salad-root'), node = cinema2StableId<Cinema2SceneNodeId>('word-salad-type')
const layer = cinema2StableId<Cinema2LayerId>('word-salad-world'), camera = cinema2StableId<Cinema2CameraId>('word-salad-camera')
const bloom = cinema2StableId<Cinema2EffectId>('word-salad-bloom'), finish = cinema2StableId<Cinema2EffectId>('word-salad-finish')
const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: id(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
})
const slider = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: number, min: number, max: number, description: string): Cinema2ParameterManifest => ({
  ...base(name, label, parent, group, order, description), type: 'float', defaultValue, min, max, step: .01, modulatable: true, choreographable: true,
})
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest => ({
  ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue,
})
const choice = (name: string, label: string, group: string, order: number, defaultValue: string, options: readonly { value: string; label: string }[], description: string): Cinema2ParameterManifest => ({
  ...base(name, label, 'design', group, order, description), type: 'enum', defaultValue, options,
})
const parameters: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  toggle('auto-performance', 'Auto Performance', 'master-controls', 'Playback', 1, false, 'Let shared musical mood direct bounded motion and pattern changes.'),
  toggle('bpm-sync', 'BPM Sync', 'master-controls', 'Playback', 2, true, 'Follow shared musical timing when Audio Dock BPM Sync is enabled. Off uses a free 90 BPM reference rate.'),
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 3, 1, 0, 2, 'Brightness of the text sculpture.'),
  { ...slider('reactivity', 'Music Reactivity', 'master-controls', 'Playback', 4, .75, 0, 1, 'Strength of audio response and automatic direction. Zero removes musical contributions.'), modulatable: false, choreographable: false },
  choice('pattern', 'Pattern', 'Pattern', 1, 'globe', WORD_SALAD_PATTERNS, 'Choose the construction and motion of the text sculpture.'),
  toggle('pattern-change', 'Pattern Change', 'design', 'Pattern', 2, false, 'Advance patterns on fresh shared musical events.'),
  { ...choice('trigger', 'Trigger', 'Pattern', 3, 'bar4', CINEMA2_AFTERHOURS_TRIGGER_OPTIONS, 'The musical event that advances to another pattern.'),
    visibleWhen: [{ kind: 'parameter-equals', parameterId: id('pattern-change'), value: true }] },
  { ...choice('line-mode', 'Line Mode', 'Typography', 0, 'one', [{ value: 'one', label: 'One Line' }, { value: 'two', label: 'Two Lines' }, { value: 'three', label: 'Three Lines' }], 'Use up to three independent text lines.'), metadata: { sourceInput: 'line-count' } },
  ...['text', 'line-2', 'line-3'].map((key, i): Cinema2ParameterManifest => ({
    ...base(key, `Line ${i + 1}`, 'design', 'Typography', i + 1, 'Up to 48 characters. Latin letters, numbers and punctuation; case is preserved.'),
    type: 'string', defaultValue: i === 0 ? 'WORD SALAD' : '', metadata: { sourceInput: 'line' }, modulatable: false, choreographable: false,
  })),
  { ...choice('font', 'Font', 'Typography', 4, 'pattern', [{ value: 'pattern', label: 'Pattern Default' }, { value: 'bold', label: 'STAGELESS Sans Bold' }, { value: 'light', label: 'STAGELESS Sans Light' }], 'Pattern Default uses light lettering for Halo Cage and Letter Wave, and bold lettering for the other sculptures.'), metadata: { sourceInput: 'font' } },
  { ...slider('letter-spacing', 'Letter Spacing', 'design', 'Typography', 5, .025, 0, .2, 'Spacing between letters before they wrap onto the sculpture.'), step: .005 },
  slider('line-spacing', 'Line Spacing', 'design', 'Typography', 6, 1, .65, 1.25, 'Separation of wave lanes and spacing within globe bands.'),
  slider('text-scale', 'Text Scale', 'design', 'Typography', 7, 1, .5, 1.3, 'Letter occupancy across the surfaces and wave lanes.'),
  slider('size', 'Size', 'design', 'Sculpture', 1, 1, .5, 1.15, 'Overall sculpture scale inside the camera-safe volume.'),
  slider('motion', 'Motion Amount', 'design', 'Sculpture', 2, .65, 0, 1, 'Extent of procedural and music-driven motion. Zero holds the authored pose.'),
  slider('speed', 'Speed', 'design', 'Sculpture', 3, 1, .15, 2, 'Rate of rotation, wave travel and deformation cycles.'),
  slider('spread', 'Spread', 'design', 'Sculpture', 4, .55, 0, 1, 'Separation of hoops, ribbons and text strands.'),
  slider('twist', 'Twist', 'design', 'Sculpture', 5, .35, 0, 1, 'Torsion of curved surfaces and strands.'),
  { ...base('repetitions', 'Repeat Count', 'design', 'Sculpture', 6, 'Phrase repetition: hoops fit up to six times the count according to phrase length, vortex spirals use twice, and waves show twice the count minus one copies.'), type: 'integer', defaultValue: 2, min: 1, max: 6, step: 1 },
  slider('rear-dimming', 'Rear Dimming', 'effects', 'Depth', 1, .72, 0, 1, 'Dim receding letters to clarify depth.'),
  slider('bloom', 'Bloom', 'effects', 'Finish', 1, .08, 0, .6, 'Restrained glow around bright typography.'),
  slider('finish', 'Cinematic Finish', 'effects', 'Finish', 2, .12, 0, 1, 'Subtle contrast and vignette.'),
  ...Object.entries({ background: 'Background', primary: 'Primary Text', secondary: 'Secondary Text', accent: 'Accent Text' }).map(([key, label], i): Cinema2ParameterManifest => ({
    ...base(key, label, 'palette', 'Colors', i + 1, `Independent ${label.toLowerCase()} color. Text colors repeat across bands or individual letters.`),
    type: 'color', defaultValue: WORD_SALAD_PALETTE[key as keyof typeof WORD_SALAD_PALETTE],
  })),
]
const moduleKeys = parameters.filter(p => p.id !== CINEMA2_QUALITY_MODE_PARAMETER.id && p.id !== id('background') && p.id !== id('bloom') && p.id !== id('finish')).map(p => String(p.id).slice('word-salad-'.length))
moduleKeys.push('background')
const bindings = Object.fromEntries(moduleKeys.map(key => [key, bind(key)]))
const continuous = (name: string, path: Cinema2ChoreographyContinuousSourcePath, capability: 'audio.features' | 'audio.bands' | 'visual-director.significance', smoothingMs: number): Cinema2ChoreographyRuleManifest => ({
  id: cinema2StableId<Cinema2ChoreographyRuleId>(`word-salad-${name}-rule`), priority: 12, strengthParameter: bind('reactivity'),
  source: { signal: 'continuous', path, capability, clamp: [0, 1], smoothingMs }, conditions: [{ kind: 'not-silent' }],
  actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`word-salad-${name}-read`), target: { kind: 'module', ref: cinema2Ref(moduleId), property: name }, operation: 'replace', value: 1 }],
})
const event = (name: 'kick' | 'snare' | 'downbeat' | 'phrase' | 'drop', attack: number, release: number): Cinema2ChoreographyRuleManifest => ({
  id: cinema2StableId<Cinema2ChoreographyRuleId>(`word-salad-${name}-rule`), priority: 30, strengthParameter: bind('reactivity'),
  source: { signal: name, capability: name === 'drop' ? 'music.drop' : name === 'phrase' ? 'music.phrase' : name === 'downbeat' ? 'music.downbeat' : 'music.rhythm-events' },
  conditions: [{ kind: 'once-per-event' }, ...(name === 'drop' ? [] : [{ kind: 'not-silent' as const }])],
  actions: [{ id: cinema2StableId<Cinema2ChoreographyActionId>(`word-salad-${name}-pulse`), target: { kind: 'module', ref: cinema2Ref(moduleId), property: name }, operation: 'envelope', composition: 'replace', value: 1, envelope: { attack, hold: .025, release, unit: 'seconds' }, retrigger: 'restart' }],
})
const target = (name: string) => cinema2StableId<Cinema2RenderTargetId>(`word-salad-${name}-target`)
const pass = (name: string) => cinema2StableId<Cinema2RenderPassId>(`word-salad-${name}-pass`)
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`word-salad-${name}`)
const manifest: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_WORD_SALAD_PRESET_ID, revision: 1,
  metadata: { name: 'WORD SALAD', author: 'STAGELESS', category: 'Typography', description: 'Your words become warped globes, unfolding hoops, gyroscopic ribbons and flowing letter sculptures.', tags: ['typography', '3d', 'procedural', 'audio-reactive'] },
  capabilities: [
    ...(['render.webgl2', 'render.depth', 'scene.3d', 'camera.world', 'lighting'] as const).map(id => ({ id, requirement: 'required' as const, purpose: 'Native spatial typography with depth-correct overlap.' })),
    ...(['render.hdr', 'audio.transport', 'audio.features', 'audio.bands', 'music.beat', 'music.rhythm-events', 'music.downbeat', 'music.bar', 'music.phrase', 'music.section', 'music.drop', 'visual-director.significance'] as const).map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared musical timing, evidence and bounded creative direction.' })),
  ], parameters,
  modules: [{ id: moduleId, typeId: CINEMA2_WORD_SALAD_MODULE_TYPE_ID, version: 1, parameters: {
    ...Object.fromEntries(moduleKeys.map(key => [key, parameters.find(p => p.id === id(key))!.defaultValue!])),
    ...Object.fromEntries(['bass', 'high', 'energy', 'vocal', 'build', 'impact', 'kick', 'snare', 'downbeat', 'phrase', 'drop'].map(key => [key, 0])),
  }, parameterBindings: bindings }],
  scene: { roots: [cinema2Ref(root)], nodes: [{ id: root, kind: 'group', coordinateSpace: 'world' }, { id: node, kind: 'module', parent: cinema2Ref(root), module: cinema2Ref(moduleId) }] },
  layers: [{ id: layer, label: 'Typographic sculpture', source: cinema2Ref(root), role: 'world', depthPolicy: 'read-write', order: 0 }],
  cameras: [{ id: camera, label: 'Word Salad', projection: 'perspective', fovDegrees: 42, minAspect: 1, near: .1, far: 40,
    transform: { position: [0, 0, 11.8] }, target: [0, 0, 0], rig: { kind: 'static' } }],
  defaults: { camera: cinema2Ref(camera) }, environment: { backgroundColor: WORD_SALAD_PALETTE.background, exposure: 1, controls: { backgroundColor: bind('background') } },
  lighting: { lights: [{ id: cinema2StableId<Cinema2LightId>('word-salad-fill'), type: 'ambient', color: [1, 1, 1, 1], intensity: .1 }] },
  effects: [{ id: bloom, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output',
    parameters: { mix: 1, threshold: .8, knee: .25, intensity: .08, spread: .25, levels: 3, clampMax: 6 }, parameterBindings: { intensity: bind('bloom') } },
  { id: finish, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output',
    parameters: { mix: .12, exposure: 1, contrast: 1.06, saturation: 1, vignette: .1, grain: 0, aberration: 0 }, parameterBindings: { mix: bind('finish') } }],
  choreography: { tempoSyncParameter: bind('bpm-sync'), rules: [
    continuous('bass', 'audio.bands.bass', 'audio.bands', 120), continuous('high', 'audio.bands.high', 'audio.bands', 110),
    continuous('energy', 'audio.features.overallEnergy', 'audio.features', 180), continuous('vocal', 'audio.features.vocalPresence', 'audio.features', 220),
    continuous('build', 'director.build', 'visual-director.significance', 200), continuous('impact', 'director.impact', 'visual-director.significance', 100),
    event('kick', .025, .24), event('snare', .02, .18), event('downbeat', .045, .35), event('phrase', .12, .7), event('drop', .08, 1.2),
  ] },
  render: { targets: ['scene', 'bloom'].map(name => ({ id: target(name), descriptor: { size: { kind: 'viewport' as const }, colorFormat: 'rgba16f' as const, fallbackColorFormat: 'rgba8' as const, ...(name === 'scene' ? { depthFormat: 'depth24' as const } : {}) }, ownership: 'transient' as const })),
    passes: [{ id: pass('scene'), kind: 'scene', layers: [cinema2Ref(layer)], outputs: [{ id: slot('scene-color'), target: cinema2Ref(target('scene')), attachment: 'color' }, { id: slot('scene-depth'), target: cinema2Ref(target('scene')), attachment: 'depth' }] },
      { id: pass('bloom'), kind: 'fullscreen', dependsOn: [cinema2Ref(pass('scene'))], effect: cinema2Ref(bloom), inputs: [{ id: slot('bloom-in'), source: { pass: cinema2Ref(pass('scene')), output: slot('scene-color') }, attachment: 'color' }], outputs: [{ id: slot('bloom-color'), target: cinema2Ref(target('bloom')), attachment: 'color' }] },
      { id: pass('finish'), kind: 'fullscreen', dependsOn: [cinema2Ref(pass('bloom'))], effect: cinema2Ref(finish), inputs: [{ id: slot('finish-in'), source: { pass: cinema2Ref(pass('bloom')), output: slot('bloom-color') }, attachment: 'color' }] }], outputPass: cinema2Ref(pass('finish')) },
  output: { renderPass: cinema2Ref(pass('finish')), colorSpace: 'srgb', alphaMode: 'opaque' },
}
const mod = (key: string) => cinema2AutoTargets.module(moduleId, key)
export const CINEMA2_WORD_SALAD_PRESET_MANIFEST = withCinema2MoodDrives(manifest, {
  idPrefix: 'word-salad-auto', enabledParameter: id('auto-performance'), strengthParameter: id('reactivity'),
  patternControls: { patternChange: id('pattern-change'), trigger: id('trigger') }, drives: [
    { id: 'speed', target: mod('speed'), source: 'mood.momentum', operation: 'multiply', value: 1.35 },
    { id: 'spread', target: mod('spread'), source: 'mood.activity', operation: 'add', value: .18 },
    { id: 'twist', target: mod('twist'), source: 'mood.tension', operation: 'add', value: .20 },
    { id: 'bloom', target: cinema2AutoTargets.effect(bloom, 'intensity'), source: 'mood.peak', operation: 'add', value: .12 },
    { id: 'finish', target: cinema2AutoTargets.effect(finish, 'mix'), source: 'mood.calm', operation: 'multiply', value: 1.1 },
    { id: 'rear', target: mod('rear-dimming'), source: 'mood.calm', operation: 'multiply', value: 1.15 },
    { id: 'silence-intensity', target: mod('intensity'), source: 'mood.silence', operation: 'multiply', value: .08 },
    { id: 'silence-motion', target: mod('motion'), source: 'mood.silence', operation: 'multiply', value: .08 },
  ],
})
