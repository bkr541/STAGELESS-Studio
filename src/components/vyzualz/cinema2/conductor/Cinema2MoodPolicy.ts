/**
 * The shared vocabulary for "the music chooses Pattern Change and the Trigger while Auto Performance is on". It has no imports, so the preset
 * compiler, the authoring helpers, the modules and the inspector can all depend on it without a cycle.
 *
 * A preset opts in by tagging its own parameters with `metadata.moodPolicy` (authoring does this for it, see
 * `withCinema2MoodDrives({ patternControls })`). A preset with patterns tags all three; a preset without patterns may tag `autoPerformance` alone:
 *
 *   'patternChange'    the Pattern Change toggle (boolean)
 *   'trigger'          the Trigger dropdown (enum; its options must include every rung of CINEMA2_MOOD_TRIGGER_LADDER)
 *   'autoPerformance'  the Auto Performance toggle that switches the choice on (boolean)
 *   'cameraView'       the Camera View dropdown (enum, the camera's `controls.rigMode`): the music chooses which authored view is on stage. Its
 *                      `metadata.autoCameraViews` lists, per feel, the views that suit it (see `cinema2CameraViewMetadata`).
 */

/** The trigger the music can choose, slowest to fastest. All are values of the canonical Cinema 2.0 Trigger list. */
export const CINEMA2_MOOD_TRIGGER_LADDER = Object.freeze(['bar8', 'bar4', 'bar', 'beat2', 'beat'] as const)
export type Cinema2MoodTrigger = typeof CINEMA2_MOOD_TRIGGER_LADDER[number]

export const CINEMA2_MOOD_POLICY_METADATA_KEY = 'moodPolicy'
export const CINEMA2_MOOD_POLICIES = Object.freeze(['patternChange', 'trigger', 'autoPerformance', 'cameraView'] as const)
export type Cinema2MoodPolicy = typeof CINEMA2_MOOD_POLICIES[number]

export function readCinema2MoodPolicy(metadata: unknown): Cinema2MoodPolicy | null {
  if (typeof metadata !== 'object' || metadata === null) return null
  const value = (metadata as Record<string, unknown>)[CINEMA2_MOOD_POLICY_METADATA_KEY]
  return (CINEMA2_MOOD_POLICIES as readonly unknown[]).includes(value) ? value as Cinema2MoodPolicy : null
}

/** The feels a Camera View can be authored for (the same four the shared mood reports). */
export const CINEMA2_CAMERA_VIEW_FEELS = Object.freeze(['calm', 'driving', 'tense', 'peak'] as const)
export type Cinema2CameraViewFeel = typeof CINEMA2_CAMERA_VIEW_FEELS[number]
export const CINEMA2_AUTO_CAMERA_VIEWS_METADATA_KEY = 'autoCameraViews'

/** The metadata that makes a Camera View dropdown choosable by Auto Performance: which views suit each feel. */
export function cinema2CameraViewMetadata(views: Readonly<Record<Cinema2CameraViewFeel, readonly string[]>>) {
  return Object.freeze({
    [CINEMA2_MOOD_POLICY_METADATA_KEY]: 'cameraView' as const,
    [CINEMA2_AUTO_CAMERA_VIEWS_METADATA_KEY]: Object.freeze(Object.fromEntries(CINEMA2_CAMERA_VIEW_FEELS.map(feel => [feel, Object.freeze([...views[feel]])]))),
  })
}

/** The per-feel views a tagged Camera View declares, keeping only strings (validation reports the rest). */
export function readCinema2AutoCameraViews(metadata: unknown): Readonly<Record<Cinema2CameraViewFeel, readonly string[]>> | null {
  if (typeof metadata !== 'object' || metadata === null) return null
  const raw = (metadata as Record<string, unknown>)[CINEMA2_AUTO_CAMERA_VIEWS_METADATA_KEY]
  if (typeof raw !== 'object' || raw === null) return null
  const out = {} as Record<Cinema2CameraViewFeel, readonly string[]>
  for (const feel of CINEMA2_CAMERA_VIEW_FEELS) {
    const list = (raw as Record<string, unknown>)[feel]
    out[feel] = Array.isArray(list) ? list.filter((value): value is string => typeof value === 'string') : []
  }
  return out
}

export interface Cinema2MoodPolicyDiagnostic {
  readonly code: string
  readonly message: string
  readonly path: string
}

interface PolicyParameter {
  readonly type?: unknown
  readonly metadata?: unknown
  readonly options?: unknown
}

/**
 * Checks a manifest's tagged parameters: each tag is known and sits on the right kind of control, the Trigger can hold every value the music
 * may choose, and a preset that tags Pattern Change or Trigger tags both, each exactly once, and also tags the Auto Performance toggle (the inspector
 * and the runtime need all three; a half-tagged preset would silently never show or use the choice). `autoPerformance` alone is valid.
 */
export function validateCinema2MoodPolicyParameters(parameters: readonly PolicyParameter[]): readonly Cinema2MoodPolicyDiagnostic[] {
  const diagnostics: Cinema2MoodPolicyDiagnostic[] = []
  const seen = new Map<Cinema2MoodPolicy, number[]>()
  for (const [index, parameter] of parameters.entries()) {
    const metadata = parameter.metadata
    if (typeof metadata !== 'object' || metadata === null || !(CINEMA2_MOOD_POLICY_METADATA_KEY in metadata)) continue
    const path = `$.parameters[${index}].metadata.${CINEMA2_MOOD_POLICY_METADATA_KEY}`
    const policy = readCinema2MoodPolicy(metadata)
    if (policy == null) {
      diagnostics.push({ code: 'CINEMA2_PRESET_MOOD_POLICY_UNKNOWN', message: `moodPolicy must be one of ${CINEMA2_MOOD_POLICIES.join(', ')}.`, path })
      continue
    }
    seen.set(policy, [...(seen.get(policy) ?? []), index])
    if ((policy === 'patternChange' || policy === 'autoPerformance') && parameter.type !== 'boolean') {
      diagnostics.push({ code: 'CINEMA2_PRESET_MOOD_POLICY_TYPE', message: `moodPolicy "${policy}" belongs on a boolean parameter.`, path })
    }
    if (policy === 'cameraView') {
      const values = new Set(Array.isArray(parameter.options) ? parameter.options.map(option => String((option as { value?: unknown })?.value)) : [])
      const views = readCinema2AutoCameraViews(metadata)
      const unknown = views ? CINEMA2_CAMERA_VIEW_FEELS.flatMap(feel => views[feel].filter(view => !values.has(view))) : []
      const empty = views ? CINEMA2_CAMERA_VIEW_FEELS.filter(feel => views[feel].length === 0) : []
      if (parameter.type !== 'enum' || !views || unknown.length > 0 || empty.length > 0) {
        diagnostics.push({
          code: 'CINEMA2_PRESET_MOOD_POLICY_CAMERA_VIEWS',
          message: `moodPolicy "cameraView" belongs on an enum with metadata.${CINEMA2_AUTO_CAMERA_VIEWS_METADATA_KEY} listing at least one of its options for each of ${CINEMA2_CAMERA_VIEW_FEELS.join(', ')}${unknown.length > 0 ? ` (not options: ${[...new Set(unknown)].join(', ')})` : ''}${empty.length > 0 ? ` (empty: ${empty.join(', ')})` : ''}.`,
          path,
        })
      }
    }
    if (policy === 'trigger') {
      const values = new Set(Array.isArray(parameter.options) ? parameter.options.map(option => String((option as { value?: unknown })?.value)) : [])
      const missing = CINEMA2_MOOD_TRIGGER_LADDER.filter(value => !values.has(value))
      if (parameter.type !== 'enum' || missing.length > 0) {
        diagnostics.push({
          code: 'CINEMA2_PRESET_MOOD_POLICY_TRIGGER_OPTIONS',
          message: `moodPolicy "trigger" belongs on an enum whose options include ${CINEMA2_MOOD_TRIGGER_LADDER.join(', ')}${missing.length > 0 ? ` (missing: ${missing.join(', ')})` : ''}.`,
          path,
        })
      }
    }
  }
  for (const [policy, indexes] of seen) {
    if (indexes.length > 1) diagnostics.push({ code: 'CINEMA2_PRESET_MOOD_POLICY_DUPLICATE', message: `moodPolicy "${policy}" may be used by one parameter only.`, path: `$.parameters[${indexes[1]}].metadata.${CINEMA2_MOOD_POLICY_METADATA_KEY}` })
  }
  // Pattern Change and Trigger belong together (the music's choice needs both) and need the Auto Performance toggle that switches it on. The
  // Auto Performance tag alone is valid: a preset with no patterns (Electric Storm, for example) still has Auto Performance.
  const needed: Cinema2MoodPolicy[] = []
  if (seen.has('patternChange') || seen.has('trigger')) needed.push('patternChange', 'trigger', 'autoPerformance')
  if (seen.has('cameraView') && !seen.has('autoPerformance')) needed.push('autoPerformance')
  for (const policy of needed) {
    if (!seen.has(policy)) {
      diagnostics.push({ code: 'CINEMA2_PRESET_MOOD_POLICY_INCOMPLETE', message: `moodPolicy "patternChange" and "trigger" (and "cameraView") need the "autoPerformance" toggle tagged with them; "${policy}" is missing.`, path: '$.parameters' })
    }
  }
  return diagnostics
}
