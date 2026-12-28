import { noticeCause } from '../shared/noticeCause'
import type { MediaNotice } from './mediaNotices'

/**
 * The wording of every 3D model problem card. Layout Lab renders from these too. A recorded message that is rewritten is
 * kept under Show Details (`reported`); one STAGELESS wrote in plain words is shown as it is.
 */

/** Recorded messages that mean something only to a developer. First match wins. */
const TRANSLATIONS: { match: RegExp; say: (found: RegExpExecArray) => string }[] = [
  { match: /^Foreign model|ownership mismatch|unavailable or not owned/i, say: () => 'This model belongs to another account.' },
  { match: /multiple \(or no\) rows|cannot coerce the result/i, say: () => 'This model was deleted or is not available to your account.' },
  { match: /^Model save needs reconciliation/, say: () => 'The last save did not finish. Press Retry Save.' },
  { match: /URL signing returned no URL/, say: () => 'The model file could not be opened from storage. Try again.' },
  { match: /not configured for model storage/, say: () => 'Cloud storage is not set up, so models cannot be saved.' },
  { match: /^SVG contains unsafe resources|^SVG event handlers/, say: () => 'This SVG includes scripts or links to other files. Export it as a plain shape and upload it again.' },
  { match: /^Unsupported SVG element: (.+)\.$/, say: found => `This SVG uses ${found[1]}, which cannot become 3D. Convert it to plain paths.` },
  { match: /^Contour validation exceeded|^Model tracing exceeded/, say: () => 'This image is too detailed to turn into a model. Use a simpler or smaller image.' },
  { match: /decoded model exceeds the runtime geometry budget/, say: () => 'This model has too many triangles or points. Simplify it and upload it again.' },
]

/** How STAGELESS's own model sentences begin. Internal ones (identity, reference, worker) are left out on purpose. */
const OWN_MODEL_SENTENCE = new RegExp('^(' + [
  'This (model|GLB|file|image|SVG|built-in model|draft|material|track|surface)\\b',
  'The (selected|private|model|GLB|saved|source|editable|original|decoded|3D viewport|account|local material|embedded|wordmark|edited) ',
  'Saved (model|GLB) ',
  'Model (is|has|exceeds|contains|bounds|deletion|resources|preparation|geometry|save cancelled|operation cancelled)\\b',
  '(A|An) (material|image|embedded) ',
  'Only ', 'Line and ', 'External ', 'FBX ', 'OBJ ', 'STL ', 'PLY ', 'SVG ', 'Unsupported ', 'Unsafe ', 'Missing ', 'Duplicate ', 'Required material ',
  'Unlit ', 'Bevel ', 'Choose ', 'Select ', 'Review ', 'Restore ', 'Prepare ', 'Finish ', 'Keep at least ', 'Live Use ', 'Local material ',
  'Could not ', 'Rigged ', 'No generated model', 'Geometry relief ',
].join('|') + ')')

/** A recorded model message as a plain sentence. Empty when nothing was recorded. */
export function modelCause(reason: string | null | undefined): string {
  const text = reason?.trim()
  if (!text) return ''
  for (const { match, say } of TRANSLATIONS) {
    const found = match.exec(text)
    if (found) return say(found)
  }
  return OWN_MODEL_SENTENCE.test(text) ? text : noticeCause(text)
}

/** Keeps the recorded message for Show Details only when the card says something else. */
const reportedIfRewritten = (reason: string | null | undefined) => reason && modelCause(reason) !== reason.trim() ? reason : null

const sentences = (...parts: string[]) => parts.filter(Boolean).join(' ')

const notice = (tone: MediaNotice['tone'], title: string, message: string, reason?: string | null): MediaNotice =>
  ({ tone, title, message, reported: reportedIfRewritten(reason) })

// ── Choosing a saved model for a scene ───────────────────────────────────────

export type ModelLookup = 'models' | 'versions' | 'selected' | 'choose'
const LOOKUP_TITLES: Record<ModelLookup, string> = {
  models: 'Saved models could not be loaded',
  versions: 'Model versions could not be loaded',
  selected: 'The selected model could not be loaded',
  choose: 'The model was not selected',
}
export const modelLookupNotice = (what: ModelLookup, reason: string): MediaNotice =>
  notice('warning', LOOKUP_TITLES[what], sentences(modelCause(reason), 'Press Retry models.'), reason)

// ── Model library ────────────────────────────────────────────────────────────

export type ModelLibraryStep = 'load' | 'more' | 'favorite'
export const modelLibraryNotice = (step: ModelLibraryStep, reason: string): MediaNotice => step === 'favorite'
  ? notice('error', 'The favorite was not changed', sentences(modelCause(reason), 'Try again.'), reason)
  : notice('error', step === 'more' ? 'More models could not be loaded' : 'Your models could not be loaded', sentences(modelCause(reason), 'Press Retry models.'), reason)

// ── 3D viewports ─────────────────────────────────────────────────────────────

export const viewportNotice = (reason: string): MediaNotice => {
  const card = (title: string, message: string): MediaNotice => ({ tone: 'error', title, message, reported: reason })
  if (/context was lost/i.test(reason)) return card('The 3D preview stopped', 'It returns by itself. If it does not, press Retry viewport. Your model is unchanged.')
  if (/could not recover/i.test(reason)) return card('The 3D preview stopped', 'Press Retry viewport. If it still does not return, restart STAGELESS. Your model is unchanged.')
  const surface = /^(.+) could not be loaded\.$/.exec(reason)
  if (surface) return card(`“${surface[1]}” could not be loaded`, 'Press Retry viewport. If it still fails, restart STAGELESS.')
  return card('The 3D preview could not start', 'Turn on hardware acceleration in your computer or browser settings, then press Retry viewport. Your model is unchanged.')
}

// ── Editing a model ──────────────────────────────────────────────────────────

export const modelNotLoadedNotice = (name: string, reason: string): MediaNotice =>
  notice('error', 'The model could not be loaded', sentences(`${name} could not be opened for editing.`, modelCause(reason)), reason)

export const surfaceNotAppliedNotice = (name: string, reason: string): MediaNotice =>
  notice('error', 'The texture or material was not applied', sentences(`${name} keeps its previous look.`, modelCause(reason)), reason)

export const modelTagsNotice = (name: string, reason: string, loadFailed: boolean): MediaNotice => loadFailed
  ? notice('error', 'Tags and collections could not be loaded', sentences(`The tags and collections for ${name} are not shown.`, modelCause(reason), 'Press Retry.'), reason)
  : notice('error', 'Tags and collections were not saved', sentences(`Your changes for ${name} are still here.`, modelCause(reason), 'Save again.'), reason)

export const cutoutPreviewStaleNotice = (name: string): MediaNotice => ({
  tone: 'warning', title: 'The preview is out of date', message: `The newest cut-out of ${name} could not be drawn. Change a setting to redraw it.`,
})

export const cleanupRefusedNotice = (message: string): MediaNotice => notice('warning', 'Nothing was removed', modelCause(message), message)

/** The editor's one error field covers every operation; the state around it says which one failed. */
export interface ModelFailureContext { deleting: boolean; saving: boolean; generating: boolean; loading: boolean }

export function modelFailedNotice(reason: string, { deleting, saving, generating, loading }: ModelFailureContext): MediaNotice {
  if (reason === 'Model operation cancelled.') return { tone: 'error', title: 'The model operation was cancelled', message: 'Nothing further was changed.' }
  const published = /^Version (\d+) is published but save completion needs retry\. ([\s\S]*)$/.exec(reason)
  if (published) return notice('error', 'The save did not finish', sentences(`Version ${published[1]} was saved, but some details were not.`, modelCause(published[2])), reason)
  const title = deleting ? 'Deleting the model failed' : saving ? 'Saving the model failed' : generating ? 'Generating the model failed'
    : loading ? 'Loading the model failed' : 'That model action failed'
  return notice('error', title, modelCause(reason), reason)
}

export const downloadNotStartedNotice = (name: string, reason: string): MediaNotice =>
  notice('error', 'The model file was not downloaded', sentences(`${name} is unchanged.`, modelCause(reason)), reason)

export const materialNotice = (step: 'apply' | 'remove', name: string, reason: string): MediaNotice => step === 'apply'
  ? notice('error', 'The material was not changed', sentences(`STAGELESS could not apply it to ${name}.`, modelCause(reason)), reason)
  : notice('error', 'The material file was not removed', modelCause(reason), reason)

/** The editor's warnings, by their recorded text. */
const WARNINGS: { match: RegExp; title: string; say: (found: RegExpExecArray) => string }[] = [
  { match: /^Bevel was reduced/, title: 'The bevel was reduced to fit', say: () => 'Thin details were protected, so the bevel may be very small on intricate logos.' },
  { match: /^Bevel segments were reduced/, title: 'The bevel was reduced to fit', say: () => 'The bevel is less smooth, to suit the selected quality.' },
  { match: /^Bevel could not be applied/, title: 'The bevel could not be applied', say: () => 'Increase the bevel width or thickness, or simplify the source image.' },
  { match: /^Bevel could not fit/, title: 'The bevel could not be applied', say: () => 'It needs more triangles than the selected quality allows. Choose a higher quality or simplify the source image.' },
  { match: /^Trace complexity was optimized/, title: 'Check the source image', say: () => 'Very fine detail was simplified. Check the model preview.' },
  { match: /^Tracing resolution was reduced/, title: 'Check the source image', say: () => 'The image was traced at a lower resolution to suit the selected quality. Your original image is unchanged.' },
  { match: /^Review the threshold foreground preview/, title: 'Check the source image', say: () => 'This image has no transparency. Check the foreground preview before generating.' },
  { match: /^This SVG can.t be extruded/, title: 'Check the source image', say: found => found.input },
  { match: /^The source snapshot is unavailable/, title: 'Check the source image', say: () => 'The original image could not be loaded. The saved model still opens, but you cannot change its shape or use Save As.' },
  { match: /^The stored trace is unavailable/, title: 'Check the source image', say: () => 'The saved outline could not be loaded. The saved model is shown; press Regenerate to rebuild it from the original image.' },
  { match: /^Curve sampling was optimized/, title: 'Check the model', say: () => 'Curves were simplified to keep the model light enough to run.' },
  { match: /^Source contours changed/, title: 'Check the removed elements', say: () => 'The shapes changed, so only exactly matching removed elements stay removed. Check them before saving.' },
]

export function modelWarningNotice(warning: string): MediaNotice {
  const metadata = /^Version (\d+) was saved, but the title, tags and collections were not: ([\s\S]*?) Edit them and save again\.$/.exec(warning)
  if (metadata) {
    return {
      tone: 'warning', title: 'Some model details were not saved', reported: warning,
      message: sentences(`Version ${metadata[1]} was saved, but its title, tags and collections were not.`, modelCause(metadata[2]), 'Edit them and save again.'),
    }
  }
  for (const { match, title, say } of WARNINGS) {
    const found = match.exec(warning)
    if (found) {
      const message = say(found)
      return { tone: 'warning', title, message, reported: message === warning ? null : warning }
    }
  }
  return notice('warning', 'Check the model', modelCause(warning), warning)
}

// ── Scenes that show a saved model ───────────────────────────────────────────

/** Effect limitations: the model is on screen and nothing needs doing. */
const LIMITATIONS: Record<string, string> = {
  CINEMA2_USER_MODEL_SLICES_DETAIL: 'The slice effect has fewer layers than asked for, to keep it running smoothly.',
  CINEMA2_USER_MODEL_SHATTER_BUDGET: 'The shatter effect uses fewer pieces, to keep it running smoothly.',
  CINEMA2_USER_MODEL_VOXEL_BUDGET: 'The voxel effect uses larger blocks, to keep it running smoothly.',
  CINEMA2_USER_MODEL_SLICES_OPEN: 'Parts of this model are not closed, so some cut faces are left open.',
  CINEMA2_USER_MODEL_VOXEL_SHELL: 'This model has gaps in its surface, so the voxel effect shows only its shell.',
  CINEMA2_USER_MODEL_HOLOGRAM_EDGES: 'This model has too many edges, so the hologram effect leaves out its outline echoes.',
}

export function modelEffectNotice(code: string, message: string): MediaNotice {
  const known = LIMITATIONS[code]
  return {
    tone: 'warning', title: 'One effect is limited for this model', reported: known || modelCause(message) !== message ? message : null,
    message: known ? `${known} No action is needed.` : modelCause(message),
  }
}

/** A scene message may start with the item it is about (`Model “name” (v2): reason`). */
export function sceneModelNotShownNotice(message: string, subject?: string): MediaNotice {
  const prefixed = /^Model (“[^”]+”|\S+) (\(v\d+\)): ([\s\S]*)$/.exec(message)
  const named = prefixed ? `${prefixed[1].startsWith('“') ? prefixed[1] : `Model ${prefixed[1]}`} ${prefixed[2]}`
    : subject?.startsWith('Model “') ? subject.slice('Model '.length) : subject?.startsWith('Model ') ? subject : 'The model'
  const reason = prefixed ? prefixed[3] : message
  return {
    tone: 'warning', title: `${named} could not be shown in this scene`, reported: reportedIfRewritten(reason),
    message: sentences(modelCause(reason), 'The scene shows its own model instead, if it has one.'),
  }
}

export const modelNotSavedNotice = (name: string, beingDeleted: boolean): MediaNotice => beingDeleted
  ? { tone: 'error', title: 'This model is being deleted', message: `${name} cannot be used. Choose another model.` }
  : { tone: 'error', title: 'This model has not been saved yet', message: `Open ${name} in Media Manager, save it, then choose it again.` }
