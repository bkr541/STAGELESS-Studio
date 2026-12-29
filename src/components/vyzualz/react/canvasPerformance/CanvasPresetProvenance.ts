import {
  DEFAULT_CANVAS_PRESET_SETTINGS,
  type CanvasPresetDefinition,
  type CanvasPresetSettings,
} from '../ReactTypes'
import { resolveEnginePresetProvenance } from '../ReactPresetProvenance'
import { getBpmSyncAutoEnable } from '../../../../lib/bpmSyncDefault'
import { withCanvasBpmSyncOff } from '../../../../stores/bpmSyncDefaultReact'

const CANONICAL_CANVAS_PRESET_FIELDS: ReadonlyArray<keyof CanvasPresetSettings> = [
  'sourceMixMode', 'drySourceMix', 'intensity', 'bassReactivity', 'beatPulse', 'glow', 'trailAmount',
  'rgbSplit', 'glitchAmount', 'stutterRate', 'lumaThreshold', 'motionAmount',
  'turbulence', 'particleDensity', 'particleSize', 'particleColorMode', 'particleQuality',
  'laserImageEffect', 'laserColorEffect', 'laserSpeed', 'laserWarpAmount', 'laserPerspective',
  'laserColorAmount', 'laserBloom', 'laserBpmSync', 'laserize',
  'fractureIntensity', 'fractureMode', 'fractureAnchorMode', 'fractureFocusProtection',
  'fractureFocusX', 'fractureFocusY', 'fractureComposition', 'fracturePlacementMode',
  'fractureTopologyInterval', 'fractureLayoutInterval', 'fractureVariationSeed', 'fractureQuality',
  'fractureMotionAmount', 'fractureTransitionMode', 'fractureTransitionSpeed', 'fractureBpmSync', 'fractureStaggerAmount',
  'fractureZoomAmount', 'fractureFreezeLayout', 'fractureReturnToAnchor', 'fractureTopologyRevision',
  'fractureLayoutRevision', 'fractureEffectsIntensity', 'fractureGlowAmount', 'fractureOutlineAmount',
  'fractureOutlineThickness', 'fractureRgbSplitAmount', 'fractureLumaMode', 'fractureLumaThreshold',
  'fractureSliceDisplacementAmount', 'fracturePixelationAmount', 'fractureScanlineAmount',
  'fractureNoiseAmount', 'fractureGlitchAmount',
  'fractureTextureAmount', 'fractureTrailsAmount', 'fractureDepthAmount', 'fractureDuplicationAmount',
  'fractureColorTreatmentAmount', 'fractureEffectRoleWeights', 'fractureColorSourceMode',
  'fractureManualPrimaryColor', 'fractureManualSupportingColor', 'fractureAudioResponse',
  'fractureBassMotion', 'fractureTransientGlitch', 'fractureStructuralResponse',
  'cutbank',
  'shiftgrid',
  'mutagen',
  'dataBleed',
  'phaseDrag',
  'cellular',
  'terminal',
  'fluidity',
  'morph',
  'contour',
  'inlay',
  'strata',
  'erode',
  'rift',
  'membrane',
  'inflate',
  'singularity',
  'divinity',
  'vhs',
  'infiniForm',
]

function canonicalValues(value: Partial<CanvasPresetSettings>): Record<string, unknown> {
  const merged = { ...DEFAULT_CANVAS_PRESET_SETTINGS, ...value }
  return Object.fromEntries(CANONICAL_CANVAS_PRESET_FIELDS.map(key => [key, merged[key]]))
}

export function resolveCanvasPresetProvenance(
  preset: CanvasPresetDefinition,
  actual: CanvasPresetSettings,
) {
  return resolveEnginePresetProvenance({
    presetId: preset.id,
    presetName: preset.name,
    // With "Auto-enable BPM Sync" off a scene starts unsynced, which is not the user modifying it.
    expectedValues: getBpmSyncAutoEnable() ? canonicalValues(preset.settings) : withCanvasBpmSyncOff(canonicalValues(preset.settings)),
    actualValues: canonicalValues(actual),
  })
}
