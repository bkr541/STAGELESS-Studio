import type { Cinema2JsonValue } from '../contracts/Cinema2NativePresetManifest'
import type { Cinema2CompiledParameterPlan } from './Cinema2ParameterSchema'

/** A numeric parameter tagged with another parameter's id takes its value from that one instead of from the user. The leader is a number or a toggle. */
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
    const authored = plan.authoredDefaults[leaderId as keyof typeof plan.authoredDefaults]
    // A toggle leader counts as 1 when on, so the follower carries its authored value then.
    const leaderBase = typeof authored === 'boolean' ? 1 : authored
    if (typeof base !== 'number' || typeof leaderBase !== 'number' || leaderBase === 0) return []
    return [{ id: definition.id, leaderId, base, leaderBase, min: definition.min ?? 0, max: definition.max ?? Number.MAX_VALUE }]
  })
}

/** Writes each follower in proportion to its leader, so both sit at their authored defaults together. A toggle that is off gives zero. */
export function applyCinema2FollowerValues(values: Record<string, Cinema2JsonValue>, followers: readonly Cinema2FollowerParameter[]): void {
  for (const follower of followers) {
    const leader = values[follower.leaderId]
    const ratio = typeof leader === 'number' ? leader / follower.leaderBase : leader === false ? 0 : 1
    values[follower.id] = Math.min(follower.max, Math.max(follower.min, follower.base * ratio))
  }
}
