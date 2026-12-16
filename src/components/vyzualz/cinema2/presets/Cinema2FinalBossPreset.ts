import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID,
  CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  cinema2NamespacedId,
  cinema2Ref,
  cinema2StableId,
  type Cinema2DesignParentGroup,
  type Cinema2LayerId,
  type Cinema2ModuleId,
  type Cinema2NativePresetManifest,
  type Cinema2ParameterId,
  type Cinema2ParameterManifest,
  type Cinema2PresetId,
  type Cinema2SceneNodeId,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_FINAL_BOSS_MODULE_TYPE_ID, FINAL_BOSS_INTENT_ACTION, FINAL_BOSS_MODULE_PARAMETERS } from '../modules/Cinema2FinalBossNativeModule'
import { FINAL_BOSS_CONTROL_RANGES, FINAL_BOSS_DEFAULT_PATTERN, FINAL_BOSS_DEFAULT_PREVIEW_MOVE, FINAL_BOSS_PALETTE, FINAL_BOSS_PATTERNS, FINAL_BOSS_PREVIEW_MOVES, type FinalBossColorKey } from '../modules/finalBoss/FinalBossDomain'
import { FINAL_BOSS_CHANNEL_DEFAULTS, FINAL_BOSS_MUSIC_CAPABILITIES, buildFinalBossChoreography } from './Cinema2FinalBossChoreography'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'
import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import { FINAL_BOSS_MOTION_SAFETY_OPTIONS } from '../modules/finalBoss/FinalBossEffects'
import { FINAL_BOSS_DEFAULT_HERO_NAME } from '../modules/finalBoss/FinalBossHeroName'

/**
 * FINAL BOSS: a native screen-space 2D scene (one fullscreen provider on the shared WebGL2 path). Phase 3 wires the shared Audio Intelligence in:
 * music events become combat intents through one hidden trigger parameter, and continuous values style the arena. With no music source the arena
 * is neutral. The Phase 2 scripted battle remains as a hidden, opt-in development preview that only runs with no source. Parameter ids are stable.
 */
export const CINEMA2_FINAL_BOSS_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.final-boss')
export const CINEMA2_FINAL_BOSS_MODULE_ID = cinema2StableId<Cinema2ModuleId>('final-boss-arena')
const ROOT_NODE_ID = cinema2StableId<Cinema2SceneNodeId>('final-boss-root')
const MODULE_NODE_ID = cinema2StableId<Cinema2SceneNodeId>('final-boss-arena-node')
const LAYER_ID = cinema2StableId<Cinema2LayerId>('final-boss-layer')

/** Module parameter name -> stable inspector id. The inspector id is `final-boss-` plus the kebab-case name and never changes between phases. */
const kebab = (name: string) => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
export const finalBossParameterId = (name: string) => cinema2StableId<Cinema2ParameterId>(`final-boss-${kebab(name)}`)

export const CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID = cinema2StableId<Cinema2ParameterId>('final-boss-combat-intent')

const base = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string) => ({
  id: finalBossParameterId(name), label, description, section: 'Design' as const, designParentGroup: parent, group, order,
  exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const,
})
const slider = (name: keyof typeof FINAL_BOSS_CONTROL_RANGES, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, description: string, step = 0.01): Cinema2ParameterManifest => {
  const range = FINAL_BOSS_CONTROL_RANGES[name]
  return { ...base(name, label, parent, group, order, description), type: 'float', defaultValue: range.default, min: range.min, max: range.max, step }
}
const toggle = (name: string, label: string, parent: Cinema2DesignParentGroup, group: string, order: number, defaultValue: boolean, description: string): Cinema2ParameterManifest => (
  { ...base(name, label, parent, group, order, description), type: 'boolean', defaultValue }
)
/** Hidden development fixtures: stored and addressable by id (the browser harness drives them) but absent from the inspector. */
const hidden = (parameter: Cinema2ParameterManifest): Cinema2ParameterManifest => ({ ...parameter, exposure: 'hidden' })
const color = (key: FinalBossColorKey, label: string, order: number, description: string): Cinema2ParameterManifest => (
  { ...base(key, label, 'palette', 'Colors', order, description), type: 'color', defaultValue: FINAL_BOSS_PALETTE[key] }
)

const parameters: readonly Cinema2ParameterManifest[] = [
  CINEMA2_QUALITY_MODE_PARAMETER,
  { ...base('heroName', 'Text', 'design', 'Input', 0, 'The name above the hero, in uppercase arcade lettering. Letters, numbers, spaces, !, . and - are supported; accents use their base letters. Clear the text to hide the name.'), type: 'string', defaultValue: FINAL_BOSS_DEFAULT_HERO_NAME, metadata: { sourceInput: 'text' }, modulatable: false, choreographable: false, automatable: false },
  slider('intensity', 'Master Intensity', 'master-controls', 'Playback', 1, 'Brightness of the beams, lights and glows. The characters and arena stay readable at zero. The director\'s intensity lifts it with the music.'),
  slider('musicReactivity', 'Music Reactivity', 'master-controls', 'Playback', 2, 'How strongly the music drives the battle: kicks fire the beam and volleys, snares draw the counter, drops land a critical, and the bands and energy style the arena. Zero ignores the music completely.'),
  slider('motion', 'Motion', 'master-controls', 'Playback', 3, 'How far the characters move: bob, hop, recoil, armor rotation, impact kick and the fans. Zero holds the baseline pose; the battle still plays.'),
  { ...base('motionSafety', 'Motion Safety', 'master-controls', 'Playback', 4, 'Bounds the arena\'s shake and punch, the impact words\' pop and the background drift. Reduced Motion keeps about a third of them and half the flash; Lock Off holds the arena still, shows the words in place and turns the localized flashes off. The battle itself is never changed.'), type: 'enum', defaultValue: 'full', options: FINAL_BOSS_MOTION_SAFETY_OPTIONS.map(option => ({ value: option.value, label: option.label })), exposure: 'hidden' as const },
  toggle('bpmSync', 'BPM Sync', 'master-controls', 'Playback', 5, true, 'Follows the track\'s tempo and beat grid for the beat nudge, the downbeat and bar accents and the turning fans, together with the dock\'s sync setting. Off ignores the grid and keeps the fans on seconds; kicks and snares still play. No beat is ever invented.'),
  toggle('autoPerformance', 'Auto Performance', 'master-controls', 'Playback', 6, false, 'Standard permission: lets the shared Mood Conductor move the controls with the passage and choose Pattern Change, the Trigger and a temporary pattern for a build, a drop or the passage\'s feel. Your saved Pattern, Pattern Change and Trigger are never overwritten; a manual edit takes over at once.'),
  { ...base('pattern', 'Pattern', 'design', 'Combat', 1, 'The combat program the music plays. A musical accompaniment keeps exchanges active without drum detections and reserves enemy return fire in every pattern. Lock On: precision beams. Crossfire: beam and counter exchanges. Counterattack: stronger answers to the boss. Barrage: diamond volleys and short beams. Critical: charge and release. Knockout: the finishing stance; only a valid finish gate lands the K.O.'), type: 'enum', defaultValue: FINAL_BOSS_DEFAULT_PATTERN, options: FINAL_BOSS_PATTERNS.map(pattern => ({ value: pattern.value, label: pattern.label })) },
  toggle('patternChange', 'Pattern Change', 'design', 'Combat', 2, false, 'Advance to a different pattern on each new Trigger event. Off stays on the selected Pattern; a manual Pattern choice always shows at once.'),
  { ...base('trigger', 'Trigger', 'design', 'Combat', 3, 'The shared musical event that advances the pattern while Pattern Change is on.'), type: 'enum', defaultValue: 'bar4', options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS.map(option => ({ value: option.value, label: option.label })), visibleWhen: [{ kind: 'parameter-equals', parameterId: finalBossParameterId('patternChange'), value: true }] },
  slider('beamWidth', 'Beam Width', 'design', 'Combat', 4, 'Thickness of the beams; a critical is thicker still, and bass widens it with Music Reactivity.'),
  slider('projectileAmount', 'Projectile Amount', 'design', 'Combat', 5, 'How many diamonds each volley fires, from one to three. Each landed diamond takes 4 HP.'),
  slider('playerScale', 'Player Scale', 'design', 'Characters', 1, 'Size of the robot about its platform contact point. The cannon and beam follow it.'),
  slider('bossScale', 'Boss Scale', 'design', 'Characters', 2, 'Size of the boss about its core. The armor plates and the beam target follow it.'),
  slider('platformDetail', 'Platform Detail', 'design', 'Arena', 1, 'Seams, braces and indicator brightness on the two platforms.'),
  slider('backgroundDetail', 'Background Detail', 'design', 'Arena', 2, 'How many tower windows and lines are lit, and the heat above the lava line. High and mid energy light more of them.'),
  toggle('hudVisibility', 'HUD Visibility', 'design', 'HUD', 1, true, 'Shows the boss title, the health bar, the combo and, in Expanded detail, the stage and charge. Off hides only the HUD; the battle, the impact words and every effect keep playing.'),
  { ...base('hudDetail', 'HUD Detail', 'design', 'HUD', 2, 'Simple shows the title, the health bar and the combo. Expanded adds the armor stage pips and the cannon charge meter. Every value is the battle\'s own state.'), type: 'enum', defaultValue: 'simple', options: [{ value: 'simple', label: 'Simple' }, { value: 'expanded', label: 'Expanded' }], visibleWhen: [{ kind: 'parameter-equals', parameterId: finalBossParameterId('hudVisibility'), value: true }] },
  toggle('impactTextVisibility', 'Impact Text Visibility', 'design', 'HUD', 3, true, 'Shows HIT!, CLANG!, CRITICAL!, COMBO! and K.O. at the impacts that earn them. Off hides the words only; the strikes, damage and effects are unchanged.'),
  hidden(toggle('previewCombat', 'Development Preview', 'master-controls', 'Playback', 7, false, 'Plays the scripted, music-free battle, only while no music source is present. A development fixture, off by default and not shown in the inspector.')),
  hidden({
    ...base('previewMove', 'Development Preview Move', 'design', 'Combat', 9, 'Which scripted mechanic the development preview repeats, or the whole battle. A development fixture.'),
    type: 'enum', defaultValue: FINAL_BOSS_DEFAULT_PREVIEW_MOVE, options: FINAL_BOSS_PREVIEW_MOVES.map(move => ({ value: move.value, label: move.label })),
  }),
  {
    id: CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID, label: 'Combat Intent', type: 'trigger', section: 'React', group: 'Runtime', order: 999,
    exposure: 'hidden', persistence: 'runtime-only', reset: 'none',
  },
  slider('glow', 'Glow', 'effects', 'Impact', 1, 'Soft light around the beams, the boss core and the muzzle. Zero leaves hard edges only.'),
  slider('impactStrength', 'Impact Strength', 'effects', 'Impact', 2, 'Size and brightness of the impact ring and shards.'),
  slider('screenShake', 'Screen Shake', 'effects', 'Impact', 3, 'Small bounded shake of the arena on an impact. Zero holds the arena still.'),
  slider('scanlines', 'Scanlines', 'effects', 'Finish', 1, 'Faint horizontal scanlines over the whole picture.'),
  slider('impactFlash', 'Impact Flash', 'effects', 'Impact', 4, 'Brightness of the localized flash at an impact and of the core, plates and pillar lights. At most three prominent flashes happen in any second, and a cluster of impacts is merged into a glint. Zero turns the flashes off; the beam, the armor motion and the shake stay readable.'),
  slider('trailAmount', 'Trail Amount', 'effects', 'Impact', 5, 'Length and strength of the tapered trails behind the diamonds. Zero removes the trails and leaves the diamonds.'),
  color('background', 'Background', 1, 'Sky and the dark extension around the artboard. The towers, scaffolding and shadows derive from it.'),
  color('panel', 'Panel', 2, 'Towers, pillars, platform fronts and steel framing.'),
  color('player', 'Player', 3, 'The robot, its beam and the player platform indicators.'),
  color('boss', 'Boss', 4, 'The boss hull and armor plates, and the counter beam.'),
  color('platform', 'Platform', 5, 'The lit top surface of both platforms.'),
  color('impact', 'Impact', 6, 'The boss core, impact rings and shards, lava line, pillar lights and boss platform indicators.'),
]

const bindings = Object.fromEntries(FINAL_BOSS_MODULE_PARAMETERS.map(name => [name, cinema2Ref(finalBossParameterId(name))]))
const moduleDefaults = Object.fromEntries(FINAL_BOSS_MODULE_PARAMETERS.map(name => [name, parameters.find(parameter => parameter.id === finalBossParameterId(name))!.defaultValue!]))

/** Manifest. Revision 1 was the Phase 1 pose preview, 2 the Phase 2 encounter model, 3 the Phase 3 music wiring, 4 the Phase 4 patterns, pacing and Auto Performance, 5 the Phase 5 HUD, impact words and arcade effects. Increment it whenever a later phase changes authored behavior. */
const AUTHORED_MANIFEST: Cinema2NativePresetManifest = {
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID,
  schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  id: CINEMA2_FINAL_BOSS_PRESET_ID,
  revision: 5,
  metadata: {
    name: 'FINAL BOSS',
    author: 'STAGELESS',
    category: 'Arcade',
    description: 'A 2D arcade boss arena: a small cyan robot on a platform faces a hexagonal red boss with six armor plates, with a health bar, a combo counter and arcade impact words. The music plays the battle: kicks fire the beam and volleys, snares draw the counter and drops land a critical. Silent with no music.',
    tags: ['2d', 'arcade', 'procedural', 'character', 'audio-reactive'],
  },
  capabilities: [
    { id: 'render.webgl2', requirement: 'required', purpose: 'Procedural 2D arcade arena drawn natively as signed-distance shapes.' },
    { id: 'audio.transport', requirement: 'optional', purpose: 'The track identity, position and pause state the battle follows; the scene renders neutral without it.' },
    ...FINAL_BOSS_MUSIC_CAPABILITIES.map(id => ({ id, requirement: 'optional' as const, purpose: 'Shared music authority for the battle; the scene renders neutral without it.' })),
  ],
  parameters,
  modules: [{
    id: CINEMA2_FINAL_BOSS_MODULE_ID,
    typeId: CINEMA2_FINAL_BOSS_MODULE_TYPE_ID,
    version: 1,
    parameters: { ...moduleDefaults, ...FINAL_BOSS_CHANNEL_DEFAULTS },
    parameterBindings: bindings,
    actionBindings: { [FINAL_BOSS_INTENT_ACTION]: cinema2Ref(CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID) },
  }],
  choreography: buildFinalBossChoreography(CINEMA2_FINAL_BOSS_MODULE_ID, CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID),
  scene: {
    roots: [cinema2Ref(ROOT_NODE_ID)],
    nodes: [
      { id: ROOT_NODE_ID, kind: 'group', coordinateSpace: 'normalized-screen', visible: true },
      { id: MODULE_NODE_ID, kind: 'module', parent: cinema2Ref(ROOT_NODE_ID), module: cinema2Ref(CINEMA2_FINAL_BOSS_MODULE_ID), visible: true },
    ],
  },
  layers: [{ id: LAYER_ID, label: 'FINAL BOSS arena', source: cinema2Ref(ROOT_NODE_ID), visible: true, opacity: 1, blendMode: 'normal', depthPolicy: 'disabled', order: 0 }],
  environment: { backgroundColor: FINAL_BOSS_PALETTE.background, exposure: 1, controls: { backgroundColor: cinema2Ref(finalBossParameterId('background')) } },
}

const mod = (name: string) => cinema2AutoTargets.module(CINEMA2_FINAL_BOSS_MODULE_ID, name)

/**
 * Auto Performance (Phase 4): the shared Mood Conductor moves the look with the passage, gated by the toggle and scaled by Music Reactivity, and the
 * Pattern Change and Trigger controls are tagged so the music may choose them while the toggle is on (the module reads the choice with
 * `Cinema2PatternControlResolver`; the saved values are never written). The catalog's coverage step drives the remaining numeric controls.
 */
export const CINEMA2_FINAL_BOSS_PRESET_MANIFEST = withCinema2MoodDrives(AUTHORED_MANIFEST, {
  idPrefix: 'final-boss-auto',
  enabledParameter: finalBossParameterId('autoPerformance'),
  strengthParameter: finalBossParameterId('musicReactivity'),
  patternControls: { patternChange: finalBossParameterId('patternChange'), trigger: finalBossParameterId('trigger') },
  drives: [
    { id: 'intensity', target: mod('intensity'), source: 'mood.energy', operation: 'multiply', value: 1.25 },
    { id: 'motion', target: mod('motion'), source: 'mood.activity', operation: 'multiply', value: 1.3 },
    { id: 'glow', target: mod('glow'), source: 'mood.peak', operation: 'multiply', value: 1.6 },
    { id: 'beam', target: mod('beamWidth'), source: 'mood.shock', operation: 'multiply', value: 1.4 },
    { id: 'impact', target: mod('impactStrength'), source: 'mood.shock', operation: 'multiply', value: 1.5 },
    { id: 'quiet-intensity', target: mod('intensity'), source: 'mood.silence', operation: 'multiply', value: 0.3 },
    { id: 'quiet-motion', target: mod('motion'), source: 'mood.silence', operation: 'multiply', value: 0.4 },
    { id: 'quiet-glow', target: mod('glow'), source: 'mood.silence', operation: 'multiply', value: 0.2 },
  ],
})
