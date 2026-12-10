import {
  cinema2Ref,
  cinema2StableId,
  type Cinema2CapabilityId,
  type Cinema2ChoreographyActionId,
  type Cinema2ChoreographyContinuousSourcePath,
  type Cinema2ChoreographyManifest,
  type Cinema2ChoreographyRuleId,
  type Cinema2ChoreographyRuleManifest,
  type Cinema2ChoreographySignal,
  type Cinema2ModuleId,
  type Cinema2ParameterId,
} from '../contracts/Cinema2NativePresetManifest'
import { FINAL_BOSS_CHANNELS, type FinalBossChannel, type FinalBossIntentKind } from '../modules/finalBoss/FinalBossAudio'

/**
 * FINAL BOSS music routes (Phase 3), declared once. Every route reads the shared Audio -> Director -> Choreography authority; this scene has no
 * analyzer, beat detector or clock of its own.
 *
 * - Continuous values (bands, features, the director) are written into hidden module channels with `replace`; the module only styles with them.
 * - Discrete events (kick, snare, transient, beat, downbeat, bar, phrase, section change, drop) all reach the module through ONE hidden trigger
 *   parameter bound to the `queueCombatIntent` action. The module never inspects `frame.audio.rhythm.kick` to spawn an attack, so an event
 *   cannot be counted twice.
 */
export const FINAL_BOSS_CONTINUOUS_ROUTES: readonly (readonly [FinalBossChannel, Cinema2ChoreographyContinuousSourcePath, Cinema2CapabilityId])[] = Object.freeze([
  ['bass', 'audio.bands.bass', 'audio.bands'],
  ['mid', 'audio.bands.mid', 'audio.bands'],
  ['high', 'audio.bands.high', 'audio.bands'],
  ['energy', 'audio.features.overallEnergy', 'audio.features'],
  ['flux', 'audio.features.spectralFlux', 'audio.features'],
  ['build', 'audio.features.buildProgress', 'music.build'],
  ['directorIntensity', 'director.intensity', 'visual-director.significance'],
  ['directorBuild', 'director.build', 'visual-director.significance'],
  ['directorImpact', 'director.impact', 'visual-director.significance'],
] as const)

export const FINAL_BOSS_EVENT_ROUTES: readonly (readonly [FinalBossIntentKind, Cinema2ChoreographySignal, Cinema2CapabilityId])[] = Object.freeze([
  ['kick', 'kick', 'music.rhythm-events'],
  ['snare', 'snare', 'music.rhythm-events'],
  ['transient', 'transient', 'music.rhythm-events'],
  ['beat', 'beat', 'music.beat'],
  ['downbeat', 'downbeat', 'music.downbeat'],
  ['bar', 'bar', 'music.bar'],
  ['phrase', 'phrase', 'music.phrase'],
  ['section', 'section-change', 'music.section'],
  ['drop', 'drop', 'music.drop'],
] as const)

/** Every capability the routes read. All are optional: with no source the scene compiles and renders neutral. */
export const FINAL_BOSS_MUSIC_CAPABILITIES: readonly Cinema2CapabilityId[] = Object.freeze([
  ...new Set<Cinema2CapabilityId>([...FINAL_BOSS_CONTINUOUS_ROUTES.map(route => route[2]), ...FINAL_BOSS_EVENT_ROUTES.map(route => route[2])]),
])

/** Rhythm accents that tick through silence on the beat grid are gated by the shared silence reading; the others are single hits. */
const SILENCE_GATED: ReadonlySet<FinalBossIntentKind> = new Set(['kick', 'snare', 'transient', 'beat', 'downbeat', 'bar', 'phrase'])

const kebab = (name: string) => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
const ruleId = (id: string) => cinema2StableId<Cinema2ChoreographyRuleId>(id)
const actionId = (id: string) => cinema2StableId<Cinema2ChoreographyActionId>(id)

export function buildFinalBossChoreography(moduleId: Cinema2ModuleId, intentParameterId: Cinema2ParameterId): Cinema2ChoreographyManifest {
  const continuous = FINAL_BOSS_CONTINUOUS_ROUTES.map(([channel, path, capability], index): Cinema2ChoreographyRuleManifest => ({
    id: ruleId(`final-boss-signal-${kebab(channel)}`),
    priority: 10 + index,
    source: { signal: 'continuous', path, capability, smoothingMs: 85, clamp: [0, 1] },
    actions: [{ id: actionId(`final-boss-signal-map-${kebab(channel)}`), target: { kind: 'module', ref: cinema2Ref(moduleId), property: channel }, operation: 'replace', value: 1 }],
  }))
  const events = FINAL_BOSS_EVENT_ROUTES.map(([kind, signal, capability], index): Cinema2ChoreographyRuleManifest => ({
    id: ruleId(`final-boss-event-${kind}`),
    priority: 30 + index,
    source: { signal, capability },
    // `once-per-event` is the contract that one published event is one intent; `not-silent` keeps the grid and rhythm accents out of a stop.
    conditions: [{ kind: 'once-per-event' }, ...(SILENCE_GATED.has(kind) ? [{ kind: 'not-silent' as const }] : [])],
    actions: [{ id: actionId(`final-boss-intent-${kind}`), target: { kind: 'parameter', ref: cinema2Ref(intentParameterId) }, operation: 'spawn', value: { kind } }],
  }))
  return { rules: [...continuous, ...events] }
}

export const FINAL_BOSS_CHANNEL_DEFAULTS: Readonly<Record<FinalBossChannel, number>> = Object.freeze(Object.fromEntries(FINAL_BOSS_CHANNELS.map(name => [name, 0])) as Record<FinalBossChannel, number>)
