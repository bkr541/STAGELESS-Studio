import {DEFAULT_CANVAS_INFLATE_SETTINGS,type CanvasInflateSettings} from './renderers/inflate/InflateSettings'
import {DEFAULT_CANVAS_MEMBRANE_SETTINGS,type CanvasMembraneSettings} from './renderers/membrane/MembraneSettings'
import {DEFAULT_CANVAS_INLAY_SETTINGS,type CanvasInlaySettings} from './renderers/inlay/InlaySettings'
import {DEFAULT_CANVAS_STRATA_SETTINGS,type CanvasStrataSettings} from './renderers/strata/StrataSettings'
import {DEFAULT_CANVAS_ERODE_SETTINGS,type CanvasErodeSettings} from './renderers/erode/ErodeSettings'
import {DEFAULT_CANVAS_RIFT_SETTINGS,type CanvasRiftSettings} from './renderers/rift/RiftSettings'
import {DEFAULT_CANVAS_INFINIFORM_SETTINGS,type CanvasInfiniFormSettings} from './renderers/infiniform/InfiniFormSettings'
import {DEFAULT_CANVAS_CONTOUR_SETTINGS,type CanvasContourSettings} from './renderers/contour/ContourSettings'
import { DEFAULT_CANVAS_SINGULARITY_SETTINGS, type CanvasSingularitySettings } from './renderers/singularity/SingularitySettings'
import { createCinematicWorldConfig } from './CinematicWorldConfig'
import type { CinematicWorldConfig } from './CinematicWorldConfig'
import { REACTIVE_CONSTELLATION_CURATED_PRESETS } from './ReactiveConstellationPresets'
import { PIX_GRID_CATALOG_PRESETS } from './pixGrid/PixGridPresetRegistry'
import type { PixGridPresetSettings } from './pixGrid/PixGridTypes'
import type { PresetDiscoveryFields } from './presetDiscovery'
import { DEFAULT_CANVAS_CUTBANK_SETTINGS, type CanvasCutbankSettings } from './renderers/cutbank/CutbankSettings'
import { DEFAULT_CANVAS_VHS_SETTINGS, type CanvasVhsSettings } from './renderers/vhs/VhsSettings'
import { DEFAULT_CANVAS_DIVINITY_SETTINGS, type CanvasDivinitySettings } from './renderers/divinity/DivinitySettings'
import { DEFAULT_CANVAS_FLUIDITY_SETTINGS, type CanvasFluiditySettings } from './renderers/fluidity/FluiditySettings'
import { DEFAULT_CANVAS_MORPH_SETTINGS, type CanvasMorphSettings } from './renderers/morph/MorphSettings'
import { DEFAULT_CANVAS_TERMINAL_SETTINGS, type CanvasTerminalSettings } from './renderers/terminal/TerminalSettings'
import { DEFAULT_CANVAS_CELLULAR_SETTINGS, type CanvasCellularSettings } from './renderers/cellular/CellularSettings'
import { DEFAULT_CANVAS_PHASE_DRAG_SETTINGS, type CanvasPhaseDragSettings } from './renderers/phaseDrag/PhaseDragSettings'
import { DEFAULT_CANVAS_DATA_BLEED_SETTINGS, type CanvasDataBleedSettings } from './renderers/dataBleed/DataBleedSettings'
import { DEFAULT_CANVAS_MUTAGEN_SETTINGS, type CanvasMutagenSettings } from './renderers/mutagen/MutagenSettings'
import { DEFAULT_CANVAS_SHIFTGRID_SETTINGS, type CanvasShiftgridSettings } from './renderers/shiftgrid/ShiftgridSettings'

export type ReactEngineId = 'shaderPads' | 'cinematicPortal' | 'cinema' | 'cinema2' | 'oscilloscope' | 'xyScope' | 'canvas' | 'canvasV2' | 'pixGrid' | 'headliner'

// ── Oscillator path/glyph types ───────────────────────────────────────────────

export type BuiltinOscillatorShape =
  | 'circle' | 'square' | 'triangle' | 'star'
  | 'hexagon' | 'infinity' | 'spiral' | 'line'

export interface OscillatorGlyphPoint {
  x: number
  y: number
  pathIndex: number
  progress: number
  normalX?: number
  normalY?: number
  /** 0-based index of the source character within the rendered string. */
  characterIndex?: number
  /** Glyph table index in the font file for the character that produced this point. */
  glyphIndex?: number
  /** Progress 0→1 within the resampled contour — distinct from the global `progress`. */
  localProgress?: number
  /** 0-based line index for multiline text; absent (treated as 0) for single-line text. */
  lineIndex?: number
  /** Normalized 0..1 inverse-velocity ratio from pre-resample source spacing; absent for sources that don't resample (built-in shapes, SVG). */
  velocityRatio?: number
}

export interface OscillatorGlyphAsset {
  id: string
  name: string
  sourceType: 'builtinShape' | 'text' | 'svgGlyph'
  rawSvg?: string
  /** FNV-1a hash of rawSvg. Present on all SVG glyph assets created after compiler v2. */
  contentHash?: string
  text?: string
  shape?: BuiltinOscillatorShape
  pointCount: number
  createdAt: string
}

export interface OscillatorFontAsset {
  id:              string
  name:            string
  fileName:        string
  fontFamilyName?: string
  storagePath:     string
  mimeType:        string
  fileSize:        number
  createdAt:       string
  tags?:           string[]
  collectionIds?:  string[]
  parseError?:     string | null
}

export type CanvasMediaKind = 'video' | 'image' | 'svg' | 'visualAsset'
export type CanvasMediaItemType = 'video' | 'image' | 'svg'
export type CanvasFitMode = 'contain' | 'cover' | 'stretch'

export type CanvasPresetId =
  | 'canvas-clean-playback'
  | 'canvas-bass-bloom'
  | 'canvas-ghost-echo'
  | 'canvas-glitch-pulse'
  | 'canvas-luma-melt'
  | 'canvas-frame-stutter'
  | 'canvas-particle-aura'
  | 'canvas-fractures'
  | 'canvas-laser-image-fx'
  | 'canvas-cutbank'
  | 'canvas-shiftgrid'
  | 'canvas-mutagen'
  | 'canvas-data-bleed'
  | 'canvas-phase-drag'
  | 'canvas-cellular'
  | 'canvas-terminal'
  | 'canvas-fluidity'
  | 'canvas-contour'
  | 'canvas-inlay'
  | 'canvas-strata'
  | 'canvas-erode'
  | 'canvas-rift'
  | 'canvas-membrane'
  | 'canvas-inflate'
  | 'canvas-morph'
  | 'canvas-singularity'
  | 'canvas-divinity'
  | 'canvas-vhs'
  | 'canvas-infiniform'

export type CanvasPresetRendererKind = 'standard' | 'particleAura' | 'fragmentCollage' | 'laserImageFx' | 'cutbank' | 'shiftgrid' | 'imageMutation' | 'dataBleed' | 'phaseDrag' | 'cellular' | 'terminal' | 'fluidity' | 'morph' | 'contour' | 'inlay' | 'strata' | 'erode' | 'rift' | 'membrane' | 'inflate' | 'singularity' | 'divinity' | 'vhs' | 'infiniForm'
export type CanvasPresetColorMode = 'original' | 'palette' | 'audioReactive'
export type CanvasParticleQuality = 'low' | 'balanced' | 'high'
export type CanvasLaserImageEffect =
  | 'none'
  | 'cubeA'
  | 'flipB'
  | 'spin3d'
  | 'twistB'
  | 'rubber'
  | 'stripe'
  | 'vignette'
  | 'warpDiamond'
  | 'warpSquare'
export type CanvasLaserColorEffect = 'source' | 'beatSaturateA' | 'beatSaturateB' | 'colorBlobsA' | 'colorBlobsB'
export type CanvasFractureAnchorMode = 'alwaysVisible' | 'reactive' | 'fadeWithMusic' | 'fullyFragmented'
export type CanvasFractureMode = 'mixed' | 'rectangles' | 'horizontalSlices' | 'verticalSlices' | 'angledQuads'
export type CanvasFracturePlacementMode = 'balanced' | 'offscreenSpill' | 'heavyOverlap' | 'anchorCover' | 'repeatedCrops' | 'mirrorFlip' | 'randomMix'
export type CanvasFractureTransitionMode = 'hardGlitchCut' | 'staggeredAssembly' | 'zoomInOut'
export type CanvasFractureColorSourceMode = 'imageSampled' | 'brandKit' | 'manualOverride'
export type CanvasFractureLumaMode = 'highlights' | 'shadows' | 'band'
export type CanvasFractureQualityMode = 'auto' | 'low' | 'balanced' | 'high' | 'ultra'
export type CanvasFractureResolvedQualityTier = Exclude<CanvasFractureQualityMode, 'auto'>
export type CanvasFractureQuantizeInterval = 'manualOnly' | 'bar' | '4bars' | '8bars' | '16bars' | 'section' | 'beat' | '2bars'
/** Persisted command identity for deterministic manual transition reconstruction. */
export type CanvasFractureManualAction = 'none' | 'refracture' | 'shuffleLayout' | 'returnToAnchor' | 'releaseFreeze'
export type CanvasFractureEffectRole = 'clean' | 'glow' | 'outline' | 'glitch' | 'luma' | 'displacement' | 'texture'

export const CANVAS_FRACTURE_EFFECT_ROLES: readonly CanvasFractureEffectRole[] = [
  'clean',
  'glow',
  'outline',
  'glitch',
  'luma',
  'displacement',
  'texture',
] as const
/**
 * `legacyComposite` preserves the pre-v2 Source Visibility product for loaded
 * projects. New presets use `dryOnly`, where Dry Source Mix owns only the
 * untreated contribution and processed passes remain independent.
 */
export type CanvasSourceMixMode = 'dryOnly' | 'legacyComposite'

export type CanvasPresetControlKey =
  | 'drySourceMix'
  /** @deprecated Legacy automation/control alias. */
  | 'sourceVisibility'
  | 'intensity'
  | 'bassReactivity'
  | 'beatPulse'
  | 'glow'
  | 'trailAmount'
  | 'rgbSplit'
  | 'glitchAmount'
  | 'stutterRate'
  | 'lumaThreshold'
  | 'motionAmount'
  | 'turbulence'
  | 'particleDensity'
  | 'particleSize'
  | 'particleColorMode'
  | 'particleQuality'

export type CanvasTriggerOn =
  | 'manualOnly'
  | 'trackStart'
  | 'sectionChange'
  | 'drop'
  | 'every8Bars'
  | 'every16Bars'

export type CanvasSectionTriggerType = 'intro' | 'build' | 'drop' | 'breakdown' | 'outro'

export interface CanvasVideoTimingSettings {
  clipStartSec: number
  clipEndSec: number
  loopClipRange: boolean
  restartOnDrop: boolean
  restartOnSectionChange: boolean
  restartOnManualPresetChange: boolean
  triggerOn: CanvasTriggerOn
  sectionTriggerTypes: CanvasSectionTriggerType[]
}

export const DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS: CanvasVideoTimingSettings = {
  clipStartSec: 0,
  clipEndSec: 0,
  loopClipRange: false,
  restartOnDrop: false,
  restartOnSectionChange: false,
  restartOnManualPresetChange: false,
  triggerOn: 'manualOnly',
  sectionTriggerTypes: ['intro', 'build', 'drop', 'breakdown', 'outro'],
}

export const CANVAS_PRESET_SETTINGS_SCHEMA_VERSION = 22 as const

export interface CanvasPresetSettings {
  schemaVersion: typeof CANVAS_PRESET_SETTINGS_SCHEMA_VERSION
  sourceMixMode: CanvasSourceMixMode
  /** Untreated source-layer contribution only. */
  drySourceMix: number
  /** @deprecated Read/write compatibility alias for drySourceMix. */
  sourceVisibility: number
  intensity: number
  bassReactivity: number
  beatPulse: number
  glow: number
  trailAmount: number
  rgbSplit: number
  glitchAmount: number
  stutterRate: number
  lumaThreshold: number
  motionAmount: number
  turbulence: number
  particleDensity: number
  particleSize: number
  particleColorMode: CanvasPresetColorMode
  particleQuality: CanvasParticleQuality
  laserImageEffect: CanvasLaserImageEffect
  laserColorEffect: CanvasLaserColorEffect
  laserSpeed: number
  laserWarpAmount: number
  laserPerspective: number
  laserColorAmount: number
  laserBloom: number
  laserBpmSync: boolean
  particleBpmSync: boolean
  laserize: number
  fractureIntensity: number
  fractureMode: CanvasFractureMode
  fractureAnchorMode: CanvasFractureAnchorMode
  fractureFocusProtection: number
  fractureFocusX: number
  fractureFocusY: number
  fractureComposition: number
  fracturePlacementMode: CanvasFracturePlacementMode
  fractureTopologyInterval: CanvasFractureQuantizeInterval
  fractureLayoutInterval: CanvasFractureQuantizeInterval
  fractureVariationSeed: number
  fractureQuality: CanvasFractureQualityMode
  fractureMotionAmount: number
  fractureTransitionMode: CanvasFractureTransitionMode
  fractureTransitionSpeed: number
  fractureBpmSync: boolean
  fractureStaggerAmount: number
  fractureZoomAmount: number
  fractureFreezeLayout: boolean
  fractureFreezePositionSec: number
  fractureReturnToAnchor: boolean
  fractureLastManualAction: CanvasFractureManualAction
  fractureManualTransitionPositionSec: number
  fractureTopologyRevision: number
  fractureLayoutRevision: number
  fractureEffectsIntensity: number
  fractureGlowAmount: number
  fractureOutlineAmount: number
  fractureOutlineThickness: number
  fractureRgbSplitAmount: number
  fractureLumaMode: CanvasFractureLumaMode
  fractureLumaThreshold: number
  fractureSliceDisplacementAmount: number
  fracturePixelationAmount: number
  fractureScanlineAmount: number
  fractureNoiseAmount: number
  fractureGlitchAmount: number
  fractureTextureAmount: number
  fractureTrailsAmount: number
  fractureDepthAmount: number
  fractureDuplicationAmount: number
  fractureColorTreatmentAmount: number
  fractureEffectRoleWeights: Record<CanvasFractureEffectRole, number>
  fractureColorSourceMode: CanvasFractureColorSourceMode
  fractureManualPrimaryColor: string
  fractureManualSupportingColor: string
  fractureAudioResponse: number
  fractureBassMotion: number
  fractureTransientGlitch: number
  fractureStructuralResponse: number
  /** CUTBANK's dedicated settings block (schema v7). Consumed only by the CUTBANK renderer. */
  cutbank: CanvasCutbankSettings
  /** MUTAGEN's authored recipe (schema v14); textures and feedback remain runtime-only. */
  mutagen: CanvasMutagenSettings
  /** Data Bleed authored recipe; motion/history resources remain renderer-local. */
  dataBleed: CanvasDataBleedSettings
  phaseDrag: CanvasPhaseDragSettings
  cellular: CanvasCellularSettings
  terminal: CanvasTerminalSettings
  fluidity: CanvasFluiditySettings
  inflate: CanvasInflateSettings
  membrane: CanvasMembraneSettings
  inlay: CanvasInlaySettings
  strata: CanvasStrataSettings
  erode: CanvasErodeSettings
  rift: CanvasRiftSettings
  contour: CanvasContourSettings
  morph: CanvasMorphSettings
  singularity: CanvasSingularitySettings
  divinity: CanvasDivinitySettings
  vhs: CanvasVhsSettings
  infiniForm: CanvasInfiniFormSettings
  /** SHIFTGRID's dedicated durable preferences (schema v11). Runtime grid/source state is never persisted here. */
  shiftgrid: CanvasShiftgridSettings
  /** @deprecated Read/write compatibility for persisted pre-recipe CANVAS sessions only. */
  motionTrailAmount: number
  particleAmount: number
  dissolveAmount: number
  trailLength: number
  bassBurst: number
}

export interface CanvasPresetDefinition extends PresetDiscoveryFields {
  id: CanvasPresetId
  name: string
  description: string
  accent: string
  rendererKind: CanvasPresetRendererKind
  settings: Partial<CanvasPresetSettings>
  controls: CanvasPresetControlKey[]
}

export interface CanvasPresetOverrideState {
  source: 'manual' | 'auto'
  presetId: CanvasPresetId | null
  label: string | null
}

export interface CanvasMediaItem {
  id: string
  name: string
  type: CanvasMediaItemType
  objectUrl: string
  dataUrl?: string
  thumbnailUrl?: string | null
  mimeType?: string | null
  fileSize?: number
  meta?: string
  source?: 'library' | 'legacySession'
  createdAt: string
  timing?: CanvasVideoTimingSettings
  width?: number
  height?: number
  durationSec?: number
  fps?: number
  hasAlpha?: boolean
  loopable?: boolean
  bpm?: number
  energy?: 'low' | 'medium' | 'high' | 'peak'
  tags?: string[]
  collectionIds?: string[]
  libraryRole?: string | null
  mediaRevision?: number
}

export interface CanvasEngineSettings {
  selectedMediaId: string | null
  mediaIds: string[]
  /** @deprecated CANVAS imports now route through the shared media library. */
  uploadEnabled: boolean
  autoSelectEnabled: boolean
  manualMediaOverrideId: string | null

  supportedMediaKinds: CanvasMediaKind[]
  fitMode: CanvasFitMode
  scale: number
  positionX: number
  positionY: number
  rotation: number
  opacity: number
  loopVideo: boolean
}

export const DEFAULT_CANVAS_ENGINE_SETTINGS: CanvasEngineSettings = {
  selectedMediaId: null,
  mediaIds: [],
  uploadEnabled: false,
  autoSelectEnabled: false,
  manualMediaOverrideId: null,
  supportedMediaKinds: ['video', 'image', 'svg'],
  fitMode: 'contain',
  scale: 1,
  positionX: 0,
  positionY: 0,
  rotation: 0,
  opacity: 1,
  loopVideo: true,
}

export const DEFAULT_CANVAS_PRESET_ID: CanvasPresetId = 'canvas-clean-playback'

export const DEFAULT_CANVAS_PRESET_SETTINGS: CanvasPresetSettings = {
  schemaVersion: CANVAS_PRESET_SETTINGS_SCHEMA_VERSION,
  sourceMixMode: 'dryOnly',
  drySourceMix: 1,
  sourceVisibility: 1,
  intensity: 0.08,
  bassReactivity: 0,
  beatPulse: 0,
  glow: 0,
  trailAmount: 0,
  rgbSplit: 0,
  glitchAmount: 0,
  stutterRate: 0,
  lumaThreshold: 0.55,
  motionAmount: 0,
  turbulence: 0,
  particleDensity: 0,
  particleSize: 2.4,
  particleColorMode: 'original',
  particleQuality: 'balanced',
  laserImageEffect: 'spin3d',
  laserColorEffect: 'source',
  laserSpeed: 1,
  laserWarpAmount: 0.58,
  laserPerspective: 0.68,
  laserColorAmount: 0.72,
  laserBloom: 0.8,
  laserBpmSync: true,
  particleBpmSync: false,
  laserize: 0,
  fractureIntensity: 0.34,
  fractureMode: 'mixed',
  fractureAnchorMode: 'alwaysVisible',
  fractureFocusProtection: 0.7,
  fractureFocusX: 0.5,
  fractureFocusY: 0.5,
  fractureComposition: 0.25,
  fracturePlacementMode: 'balanced',
  fractureTopologyInterval: '4bars',
  fractureLayoutInterval: 'bar',
  fractureVariationSeed: 1337,
  fractureQuality: 'balanced',
  fractureMotionAmount: 0.24,
  fractureTransitionMode: 'staggeredAssembly',
  fractureTransitionSpeed: 0.45,
  fractureBpmSync: false,
  fractureStaggerAmount: 0.28,
  fractureZoomAmount: 0.18,
  fractureFreezeLayout: false,
  fractureFreezePositionSec: 0,
  fractureReturnToAnchor: false,
  fractureLastManualAction: 'none',
  fractureManualTransitionPositionSec: 0,
  fractureTopologyRevision: 0,
  fractureLayoutRevision: 0,
  fractureEffectsIntensity: 0.25,
  fractureGlowAmount: 0.18,
  fractureOutlineAmount: 0.45,
  fractureOutlineThickness: 0.32,
  fractureRgbSplitAmount: 0.32,
  fractureLumaMode: 'highlights',
  fractureLumaThreshold: 0.62,
  fractureSliceDisplacementAmount: 0.28,
  fracturePixelationAmount: 0.22,
  fractureScanlineAmount: 0.18,
  fractureNoiseAmount: 0.16,
  fractureGlitchAmount: 0.12,
  fractureTextureAmount: 0.2,
  fractureTrailsAmount: 0.08,
  fractureDepthAmount: 0.22,
  fractureDuplicationAmount: 0.1,
  fractureColorTreatmentAmount: 0.18,
  fractureEffectRoleWeights: {
    clean: 0.34,
    glow: 0.14,
    outline: 0.14,
    glitch: 0.1,
    luma: 0.08,
    displacement: 0.1,
    texture: 0.1,
  },
  fractureColorSourceMode: 'imageSampled',
  fractureManualPrimaryColor: '#4AC7DB',
  fractureManualSupportingColor: '#61D6AA',
  fractureAudioResponse: 0.35,
  fractureBassMotion: 0.3,
  fractureTransientGlitch: 0.25,
  fractureStructuralResponse: 0.35,
  cutbank: DEFAULT_CANVAS_CUTBANK_SETTINGS,
  mutagen: DEFAULT_CANVAS_MUTAGEN_SETTINGS,
  dataBleed: DEFAULT_CANVAS_DATA_BLEED_SETTINGS,
  phaseDrag: DEFAULT_CANVAS_PHASE_DRAG_SETTINGS,
  cellular: DEFAULT_CANVAS_CELLULAR_SETTINGS,
  terminal: DEFAULT_CANVAS_TERMINAL_SETTINGS,
  fluidity: DEFAULT_CANVAS_FLUIDITY_SETTINGS,
  inflate: DEFAULT_CANVAS_INFLATE_SETTINGS,
  membrane: DEFAULT_CANVAS_MEMBRANE_SETTINGS,
  inlay: DEFAULT_CANVAS_INLAY_SETTINGS,
  strata: DEFAULT_CANVAS_STRATA_SETTINGS,
  erode: DEFAULT_CANVAS_ERODE_SETTINGS,
  rift: DEFAULT_CANVAS_RIFT_SETTINGS,
  contour: DEFAULT_CANVAS_CONTOUR_SETTINGS,
  morph: DEFAULT_CANVAS_MORPH_SETTINGS,
  singularity: DEFAULT_CANVAS_SINGULARITY_SETTINGS,
  divinity: DEFAULT_CANVAS_DIVINITY_SETTINGS,
  vhs: DEFAULT_CANVAS_VHS_SETTINGS,
  infiniForm: DEFAULT_CANVAS_INFINIFORM_SETTINGS,
  shiftgrid: DEFAULT_CANVAS_SHIFTGRID_SETTINGS,
  motionTrailAmount: 0,
  particleAmount: 0,
  dissolveAmount: 0,
  trailLength: 0,
  bassBurst: 0,
}

export const DEFAULT_CANVAS_PRESET_OVERRIDE_STATE: CanvasPresetOverrideState | null = null

// Generic (non-preset-specific) CANVAS control families. A preset declares
// exactly the families it supports by spreading them into its `controls`
// list — see canvasPresetSupportsControl. Keeping these as independent
// building blocks (rather than one broad "standard runtime controls" list)
// is what keeps Motion and Particle Aura capability from blurring together:
// a preset that should not support Motion or Particles simply never spreads
// those arrays in, so the controls are absent from the UI rather than merely
// hidden or defaulted to zero.
const CANVAS_REACTIVITY_CONTROLS: CanvasPresetControlKey[] = [
  'drySourceMix',
  'intensity',
  'bassReactivity',
  'beatPulse',
]

const CANVAS_FX_CONTROLS: CanvasPresetControlKey[] = [
  'glow',
  'trailAmount',
  'rgbSplit',
  'glitchAmount',
  'stutterRate',
  'lumaThreshold',
]

// Generic Motion (Motion Amount, Turbulence). Fractures and Laser Image FX
// have their own dedicated motion/animation systems and must not inherit
// these — only Particle Aura currently uses the generic parameters.
const CANVAS_MOTION_CONTROLS: CanvasPresetControlKey[] = [
  'motionAmount',
  'turbulence',
]

// Particle Aura's own controls. Exclusive to Particle Aura — no other preset
// declares these.
const CANVAS_PARTICLE_AURA_CONTROLS: CanvasPresetControlKey[] = [
  'particleDensity',
  'particleSize',
  'particleColorMode',
  'particleQuality',
]

// Legacy compatibility-recipe presets (hidden from the preset picker, see
// CANVAS_LEGACY_EFFECT_PRESET_IDS below) keep the original combined control
// set. They are inert for UI purposes — CanvasPresetControls returns null
// for them entirely — so this list only matters for canvasPresetSupportsControl
// bookkeeping, not for anything a user can see.
const CANVAS_STANDARD_RUNTIME_CONTROLS: CanvasPresetControlKey[] = [
  ...CANVAS_REACTIVITY_CONTROLS,
  ...CANVAS_FX_CONTROLS,
  ...CANVAS_MOTION_CONTROLS,
  'particleDensity',
]

// Clean Playback is intentionally minimal: it stays source-forward with only
// the Source + Reactivity and FX controls exposed. Motion and Particle Aura
// behavior are not part of this recipe, so those controls are left out of its
// supported-control list entirely (see canvasPresetSupportsControl) rather
// than shown disabled or defaulted to zero.
const CANVAS_CLEAN_PLAYBACK_CONTROLS: CanvasPresetControlKey[] = [
  ...CANVAS_REACTIVITY_CONTROLS,
  ...CANVAS_FX_CONTROLS,
]

// Particle Aura is the only preset that declares the generic Motion controls
// alongside its own Particle Aura controls — that combination is what makes
// both the React "Motion" and "Particles" sections appear only for it.
const CANVAS_PARTICLE_AURA_RUNTIME_CONTROLS: CanvasPresetControlKey[] = [
  ...CANVAS_REACTIVITY_CONTROLS,
  ...CANVAS_FX_CONTROLS,
  ...CANVAS_MOTION_CONTROLS,
  ...CANVAS_PARTICLE_AURA_CONTROLS,
]

export const CANVAS_PRESETS: CanvasPresetDefinition[] = [
  {
    id: 'canvas-clean-playback',
    name: 'Clean Playback',
    description: 'A clean source-forward recipe with high source visibility, neutral motion, and minimal reactive FX.',
    accent: '#e8f4f8',
    rendererKind: 'standard',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 1,
      sourceVisibility: 1,
      intensity: 0.06,
      bassReactivity: 0,
      beatPulse: 0,
      glow: 0,
      trailAmount: 0,
      rgbSplit: 0,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0,
      turbulence: 0,
      particleDensity: 0,
    },
    controls: [...CANVAS_CLEAN_PLAYBACK_CONTROLS],
  },
  {
    id: 'canvas-bass-bloom',
    name: 'Bass Bloom',
    description: 'A glow-forward recipe that swells source scale, bloom, and exposure with bass energy.',
    accent: '#61d6aa',
    rendererKind: 'standard',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0.94,
      sourceVisibility: 0.94,
      intensity: 0.7,
      bassReactivity: 0.82,
      beatPulse: 0.32,
      glow: 0.74,
      trailAmount: 0.12,
      rgbSplit: 0.03,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0.18,
      turbulence: 0.08,
      particleDensity: 0,
    },
    controls: [...CANVAS_STANDARD_RUNTIME_CONTROLS],
  },
  {
    id: 'canvas-ghost-echo',
    name: 'Ghost Echo',
    description: 'A soft echo recipe with visible source blend, trails, slow motion drift, and light glow.',
    accent: '#9ddcff',
    rendererKind: 'standard',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0.76,
      sourceVisibility: 0.76,
      intensity: 0.56,
      bassReactivity: 0.18,
      beatPulse: 0.12,
      glow: 0.34,
      trailAmount: 0.68,
      rgbSplit: 0.05,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0.46,
      turbulence: 0.18,
      particleDensity: 0,
    },
    controls: [...CANVAS_STANDARD_RUNTIME_CONTROLS],
  },
  {
    id: 'canvas-glitch-pulse',
    name: 'Glitch Pulse',
    description: 'A high-energy recipe with RGB split, glitch shake, beat pulse, and tight stutter accents.',
    accent: '#ff4fd8',
    rendererKind: 'standard',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0.92,
      sourceVisibility: 0.92,
      intensity: 0.66,
      bassReactivity: 0.38,
      beatPulse: 0.66,
      glow: 0.2,
      trailAmount: 0.1,
      rgbSplit: 0.72,
      glitchAmount: 0.66,
      stutterRate: 4,
      lumaThreshold: 0.55,
      motionAmount: 0.28,
      turbulence: 0.32,
      particleDensity: 0,
    },
    controls: [...CANVAS_STANDARD_RUNTIME_CONTROLS],
  },
  {
    id: 'canvas-luma-melt',
    name: 'Luma Melt',
    description: 'A liquid highlight recipe that uses luma threshold, blur, glow, and motion smear as one look.',
    accent: '#d8b95a',
    rendererKind: 'standard',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0.84,
      sourceVisibility: 0.84,
      intensity: 0.58,
      bassReactivity: 0.2,
      beatPulse: 0.18,
      glow: 0.46,
      trailAmount: 0.42,
      rgbSplit: 0.08,
      glitchAmount: 0,
      stutterRate: 0,
      lumaThreshold: 0.64,
      motionAmount: 0.62,
      turbulence: 0.26,
      particleDensity: 0,
    },
    controls: [...CANVAS_STANDARD_RUNTIME_CONTROLS],
  },
  {
    id: 'canvas-frame-stutter',
    name: 'Frame Stutter',
    description: 'A rhythmic frame-hold recipe with beat sync, stutter rate, RGB edge split, and frame shake.',
    accent: '#4ac7db',
    rendererKind: 'standard',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0.95,
      sourceVisibility: 0.95,
      intensity: 0.55,
      bassReactivity: 0.22,
      beatPulse: 0.7,
      glow: 0.18,
      trailAmount: 0.08,
      rgbSplit: 0.42,
      glitchAmount: 0.26,
      stutterRate: 6,
      motionAmount: 0.18,
      turbulence: 0.12,
      particleDensity: 0,
    },
    controls: [...CANVAS_STANDARD_RUNTIME_CONTROLS],
  },
  {
    id: 'canvas-particle-aura',
    name: 'Particle Aura',
    description: 'A dense particle hologram that reconstructs media with audio-reactive diffusion, chromatic slicing, and scanline detail.',
    accent: '#dffcff',
    rendererKind: 'particleAura',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0.04,
      sourceVisibility: 0.04,
      intensity: 0.94,
      bassReactivity: 0.72,
      beatPulse: 0.62,
      glow: 0.82,
      trailAmount: 0.74,
      rgbSplit: 0.42,
      glitchAmount: 0.36,
      stutterRate: 0,
      lumaThreshold: 0.36,
      motionAmount: 0.68,
      turbulence: 0.58,
      particleDensity: 0.94,
      particleSize: 1.72,
      particleColorMode: 'audioReactive',
      particleQuality: 'high',
    },
    controls: [...CANVAS_PARTICLE_AURA_RUNTIME_CONTROLS],
  },
  {
    id: 'canvas-fractures',
    name: 'Fractures',
    description: 'A deterministic fragment collage with protected focal regions, independent source crops, and editorial-to-chaotic composition.',
    accent: '#8de7ff',
    rendererKind: 'fragmentCollage',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 1,
      sourceVisibility: 1,
      intensity: 0,
      bassReactivity: 0,
      beatPulse: 0,
      glow: 0,
      trailAmount: 0,
      rgbSplit: 0,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0,
      turbulence: 0,
      particleDensity: 0,
      fractureBpmSync: true,
    },
    controls: [],
  },
  {
    id: 'canvas-laser-image-fx',
    name: 'Laser Image FX',
    description: 'GPU laser-image treatment with independent perspective/warp geometry, musical color modes, optional edge laserization, and neon bloom.',
    accent: '#72fff0',
    rendererKind: 'laserImageFx',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0.08,
      sourceVisibility: 0.08,
      intensity: 0.9,
      bassReactivity: 0.7,
      beatPulse: 0.78,
      glow: 0,
      trailAmount: 0,
      rgbSplit: 0,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0,
      turbulence: 0,
      particleDensity: 0,
      laserImageEffect: 'spin3d',
      laserColorEffect: 'source',
      laserSpeed: 1,
      laserWarpAmount: 0.62,
      laserPerspective: 0.72,
      laserColorAmount: 0.74,
      laserBloom: 0.88,
      laserBpmSync: true,
      laserize: 0,
    },
    controls: [],
  },
  {
    id: 'canvas-cutbank',
    name: 'CUTBANK',
    description: 'Audio-directed editorial collage and kinetic typography built from a Media Pool of images, SVGs, video, and your own text.',
    accent: '#f2f0e6',
    rendererKind: 'cutbank',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 1,
      sourceVisibility: 1,
      intensity: 0,
      bassReactivity: 0,
      beatPulse: 0,
      glow: 0,
      trailAmount: 0,
      rgbSplit: 0,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0,
      turbulence: 0,
      particleDensity: 0,
      cutbank: DEFAULT_CANVAS_CUTBANK_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-shiftgrid',
    name: 'SHIFTGRID',
    description: 'Audio-reactive sliding tiles reconstruct active CANVAS media and Media Pool sources through one dedicated grid renderer.',
    accent: '#b8ff4a',
    rendererKind: 'shiftgrid',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      bassReactivity: 0,
      beatPulse: 0,
      glow: 0,
      trailAmount: 0,
      rgbSplit: 0,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0,
      turbulence: 0,
      particleDensity: 0,
      shiftgrid: DEFAULT_CANVAS_SHIFTGRID_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-mutagen',
    name: 'MUTAGEN',
    description: 'Continuous molten LIQUIFY motion from the selected still image, with optional feedback trails and source reconstruction.',
    accent: '#b8ff4a',
    rendererKind: 'imageMutation',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      bassReactivity: 0,
      beatPulse: 0,
      glow: 0,
      trailAmount: 0,
      rgbSplit: 0,
      glitchAmount: 0,
      stutterRate: 0,
      motionAmount: 0,
      turbulence: 0,
      particleDensity: 0,
      mutagen: DEFAULT_CANVAS_MUTAGEN_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-data-bleed',
    name: 'Data Bleed',
    description: 'Motion-driven video corruption and block-based image bleed with bounded temporal history, source refresh, and musical displacement.',
    accent: '#ff6b91',
    rendererKind: 'dataBleed',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0, sourceVisibility: 0,
      intensity: 0, bassReactivity: 0, beatPulse: 0,
      glow: 0, trailAmount: 0, rgbSplit: 0, glitchAmount: 0, stutterRate: 0,
      motionAmount: 0, turbulence: 0, particleDensity: 0,
      dataBleed: DEFAULT_CANVAS_DATA_BLEED_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-phase-drag',
    name: 'Phase Drag',
    description: 'Slit-scan time displacement across video or animated stills, with a sweep that reveals different moments across the source.',
    accent: '#74d5ff',
    rendererKind: 'phaseDrag',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      phaseDrag: DEFAULT_CANVAS_PHASE_DRAG_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-cellular',
    name: 'Cellular',
    description: 'Source-seeded reaction–diffusion growth with evolving organic cells, contours, and duotone color.',
    accent: '#55ffcc',
    rendererKind: 'cellular',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      cellular: DEFAULT_CANVAS_CELLULAR_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-terminal',
    name: 'Terminal',
    description: 'Reconstructs images and video as an animated grid of luminance-mapped characters.',
    accent: '#55ff99',
    rendererKind: 'terminal',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      terminal: DEFAULT_CANVAS_TERMINAL_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-fluidity',
    name: 'Fluidity',
    description: 'Animated optical glass with refractive ripples, rounded lenses, bowed ribs, and source-traced bevels.',
    accent: '#9ddaff',
    rendererKind: 'fluidity',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      fluidity: DEFAULT_CANVAS_FLUIDITY_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-contour',name:'Contour',description:'Source-derived signed-distance bands, inward and outward wavefronts, topographic lines and musical echoes.',accent:'#00d8e5',rendererKind:'contour',settings:{...DEFAULT_CANVAS_PRESET_SETTINGS,drySourceMix:0,sourceVisibility:0,intensity:0,contour:DEFAULT_CANVAS_CONTOUR_SETTINGS},controls:[],
  },

  {
    id:'canvas-rift',name:'Rift',description:'Your wordmarks and logos cut along clean lines that snap apart with the music, extruded into stacked outline lines in cyan and red, with glow, streaks, a close-up camera and light-leak flashes.',accent:'#18e6ff',rendererKind:'rift',settings:{...DEFAULT_CANVAS_PRESET_SETTINGS,drySourceMix:0,sourceVisibility:0,intensity:0,rift:DEFAULT_CANVAS_RIFT_SETTINGS},controls:[],
  },
  {
    id:'canvas-erode',name:'Erode',description:'Your wordmarks and logos split into pieces that typeset, erode like decaying ink, stutter, smear and scatter with the music, under film grain, dust, RGB split and bloom.',accent:'#e8e8e8',rendererKind:'erode',settings:{...DEFAULT_CANVAS_PRESET_SETTINGS,drySourceMix:0,sourceVisibility:0,intensity:0,erode:DEFAULT_CANVAS_ERODE_SETTINGS},controls:[],
  },
  {
    id:'canvas-strata',name:'Strata',description:'Your images and SVGs as a living depth heat map: near shapes in shadow, the distance glowing, pulsing and cutting palettes with the music.',accent:'#d1261c',rendererKind:'strata',settings:{...DEFAULT_CANVAS_PRESET_SETTINGS,drySourceMix:0,sourceVisibility:0,intensity:0,strata:DEFAULT_CANVAS_STRATA_SETTINGS},controls:[],
  },
  {
    id:'canvas-inlay',name:'Inlay',description:'Ferro reflections, thermal fronts, spectral interference and plasma filaments inside your artwork.',accent:'#a6b5c8',rendererKind:'inlay',settings:{...DEFAULT_CANVAS_PRESET_SETTINGS,drySourceMix:0,sourceVisibility:0,intensity:0,inlay:DEFAULT_CANVAS_INLAY_SETTINGS},controls:[],
  },

  {
    id:'canvas-membrane',name:'Membrane',description:'A connected suspended surface with physical tension, localized impacts, torsion and damped folds.',accent:'#b4c7e5',rendererKind:'membrane',settings:{...DEFAULT_CANVAS_PRESET_SETTINGS,drySourceMix:0,sourceVisibility:0,intensity:0,membrane:DEFAULT_CANVAS_MEMBRANE_SETTINGS},controls:[],
  },

  {
    id:'canvas-inflate',name:'Inflate',description:'Source-derived closed rounded volumes with pressure, chrome lighting, compression and sculptural views.',accent:'#c7d6ee',rendererKind:'inflate',settings:{...DEFAULT_CANVAS_PRESET_SETTINGS,drySourceMix:0,sourceVisibility:0,intensity:0,inflate:DEFAULT_CANVAS_INFLATE_SETTINGS},controls:[],
  },
  {
    id: 'canvas-morph',
    name: 'Morph',
    description: 'Audio-reactive liquid smear, colored halftone and infinite recursive tunnels using your own imagery.',
    accent: '#00d8e5',
    rendererKind: 'morph',
    settings: { ...DEFAULT_CANVAS_PRESET_SETTINGS, drySourceMix: 0, sourceVisibility: 0, intensity: 0, morph: DEFAULT_CANVAS_MORPH_SETTINGS },
    controls: [],
  },
  {
    id: 'canvas-singularity',
    name: 'Singularity',
    description: 'Emissive media dissolves into a cinematic vortex of geometric fragments, particles and digital interference.',
    accent: '#36c8dd',
    rendererKind: 'singularity',
    settings: { ...DEFAULT_CANVAS_PRESET_SETTINGS, drySourceMix: 0, sourceVisibility: 0, intensity: 0, singularity: DEFAULT_CANVAS_SINGULARITY_SETTINGS },
    controls: [],
  },
  {
    id: 'canvas-divinity',
    name: 'Divinity',
    description: 'Image-driven shafts of light with a movable origin, highlight and silhouette masks, and musical expansion.',
    accent: '#ffe2a0',
    rendererKind: 'divinity',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      divinity: DEFAULT_CANVAS_DIVINITY_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-vhs',
    name: 'VHS',
    description: 'Tape tracking, chroma bleed, dropouts, and a curved CRT with scanlines and phosphor afterglow.',
    accent: '#a6e8b4',
    rendererKind: 'vhs',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      vhs: DEFAULT_CANVAS_VHS_SETTINGS,
    },
    controls: [],
  },
  {
    id: 'canvas-infiniform',
    name: 'INFINIFORM',
    description: 'Your media and typography mapped onto real 3D architecture: corridors, twisting tunnels, fractured panels, vortexes and portals, flown through by a camera that pushes, spins and slams with the music.',
    accent: '#f0f2f0',
    rendererKind: 'infiniForm',
    settings: {
      ...DEFAULT_CANVAS_PRESET_SETTINGS,
      drySourceMix: 0,
      sourceVisibility: 0,
      intensity: 0,
      infiniForm: DEFAULT_CANVAS_INFINIFORM_SETTINGS,
    },
    controls: [],
  },
]

export const CANVAS_LEGACY_EFFECT_PRESET_IDS = [
  'canvas-bass-bloom',
  'canvas-ghost-echo',
  'canvas-glitch-pulse',
  'canvas-luma-melt',
  'canvas-frame-stutter',
] as const satisfies readonly CanvasPresetId[]

const CANVAS_LEGACY_EFFECT_PRESET_ID_SET = new Set<CanvasPresetId>(CANVAS_LEGACY_EFFECT_PRESET_IDS)

export function isCanvasLegacyEffectPresetId(id: CanvasPresetId): boolean {
  return CANVAS_LEGACY_EFFECT_PRESET_ID_SET.has(id)
}

export const CANVAS_VISIBLE_PRESETS = CANVAS_PRESETS.filter(
  preset => !isCanvasLegacyEffectPresetId(preset.id),
)

export const CANVAS_PRESET_BY_ID: Record<CanvasPresetId, CanvasPresetDefinition> = CANVAS_PRESETS.reduce((acc, preset) => {
  acc[preset.id] = preset
  return acc
}, {} as Record<CanvasPresetId, CanvasPresetDefinition>)

/**
 * Canonical preset-level capability check for the generic CANVAS control surface.
 * The deprecated Source Visibility ID remains equivalent to Dry Source Mix for
 * loaded projects, but visibility is otherwise owned by each preset's audited
 * runtime control contract.
 */
export function canvasPresetSupportsControl(
  preset: Pick<CanvasPresetDefinition, 'controls'>,
  control: CanvasPresetControlKey,
): boolean {
  const canonicalControl = control === 'sourceVisibility' ? 'drySourceMix' : control
  return preset.controls.some(candidate =>
    (candidate === 'sourceVisibility' ? 'drySourceMix' : candidate) === canonicalControl,
  )
}

export function resolveCanvasPresetRendererKind(presetId: CanvasPresetId): CanvasPresetRendererKind {
  return CANVAS_PRESET_BY_ID[presetId]?.rendererKind ?? 'standard'
}

export interface ReactPerformancePad {
  /** An explicitly chosen color overrides the default slot palette. */
  colorAssigned?: boolean
  /** Explicit user links take precedence over engine contextual actions. */
  assignmentOverridesAction?: boolean
  id: string
  presetId: string | null
  /** Versioned cross-engine destination. Legacy `cinemaCompositionId` is decoded only during migration. */
  destination?: ReactEngineDestination | null
  label: string
  color: string
  keyBinding: string
  transitionTimeMs: number
}

export type ReactSectionType = 'intro' | 'verse' | 'build' | 'preDrop' | 'drop' | 'breakdown' | 'bridge' | 'outro' | 'unknown'

export type ReactSectionEnergyShape = 'rising' | 'falling' | 'stable' | 'arched' | 'volatile'
export type ReactSectionDensityCategory = 'sparse' | 'moderate' | 'dense'
export type ReactSectionRhythmicCharacter = 'sparse' | 'steady' | 'driving' | 'fill-heavy'
export type ReactSectionHarmonicCharacter = 'stable' | 'evolving' | 'changing' | 'unavailable'
export type ReactSectionTransitionCharacter = 'impact' | 'lift' | 'release' | 'cut' | 'continuous'

export interface ReactSectionLabelAlternative {
  type: ReactSectionType
  confidence: number
}

export interface ReactDropAnchorDiagnostics {
  entryImpact: number
  energyIncrease: number
  bassIncrease: number
  transientIncrease: number
  postEntryStability: number
  preEntryReduction: number
  precedingRise: number
  repeatedHighEnergySimilarity: number
  structuralBoundarySupport: number
}

export interface ReactSectionClassificationDiagnostics {
  scores: Partial<Record<ReactSectionType, number>>
  evidence: string[]
  sourceRegionIds: string[]
  dropAnchor?: ReactDropAnchorDiagnostics
}

export interface ReactRekordboxSectionSourceMetadata {
  phraseIndex: number
  sourceIndex: number | null
  originalKind: string | null
  normalizedLabel: string | null
  sourceKind: number
  mood: string | null
  sourceMood: number
  bank: string | null
  sourceBank: number
  sourceStartBeat: number
  sourceEndBeat: number | null
  sourceStartTimeSec: number | null
  sourceEndTimeSec: number | null
  classificationExplanation: string
}

export interface ReactSectionInterpretationMetadata {
  startBar?: number | null
  endBar?: number | null
  durationBars?: number | null
  energyShape?: ReactSectionEnergyShape
  densityCategory?: ReactSectionDensityCategory
  rhythmicCharacter?: ReactSectionRhythmicCharacter
  harmonicCharacter?: ReactSectionHarmonicCharacter
  entryImpact?: number
  exitTransition?: ReactSectionTransitionCharacter
  familyId?: string
  occurrenceIndex?: number
  familySimilarity?: number
  relatedSectionIds?: string[]
  isVariation?: boolean
  alternativeLabels?: ReactSectionLabelAlternative[]
  boundaryRefinementReason?: string
  analysisSource?: 'bar_self_similarity' | 'time_domain_fallback'
  gridSource?: 'locked_user' | 'imported' | 'manual_correction' | 'automatic' | 'legacy_fallback'
  fallbackStatus?: 'none' | 'grid_derived' | 'time_domain_fallback'
  startBoundaryReason?: string
  endBoundaryReason?: string
  classificationDiagnostics?: ReactSectionClassificationDiagnostics
  /** Source-faithful PSSI identity retained when Rekordbox owns section boundaries. */
  rekordboxPhrase?: ReactRekordboxSectionSourceMetadata
}

export interface ReactPalette {
  primary: string
  secondary: string
  accent: string
  background: string
  highlight: string
  text: string
}

export interface ReactPresetParams {
  intensity: number
  motion: number
  glow: number
  bassReactivity: number
}

/** Global renderer controls that are part of a preset's reproducible look. */
export interface ReactPresetRenderSettings {
  trailDecay: number
  fogDensity: number
  particleDensity: number
}

/** Numeric controls that can be interpolated by a performance-pad transition. */
export interface ReactPresetControlValues extends ReactPresetParams, ReactPresetRenderSettings {}

/** Transient visual tween created when a performance pad activates a preset. */
export interface ReactPerformancePadTransition {
  startedAtMs: number
  durationMs: number
  from: ReactPresetControlValues
  to: ReactPresetControlValues
}

export interface ReactScene {
  id: string
  sectionType: ReactSectionType
  engineId: ReactEngineId
  params: Partial<ReactPresetParams>
}

export type ReactTrackSectionSource =
  | 'manual'
  | 'auto'
  | 'mock'
  | 'user-edited-auto'
  | 'user-created'
  | 'imported'
  | 'fallback'

export type ReactTrackSectionAuthority =
  | 'locked_user'
  | 'user_created'
  | 'manual_replacement'
  | 'imported'
  | 'automatic'
  | 'fallback'

export interface ReactTrackSectionProvenance {
  authority: ReactTrackSectionAuthority
  originalId: string
  analysisSource?: 'manual' | 'analysis' | 'inferred' | 'rekordbox'
  splitIndex?: number
}

export interface ReactTrackSection {
  id: string
  label: string
  type: ReactSectionType
  startSec: number
  endSec: number
  intensity: number
  engineId?: ReactEngineId
  /** Optional exact destination when an engine identity alone is not sufficient. */
  destination?: ReactEngineDestination | null
  source?: ReactTrackSectionSource
  /** User/import locks survive automatic reanalysis and boundary rebuilding. */
  locked?: boolean
  /** Canonical authority/provenance retained after conflict resolution and splitting. */
  provenance?: ReactTrackSectionProvenance
  confidence?: number
  /** Confidence that the section's start/end boundaries are musically placed. */
  boundaryConfidence?: number
  /** Confidence in the semantic role independently of boundary placement. */
  labelConfidence?: number
  /** Confidence in the beat/downbeat/bar grid supporting the section. */
  gridConfidence?: number
  /** Combined compatibility score; mirrored to confidence for older consumers. */
  analysisConfidence?: number
  /** Contextual Drop-entry confidence. Zero/absent does not imply low energy. */
  dropConfidence?: number
  /** Optional analysis-v3 interpretation data. Manual sections may omit it. */
  interpretation?: ReactSectionInterpretationMetadata
}

export interface ReactSectionMapping {
  sectionType: ReactSectionType
  sceneId: string
}

export interface ReactPixGridDeckPresetMetadata {
  deckId: string
  deckRevision: number
  firstEnabledItemId: string | null
  thumbnailFingerprint: string
}

export interface ReactPreset extends PresetDiscoveryFields {
  id: string
  name: string
  description: string
  engine: ReactEngineId
  palette: ReactPalette
  params: ReactPresetParams
  /** Omitted values resolve from DEFAULT_REACT_PRESET_RENDER_SETTINGS. */
  renderSettings?: Partial<ReactPresetRenderSettings>
  scenes: ReactScene[]
  sectionMappings: ReactSectionMapping[]
  /** Normalized Cinematic Worlds configuration. Present on cinematicPortal presets after migration. */
  cinematicConfig?: CinematicWorldConfig
  /** PixGrid-only compact matrix and baseline-art settings. */
  pixGridSettings?: PixGridPresetSettings
  /** Lightweight linkage for an explicitly generated project Deck Preset. */
  pixGridDeck?: ReactPixGridDeckPresetMetadata
}

// ── React preset automation cues ─────────────────────────────────────────────

/**
 * A cue that assigns a React preset at a specific track position.
 * `presetId` is the source of truth for which preset (and therefore which
 * Engine) becomes active.  No Engine ID is stored separately.
 */
export interface ReactPresetAutomationCue {
  id:           string
  timeSec:      number
  /** React preset destination. Null when `destination` owns cross-engine activation. */
  presetId:     string | null
  /** Versioned cross-engine destination. Legacy `cinemaCompositionId` is decoded only during migration. */
  destination?: ReactEngineDestination | null
  label:        string
  enabled:      boolean
  transitionMs: number
  sectionId?:   string
}

export interface ReactEngineDestination {
  schemaVersion: 1
  engineId: ReactEngineId
  presetId: string
  variantId?: string
  parameterPatch?: Record<string, unknown>
}

// ── DVYDRM palette constants ──────────────────────────────────────────────────

export const DVYDRM_CYAN   = '#4ac7db'
export const DVYDRM_EMERALD = '#61d6aa'
export const DVYDRM_BLACK  = '#060d10'
export const DVYDRM_WHITE  = '#e8f4f8'
export const DVYDRM_GOLD   = '#d8b95a'
export const DVYDRM_CRIMSON = '#c0314a'

/**
 * Deterministic defaults for global controls that were historically left live
 * across preset changes. Every preset now resolves a complete render-settings
 * snapshot from these values plus any preset-specific overrides.
 */
export const DEFAULT_REACT_PRESET_RENDER_SETTINGS: ReactPresetRenderSettings = {
  trailDecay:      0.08,
  fogDensity:      0.5,
  particleDensity: 0.5,
}


export const PALETTE_CINEMATIC: ReactPalette = {
  primary:    '#b84fc9',
  secondary:  DVYDRM_CYAN,
  accent:     DVYDRM_GOLD,
  background: '#06080e',
  highlight:  DVYDRM_CRIMSON,
  text:       DVYDRM_WHITE,
}

// ── Additional palettes ───────────────────────────────────────────────────────

const PALETTE_DREAM: ReactPalette = {
  primary:    '#5b8def',
  secondary:  '#b84fc9',
  accent:     DVYDRM_CYAN,
  background: '#04060e',
  highlight:  '#8bb4ff',
  text:       DVYDRM_WHITE,
}

// ── Scene builder helpers ─────────────────────────────────────────────────────

function makeScenes(prefix: string, engine: ReactEngineId): ReactScene[] {
  return [
    { id: `${prefix}-intro`,  sectionType: 'intro',     engineId: engine, params: { intensity: 0.3,  motion: 0.3  } },
    { id: `${prefix}-verse`,  sectionType: 'verse',     engineId: engine, params: { intensity: 0.5,  motion: 0.45 } },
    { id: `${prefix}-build`,  sectionType: 'build',     engineId: engine, params: { intensity: 0.72, motion: 0.65 } },
    { id: `${prefix}-drop`,   sectionType: 'drop',      engineId: engine, params: { intensity: 1.0,  motion: 0.95 } },
    { id: `${prefix}-break`,  sectionType: 'breakdown', engineId: engine, params: { intensity: 0.45, motion: 0.4  } },
    { id: `${prefix}-outro`,  sectionType: 'outro',     engineId: engine, params: { intensity: 0.25, motion: 0.25 } },
  ]
}

function makeMappings(prefix: string): ReactSectionMapping[] {
  return [
    { sectionType: 'intro',     sceneId: `${prefix}-intro`  },
    { sectionType: 'verse',     sceneId: `${prefix}-verse`  },
    { sectionType: 'build',     sceneId: `${prefix}-build`  },
    { sectionType: 'drop',      sceneId: `${prefix}-drop`   },
    { sectionType: 'breakdown', sceneId: `${prefix}-break`  },
    { sectionType: 'outro',     sceneId: `${prefix}-outro`  },
  ]
}

// ── Default presets ───────────────────────────────────────────────────────────

export const DEFAULT_REACT_PRESETS: ReactPreset[] = [
  // Cinematic Worlds: Event Horizon (3)
  {
    id: 'preset-singularity-crown',
    name: 'Singularity Crown',
    description: 'A compact black core wrapped in a tilted cyan-gold accretion crown with layered stars and controlled lensing.',
    engine: 'cinematicPortal',
    palette: {
      primary: DVYDRM_CYAN,
      secondary: '#6b4cff',
      accent: DVYDRM_GOLD,
      background: '#010208',
      highlight: '#e8fbff',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.78, motion: 0.52, glow: 0.82, bassReactivity: 0.9 },
    cinematicConfig: createCinematicWorldConfig('eventHorizon', {
      coreRadius: 0.16,
      ringRadius: 0.33,
      ringThickness: 0.052,
      accretionTilt: 0.48,
      lensingStrength: 0.88,
      depthLayers: 5,
      rotationSpeed: 0.28,
      shockwaveStrength: 0.72,
      dropExpansion: 0.22,
      bloomBoost: 0.20,
      chromaticAberrationBoost: 0.06,
    }, {
      portalShape: 'circle',
      cameraRig: 'orbit',
      seed: 31001,
      environment: { depth: 0.9, stars: 0.72, fog: 0.16, debris: 0.12, atmosphere: 0.66 },
      material: { bloom: 0.76, chromaticAberration: 0.04, distortion: 0.22, glow: 0.88 },
    }),
    scenes: makeScenes('ehsc', 'cinematicPortal'),
    sectionMappings: makeMappings('ehsc'),
  },
  {
    id: 'preset-quasar-maw',
    name: 'Quasar Maw',
    description: 'A wide crimson singularity with a thick turbulent disk, violent bass pressure, and aggressive drop shockwaves.',
    engine: 'cinematicPortal',
    palette: {
      primary: '#ff4f70',
      secondary: '#7a24ff',
      accent: '#ffb13b',
      background: '#050006',
      highlight: '#ffd5a8',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.96, motion: 0.86, glow: 1, bassReactivity: 1 },
    cinematicConfig: createCinematicWorldConfig('eventHorizon', {
      coreRadius: 0.23,
      ringRadius: 0.43,
      ringThickness: 0.12,
      accretionTilt: -0.62,
      lensingStrength: 1.24,
      depthLayers: 3,
      rotationSpeed: -0.72,
      shockwaveStrength: 1.28,
      dropExpansion: 0.46,
      bloomBoost: 0.34,
      chromaticAberrationBoost: 0.24,
    }, {
      portalShape: 'circle',
      cameraRig: 'autoDirector',
      seed: 31002,
      environment: { depth: 1, stars: 0.38, fog: 0.28, debris: 0.3, atmosphere: 0.92 },
      material: { bloom: 0.95, chromaticAberration: 0.14, distortion: 0.5, glow: 1 },
    }),
    scenes: makeScenes('ehqm', 'cinematicPortal'),
    sectionMappings: makeMappings('ehqm'),
  },
  {
    id: 'preset-binary-collapse',
    name: 'Binary Collapse',
    description: 'A smaller emerald core with a split-color disk, dense deep-star parallax, and restrained cinematic motion.',
    engine: 'cinematicPortal',
    palette: {
      primary: DVYDRM_EMERALD,
      secondary: '#9ec8ff',
      accent: '#f2f6ff',
      background: '#01070a',
      highlight: '#baffea',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.68, motion: 0.34, glow: 0.72, bassReactivity: 0.75 },
    cinematicConfig: createCinematicWorldConfig('eventHorizon', {
      coreRadius: 0.12,
      ringRadius: 0.29,
      ringThickness: 0.034,
      accretionTilt: 0.12,
      lensingStrength: 0.56,
      depthLayers: 7,
      rotationSpeed: 0.12,
      shockwaveStrength: 0.44,
      dropExpansion: 0.14,
      bloomBoost: 0.12,
      chromaticAberrationBoost: 0.02,
    }, {
      portalShape: 'circle',
      cameraRig: 'locked',
      seed: 31003,
      environment: { depth: 0.82, stars: 0.94, fog: 0.08, debris: 0.05, atmosphere: 0.48 },
      material: { bloom: 0.58, chromaticAberration: 0.01, distortion: 0.1, glow: 0.7 },
    }),
    scenes: makeScenes('ehbc', 'cinematicPortal'),
    sectionMappings: makeMappings('ehbc'),
  },

  // Cinematic Worlds: Infinite Corridor (3)
  {
    id: 'preset-cathedral-run',
    name: 'Cathedral Run',
    description: 'Tall repeating arches recede through blue fog while alternating gold ribs ignite on the beat.',
    engine: 'cinematicPortal',
    palette: {
      primary: DVYDRM_CYAN,
      secondary: '#234c8f',
      accent: DVYDRM_GOLD,
      background: '#01040a',
      highlight: '#dffaff',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.74, motion: 0.58, glow: 0.72, bassReactivity: 0.68 },
    cinematicConfig: createCinematicWorldConfig('infiniteCorridor', {
      corridorDensity: 0.76,
      travelSpeed: 0.42,
      tunnelWidth: 0.86,
      archThickness: 0.052,
      alternatingLights: 0.92,
      fogDensity: 0.62,
      cameraSway: 0.08,
      vanishingOffset: 0,
      structureStyle: 0,
    }, {
      portalShape: 'arch',
      cameraRig: 'flyThrough',
      seed: 32001,
      environment: { depth: 1, architecture: 0.9, fog: 0.72, debris: 0.06, stars: 0.02, atmosphere: 0.78 },
      material: { bloom: 0.68, chromaticAberration: 0.02, feedback: 0, glow: 0.75 },
    }),
    scenes: makeScenes('iccr', 'cinematicPortal'),
    sectionMappings: makeMappings('iccr'),
  },
  {
    id: 'preset-neon-transit',
    name: 'Prism Transit',
    description: 'A fast pillar-lined transit tunnel with lateral camera sway, sharp alternating light lanes, and thin haze.',
    engine: 'cinematicPortal',
    palette: {
      primary: '#ff42d0',
      secondary: DVYDRM_CYAN,
      accent: '#f6ff5a',
      background: '#030108',
      highlight: '#ffb9ee',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.9, motion: 0.98, glow: 0.84, bassReactivity: 0.82 },
    cinematicConfig: createCinematicWorldConfig('infiniteCorridor', {
      corridorDensity: 0.46,
      travelSpeed: 1.42,
      tunnelWidth: 0.58,
      archThickness: 0.026,
      alternatingLights: 1.36,
      fogDensity: 0.2,
      cameraSway: 0.42,
      vanishingOffset: -0.16,
      structureStyle: 1,
    }, {
      portalShape: 'rectangle',
      cameraRig: 'handheld',
      seed: 32002,
      environment: { depth: 0.88, architecture: 0.72, fog: 0.2, debris: 0.16, stars: 0, atmosphere: 0.64 },
      material: { bloom: 0.82, chromaticAberration: 0.16, distortion: 0.18, glow: 0.9 },
    }),
    scenes: makeScenes('icnt', 'cinematicPortal'),
    sectionMappings: makeMappings('icnt'),
  },
  {
    id: 'preset-obsidian-vault',
    name: 'Obsidian Vault',
    description: 'Broad octagonal vault segments drift forward slowly through heavy fog with sparse white-green guide lights.',
    engine: 'cinematicPortal',
    palette: {
      primary: '#d7e5e8',
      secondary: '#244943',
      accent: DVYDRM_EMERALD,
      background: '#010303',
      highlight: '#efffff',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.56, motion: 0.28, glow: 0.48, bassReactivity: 0.58 },
    cinematicConfig: createCinematicWorldConfig('infiniteCorridor', {
      corridorDensity: 0.92,
      travelSpeed: 0.18,
      tunnelWidth: 1.08,
      archThickness: 0.11,
      alternatingLights: 0.28,
      fogDensity: 0.9,
      cameraSway: 0.03,
      vanishingOffset: 0.12,
      structureStyle: 2,
    }, {
      portalShape: 'rectangle',
      cameraRig: 'dolly',
      seed: 32003,
      environment: { depth: 1, architecture: 1, fog: 0.94, debris: 0.02, stars: 0, atmosphere: 0.84 },
      material: { bloom: 0.44, chromaticAberration: 0, distortion: 0.03, glow: 0.48 },
    }),
    scenes: makeScenes('icov', 'cinematicPortal'),
    sectionMappings: makeMappings('icov'),
  },

  // Cinematic Worlds: Fracture Rift (3)
  {
    id: 'preset-glass-wound',
    name: 'Glass Wound',
    description: 'A narrow vertical tear with crisp crystalline edges, suspended glass shards, and a luminous grid world behind it.',
    engine: 'cinematicPortal',
    palette: {
      primary: '#bfeeff',
      secondary: '#4776ff',
      accent: '#ffffff',
      background: '#02040b',
      highlight: '#e9fbff',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.72, motion: 0.52, glow: 0.78, bassReactivity: 0.74 },
    cinematicConfig: createCinematicWorldConfig('fractureRift', {
      openingAmount: 0.42,
      edgeComplexity: 0.48,
      shardDensity: 0.76,
      crackPropagation: 0.58,
      fractureMotion: 0.44,
      innerDepth: 0.82,
      shardDrift: 0.28,
      openingShape: 0,
      innerSurface: 1,
    }, {
      portalShape: 'fracture',
      cameraRig: 'locked',
      seed: 33001,
      environment: { depth: 0.86, architecture: 0.08, fog: 0.18, debris: 0.84, stars: 0.12, atmosphere: 0.58 },
      material: { bloom: 0.74, chromaticAberration: 0.05, refraction: 0.42, distortion: 0.34, glow: 0.82 },
    }),
    scenes: makeScenes('frgw', 'cinematicPortal'),
    sectionMappings: makeMappings('frgw'),
  },
  {
    id: 'preset-wildspace-tear',
    name: 'Wildspace Tear',
    description: 'A diagonal organic rupture with turbulent red-gold interior weather, spreading cracks, and restless debris.',
    engine: 'cinematicPortal',
    palette: {
      primary: DVYDRM_CRIMSON,
      secondary: '#7b1cff',
      accent: DVYDRM_GOLD,
      background: '#060104',
      highlight: '#ffad73',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.94, motion: 0.92, glow: 0.92, bassReactivity: 0.98 },
    cinematicConfig: createCinematicWorldConfig('fractureRift', {
      openingAmount: 0.74,
      edgeComplexity: 1.28,
      shardDensity: 0.92,
      crackPropagation: 1.32,
      fractureMotion: 1.34,
      innerDepth: 1.18,
      shardDrift: 1.14,
      openingShape: 1,
      innerSurface: 2,
    }, {
      portalShape: 'organic',
      cameraRig: 'handheld',
      seed: 33002,
      environment: { depth: 1, architecture: 0.05, fog: 0.38, debris: 1, stars: 0.04, atmosphere: 0.96 },
      material: { bloom: 0.92, chromaticAberration: 0.24, feedback: 0.08, refraction: 0.72, distortion: 0.78, glow: 1 },
    }),
    scenes: makeScenes('frwt', 'cinematicPortal'),
    sectionMappings: makeMappings('frwt'),
  },
  {
    id: 'preset-prismatic-fault',
    name: 'Prismatic Fault',
    description: 'A radial polygonal fault opens onto a striped alternate surface while sparse colored shards orbit its rim.',
    engine: 'cinematicPortal',
    palette: {
      primary: '#e45cff',
      secondary: DVYDRM_EMERALD,
      accent: DVYDRM_CYAN,
      background: '#030308',
      highlight: '#f6d7ff',
      text: DVYDRM_WHITE,
    },
    params: { intensity: 0.76, motion: 0.46, glow: 0.8, bassReactivity: 0.72 },
    cinematicConfig: createCinematicWorldConfig('fractureRift', {
      openingAmount: 0.62,
      edgeComplexity: 0.86,
      shardDensity: 0.42,
      crackPropagation: 0.82,
      fractureMotion: 0.62,
      innerDepth: 0.56,
      shardDrift: 0.52,
      openingShape: 2,
      innerSurface: 0,
    }, {
      portalShape: 'fracture',
      cameraRig: 'orbit',
      seed: 33003,
      environment: { depth: 0.72, architecture: 0, fog: 0.1, debris: 0.5, stars: 0.2, atmosphere: 0.7 },
      material: { bloom: 0.78, chromaticAberration: 0.32, feedback: 0.04, refraction: 0.5, distortion: 0.48, glow: 0.86 },
    }),
    scenes: makeScenes('frpf', 'cinematicPortal'),
    sectionMappings: makeMappings('frpf'),
  },


  // Cinematic Worlds Pack B: Mirror Dimension (3)
  {
    id: 'preset-sixfold-chamber',
    name: 'Sixfold Chamber',
    description: 'A readable six-way mirrored room folds inward through five chambers and locks its facets into place on beats.',
    engine: 'cinematicPortal',
    palette: { primary: '#6ee8ff', secondary: '#3e4eaa', accent: '#ffffff', background: '#010208', highlight: '#dffbff', text: DVYDRM_WHITE },
    params: { intensity: 0.72, motion: 0.46, glow: 0.76, bassReactivity: 0.62 },
    renderSettings: { trailDecay: 0.1, fogDensity: 0.18, particleDensity: 0.08 },
    cinematicConfig: createCinematicWorldConfig('mirrorDimension', {
      symmetryCount: 6, recursionDepth: 5, chamberDepth: 0.76, mirrorScale: 0.88, feedbackAmount: 0.2,
      feedbackDrift: 0.12, snapStrength: 0.82, foldStrength: 0.74, rotationSpeed: 0.11, structureStyle: 0,
    }, {
      portalShape: 'circle', cameraRig: 'locked', seed: 43001, qualityTier: 'high',
      environment: { depth: 0.86, architecture: 0.74, fog: 0.12, debris: 0, stars: 0.05, atmosphere: 0.56 },
      material: { distortion: 0.18, refraction: 0.08, bloom: 0.68, chromaticAberration: 0.04, feedback: 0.18, glow: 0.78 },
      audioMapping: { enabled: true, smoothingMs: 72, routes: [
        { id: 'sc-beat-snap', enabled: true, source: 'beat', target: 'portalPulse', amount: 0.92, attackMs: 0, releaseMs: 180 },
        { id: 'sc-high-facets', enabled: true, source: 'high', target: 'glow', amount: 0.48, attackMs: 35, releaseMs: 210 },
      ] },
    }),
    scenes: makeScenes('mdsc', 'cinematicPortal'), sectionMappings: makeMappings('mdsc'),
  },
  {
    id: 'preset-crystal-mandala',
    name: 'Crystal Mandala',
    description: 'A twelvefold crystal mechanism rotates through dense recursion, snapping into sharp radial mandalas without losing the center.',
    engine: 'cinematicPortal',
    palette: { primary: '#f26bff', secondary: '#3e9cff', accent: '#72ffd8', background: '#020106', highlight: '#ffe8ff', text: DVYDRM_WHITE },
    params: { intensity: 0.9, motion: 0.76, glow: 0.9, bassReactivity: 0.82 },
    renderSettings: { trailDecay: 0.15, fogDensity: 0.12, particleDensity: 0.14 },
    cinematicConfig: createCinematicWorldConfig('mirrorDimension', {
      symmetryCount: 12, recursionDepth: 8, chamberDepth: 0.54, mirrorScale: 1.08, feedbackAmount: 0.4,
      feedbackDrift: 0.38, snapStrength: 1.36, foldStrength: 1.42, rotationSpeed: -0.34, structureStyle: 1,
    }, {
      portalShape: 'organic', cameraRig: 'orbit', seed: 43002, qualityTier: 'ultra',
      environment: { depth: 0.72, architecture: 0.9, fog: 0.06, debris: 0.06, stars: 0.08, atmosphere: 0.78 },
      material: { distortion: 0.42, refraction: 0.22, bloom: 0.86, chromaticAberration: 0.2, feedback: 0.36, glow: 0.92 },
      audioMapping: { enabled: true, smoothingMs: 38, routes: [
        { id: 'cm-beat-fold', enabled: true, source: 'beat', target: 'distortion', amount: 1.12, attackMs: 0, releaseMs: 150 },
        { id: 'cm-high-prism', enabled: true, source: 'high', target: 'chromaticAberration', amount: 0.72, attackMs: 18, releaseMs: 150 },
      ] },
    }),
    scenes: makeScenes('mdcm', 'cinematicPortal'), sectionMappings: makeMappings('mdcm'),
  },
  {
    id: 'preset-infinite-gallery',
    name: 'Infinite Gallery',
    description: 'Four mirrored corridors recede like an endless gallery, drifting forward slowly with restrained feedback and architectural depth.',
    engine: 'cinematicPortal',
    palette: { primary: '#e5edf5', secondary: '#375b64', accent: '#8df5d2', background: '#010303', highlight: '#ffffff', text: DVYDRM_WHITE },
    params: { intensity: 0.62, motion: 0.28, glow: 0.58, bassReactivity: 0.54 },
    renderSettings: { trailDecay: 0.08, fogDensity: 0.46, particleDensity: 0.03 },
    cinematicConfig: createCinematicWorldConfig('mirrorDimension', {
      symmetryCount: 4, recursionDepth: 7, chamberDepth: 1.36, mirrorScale: 0.72, feedbackAmount: 0.24,
      feedbackDrift: 0.06, snapStrength: 0.38, foldStrength: 0.5, rotationSpeed: 0.035, structureStyle: 2,
    }, {
      portalShape: 'rectangle', cameraRig: 'autoDirector', seed: 43003, qualityTier: 'high',
      environment: { depth: 1, architecture: 1, fog: 0.52, debris: 0, stars: 0, atmosphere: 0.48 },
      material: { distortion: 0.08, refraction: 0.04, bloom: 0.5, chromaticAberration: 0.01, feedback: 0.22, glow: 0.6 },
      audioMapping: { enabled: true, smoothingMs: 128, routes: [
        { id: 'ig-volume-depth', enabled: true, source: 'volume', target: 'depth', amount: 0.42, attackMs: 120, releaseMs: 520 },
        { id: 'ig-beat-lock', enabled: true, source: 'beat', target: 'portalPulse', amount: 0.46, attackMs: 0, releaseMs: 260 },
      ] },
    }),
    scenes: makeScenes('mdig', 'cinematicPortal'), sectionMappings: makeMappings('mdig'),
  },

  // Cinematic Worlds Pack B: Ancient Machine (3)
  {
    id: 'preset-oracle-lock',
    name: 'Oracle Lock',
    description: 'Glyph-covered concentric seals advance one bar at a time while a nearly closed oracle aperture waits for the drop.',
    engine: 'cinematicPortal',
    palette: { primary: '#d5b66d', secondary: '#33454b', accent: '#66e2d4', background: '#020403', highlight: '#fff0b5', text: DVYDRM_WHITE },
    params: { intensity: 0.74, motion: 0.38, glow: 0.72, bassReactivity: 0.72 },
    renderSettings: { trailDecay: 0.025, fogDensity: 0.36, particleDensity: 0.12 },
    cinematicConfig: createCinematicWorldConfig('ancientMachine', {
      gateRadius: 0.66, ringCount: 8, gearCount: 5, glyphDensity: 0.96, rotationSpeed: 0.16,
      lockProgress: 0.94, unlockResponse: 1.1, radialComplexity: 0.86, mechanicalDepth: 1.08,
      progressionMode: 0, toothDensity: 0.48,
    }, {
      portalShape: 'circle', cameraRig: 'locked', seed: 44001, qualityTier: 'high',
      environment: { depth: 0.86, architecture: 0.7, fog: 0.4, debris: 0.08, stars: 0, atmosphere: 0.68 },
      material: { distortion: 0.05, refraction: 0, bloom: 0.66, chromaticAberration: 0.01, feedback: 0, glow: 0.74 },
      audioMapping: { enabled: true, smoothingMs: 92, routes: [
        { id: 'ol-beat-rings', enabled: true, source: 'barStart', target: 'portalPulse', amount: 0.8, attackMs: 0, releaseMs: 520, beatHoldMs: 18, decayMs: 620 },
        { id: 'ol-high-glyphs', enabled: true, source: 'high', target: 'glow', amount: 0.68, attackMs: 30, releaseMs: 240 },
      ] },
    }),
    scenes: makeScenes('amol', 'cinematicPortal'), sectionMappings: makeMappings('amol'),
  },
  {
    id: 'preset-gear-sun',
    name: 'Gear Sun',
    description: 'A dense crown of fast interlocking gears drives a bright radial aperture, progressing on every beat with aggressive unlock motion.',
    engine: 'cinematicPortal',
    palette: { primary: '#ff8d3b', secondary: '#8f1f20', accent: '#ffe37c', background: '#070201', highlight: '#fff4c4', text: DVYDRM_WHITE },
    params: { intensity: 0.96, motion: 0.92, glow: 0.98, bassReactivity: 1 },
    renderSettings: { trailDecay: 0.08, fogDensity: 0.28, particleDensity: 0.3 },
    cinematicConfig: createCinematicWorldConfig('ancientMachine', {
      gateRadius: 0.54, ringCount: 5, gearCount: 14, glyphDensity: 0.38, rotationSpeed: 1.16,
      lockProgress: 0.38, unlockResponse: 1.46, radialComplexity: 1, mechanicalDepth: 0.62,
      progressionMode: 1, toothDensity: 1,
    }, {
      portalShape: 'circle', cameraRig: 'orbit', seed: 44002, qualityTier: 'ultra',
      environment: { depth: 0.72, architecture: 0.82, fog: 0.22, debris: 0.26, stars: 0, atmosphere: 0.92 },
      material: { distortion: 0.32, refraction: 0.04, bloom: 0.96, chromaticAberration: 0.12, feedback: 0.03, glow: 1 },
      audioMapping: { enabled: true, smoothingMs: 28, routes: [
        { id: 'gs-kick-drive', enabled: true, source: 'kick', target: 'portalPulse', amount: 1.4, attackMs: 0, releaseMs: 125 },
        { id: 'gs-beat-crown', enabled: true, source: 'beat', target: 'environmentBrightness', amount: 0.72, attackMs: 0, releaseMs: 140, beatHoldMs: 8, decayMs: 170 },
        { id: 'gs-bass-unlock', enabled: true, source: 'bass', target: 'glow', amount: 1.05, attackMs: 18, releaseMs: 180 },
        { id: 'gs-drop-punch', enabled: true, source: 'dropEntry', target: 'cameraPunch', amount: 1.2, attackMs: 0, releaseMs: 320, beatHoldMs: 45, decayMs: 380 },
      ] },
    }),
    scenes: makeScenes('amgs', 'cinematicPortal'), sectionMappings: makeMappings('amgs'),
  },
  {
    id: 'preset-epoch-engine',
    name: 'Epoch Engine',
    description: 'Deep layered mechanisms turn at geological speed, unlocking across the song section instead of chasing each individual beat.',
    engine: 'cinematicPortal',
    palette: { primary: '#9da9b5', secondary: '#26363b', accent: '#7a8dff', background: '#010203', highlight: '#e9f1ff', text: DVYDRM_WHITE },
    params: { intensity: 0.62, motion: 0.22, glow: 0.56, bassReactivity: 0.5 },
    renderSettings: { trailDecay: 0.02, fogDensity: 0.68, particleDensity: 0.06 },
    cinematicConfig: createCinematicWorldConfig('ancientMachine', {
      gateRadius: 0.82, ringCount: 6, gearCount: 9, glyphDensity: 0.62, rotationSpeed: -0.09,
      lockProgress: 0.76, unlockResponse: 0.72, radialComplexity: 0.52, mechanicalDepth: 1.44,
      progressionMode: 2, toothDensity: 0.66,
    }, {
      portalShape: 'arch', cameraRig: 'dolly', seed: 44003, qualityTier: 'high',
      environment: { depth: 1, architecture: 0.92, fog: 0.74, debris: 0.04, stars: 0, atmosphere: 0.66 },
      material: { distortion: 0.04, refraction: 0.02, bloom: 0.5, chromaticAberration: 0, feedback: 0, glow: 0.58 },
      audioMapping: { enabled: true, smoothingMs: 180, routes: [
        { id: 'ee-section-unlock', enabled: true, source: 'sectionEnergy', target: 'portalPulse', amount: 0.9, attackMs: 260, releaseMs: 840 },
        { id: 'ee-volume-depth', enabled: true, source: 'volume', target: 'depth', amount: 0.34, attackMs: 180, releaseMs: 680 },
      ] },
    }),
    scenes: makeScenes('amee', 'cinematicPortal'), sectionMappings: makeMappings('amee'),
  },

  // Cinematic Worlds Pack B: Storm Gateway (3)
  {
    id: 'preset-tempest-eye',
    name: 'Tempest Eye',
    description: 'Dense layered storm clouds spiral around a deep open eye while debris and branching lightning whip through the foreground.',
    engine: 'cinematicPortal',
    palette: { primary: '#6aaeff', secondary: '#27395c', accent: '#d8f2ff', background: '#010309', highlight: '#ffffff', text: DVYDRM_WHITE },
    params: { intensity: 0.92, motion: 0.86, glow: 0.84, bassReactivity: 0.92 },
    renderSettings: { trailDecay: 0.06, fogDensity: 0.9, particleDensity: 0.82 },
    cinematicConfig: createCinematicWorldConfig('stormGateway', {
      stormIntensity: 1.34, cloudDensity: 0.94, cloudLayers: 8, vortexStrength: 1.3, windSpeed: 0.9,
      debrisDensity: 0.86, lightningFrequency: 0.62, lightningBranching: 0.9, gatewayRadius: 0.48,
      atmosphericDepth: 1.36, turbulence: 1.24, lightningResponse: 1.12,
    }, {
      portalShape: 'circle', cameraRig: 'autoDirector', seed: 45001, qualityTier: 'ultra',
      environment: { depth: 1, architecture: 0, fog: 1, debris: 0.92, stars: 0, atmosphere: 1 },
      material: { distortion: 0.52, refraction: 0.14, bloom: 0.82, chromaticAberration: 0.08, feedback: 0.04, glow: 0.86 },
      audioMapping: { enabled: true, smoothingMs: 42, routes: [
        { id: 'te-transient-lightning', enabled: true, source: 'snare', target: 'bloom', amount: 1.18, attackMs: 0, releaseMs: 135 },
        { id: 'te-bass-vortex', enabled: true, source: 'bass', target: 'distortion', amount: 0.84, attackMs: 24, releaseMs: 210 },
      ] },
    }),
    scenes: makeScenes('sgte', 'cinematicPortal'), sectionMappings: makeMappings('sgte'),
  },
  {
    id: 'preset-electric-front',
    name: 'Electric Front',
    description: 'A fast-moving thin cloud front leaves the portal exposed while frequent transient-driven bolts become the main performance gesture.',
    engine: 'cinematicPortal',
    palette: { primary: '#b9e8ff', secondary: '#5f33a8', accent: '#ffffff', background: '#02020a', highlight: '#ffffff', text: DVYDRM_WHITE },
    params: { intensity: 0.88, motion: 0.96, glow: 1, bassReactivity: 0.68 },
    renderSettings: { trailDecay: 0.035, fogDensity: 0.42, particleDensity: 0.26 },
    cinematicConfig: createCinematicWorldConfig('stormGateway', {
      stormIntensity: 0.88, cloudDensity: 0.52, cloudLayers: 3, vortexStrength: 0.42, windSpeed: 1.82,
      debrisDensity: 0.22, lightningFrequency: 0.96, lightningBranching: 1, gatewayRadius: 0.58,
      atmosphericDepth: 0.46, turbulence: 0.92, lightningResponse: 1.5,
    }, {
      portalShape: 'fracture', cameraRig: 'handheld', seed: 45002, qualityTier: 'high',
      environment: { depth: 0.72, architecture: 0, fog: 0.46, debris: 0.28, stars: 0, atmosphere: 0.82 },
      material: { distortion: 0.3, refraction: 0.06, bloom: 1, chromaticAberration: 0.2, feedback: 0.02, glow: 1 },
      audioMapping: { enabled: true, smoothingMs: 18, routes: [
        { id: 'ef-snare-flash', enabled: true, source: 'snare', target: 'bloom', amount: 1.6, attackMs: 0, releaseMs: 100 },
        { id: 'ef-high-aberration', enabled: true, source: 'high', target: 'chromaticAberration', amount: 0.62, attackMs: 14, releaseMs: 120 },
      ] },
    }),
    scenes: makeScenes('sgef', 'cinematicPortal'), sectionMappings: makeMappings('sgef'),
  },
  {
    id: 'preset-ashen-cyclone',
    name: 'Ashen Cyclone',
    description: 'A slow black ash vortex carries heavy debris through deep fog, favoring wind and depth over frequent lightning spectacle.',
    engine: 'cinematicPortal',
    palette: { primary: '#aeb9bb', secondary: '#3a3b40', accent: '#cc784d', background: '#020202', highlight: '#e9e4df', text: DVYDRM_WHITE },
    params: { intensity: 0.7, motion: 0.48, glow: 0.5, bassReactivity: 0.76 },
    renderSettings: { trailDecay: 0.08, fogDensity: 1, particleDensity: 1 },
    cinematicConfig: createCinematicWorldConfig('stormGateway', {
      stormIntensity: 1.06, cloudDensity: 0.86, cloudLayers: 6, vortexStrength: 1.48, windSpeed: 0.34,
      debrisDensity: 1, lightningFrequency: 0.12, lightningBranching: 0.34, gatewayRadius: 0.36,
      atmosphericDepth: 1.5, turbulence: 0.68, lightningResponse: 0.48,
    }, {
      portalShape: 'organic', cameraRig: 'orbit', seed: 45003, qualityTier: 'high',
      environment: { depth: 1, architecture: 0.02, fog: 1, debris: 1, stars: 0, atmosphere: 0.94 },
      material: { distortion: 0.44, refraction: 0.04, bloom: 0.42, chromaticAberration: 0.02, feedback: 0.08, glow: 0.52 },
      audioMapping: { enabled: true, smoothingMs: 110, routes: [
        { id: 'ac-bass-pressure', enabled: true, source: 'bass', target: 'fog', amount: 0.86, attackMs: 70, releaseMs: 420 },
        { id: 'ac-volume-debris', enabled: true, source: 'volume', target: 'debris', amount: 0.64, attackMs: 120, releaseMs: 560 },
      ] },
    }),
    scenes: makeScenes('sgac', 'cinematicPortal'), sectionMappings: makeMappings('sgac'),
  },

  // Cinematic Worlds: Electric Storm
  {
    id: 'preset-electric-storm',
    name: 'Electric Storm',
    description: 'Screen-space procedural lightning cuts through a configurable abstract haze with a bright hue-preserving core.',
    engine: 'cinematicPortal',
    palette: { primary: '#4aa7ff', secondary: '#735cff', accent: '#c9e7ff', background: '#000000', highlight: '#edf7ff', text: DVYDRM_WHITE },
    params: { intensity: 0.72, motion: 0.5, glow: 0.68, bassReactivity: 0 },
    renderSettings: { trailDecay: 0.035, fogDensity: 0.38, particleDensity: 0 },
    cinematicConfig: createCinematicWorldConfig('electricStorm', {}, {
      cameraRig: 'locked', seed: 47001, qualityTier: 'high',
      environment: { depth: 0.4, architecture: 0, fog: 0.42, debris: 0, stars: 0, atmosphere: 0.62 },
      material: { distortion: 0, refraction: 0, bloom: 0.68, chromaticAberration: 0.02, feedback: 0, glow: 0.72 },
      audioMapping: { enabled: false, smoothingMs: 80, routes: [] },
    }),
    scenes: makeScenes('es', 'cinematicPortal'),
    sectionMappings: makeMappings('es'),
  },

  // Cinematic Worlds: Afterhours
  {
    id: 'preset-afterhours',
    name: 'Afterhours',
    description: 'Minimal fullscreen bottom-up DJ laser fan with deterministic fixed emitters and atmospheric glow.',
    engine: 'cinematicPortal',
    palette: { primary: '#74f5ff', secondary: '#74f5ff', accent: '#ffffff', background: '#000000', highlight: '#ffffff', text: DVYDRM_WHITE },
    params: { intensity: 0.75, motion: 0, glow: 0.55, bassReactivity: 0 },
    renderSettings: { trailDecay: 0, fogDensity: 0.55, particleDensity: 0 },
    cinematicConfig: createCinematicWorldConfig('afterhours', {}, {
      cameraRig: 'locked', seed: 48001, qualityTier: 'high',
      environment: { depth: 0.2, architecture: 0, fog: 0, debris: 0, stars: 0, atmosphere: 0 },
      material: { distortion: 0, refraction: 0, bloom: 0, chromaticAberration: 0, feedback: 0, glow: 0 },
      audioMapping: { enabled: false, smoothingMs: 80, routes: [] },
    }),
    scenes: makeScenes('ah', 'cinematicPortal'),
    sectionMappings: makeMappings('ah'),
  },

  // Cinematic Worlds: Orbital Prism Array
  {
    id: 'preset-orbital-prism-array',
    name: 'Orbital Prism Array',
    description: 'Central faceted prism with three orbital rings, deterministic depth shards, and a lightweight star field.',
    engine: 'cinematicPortal',
    palette: { primary: '#21d8e8', secondary: '#ef4aa8', accent: '#d8ad55', background: '#01040b', highlight: '#e8fbff', text: DVYDRM_WHITE },
    params: { intensity: 0.82, motion: 0.52, glow: 0.84, bassReactivity: 0.58 },
    renderSettings: { trailDecay: 0.03, fogDensity: 0.24, particleDensity: 0.5 },
    cinematicConfig: createCinematicWorldConfig('orbitalPrismArray', {}, {
      cameraRig: 'orbit', seed: 49001, qualityTier: 'high',
      camera: {
        orbit: { radius: 4.25, elevation: 0.2, angularSpeed: 0.08, direction: 1, sectionAware: true, safeMargin: 0.16 },
      },
      environment: { depth: 0.86, architecture: 0.04, fog: 0.24, debris: 0.06, stars: 0.72, atmosphere: 0.52 },
      material: { distortion: 0.02, refraction: 0, bloom: 0.82, chromaticAberration: 0.025, feedback: 0, glow: 0.9 },
    }),
    scenes: makeScenes('opa', 'cinematicPortal'),
    sectionMappings: makeMappings('opa'),
  },

  // Cinematic Worlds: Reactive Constellation curated library
  ...REACTIVE_CONSTELLATION_CURATED_PRESETS,

  // Backward-compatible Reactive Constellation presets from Patches 2–8
  {
    id: 'preset-crystal-synapse',
    name: 'Crystal Synapse',
    description: 'A clustered cyan-violet neural field of mixed faceted crystals with bright connected hubs.',
    engine: 'cinematicPortal',
    palette: { primary: '#4ac7db', secondary: '#7857ff', accent: '#d8f7ff', background: '#01050d', highlight: '#61d6aa', text: DVYDRM_WHITE },
    params: { intensity: 0.72, motion: 0.56, glow: 0.78, bassReactivity: 0.68 },
    renderSettings: { trailDecay: 0.05, fogDensity: 0.24, particleDensity: 0.36 },
    cinematicConfig: createCinematicWorldConfig('reactiveConstellation', {
      visualDnaProfile: 'custom', nodeCount: 48, topologyStyle: 'cluster', polyhedronStyle: 'mixed', networkSpread: 1.28,
      depthSpread: 0.78, neighborCount: 4, nodeScale: 0.115, nodeScaleVariation: 0.54,
      faceOpacity: 0.82, facetContrast: 1.22, internalGlow: 0.82, rimIntensity: 1.12,
      wireframeAmount: 0.34, colorVariation: 0.78, nodeSpin: 0.42,
      backgroundCurtains: 0.34, curtainDensity: 11, depthFade: 0.58,
      beamWidth: 2.2, beamCoreBrightness: 2.8, beamGlow: 1.25, edgeOpacity: 0.8, trailSamples: 14, trailDecay: 0.8, trailSpacing: 0.03, beamFanAmount: 1.05,
      centralGravity: 0.18, cameraOrbit: 0.16, springStrength: 0.82, damping: 0.58, driftAmount: 0.28, turbulence: 0.2, orbitAmount: 0.22, elasticity: 0.68, topologyStability: 0.76, collapseAmount: 0.05, burstStrength: 0.58, reseedEveryBars: 0,
    }, {
      cameraRig: 'autoDirector', seed: 48001, qualityTier: 'high',
      environment: { depth: 0.78, architecture: 0.12, fog: 0.18, debris: 0.08, stars: 0.46, atmosphere: 0.5 },
      material: { distortion: 0.03, refraction: 0.04, bloom: 0.72, chromaticAberration: 0.025, feedback: 0, glow: 0.82 },
    }),
    scenes: makeScenes('rcs1', 'cinematicPortal'), sectionMappings: makeMappings('rcs1'),
  },
  {
    id: 'preset-helix-reliquary',
    name: 'Helix Reliquary',
    description: 'A slow emerald-gold crystal helix with irregular relic nodes suspended through deep space.',
    engine: 'cinematicPortal',
    palette: { primary: '#61d6aa', secondary: '#1b6f79', accent: '#d8b95a', background: '#020906', highlight: '#b7ffe4', text: DVYDRM_WHITE },
    params: { intensity: 0.62, motion: 0.38, glow: 0.66, bassReactivity: 0.58 },
    renderSettings: { trailDecay: 0.04, fogDensity: 0.34, particleDensity: 0.28 },
    cinematicConfig: createCinematicWorldConfig('reactiveConstellation', {
      visualDnaProfile: 'custom', nodeCount: 38, topologyStyle: 'chain', polyhedronStyle: 'irregularCrystal', networkSpread: 1.02,
      depthSpread: 1.05, neighborCount: 2, nodeScale: 0.14, nodeScaleVariation: 0.72,
      faceOpacity: 0.7, facetContrast: 1.42, internalGlow: 0.56, rimIntensity: 0.96,
      wireframeAmount: 0.16, colorVariation: 0.55, nodeSpin: -0.22,
      backgroundCurtains: 0.18, curtainDensity: 7, depthFade: 0.72,
      beamWidth: 1.8, beamCoreBrightness: 2.2, beamGlow: 0.9, edgeOpacity: 0.68, trailSamples: 10, trailDecay: 0.74, trailSpacing: 0.045, beamFanAmount: 0.85,
      centralGravity: 0.06, cameraOrbit: -0.12, springStrength: 0.56, damping: 0.72, driftAmount: 0.36, turbulence: 0.08, orbitAmount: -0.16, elasticity: 0.42, topologyStability: 0.84, collapseAmount: 0.02, burstStrength: 0.3, reseedEveryBars: 16,
    }, {
      cameraRig: 'orbit', seed: 48002, qualityTier: 'high',
      environment: { depth: 0.92, architecture: 0.08, fog: 0.3, debris: 0.02, stars: 0.34, atmosphere: 0.62 },
      material: { distortion: 0.02, refraction: 0.06, bloom: 0.58, chromaticAberration: 0.012, feedback: 0, glow: 0.68 },
    }),
    scenes: makeScenes('rcs2', 'cinematicPortal'), sectionMappings: makeMappings('rcs2'),
  },
  {
    id: 'preset-polyhedral-supernova',
    name: 'Polyhedral Supernova',
    description: 'A dense radial bloom of sharp icosahedra with hot crimson edges and aggressive orbital motion.',
    engine: 'cinematicPortal',
    palette: { primary: '#ff5c78', secondary: '#b84fc9', accent: '#ffd36a', background: '#090108', highlight: '#fff0c2', text: DVYDRM_WHITE },
    params: { intensity: 0.92, motion: 0.86, glow: 0.94, bassReactivity: 0.9 },
    renderSettings: { trailDecay: 0.08, fogDensity: 0.18, particleDensity: 0.5 },
    cinematicConfig: createCinematicWorldConfig('reactiveConstellation', {
      visualDnaProfile: 'custom', nodeCount: 72, topologyStyle: 'starburst', polyhedronStyle: 'icosahedron', networkSpread: 1.62,
      depthSpread: 1.18, neighborCount: 6, nodeScale: 0.09, nodeScaleVariation: 0.36,
      faceOpacity: 0.9, facetContrast: 1.72, internalGlow: 1.12, rimIntensity: 1.48,
      wireframeAmount: 0.62, colorVariation: 0.92, nodeSpin: 0.92,
      backgroundCurtains: 0.7, curtainDensity: 18, depthFade: 0.44,
      beamWidth: 3, beamCoreBrightness: 3.8, beamGlow: 1.6, edgeOpacity: 0.92, trailSamples: 18, trailDecay: 0.84, trailSpacing: 0.022, beamFanAmount: 1.35,
      centralGravity: 0.3, cameraOrbit: 0.54, springStrength: 1.08, damping: 0.42, driftAmount: 0.18, turbulence: 0.46, orbitAmount: 0.72, elasticity: 0.86, topologyStability: 0.54, collapseAmount: 0.14, burstStrength: 1.08, reseedEveryBars: 8,
    }, {
      cameraRig: 'autoDirector', seed: 48003, qualityTier: 'high',
      environment: { depth: 0.86, architecture: 0.04, fog: 0.14, debris: 0.1, stars: 0.72, atmosphere: 0.42 },
      material: { distortion: 0.06, refraction: 0.03, bloom: 0.92, chromaticAberration: 0.085, feedback: 0, glow: 1 },
    }),
    scenes: makeScenes('rcs3', 'cinematicPortal'), sectionMappings: makeMappings('rcs3'),
  },

  ...PIX_GRID_CATALOG_PRESETS,

]
// ── Default performance pads ──────────────────────────────────────────────────

/** A performance pad destination that opens a Sound Drawing XY preset. */
function xyScopePadDestination(presetId: string): ReactEngineDestination {
  return { schemaVersion: 1, engineId: 'xyScope', presetId }
}

export const DEFAULT_PERFORMANCE_PADS: ReactPerformancePad[] = [
  // Row 1 — Mixed live-performance presets
  { id: 'pad-1',  presetId: null, destination: xyScopePadDestination('osc1'), label: 'OSC 1', color: DVYDRM_GOLD,    keyBinding: '1', transitionTimeMs: 500 },
  { id: 'pad-2', presetId: null,                           label: 'Empty',    color: '#3a4650',      keyBinding: '2', transitionTimeMs: 400 },
  { id: 'pad-3',  presetId: null, destination: xyScopePadDestination('phase-portal'), label: 'PHASE PORTAL', color: DVYDRM_EMERALD, keyBinding: '3', transitionTimeMs: 600 },
  { id: 'pad-4', presetId: null,                           label: 'Empty',    color: '#3a4650',      keyBinding: '4', transitionTimeMs: 300 },
  { id: 'pad-17', presetId: null,                            label: 'Empty',    color: '#3a4650',      keyBinding: '5', transitionTimeMs: 600 },
  // Row 2 — Cinematic / open slots
  { id: 'pad-5',  presetId: 'preset-singularity-crown',       label: 'Crown',    color: DVYDRM_CYAN,    keyBinding: 'q', transitionTimeMs: 800 },
  { id: 'pad-6',  presetId: null,                            label: 'Empty',    color: '#3a4650',      keyBinding: 'w', transitionTimeMs: 400 },
  { id: 'pad-7',  presetId: null,                            label: 'Empty',    color: '#3a4650',      keyBinding: 'e', transitionTimeMs: 700 },
  { id: 'pad-8',  presetId: null,                            label: 'Empty',    color: '#3a4650',      keyBinding: 'r', transitionTimeMs: 200 },
  { id: 'pad-18', presetId: null,                            label: 'Empty',    color: '#3a4650',      keyBinding: 't', transitionTimeMs: 300 },
  // Row 3 — Sound Drawing XY
  { id: 'pad-9',  presetId: null, destination: xyScopePadDestination('conversation'), label: 'Converse', color: DVYDRM_CYAN,    keyBinding: 'a', transitionTimeMs: 300 },
  { id: 'pad-10', presetId: null, destination: xyScopePadDestination('clean-scope'), label: 'Clean Scope', color: DVYDRM_EMERALD, keyBinding: 's', transitionTimeMs: 400 },
  { id: 'pad-11', presetId: null, destination: xyScopePadDestination('storm'), label: 'Storm', color: DVYDRM_GOLD,    keyBinding: 'd', transitionTimeMs: 350 },
  { id: 'pad-12', presetId: null, destination: xyScopePadDestination('init'), label: 'INIT', color: DVYDRM_WHITE,   keyBinding: 'f', transitionTimeMs: 450 },
  { id: 'pad-19', presetId: null, destination: xyScopePadDestination('octa'), label: 'OCTA', color: DVYDRM_CRIMSON, keyBinding: 'g', transitionTimeMs: 250 },
  // Row 4 — Peak / enhanced visuals
  { id: 'pad-13', presetId: null,                            label: 'Empty',    color: '#3a4650',      keyBinding: 'z', transitionTimeMs: 200 },
  { id: 'pad-14', presetId: null, destination: xyScopePadDestination('textV2'), label: 'Text V2', color: '#b84fc9',      keyBinding: 'x', transitionTimeMs: 400 },
  { id: 'pad-15', presetId: null, destination: xyScopePadDestination('cubes'), label: 'CUBES', color: DVYDRM_GOLD,    keyBinding: 'c', transitionTimeMs: 250 },
  { id: 'pad-16', presetId: null, destination: xyScopePadDestination('solids'), label: 'SOLIDS', color: DVYDRM_CYAN,    keyBinding: 'v', transitionTimeMs: 400 },
  { id: 'pad-20', presetId: null,                           label: 'Empty',    color: '#3a4650',      keyBinding: 'b', transitionTimeMs: 300 },
]
