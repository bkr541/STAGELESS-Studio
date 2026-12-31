import type { Cinema2JsonValue } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2CompiledParameterPlan } from './Cinema2ParameterSchema'

/** A numeric parameter tagged with another parameter's id takes its value from that one instead of from the user. */
export const CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY = 'followsParameter'

export interface Cinema2FollowerParameter {
  readonly id: string
  readonly leaderId: string
  readonly base: number
  readonly leaderBase: number
  readonly min: number
  readonly max: number
}

export function resolveCinema2FollowerParameters(plan: Readonly<Cinema2CompiledParameterPlan>): readonly Cinema2FollowerParameter[] {
  return plan.definitions.flatMap(definition => {
    const leaderId = definition.metadata?.[CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY]
    if (typeof leaderId !== 'string') return []
    const base = plan.authoredDefaults[definition.id]
    const leaderBase = plan.authoredDefaults[leaderId as keyof typeof plan.authoredDefaults]
    if (typeof base !== 'number' || typeof leaderBase !== 'number' || leaderBase === 0) return []
    return [{ id: definition.id, leaderId, base, leaderBase, min: definition.min ?? 0, max: definition.max ?? Number.MAX_VALUE }]
  })
}

/** Writes each follower in proportion to its leader, so both sit at their authored defaults together. */
export function applyCinema2FollowerValues(values: Record<string, Cinema2JsonValue>, followers: readonly Cinema2FollowerParameter[]): void {
  for (const follower of followers) {
    const leader = values[follower.leaderId]
    const ratio = typeof leader === 'number' ? leader / follower.leaderBase : 1
    values[follower.id] = Math.min(follower.max, Math.max(follower.min, follower.base * ratio))
  }
}
