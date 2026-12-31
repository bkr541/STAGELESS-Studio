import type { Cinema2MoodFrame } from '../conductor/Cinema2MoodConductor'
import type { Cinema2CompiledParameterDefinition, Cinema2CompiledParameterPlan } from './Cinema2ParameterSchema'
import { CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY } from './Cinema2FollowerParameters'

/** Marks a scene's Camera Impact toggle. */
export const CINEMA2_CAMERA_IMPACT_METADATA_KEY = 'cameraImpact'

export const isCinema2CameraImpactToggle = (definition: Readonly<Pick<Cinema2CompiledParameterDefinition, 'type' | 'metadata'>>): boolean =>
  definition.type === 'boolean' && definition.metadata?.[CINEMA2_CAMERA_IMPACT_METADATA_KEY] === true

/** The Camera Impact toggles of a scene, and the hidden strength values that follow them. */
export function resolveCinema2CameraImpactIds(plan: Readonly<Cinema2CompiledParameterPlan>): Readonly<{ toggles: ReadonlySet<string>; strengths: ReadonlySet<string> }> {
  const toggles = new Set<string>(plan.definitions.filter(isCinema2CameraImpactToggle).map(definition => definition.id))
  const strengths = new Set<string>(plan.definitions
    .filter(definition => toggles.has(String(definition.metadata?.[CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY])))
    .map(definition => definition.id))
  return { toggles, strengths }
}

const MIN_SCALE = 0.25
const MAX_SCALE = 1.5

/**
 * How hard Camera Impact hits, as a multiple of the scene's authored strength. With Auto Performance off it is the authored strength. With it on the
 * music decides: soft in a calm passage, about the authored strength while driving, and up to half as much again when a drop lands.
 */
export function cinema2CameraImpactScale(autoPerformance: boolean, mood: Readonly<Cinema2MoodFrame> | null | undefined): number {
  if (!autoPerformance || !mood) return 1
  const scale = 0.55 + 0.7 * mood.activity + 0.35 * mood.shock + 0.2 * mood.peak - 0.25 * mood.calm
  return Number.isFinite(scale) ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale)) : 1
}
