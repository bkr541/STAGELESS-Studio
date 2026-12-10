import { cinema2AutoTargets } from './Cinema2AutoPerformanceAuthoring'
import { withCinema2MoodDrives } from './Cinema2MoodConductorAuthoring'
import {
  CINEMA2_NATIVE_PRESET_SCHEMA_ID,
  CINEMA2_NATIVE_PRESET_SCHEMA_VERSION,
  cinema2NamespacedId,
  cinema2Ref,
  cinema2StableId,
  type Cinema2CameraId,
  type Cinema2CapabilityId,
  type Cinema2ChoreographyActionId,
  type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographySignal,
  type Cinema2Color,
  type Cinema2EffectId,
  type Cinema2LayerId,
  type Cinema2MediaSlotId,
  type Cinema2ModuleId,
  type Cinema2NativePresetManifest,
  type Cinema2ParameterId,
  type Cinema2PresetId,
  type Cinema2RenderPassId,
  type Cinema2RenderSlotId,
  type Cinema2RenderTargetId,
  type Cinema2SceneNodeId,
  type Cinema2Vector3,
} from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID } from '../effects/Cinema2CinematicFinishEffect'
import { CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID } from '../effects/Cinema2HdrBloomEffect'
import { CINEMA2_CANOPY_NATIVE_MODULE_TYPE_ID } from '../modules/Cinema2CanopyNativeModule'
import { CANOPY_DEFAULT_PATTERN, CANOPY_DEFAULT_STRUCTURE, CANOPY_PATTERN_IDS, CANOPY_PATTERN_LABELS, CANOPY_STRUCTURE_LIMITS } from '../modules/canopy/Cinema2CanopyDomain'
import { CINEMA2_QUALITY_MODE_PARAMETER } from '../parameters/Cinema2PerformanceParameters'
import { cinema2CinematicMotion } from './Cinema2CameraMotionAuthoring'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from './Cinema2AfterhoursPreset'

/** CANOPY: sixteen fixed curved lighting frameworks in a monumental architectural chamber. */
export const CINEMA2_CANOPY_PRESET_ID = cinema2NamespacedId<Cinema2PresetId>('drmvyz.cinema2.canopy')
export const CINEMA2_CANOPY_MODULE_ID = cinema2StableId<Cinema2ModuleId>('canopy-array')
export const CINEMA2_CANOPY_CAMERA_ID = cinema2StableId<Cinema2CameraId>('canopy-camera')
export const CINEMA2_CANOPY_MEDIA_SLOT = cinema2StableId<Cinema2MediaSlotId>('canopy-wall-media')
const pid = (name: string) => cinema2StableId<Cinema2ParameterId>(`canopy-${name}`)
export const CINEMA2_CANOPY_PARAMETER_IDS = Object.freeze({
  apertureSize: pid('aperture-size'), panelInclination: pid('panel-inclination'), transitionSmoothness: pid('transition-smoothness'), lightSpill: pid('light-spill'),
  masterIntensity: pid('master-intensity'), bpmSync: pid('bpm-sync'), autoPerformance: pid('auto-performance'),
  pattern: pid('pattern'), patternChange: pid('pattern-change'), trigger: pid('trigger'),
  mediaFit: pid('media-fit'), poolTrigger: pid('pool-trigger'),
  rows: pid('rows'), columns: pid('columns'), rowSpacing: pid('row-spacing'), columnSpacing: pid('column-spacing'), rodLength: pid('rod-length'), lengthVariation: pid('length-variation'),
  motionAmount: pid('motion-amount'), motionSpeed: pid('motion-speed'), heightRange: pid('height-range'), symmetry: pid('symmetry'),
  idleGlow: pid('idle-glow'), accentStrength: pid('accent-strength'), bloom: pid('bloom'), cameraMotion: pid('camera-motion'), cameraFlight: pid('camera-flight'),
  background: pid('background'), primaryRods: pid('primary-rods'), secondaryRods: pid('secondary-rods'), accentHits: pid('accent-hits'), structure: pid('mounting-structure'),
})
const P = CINEMA2_CANOPY_PARAMETER_IDS
/** Internal event-only parameter, never an Inspector control: the shared choreography runtime delivers musical cues through it. */
export const CINEMA2_CANOPY_MUSICAL_CUE_ID = pid('musical-cue')

/**
 * The cues the array reacts to, selected (and deduplicated, with phrase, drop and section fallbacks) by the shared choreography runtime.
 * Each rule has the same shape: source = that musical event; target = the hidden Musical Cue parameter; operation = spawn a cue event; no
 * strength, attack or decay (the reactivity envelopes shape the response); no user-owned value is touched. The action id must be
 * `mainframe-<kind>-cue`: the shared music adapter recognises a delivery by that suffix.
 */
const MUSIC_CUES = Object.freeze([
  ['kick', 'kick', 'music.rhythm-events'],
  ['snare', 'snare', 'music.rhythm-events'],
  ['transient', 'transient', 'music.rhythm-events'],
  ['beat', 'beat', 'music.beat'],
  ['downbeat', 'downbeat', 'music.downbeat'],
  ['fourBeat', 'bar', 'music.bar'],
  ['phrase', 'phrase', 'music.phrase'],
  ['section', 'section-change', 'music.section'],
  ['drop', 'drop', 'music.drop'],
] as const satisfies readonly (readonly [string, Cinema2ChoreographySignal, Cinema2CapabilityId])[])
const cueName = (kind: string) => (kind === 'fourBeat' ? 'four-beat' : kind)

const ROOT = cinema2StableId<Cinema2SceneNodeId>('canopy-root'), NODE = cinema2StableId<Cinema2SceneNodeId>('canopy-node'), LAYER = cinema2StableId<Cinema2LayerId>('canopy-layer')
const SCENE_TARGET = cinema2StableId<Cinema2RenderTargetId>('canopy-scene-target'), BLOOM_TARGET = cinema2StableId<Cinema2RenderTargetId>('canopy-bloom-target')
const SCENE_PASS = cinema2StableId<Cinema2RenderPassId>('canopy-scene-pass'), BLOOM_PASS = cinema2StableId<Cinema2RenderPassId>('canopy-bloom-pass'), FINISH_PASS = cinema2StableId<Cinema2RenderPassId>('canopy-finish-pass')
const slot = (name: string) => cinema2StableId<Cinema2RenderSlotId>(`canopy-${name}`)
const SCENE_COLOR = slot('scene-color'), SCENE_DEPTH = slot('scene-depth'), BLOOM_OUTPUT = slot('bloom-output')
const BLOOM = cinema2StableId<Cinema2EffectId>('canopy-bloom'), FINISH = cinema2StableId<Cinema2EffectId>('canopy-finish')

const vec3 = (x: number, y: number, z: number): Cinema2Vector3 => Object.freeze([x, y, z])
const color = (r: number, g: number, b: number): Cinema2Color => Object.freeze([r, g, b, 1])
const BACKGROUND = color(.035, .047, .064), PRIMARY = color(.17, .78, 1), SECONDARY = color(.62, .27, 1), ACCENT = color(.922, .961, 1), STRUCTURE = color(.12, .16, .22)

/**
 * Drone flight, authored in chamber polar coordinates (radius r from the aperture axis at z=-3, angle in degrees, height y).
 * One lap: skim the floor and walls, spiral inward and up, rise through the aperture, circle among the vault ribs, drop back through
 * the aperture and return to the original composition. The aperture collar is at least 1.9 from the axis, so the climb stays inside it.
 */
const flight = (r: number, deg: number, y: number, tr: number, tdeg: number, ty: number, fov = 77) => {
  const point = (radius: number, degrees: number, height: number) => vec3(Math.sin(degrees * Math.PI / 180) * radius, height, -3 + Math.cos(degrees * Math.PI / 180) * radius)
  return Object.freeze({ position: point(r, deg, y), target: point(tr, tdeg, ty), fovDegrees: fov })
}
export const CANOPY_DRONE_POINTS = Object.freeze([
  flight(10.4, 0, 1.4, 0, 0, 5.9),
  flight(9.2, 45, 1.1, 5, 115, 3.4, 80),
  flight(8.4, 115, 1.7, 0, 0, 6.5, 80),
  flight(7.2, 195, 2.6, 0, 0, 8.5),
  flight(5.2, 250, 4, 0, 0, 11, 74),
  flight(3.2, 300, 4.3, 0, 0, 13, 72),
  flight(.7, 320, 6.2, 0, 0, 13.5, 70),
  flight(1.2, 340, 10.5, 6, 30, 10.5, 72),
  flight(5.6, 20, 11.8, 0, 0, 7, 76),
  flight(8, 90, 10.6, 4, 150, 7.8, 78),
  flight(6, 160, 12.6, 0, 0, 5, 76),
  flight(2.6, 210, 10, 0, 0, 3, 72),
  flight(.8, 240, 4.3, 6, 300, 2.2, 74),
  flight(5, 290, 2.3, 10, 330, 4, 78),
  flight(9.4, 340, 1.5, 0, 0, 5.9, 78),
])
const DRONE_RIG = Object.freeze({ kind: 'path' as const, points: CANOPY_DRONE_POINTS, durationSeconds: 96, loop: true })

const base = Object.freeze({ section: 'Design', exposure: 'primary' as const, persistence: 'preset' as const, reset: 'authored-default' as const, modulatable: false, choreographable: false, automatable: false })
type Parent = 'master-controls' | 'design' | 'effects'
const float = (id: Cinema2ParameterId, label: string, description: string, defaultValue: number, min: number, max: number, step: number, parent: Parent, group: string, order: number) => Object.freeze({ ...base, id, label, description, type: 'float' as const, defaultValue, min, max, step, designParentGroup: parent, group, order })
const toggle = (id: Cinema2ParameterId, label: string, description: string, defaultValue: boolean, parent: Parent, group: string, order: number) => Object.freeze({ ...base, id, label, description, type: 'boolean' as const, defaultValue, designParentGroup: parent, group, order })
const palette = (id: Cinema2ParameterId, label: string, description: string, value: Cinema2Color, order: number) => Object.freeze({ ...base, id, label, description, type: 'color' as const, defaultValue: value, designParentGroup: 'palette' as const, group: 'Roles', order })

const PATTERN_OPTIONS = Object.freeze(CANOPY_PATTERN_IDS.map(value => Object.freeze({ value, label: CANOPY_PATTERN_LABELS[value] })))
const L = CANOPY_STRUCTURE_LIMITS

// Float targets carry the lit panels' light above white into the bloom; a GPU without float render targets falls back to 8-bit.
const viewportTarget = (id: Cinema2RenderTargetId, depth = false) => Object.freeze({
  id,
  descriptor: Object.freeze({
    size: Object.freeze({ kind: 'viewport' as const }),
    colorFormat: 'rgba16f' as const,
    fallbackColorFormat: 'rgba8' as const,
    ...(depth ? { depthFormat: 'depth24' as const } : {}),
  }),
  ownership: 'transient' as const,
})

const CINEMA2_CANOPY_AUTHORED_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = Object.freeze({
  schemaId: CINEMA2_NATIVE_PRESET_SCHEMA_ID, schemaVersion: CINEMA2_NATIVE_PRESET_SCHEMA_VERSION, id: CINEMA2_CANOPY_PRESET_ID, revision: 4,
  metadata: Object.freeze({
    name: 'CANOPY',
    description: 'VAULT: sixteen open curved LED frameworks suspended below a segmented dome, with coordinated climbing wall ribs.',
    tags: Object.freeze(['keeper', '3d', 'installation', 'led', 'vault']),
  }),
  capabilities: Object.freeze([
    ...(['image', 'video', 'svg'] as const).map(kind => Object.freeze({ id: `media.${kind}` as Cinema2CapabilityId, requirement: 'optional' as const, purpose: 'User-selected panorama on recessed chamber surfaces.' })),
    Object.freeze({ id: 'render.webgl2' as const, requirement: 'required' as const, purpose: 'Instanced rendering of open steel frameworks, wall ribs and LED channels.' }),
    Object.freeze({ id: 'render.depth' as const, requirement: 'required' as const, purpose: 'Correct occlusion between panels, frames and chamber surfaces.' }),
    Object.freeze({ id: 'render.hdr' as const, requirement: 'optional' as const, purpose: 'Controlled HDR channels feed shared bloom with an 8-bit fallback.' }),
    Object.freeze({ id: 'scene.3d' as const, requirement: 'required' as const, purpose: 'World-space VAULT and purpose-built chamber.' }),
    Object.freeze({ id: 'camera.world' as const, requirement: 'required' as const, purpose: 'Perspective view up into the canopy.' }),
    Object.freeze({ id: 'audio.transport' as const, requirement: 'optional' as const, purpose: 'Play, pause, seek and track changes drive and reset the formations.' }),
    Object.freeze({ id: 'audio.bands' as const, requirement: 'optional' as const, purpose: 'Sub and bass raise architectural lighting; low mids, mids, highs and air modulate channels.' }),
    Object.freeze({ id: 'audio.features' as const, requirement: 'optional' as const, purpose: 'Energy scales activity; vocals restrain secondary lighting; builds converge toward the inner collar.' }),
    Object.freeze({ id: 'music.beat' as const, requirement: 'optional' as const, purpose: 'The analyzed tempo times every formation when BPM Sync is on.' }),
    Object.freeze({ id: 'music.rhythm-events' as const, requirement: 'optional' as const, purpose: 'Kicks accent overhead channels; snares accent climbing wall ribs.' }),
    Object.freeze({ id: 'music.downbeat' as const, requirement: 'optional' as const, purpose: 'Downbeats accent coordinated lighting.' }),
    Object.freeze({ id: 'music.bar' as const, requirement: 'optional' as const, purpose: 'Bar boundaries can advance the formation.' }),
    Object.freeze({ id: 'music.phrase' as const, requirement: 'optional' as const, purpose: 'Phrase boundaries organize radial movement and can advance the formation.' }),
    Object.freeze({ id: 'music.build' as const, requirement: 'optional' as const, purpose: 'A buildup progressively concentrates light at the aperture.' }),
    Object.freeze({ id: 'music.drop' as const, requirement: 'optional' as const, purpose: 'A drop releases light from the aperture toward the walls.' }),
    Object.freeze({ id: 'music.section' as const, requirement: 'optional' as const, purpose: 'A section change settles the movement briefly.' }),
    Object.freeze({ id: 'visual-director.significance' as const, requirement: 'optional' as const, purpose: 'Scales hits by a little either way; Auto Performance lets a drop reach its full bound.' }),
  ]),
  parameters: Object.freeze([
    Object.freeze({ ...CINEMA2_QUALITY_MODE_PARAMETER, section: 'Design', designParentGroup: 'master-controls' as const, group: 'Quality', exposure: 'primary' as const }),
    float(P.masterIntensity, 'Master Intensity', 'Brightness of all integrated lighting and reflected spill. Zero leaves the fixed architecture visible and unlit.', .9, 0, 1, .01, 'master-controls', 'Output', 1),
    toggle(P.bpmSync, 'BPM Sync', 'Locks lighting patterns to the shared musical clock. Off uses the authored 120 BPM fallback while retaining audio response.', true, 'master-controls', 'Timing', 2),
    toggle(P.autoPerformance, 'Auto Performance', 'The shared Mood Conductor temporarily shapes movement and lighting and chooses effective Pattern Change and Trigger. Turn off to restore saved manual settings.', false, 'master-controls', 'Performance', 3),
    Object.freeze({
      ...base, id: P.pattern, label: 'Pattern',
      description: 'Convergence travels from the walls to the aperture; Radial Wave travels around the ring; Opposing Force balances complementary halves; Quadrant sequences four groups; Compression accumulates and releases tension; Shockwave travels with controlled recovery.',
      type: 'enum' as const, defaultValue: CANOPY_DEFAULT_PATTERN, options: PATTERN_OPTIONS, designParentGroup: 'design' as const, group: 'Pattern', order: 1,
    }),
    Object.freeze({
      ...base, id: P.patternChange, label: 'Pattern Change',
      description: 'When enabled, each qualified Trigger moves on to another of the six formations, never repeating the one just shown. Choosing a Pattern yourself shows it at once and leaves this on.',
      type: 'boolean' as const, defaultValue: false, designParentGroup: 'design' as const, group: 'Pattern', order: 2,
    }),
    Object.freeze({
      ...base, id: P.trigger, label: 'Trigger',
      description: 'Chooses the musical event that advances the formation while Pattern Change is enabled.',
      type: 'enum' as const, defaultValue: 'bar4', options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,
      visibleWhen: Object.freeze([Object.freeze({ kind: 'parameter-equals' as const, parameterId: P.patternChange, value: true })]),
      designParentGroup: 'design' as const, group: 'Pattern', order: 3,
    }),
    // Keep old serialized values valid without exposing them or binding them to the fixed grid.
    ...([['rows', 'Rows', 12, 4, 12], ['columns', 'Columns', 12, 4, 12], ['rowSpacing', 'Row Spacing', 1.4, .75, 1.4], ['columnSpacing', 'Column Spacing', 1.4, .75, 1.4], ['rodLength', 'Rod Length', 1.45, .6, 2.1], ['lengthVariation', 'Length Variation', .22, 0, .65]] as const).map(([key, label, value, min, max]) => Object.freeze({
      ...base, id: P[key], label, exposure: 'hidden' as const, defaultValue: value, min, max,
      type: key === 'rows' || key === 'columns' ? 'integer' as const : 'float' as const,
    })),
    float(P.apertureSize, 'Aperture Size', 'The central opening radius; the fixed curved rails and collar are rebuilt when edited.', 2, L.apertureSize.min, L.apertureSize.max, .01, 'design', 'Structure', 8),
    float(P.panelInclination, 'Vault Depth', 'Authored curvature depth. Larger values lower the inner collar; audio never changes the structure.', .43, L.panelInclination.min, L.panelInclination.max, .01, 'design', 'Structure', 9),
    float(P.motionAmount, 'Chase Amount', 'Lighting chase amplitude. Zero disables traveling light modulation, without disabling musical brightness accents.', .55, 0, 1, .01, 'design', 'Motion', 10),
    float(P.motionSpeed, 'Chase Speed', 'How quickly the formation cycles, as a multiple of the tempo.', 1, 0.3, 2, 0.01, 'design', 'Motion', 11),
    float(P.heightRange, 'Chase Contrast', 'Bounds spatial lighting contrast. Zero illuminates each framework evenly.', .6, 0, .8, .01, 'design', 'Motion', 12),
    toggle(P.symmetry, 'Symmetry', 'Keeps organized radial formations balanced. Off introduces a controlled directional lean.', true, 'design', 'Motion', 13),
    float(P.transitionSmoothness, 'Transition Smoothness', 'Pattern transition duration from .15 to .85 seconds.', .5, 0, 1, .01, 'design', 'Motion', 14),
    Object.freeze({
      ...base, id: P.mediaFit, label: 'Media Fit', type: 'enum' as const, defaultValue: 'cover',
      description: 'Fits a continuous panorama across the recessed chamber wall surfaces.',
      options: Object.freeze([{ value: 'contain', label: 'Contain' }, { value: 'cover', label: 'Cover' }, { value: 'fill', label: 'Fill' }]),
      metadata: { inspectorSource: { slot: CINEMA2_CANOPY_MEDIA_SLOT, requires: 'media' } },
      designParentGroup: 'design' as const, group: 'Screen Media', order: 16,
    }),
    Object.freeze({
      ...base, id: P.poolTrigger, label: 'Pool Trigger', type: 'enum' as const, defaultValue: 'bar4',
      description: 'Chooses when the shared media pool advances on the recessed wall, independently of lighting patterns.',
      options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS,
      metadata: { inspectorSource: { slot: CINEMA2_CANOPY_MEDIA_SLOT, requires: 'pool' } },
      designParentGroup: 'design' as const, group: 'Screen Media', order: 16,
    }),
    float(P.idleGlow, 'Idle Glow', 'The light integrated channels retain without audio and between impacts.', .28, 0, .6, .01, 'effects', 'Lighting', 1),
    float(P.accentStrength, 'Accent Strength', 'Bounds additional kick, snare, downbeat and drop accents. Zero disables impact accents.', .55, 0, 1, .01, 'effects', 'Lighting', 2),
    float(P.bloom, 'Bloom Amount', 'Controlled glow around integrated light channels. Zero disables bloom.', .45, 0, .9, .01, 'effects', 'Lighting', 3),
    float(P.lightSpill, 'Environmental Light Spill', 'Warm and cool directional reflections on nearby steel and the grounded floor.', .65, 0, 1, .01, 'effects', 'Lighting', 4),
    Object.freeze({
      ...base, id: P.cameraFlight, label: 'Camera Flight', type: 'enum' as const, defaultValue: 'drone',
      description: 'Drone Flight: the camera flies a continuous loop through the chamber (low along the floor and walls, up through the aperture, among the vault ribs and back). Fixed View holds the original composition.',
      options: Object.freeze([{ value: 'drone', label: 'Drone Flight' }, { value: 'fixed', label: 'Fixed View' }]),
      designParentGroup: 'effects' as const, group: 'Camera', order: 4,
    }),
    float(P.cameraMotion, 'Camera Motion', 'Amount of handheld drift and banking on top of the flight; builds move forward and drops reveal backward. Zero removes the drift but not the flight path.', .35, 0, 1, .01, 'effects', 'Camera', 5),
    palette(P.background, 'Environment', 'Deep blue-charcoal chamber surfaces.', BACKGROUND, 1),
    palette(P.primaryRods, 'Primary Lighting', 'Cyan LED channels and most wall ribs.', PRIMARY, 2),
    palette(P.secondaryRods, 'Secondary Lighting', 'Violet companion rails, crossbar accents and every fourth wall sector.', SECONDARY, 3),
    palette(P.accentHits, 'Accent Lighting', 'Ice-white highlights within integrated channels during impacts.', ACCENT, 4),
    palette(P.structure, 'Architectural Steel', 'Graphite-blue structural rails, mount, wall ribs and dome cladding.', STRUCTURE, 5),
    Object.freeze({
      id: CINEMA2_CANOPY_MUSICAL_CUE_ID, label: 'Musical Cue', type: 'trigger' as const,
      section: 'React', group: 'Runtime', order: 999,
      exposure: 'hidden' as const, persistence: 'runtime-only' as const, reset: 'none' as const,
      modulatable: false, choreographable: false, automatable: false,
    }),
  ]),
  mediaSlots: Object.freeze([Object.freeze({ id: CINEMA2_CANOPY_MEDIA_SLOT, label: 'Chamber Media', accepts: Object.freeze(['image', 'video', 'svg'] as const) })]),
  modules: Object.freeze([Object.freeze({
    id: CINEMA2_CANOPY_MODULE_ID, typeId: CINEMA2_CANOPY_NATIVE_MODULE_TYPE_ID, version: 1, enabled: true,
    media: Object.freeze({ wallMedia: cinema2Ref(CINEMA2_CANOPY_MEDIA_SLOT) }),
    parameters: Object.freeze({
      masterIntensity: 0.9, bpmSync: true, autoPerformance: false, pattern: CANOPY_DEFAULT_PATTERN, patternChange: false, trigger: 'bar4',
      mediaFit: 'cover', poolTrigger: 'bar4',
      apertureSize: CANOPY_DEFAULT_STRUCTURE.apertureSize, panelInclination: CANOPY_DEFAULT_STRUCTURE.panelInclination, transitionSmoothness: .5, lightSpill: .65, environmentColor: BACKGROUND, qualityMode: 'auto',
      motionAmount: 0.55, motionSpeed: 1, heightRange: 0.6, symmetry: true, idleGlow: 0.28, accentStrength: 0.55,
      primaryColor: PRIMARY, secondaryColor: SECONDARY, accentColor: ACCENT, structureColor: STRUCTURE,
    }),
    parameterBindings: Object.freeze({
      masterIntensity: cinema2Ref(P.masterIntensity), bpmSync: cinema2Ref(P.bpmSync), autoPerformance: cinema2Ref(P.autoPerformance),
      pattern: cinema2Ref(P.pattern), patternChange: cinema2Ref(P.patternChange), trigger: cinema2Ref(P.trigger),
      mediaFit: cinema2Ref(P.mediaFit), poolTrigger: cinema2Ref(P.poolTrigger),
      apertureSize: cinema2Ref(P.apertureSize), panelInclination: cinema2Ref(P.panelInclination), transitionSmoothness: cinema2Ref(P.transitionSmoothness), lightSpill: cinema2Ref(P.lightSpill), environmentColor: cinema2Ref(P.background), qualityMode: cinema2Ref(CINEMA2_QUALITY_MODE_PARAMETER.id),
      motionAmount: cinema2Ref(P.motionAmount), motionSpeed: cinema2Ref(P.motionSpeed), heightRange: cinema2Ref(P.heightRange), symmetry: cinema2Ref(P.symmetry),
      idleGlow: cinema2Ref(P.idleGlow), accentStrength: cinema2Ref(P.accentStrength),
      primaryColor: cinema2Ref(P.primaryRods), secondaryColor: cinema2Ref(P.secondaryRods), accentColor: cinema2Ref(P.accentHits), structureColor: cinema2Ref(P.structure),
    }),
    actionBindings: Object.freeze({ musicalCue: cinema2Ref(CINEMA2_CANOPY_MUSICAL_CUE_ID) }),
  })]),
  choreography: Object.freeze({
    rules: Object.freeze([
      ...MUSIC_CUES.map(([kind, signal, capability], index) => Object.freeze({
        id: cinema2StableId<Cinema2ChoreographyRuleId>(`canopy-${cueName(kind)}-event`),
        priority: 30 + index,
        ...(kind === 'drop' ? {} : { conditions: Object.freeze([Object.freeze({ kind: 'not-silent' as const })]) }),
        source: Object.freeze({ signal, capability }),
        actions: Object.freeze([Object.freeze({
          id: cinema2StableId<Cinema2ChoreographyActionId>(`mainframe-${cueName(kind)}-cue`),
          target: Object.freeze({ kind: 'parameter' as const, ref: cinema2Ref(CINEMA2_CANOPY_MUSICAL_CUE_ID) }),
          operation: 'spawn' as const,
          value: Object.freeze({ kind }),
        })]),
      })),
      Object.freeze({
        id: cinema2StableId<Cinema2ChoreographyRuleId>('canopy-build-camera'), priority: 40,
        strengthParameter: cinema2Ref(P.cameraMotion),
        source: Object.freeze({ signal: 'continuous' as const, path: 'director.build', capability: 'visual-director.significance' as const, smoothingMs: 600 }),
        conditions: Object.freeze([Object.freeze({ kind: 'not-silent' as const })]),
        actions: Object.freeze([Object.freeze({ id: cinema2StableId<Cinema2ChoreographyActionId>('canopy-build-dolly'), target: Object.freeze({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_CANOPY_CAMERA_ID), property: 'transform.position' }), operation: 'add' as const, value: vec3(0, .08, -.55) })]),
      }),
      Object.freeze({
        id: cinema2StableId<Cinema2ChoreographyRuleId>('canopy-drop-camera'), priority: 50,
        strengthParameter: cinema2Ref(P.cameraMotion), source: Object.freeze({ signal: 'drop' as const, capability: 'music.drop' as const }),
        conditions: Object.freeze([Object.freeze({ kind: 'once-per-event' as const })]),
        actions: Object.freeze([Object.freeze({ id: cinema2StableId<Cinema2ChoreographyActionId>('canopy-drop-reveal'), target: Object.freeze({ kind: 'camera' as const, ref: cinema2Ref(CINEMA2_CANOPY_CAMERA_ID), property: 'transform.position' }), operation: 'envelope' as const, composition: 'add' as const, value: vec3(0, -.08, .7), envelope: Object.freeze({ attack: .3, hold: .2, release: 1.8, unit: 'seconds' as const }), retrigger: 'restart' as const })]),
      }),
      // With Auto Performance a drop swells the bloom by up to 60%; multiplied, so a Bloom Amount of 0 stays off.
      Object.freeze({
        id: cinema2StableId<Cinema2ChoreographyRuleId>('canopy-drop-bloom'),
        priority: 60,
        enabledParameter: cinema2Ref(P.autoPerformance),
        source: Object.freeze({ signal: 'drop' as const, capability: 'music.drop' as const }),
        conditions: Object.freeze([Object.freeze({ kind: 'once-per-event' as const })]),
        actions: Object.freeze([Object.freeze({
          id: cinema2StableId<Cinema2ChoreographyActionId>('canopy-drop-bloom-action'),
          target: Object.freeze({ kind: 'effect' as const, ref: cinema2Ref(BLOOM), property: 'intensity' }),
          operation: 'envelope' as const,
          value: 1.6,
          composition: 'multiply' as const,
          envelope: Object.freeze({ attack: 0.05, hold: 0.1, release: 0.9, unit: 'seconds' as const }),
          retrigger: 'restart' as const,
        })]),
      }),
    ]),
  }),
  scene: Object.freeze({
    nodes: Object.freeze([
      Object.freeze({ id: ROOT, kind: 'group' as const, coordinateSpace: 'world' as const }),
      Object.freeze({ id: NODE, kind: 'module' as const, parent: cinema2Ref(ROOT), module: cinema2Ref(CINEMA2_CANOPY_MODULE_ID) }),
    ]),
    roots: Object.freeze([cinema2Ref(ROOT)]),
  }),
  layers: Object.freeze([Object.freeze({ id: LAYER, label: 'CANOPY Array', source: cinema2Ref(ROOT), role: 'world', depthPolicy: 'read-write' as const, order: 0 })]),
  cameras: Object.freeze([Object.freeze({
    id: CINEMA2_CANOPY_CAMERA_ID,
    label: 'VAULT',
    projection: 'perspective' as const,
    fovDegrees: 77,
    // Composed at 16:9; on a narrower Stage the vertical view widens instead of the sides of the canopy being cropped.
    minAspect: 16 / 9,
    near: 0.1,
    far: 100,
    transform: Object.freeze({ position: vec3(.45, 1.4, 7.8) }),
    target: vec3(0, 5.9, -3.4),
    rig: DRONE_RIG,
    rigVariants: Object.freeze({ drone: DRONE_RIG, fixed: Object.freeze({ kind: 'static' as const }) }),
    // Camera Flight picks the path; Camera Motion scales the slow drift and bank added on top of it.
    motion: cinema2CinematicMotion('gentle', {
      splinePath: true,
      overrides: Object.freeze({ drift: Object.freeze({ position: 0.5, target: 0.15, rollDegrees: 0.3, fovDegrees: 0.8, speed: 0.06 }) }),
    }),
    controls: Object.freeze({ motionAmount: cinema2Ref(P.cameraMotion), rigMode: cinema2Ref(P.cameraFlight) }),
    safety: Object.freeze({
      maxPositionOffset: vec3(.8, .35, 1.2),
      maxTargetOffset: vec3(0.3, 0.2, 0.3),
      // The drone stays inside the chamber (wall radius 11.4 about z=-3) and below the dome crown.
      minPosition: vec3(-10.6, .45, -13.6), maxPosition: vec3(10.6, 14.5, 7.9),
      minFovDegrees: 66,
      maxFovDegrees: 84,
    }),
  })]),
  environment: Object.freeze({
    backgroundColor: BACKGROUND,
    exposure: 1,
    controls: Object.freeze({ backgroundColor: cinema2Ref(P.background) }),
  }),
  effects: Object.freeze([
    Object.freeze({
      id: BLOOM, typeId: CINEMA2_HDR_BLOOM_EFFECT_TYPE_ID, version: 1, enabled: true, order: 0, scope: 'output' as const,
      parameters: Object.freeze({ mix: 1, threshold: 0.8, knee: 0.4, intensity: 0.45, spread: 0.55, levels: 5, clampMax: 16 }),
      parameterBindings: Object.freeze({ intensity: cinema2Ref(P.bloom) }),
    }),
    // A light finish: tone curve for the HDR panels, a touch of contrast and vignette. It has no control of its own.
    Object.freeze({
      id: FINISH, typeId: CINEMA2_CINEMATIC_FINISH_EFFECT_TYPE_ID, version: 1, enabled: true, order: 1, scope: 'output' as const,
      parameters: Object.freeze({ mix: 1, toneMap: 1, exposure: 1.1, contrast: 1.03, saturation: 1, vignette: 0.18, vignetteSoftness: 0.7, grain: 0.02, aberration: 0.006 }),
    }),
  ]),
  render: Object.freeze({
    targets: Object.freeze([viewportTarget(SCENE_TARGET, true), viewportTarget(BLOOM_TARGET)]),
    passes: Object.freeze([
      Object.freeze({
        id: SCENE_PASS, kind: 'scene' as const, layers: Object.freeze([cinema2Ref(LAYER)]),
        outputs: Object.freeze([
          Object.freeze({ id: SCENE_COLOR, target: cinema2Ref(SCENE_TARGET), attachment: 'color' as const }),
          Object.freeze({ id: SCENE_DEPTH, target: cinema2Ref(SCENE_TARGET), attachment: 'depth' as const }),
        ]),
      }),
      Object.freeze({
        id: BLOOM_PASS, kind: 'fullscreen' as const, dependsOn: Object.freeze([cinema2Ref(SCENE_PASS)]), effect: cinema2Ref(BLOOM),
        inputs: Object.freeze([Object.freeze({ id: slot('bloom-color-input'), source: Object.freeze({ pass: cinema2Ref(SCENE_PASS), output: SCENE_COLOR }), attachment: 'color' as const })]),
        outputs: Object.freeze([Object.freeze({ id: BLOOM_OUTPUT, target: cinema2Ref(BLOOM_TARGET), attachment: 'color' as const })]),
      }),
      Object.freeze({
        id: FINISH_PASS, kind: 'fullscreen' as const, dependsOn: Object.freeze([cinema2Ref(BLOOM_PASS)]), effect: cinema2Ref(FINISH),
        inputs: Object.freeze([Object.freeze({ id: slot('finish-color-input'), source: Object.freeze({ pass: cinema2Ref(BLOOM_PASS), output: BLOOM_OUTPUT }), attachment: 'color' as const })]),
      }),
    ]),
    outputPass: cinema2Ref(FINISH_PASS),
  }),
  defaults: Object.freeze({ camera: cinema2Ref(CINEMA2_CANOPY_CAMERA_ID) }),
  output: Object.freeze({ renderPass: cinema2Ref(FINISH_PASS), colorSpace: 'srgb' as const, alphaMode: 'opaque' as const }),
})

const moduleTarget = (property: string) => cinema2AutoTargets.module(CINEMA2_CANOPY_MODULE_ID as string, property)
/** Shared Mood Conductor drives resolved targets across Design and Effects; multiplication preserves zero authorizations. */
export const CINEMA2_CANOPY_PRESET_MANIFEST: Readonly<Cinema2NativePresetManifest> = withCinema2MoodDrives(CINEMA2_CANOPY_AUTHORED_PRESET_MANIFEST, {
  idPrefix: 'canopy-auto',
  enabledParameter: P.autoPerformance,
  strengthParameter: P.masterIntensity,
  patternControls: { patternChange: P.patternChange, trigger: P.trigger },
  drives: [
    { id: 'spill-peak', target: moduleTarget('lightSpill'), source: 'mood.peak', operation: 'multiply', value: 1.15 },
    { id: 'spill-shock', target: moduleTarget('lightSpill'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
    { id: 'spill-calm', target: moduleTarget('lightSpill'), source: 'mood.calm', operation: 'multiply', value: .88 },
    { id: 'camera-activity', target: { kind: 'camera', ref: cinema2Ref(CINEMA2_CANOPY_CAMERA_ID), property: 'control.motionAmount' }, source: 'mood.activity', operation: 'multiply', value: 1.2 },
    { id: 'camera-calm', target: { kind: 'camera', ref: cinema2Ref(CINEMA2_CANOPY_CAMERA_ID), property: 'control.motionAmount' }, source: 'mood.calm', operation: 'multiply', value: .7 },
    { id: 'silence-intensity', target: moduleTarget('masterIntensity'), source: 'mood.silence', operation: 'multiply', value: .08 },
    { id: 'silence-motion', target: moduleTarget('motionAmount'), source: 'mood.silence', operation: 'multiply', value: .15 },
    { id: 'silence-glow', target: moduleTarget('idleGlow'), source: 'mood.silence', operation: 'multiply', value: .12 },
    { id: 'silence-bloom', target: cinema2AutoTargets.effect('canopy-bloom', 'intensity'), source: 'mood.silence', operation: 'multiply', value: .1 },
    { id: 'intensity-activity', target: moduleTarget('masterIntensity'), source: 'mood.activity', operation: 'multiply', value: 1.1 },
    { id: 'intensity-calm', target: moduleTarget('masterIntensity'), source: 'mood.calm', operation: 'multiply', value: 0.9 },
    { id: 'intensity-shock', target: moduleTarget('masterIntensity'), source: 'mood.shock', operation: 'multiply', value: 1.12 },
    { id: 'motion-activity', target: moduleTarget('motionAmount'), source: 'mood.activity', operation: 'multiply', value: 1.25 },
    { id: 'motion-calm', target: moduleTarget('motionAmount'), source: 'mood.calm', operation: 'multiply', value: 0.85 },
    { id: 'speed-activity', target: moduleTarget('motionSpeed'), source: 'mood.activity', operation: 'multiply', value: 1.2 },
    { id: 'speed-calm', target: moduleTarget('motionSpeed'), source: 'mood.calm', operation: 'multiply', value: 0.85 },
    { id: 'height-peak', target: moduleTarget('heightRange'), source: 'mood.peak', operation: 'multiply', value: 1.1 },
    { id: 'height-shock', target: moduleTarget('heightRange'), source: 'mood.shock', operation: 'multiply', value: 1.1 },
    { id: 'idle-activity', target: moduleTarget('idleGlow'), source: 'mood.activity', operation: 'multiply', value: 1.15 },
    { id: 'idle-calm', target: moduleTarget('idleGlow'), source: 'mood.calm', operation: 'multiply', value: 0.9 },
    { id: 'accent-peak', target: moduleTarget('accentStrength'), source: 'mood.peak', operation: 'multiply', value: 1.25 },
    { id: 'accent-shock', target: moduleTarget('accentStrength'), source: 'mood.shock', operation: 'multiply', value: 1.3 },
    { id: 'bloom-peak', target: cinema2AutoTargets.effect('canopy-bloom', 'intensity'), source: 'mood.peak', operation: 'multiply', value: 1.1 },
    { id: 'bloom-shock', target: cinema2AutoTargets.effect('canopy-bloom', 'intensity'), source: 'mood.shock', operation: 'multiply', value: 1.15 },
  ],
})
