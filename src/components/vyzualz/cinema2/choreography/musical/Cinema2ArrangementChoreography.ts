import { isCinema2AutoPerformanceToggle } from '../../parameters/Cinema2AutoPerformanceDefault'
import type { Cinema2ParameterState } from '../../parameters/Cinema2ParameterState'
import type { Cinema2TargetContributionSubmission, Cinema2TargetHandle } from '../../parameters/Cinema2TargetRuntime'
import type { Cinema2CompiledPresetPlan } from '../../presets/Cinema2PresetCompiler'
import { computeCinema2AutoCoverage } from '../../presets/Cinema2AutoCoverage'
import { CINEMA2_AUTO_COVERAGE_EXEMPT } from '../../presets/Cinema2AutoCoverageExemptions'
import type { Cinema2ModuleFrameReadContext } from '../../modules/Cinema2ModuleContracts'
import type { Cinema2ParameterId } from '../../contracts/Cinema2NativePresetManifest'
import { getMusicalPerformance, publishMusicalPerformance, resolveMusicalPerformance } from './integration'
import type { MusicalChoreographyAuthoring, MusicalGestureBinding } from './types'

interface ArrangementBindings {
  authoring: MusicalChoreographyAuthoring | null
  targets: readonly Readonly<Cinema2TargetHandle>[]
  pattern: Readonly<Cinema2TargetHandle> | null
}

const plans = new WeakMap<Cinema2CompiledPresetPlan, ArrangementBindings>()
const ROLES = ['primary', 'secondary', 'accent', 'atmosphere'] as const
const ROLE_PATTERNS = {
  intro: /idle|calm|core|slow|rest|sparse/i,
  groove: /wave|relay|flow|sweep|orbit|pulse/i,
  build: /build|compress|surge|rise|tension/i,
  chorus: /wave|expand|radial|array|bloom/i,
  drop: /drop|burst|impact|overload|expand|storm|fracture/i,
  contrast: /calm|slow|iris|sparse|drift/i,
  outro: /idle|calm|core|slow|rest|sparse/i,
  rest: /blackout|rest|idle|calm|sparse/i,
} as const

function roleFor(target: Readonly<Cinema2TargetHandle>, label: string): typeof ROLES[number] {
  if (/fog|haze|mist|atmosphere|ambient|background/i.test(label)) return 'atmosphere'
  if (target.kind === 'effect' || /flash|spark|accent|glitch|distort|impact/i.test(label)) return 'accent'
  if (target.kind === 'camera' || /speed|rate|motion|rotation|spin|drift|flow|travel|spread|size/i.test(label)) return 'secondary'
  return 'primary'
}

/** Derive roles from existing, continuously animatable Auto Performance targets, never arbitrary geometry or persisted parameters. */
export function getCinema2ArrangementBindings(plan: Readonly<Cinema2CompiledPresetPlan>): ArrangementBindings {
  const cached = plans.get(plan)
  if (cached) return cached
  if (plan.manifest.musicalChoreography) {
    const authored = { authoring: plan.manifest.musicalChoreography, targets: [], pattern: null }
    plans.set(plan, authored)
    return authored
  }
  const auto = plan.parameters.definitions.find(isCinema2AutoPerformanceToggle)
  if (!auto) {
    const unavailable = { authoring: null, targets: [], pattern: null }
    plans.set(plan, unavailable)
    return unavailable
  }
  const slug = String(plan.presetId).replace('drmvyz.cinema2.', '')
  const coverage = computeCinema2AutoCoverage(plan.manifest, { exempt: CINEMA2_AUTO_COVERAGE_EXEMPT[slug] })
  const covered = new Set(coverage.covered)
  const skipped = new Set(coverage.skipped.map(value => value.parameter))
  const definitions = new Map(plan.parameters.definitions.map(value => [String(value.id), value]))
  const continuousActions = new Set((plan.manifest.choreography?.rules ?? [])
    .filter(rule => rule.source.signal === 'continuous' && String(rule.enabledParameter?.$ref) === String(auto.id))
    .flatMap(rule => rule.actions.map(action => String(action.id))))
  const driven = new Set(plan.targets.choreographyTargets.filter(value => continuousActions.has(String(value.actionId))).map(value => value.target.id))
  const targets = plan.targets.targets.filter(target => {
    if (target.kind === 'parameter' || target.channel !== 'value' || target.valueType !== 'number' || !target.operations.includes('multiply')) return false
    if (target.parameterId && skipped.has(target.parameterId)) return false
    return driven.has(target.id) || (target.parameterId != null && covered.has(target.parameterId))
  })
  // A minimal imported preset with Auto Performance can still animate its existing layers.
  if (!targets.length) targets.push(...plan.targets.targets.filter(target => target.kind === 'layer' && target.property === 'opacity'))
  const groups = new Map<typeof ROLES[number], string[]>(ROLES.map(role => [role, []]))
  for (const target of targets) {
    const label = `${definitions.get(String(target.parameterId))?.label ?? ''} ${target.ownerId} ${target.property}`
    groups.get(roleFor(target, label))!.push(target.id)
  }
  if (!groups.get('primary')!.length) {
    const donor = ['secondary', 'accent', 'atmosphere'].find(role => groups.get(role as typeof ROLES[number])!.length)
    if (donor) groups.get('primary')!.push(groups.get(donor as typeof ROLES[number])!.shift()!)
  }
  const bindings: MusicalGestureBinding[] = ROLES.flatMap(role => {
    const targetIds = groups.get(role)!
    return targetIds.length ? [{
      id: `shared-${role}`, role, targetIds, targetKind: 'target' as const,
      lanes: role === 'accent' ? ['percussion' as const] : role === 'atmosphere' ? [] : ['low' as const, 'tonal' as const, 'percussion' as const],
      supportedSequences: ['forward' as const, 'reverse' as const, 'alternating' as const, 'opposing' as const, 'center_out' as const],
      intensityMin: .15, intensityMax: .85, attackSec: .025, releaseSec: role === 'accent' ? .18 : .35,
      blend: 'max' as const, priority: 40, allowRestSuppression: role !== 'atmosphere',
    }] : []
  })
  const primary = groups.get('primary')!
  if (primary.length) bindings.push({ id: 'shared-impact', role: 'impact', targetKind: 'target', targetIds: primary,
    lanes: [], supportedSequences: ['all'], intensityMin: .2, intensityMax: .9, attackSec: .025, releaseSec: .3,
    blend: 'max', priority: 80, allowRestSuppression: true })
  const pattern = plan.targets.targets.find(target => target.kind === 'module' && target.parameterId != null
    && definitions.get(target.parameterId)?.type === 'enum' && /^pattern$/i.test(definitions.get(target.parameterId)?.label ?? '')) ?? null
  const options = pattern?.parameterId ? definitions.get(pattern.parameterId)?.options?.map(value => String(value.value)) ?? [] : []
  const preferredParentPatternsByRole: MusicalChoreographyAuthoring['preferredParentPatternsByRole'] = {}
  for (const [role, expression] of Object.entries(ROLE_PATTERNS)) {
    const matches = options.filter(option => expression.test(option))
    if (options.length) preferredParentPatternsByRole[role as keyof typeof ROLE_PATTERNS] = matches.length ? matches : options
  }
  const camera = plan.manifest.cameras?.find(value => value.id === plan.manifest.defaults?.camera?.$ref) ?? plan.manifest.cameras?.[0]
  const authoring: MusicalChoreographyAuthoring | null = bindings.length ? {
    version: 1, autoPerformanceParameterId: auto.id, bindings, defaultPatternHoldBars: 4, beatsPerBar: 4,
    preferredParentPatternsByRole, safeFallback: 'existing-runtime',
    // Hold the authored camera on rests; numeric camera drives retain the preset's own movement and safety policy.
    ...(camera ? { camera: { id: camera.id, maxDolly: 0, maxOrbitDegrees: 0 } } : {}),
  } : null
  const result = { authoring, targets, pattern }
  plans.set(plan, result)
  return result
}

/** Shared score interpretation inside the existing atomic choreography writer. No independent clock or persistent writes. */
export class Cinema2ArrangementChoreography {
  private readonly bindings: ArrangementBindings
  private readonly edits = new Map<string, { revision: number; suppressedChapter: string | null }>()
  private lastRevision: string | null = null
  private readonly gainParameters

  constructor(private readonly plan: Readonly<Cinema2CompiledPresetPlan>, private readonly parameters: Cinema2ParameterState) {
    this.bindings = getCinema2ArrangementBindings(plan)
    for (const target of [...this.bindings.targets, ...(this.bindings.pattern ? [this.bindings.pattern] : [])]) {
      this.edits.set(target.id, { revision: target.parameterId ? parameters.getEditRevision(target.parameterId) : 0, suppressedChapter: null })
    }
    this.gainParameters = plan.parameters.definitions.filter(value => value.type === 'float' && /^(music )?reactivity$/i.test(value.label ?? ''))
  }

  update(frame: Readonly<Cinema2ModuleFrameReadContext>): readonly Cinema2TargetContributionSubmission[] {
    const { authoring, targets, pattern } = this.bindings
    const auto = authoring && this.parameters.getValue(authoring.autoPerformanceParameterId as Cinema2ParameterId) === true
    const syncId = this.plan.manifest.choreography?.tempoSyncParameter?.$ref
      ?? this.plan.parameters.definitions.find(value => value.type === 'boolean' && /^bpm sync$/i.test(value.label ?? ''))?.id
    const musical = resolveMusicalPerformance(frame, authoring, this.plan.presetId, !!auto,
      frame.transport?.bpmSync !== false && (!syncId || this.parameters.getValue(syncId) !== false))
    if (!musical) { this.reset(); return [] }
    publishMusicalPerformance(musical)
    const performance = musical.performance
    if (this.lastRevision !== performance.revision) {
      for (const edit of this.edits.values()) edit.suppressedChapter = null
      this.lastRevision = performance.revision
    }
    const gain = this.gainParameters.reduce((value, parameter) => {
      const current = this.parameters.getValue(parameter.id)
      return Math.min(value, typeof current === 'number' ? Math.max(0, Math.min(1, current / Math.max(.001, parameter.max ?? 1))) : 1)
    }, 1)
    const submissions: Cinema2TargetContributionSubmission[] = []
    for (const target of targets) {
      if (this.manuallySuppressed(target, performance.chapterId)) continue
      const binding = authoring!.bindings.find(value => value.targetKind === 'target' && value.role !== 'impact' && value.targetIds.includes(target.id))
      if (!binding) continue
      const level = performance.targetLevels[target.id] ?? 0
      const factor = performance.rest && binding.allowRestSuppression ? .12
        : binding.role === 'atmosphere' ? .9 + .1 * performance.development
        : .85 + .2 * performance.development + .45 * level
      submissions.push({ targetId: target.id, contribution: { contributorId: `choreography:arrangement:${binding.id}`, operation: 'multiply', value: 1 + (factor - 1) * gain, priority: 60 } })
    }
    if (gain > 0 && pattern && performance.pattern && !this.manuallySuppressed(pattern, performance.chapterId)) {
      submissions.push({ targetId: pattern.id, contribution: { contributorId: 'choreography:arrangement:pattern', operation: 'replace', value: performance.pattern, priority: 60 } })
    }
    return submissions
  }

  reset(): void {
    if (getMusicalPerformance()?.score.presetId === this.plan.presetId) publishMusicalPerformance(null)
    this.lastRevision = null
    for (const target of [...this.bindings.targets, ...(this.bindings.pattern ? [this.bindings.pattern] : [])]) {
      const edit = this.edits.get(target.id)!
      edit.revision = target.parameterId ? this.parameters.getEditRevision(target.parameterId) : 0
      edit.suppressedChapter = null
    }
  }

  private manuallySuppressed(target: Readonly<Cinema2TargetHandle>, chapter: string): boolean {
    const edit = this.edits.get(target.id)!
    const revision = target.parameterId ? this.parameters.getEditRevision(target.parameterId) : 0
    if (revision !== edit.revision) { edit.revision = revision; edit.suppressedChapter = chapter }
    return edit.suppressedChapter === chapter
  }
}
