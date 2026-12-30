import type { NoticeCardTone } from './controls/NoticeCard'
import type { MediaNotice } from '../media/mediaNotices'
import { noticeCause, UNRECOGNIZED_CAUSE } from '../shared/noticeCause'

/**
 * The wording of the React view problem cards. Layout Lab renders from these too, so the study cannot drift from the app.
 * `name` is the item as `noticeName` writes it; `reported` is the recorded message, which the card keeps under Show Details.
 */
export interface ReactNotice extends MediaNotice { tone: NoticeCardTone; reported?: string }

const sentences = (...parts: string[]) => parts.filter(Boolean).join(' ')
const notice = (tone: NoticeCardTone, title: string, message: string, reported?: string | null): ReactNotice => ({ tone, title, message, reported: reported ?? undefined })
const several = (count: number) => (count === 1 ? 'it' : 'them')
const listNames = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)

/* Cinema scene controls */

export const settingRejectedNotice = (setting: string, reported?: string | null) =>
  notice('warning', `${setting} was not changed`, 'The scene did not accept that value. Try another one.', reported)

export const actionRejectedNotice = (action: string, reported?: string | null) =>
  notice('warning', `${action} did not run`, 'The scene could not do it right now. Try again.', reported)

/* Cinema media */

/** `kept`: the slot still shows the media it had before the failed choice. */
export const cinemaMediaNotice = (name: string, slot: string, kept: boolean, cause: string, reported?: string | null) =>
  notice('error', `${name} could not be used in the scene`, sentences(kept ? `The ${slot} slot keeps its previous media.` : `The ${slot} slot is unchanged.`, cause), reported)

export const cinemaPoolNotice = (name: string, why: string) =>
  notice('warning', 'The pool was not updated', sentences(`${name} was not added.`, why))

export const savedMediaNotice = (names: string[], reported?: string | null) =>
  notice('warning', 'Media from last time was not restored', names.length === 1
    ? `${names[0]} could not be reloaded. Choose it again in the Source panel.`
    : 'STAGELESS could not reload the saved media. Choose it again in the Source panel.', reported)

/* Cinema stage */

const GRAPHICS_MISSING = /webgl ?2?\b.*(unavailable|not available)|cannot provide|hardware acceleration|GPU rendering is unavailable/i

export function cinemaStageNotice(phase: string | undefined, status: string): ReactNotice {
  if (phase === 'context-lost') return notice('warning', 'Cinema is restarting its graphics', 'The picture returns by itself.', status)
  if (phase === 'unavailable') {
    const cause = noticeCause(status)
    return notice('error', /setup failed/i.test(status) || GRAPHICS_MISSING.test(status) ? 'Cinema could not start' : 'Cinema stopped',
      GRAPHICS_MISSING.test(status) ? 'Turn on hardware acceleration, then select the scene again.' : sentences('Select the scene again to restart it.', cause), status)
  }
  if (/kept the previous output size/i.test(status)) return notice('warning', 'The picture size was not changed', 'Cinema kept the previous output size.', status)
  if (/resource budget was reached/i.test(status)) return notice('warning', 'Cinema is running with reduced effects', 'Your computer’s graphics memory is full, so some effects are simplified.', status)
  if (/above its GPU memory budget/i.test(status)) return notice('warning', 'This scene needs a lot of graphics memory', 'Its 3D models use more than STAGELESS plans for. Use smaller models if it stutters.', status)
  const part = (message: string) => notice('warning', 'Part of this scene did not load', message, status)
  if (/failed visual module/i.test(status)) return part('One visual layer failed. The rest of the scene keeps running.')
  if (/skips an asset/i.test(status)) return part('One visual layer is missing a file. The rest of the scene keeps running.')
  if (/skips a texture/i.test(status)) return part('A surface texture did not load. The rest of the scene keeps running.')
  if (/failed effect/i.test(status)) return part('One effect failed and is switched off. The rest of the scene keeps running.')
  if (/failed render pass/i.test(status)) return part('One drawing step failed and is skipped. The rest of the scene keeps running.')
  if (/media source|failed to load or (is|are) unavailable/i.test(status)) {
    const names = status.match(/“[^”]*”/g) ?? []
    return part(names.length ? `${listNames(names)} did not load. Choose ${several(names.length)} again in the Source panel.` : 'A media file did not load. Choose it again in the Source panel.')
  }
  return notice('warning', 'Cinema reported a problem', noticeCause(status), status)
}

/* Cinematic worlds */

export const ultraQualityNotice = () => notice('warning', 'This computer cannot run Ultra quality', 'Choose Auto quality to avoid stutters.')

export const unlinkedEffectsNotice = (count: number, total: number, reasons: string) =>
  notice('warning', 'Some effects are not reacting to the music', sentences(
    `${count} of ${total} audio ${total === 1 ? 'link has' : 'links have'} no data.`, reasons, `Choose another sound source for ${several(count)}.`))

export const sourceNoDataNotice = (source: string, reasons: string) =>
  notice('warning', `${source} has no data for this track`, sentences(reasons, 'Choose another source for this link.'))

/* Saving and camera */

export function viewNotSavedNotice(error: string | null | undefined): ReactNotice {
  const cause = /quota|disk full|no space|ENOSPC/i.test(error ?? '') ? 'Your computer is out of storage space. Free some up.'
    : /^Retry failed/.test(error ?? '') ? '' : noticeCause(error)
  return notice('error', 'Your React view changes were not saved', sentences('They may be lost if you close STAGELESS.', cause, 'Press Retry save.'), error)
}

/** `detail` is the camera runtime's own sentence, which already says why and what to do. */
export const cameraNotice = (detail: string | null | undefined, code?: string | null) =>
  notice('warning', 'The camera is not ready', detail?.trim() || 'Allow camera access for STAGELESS, then press Try again.', code)

/* CANVAS */

export const notAddedNotice = (name: string, why: string, reported?: string | null) => notice('warning', `${name} was not added`, why, reported)

export function imageNotPastedNotice(error: unknown): ReactNotice {
  const message = error instanceof Error ? error.message : ''
  if ((error as { name?: string } | null)?.name === 'NotAllowedError') return notice('warning', 'The image was not pasted', 'STAGELESS is not allowed to read the clipboard.', message)
  const own = /^(Clipboard does not contain|Paste a PNG)/.test(message)
  return notice('warning', 'The image was not pasted', own ? message : noticeCause(message) || 'Copy the image again, then paste.', own ? null : message)
}

export const notAddedToPoolNotice = (why: string) => notice('warning', 'Not added to the pool', why)

/** `action` finishes the sentence: moved, duplicated, deleted. */
export const layerActionNotice = (name: string, action: string, why: string) => notice('error', `${name} was not ${action}`, why)

export const canvasMediaLoadNotice = (name: string, advice: string) =>
  notice('error', `${name} could not be loaded`, sentences('Choose it again, or upload it again.', advice))

/** What a CANVAS renderer says about itself: getting ready, drawing less than usual, or not drawing its effect. */
export function canvasSceneNotice(scene: string, status: string): ReactNotice {
  if (/^(Preparing|Tracing|Estimating|Finding the pieces)/.test(status)) return notice('info', `${scene} is getting ready`, status)
  const reduced = (message: string, reported?: string) => notice('warning', `${scene} is running with reduced effects`, message, reported)
  if (/compatibility renderer|Canvas2D surface/i.test(status)) return reduced('It is using a simpler drawing mode, so some detail is missing.', status)
  if (/supports still images|^Video|^Dynamic sources|^Opaque source|island\(s\)|small region\(s\)|No stable boundary/i.test(status)) return reduced(status)
  if (/entries in this Pool — using all Pool content/.test(status)) return reduced(status)
  if (/brightness stand-in/i.test(status)) return reduced('It is using brightness in place of depth.', status)
  const couldNotDraw = (message: string, reported?: string) => notice('warning', `${scene} could not draw`, message, reported)
  if (/^(No shapes found|No outline found|The selected (geometry )?mask|The source mask|This (image|source) cannot be analyzed|CUTBANK needs a Media Pool|This Media Pool is empty|None of this Pool's media)/.test(status)) return couldNotDraw(status)
  const seeing = /original source|showing the original|dry source/i.test(status) ? 'You are seeing your picture without the effect.' : 'The effect is not showing.'
  return couldNotDraw(sentences(seeing, 'Switch to another scene and back to try again.'), status)
}

export const particlesImageNotice = () =>
  notice('warning', 'Choose an image for Particles', 'Particles are made from a picture. Select one in the Source panel.')

export const showMediaNotice = (names: string[], reported?: string | null) =>
  notice('error', `${names.length} ${names.length === 1 ? 'item' : 'items'} in the show did not load`,
    `The show plays without ${listNames(names)}. Upload ${several(names.length)} again.`, reported)

/* Shiftgrid */

export const shiftgridLoadingNotice = () => notice('info', 'Loading your images', 'Shiftgrid starts when they are ready.')
export const shiftgridSkippedNotice = (names: string[]) =>
  notice('warning', 'Some images were skipped', `Shiftgrid could not load ${listNames(names)}. Upload ${several(names.length)} again.`)
export const shiftgridStillImageNotice = () =>
  notice('info', 'Shiftgrid needs a still image', 'Videos are ignored. Add a PNG, JPEG, WebP or SVG.')
export const shiftgridNoImageNotice = () =>
  notice('info', 'Choose an image for Shiftgrid', 'Select an image or SVG in CANVAS Media, or add images to the active Media Pool.')

export function shiftgridFailedNotice(reason: string): ReactNotice {
  const why = /could be decoded/i.test(reason) ? 'None of the pool images could be opened. Upload them again.'
    : /Neither WebGL2 nor Canvas2D/i.test(reason) ? 'Graphics acceleration is not available on this computer.'
    : /texture atlas/i.test(reason) ? 'The pool images could not be loaded into graphics memory.'
    : noticeCause(reason)
  return notice('error', 'Shiftgrid could not start', why, reason)
}

/* Media Bank */

export const mediaBankNotice = (reason: 'duplicate' | 'full', name: string, capacity: number) => reason === 'duplicate'
  ? notice('warning', 'Already in the Media Bank', `${name} is already in the Media Bank.`)
  : notice('warning', 'The Media Bank is full', `The Media Bank is full (${capacity} items). Nothing was added.`)

export function mediaBankLoadNotice(problem: 'missing' | 'unreachable' | 'file' | 'timeout', name: string, seconds: number, reported?: string | null): ReactNotice {
  if (problem === 'missing') return notice('error', 'Media Bank item not found', `${name} is no longer in your Media Library. It may have been deleted. Remove it from the Media Bank.`)
  if (problem === 'unreachable') return notice('error', 'Media could not be looked up', `STAGELESS could not ask your Media Library for ${name}. Check your connection, then try again.`, reported ?? undefined)
  if (problem === 'file') return notice('error', 'Media file could not be loaded', `${name} has a file that is missing, damaged or unreadable. Try again, or upload it again.`, reported ?? undefined)
  return notice('error', 'Media took too long to load', `${name} had not loaded after ${seconds} seconds. Check your connection, then try again.`)
}

/* Shaders, Sound Drawing */

export function shaderNotSavedNotice(name: string, error: string): ReactNotice {
  // Anything else is the shader check's own sentence, which already says what is wrong.
  const why = /already exists|conflicts with/i.test(error) ? 'Another shader already uses this ID.'
    : /not found/i.test(error) ? 'The shader being edited no longer exists.'
    : /updateUserScene/.test(error) ? 'The ID of a saved shader cannot be changed.'
    : `${error.replace(/[.\s]+$/, '')}.`
  return notice('error', 'Shader not saved', `${name} was not saved. ${why} Your code is still in the editor.`, error)
}

export const shaderCodeNotice = (name: string, compileError: string) =>
  notice('error', 'The shader has a code error', `${name} is not running. Fix the line shown under Show Details.`, compileError)

export const shaderInputNotice = (input: string, warning: string) =>
  notice('warning', 'A shader input is not working', `The “${input}” input is not set up. Choose another source for it.`, warning)

export function svgNotDrawnNotice(name: string, reason: string): ReactNotice {
  const own = /SVG (library|file) (could not|is)|uploaded SVG is|selected SVG is|This SVG (is too|has)|Choose a vector SVG|SVG has no/i.test(reason)
  const cause = own ? reason : noticeCause(reason)
  return notice('error', 'This SVG could not be drawn', `${name}: ${cause === UNRECOGNIZED_CAUSE ? 'Use an SVG made of plain lines and shapes.' : cause}`, reason)
}

/* PixGrid */

/** `reported` is set only when preparing the media threw; otherwise `message` is PixGrid's own sentence. */
export const pixGridMediaNotice = (message: string, reported?: string | null) =>
  notice('warning', 'PixGrid could not use this media', reported ? noticeCause(reported) : message, reported)

export const pixGridStoppedNotice = (reason: string) => notice('warning', 'The PixGrid preview stopped', 'Press Restart PixGrid.', reason)
export const pixGridSimplerNotice = (reason: string) => notice('warning', 'PixGrid is running in a simpler mode', 'Press Retry GPU.', reason)

/* Rekordbox */

export function rekordboxNotice(status: string, message: string | null | undefined): ReactNotice {
  if (status === 'starting') return notice('info', 'Connecting to Rekordbox', 'Open Rekordbox and load a track.')
  const title = 'STAGELESS is not connected to Rekordbox'
  const tone = status === 'error' || status === 'permission-missing' ? 'warning' : 'info'
  // These three messages say what is wrong and what to do about it.
  if (message && (status === 'permission-missing' || status === 'unsupported' || status === 'missing-reader')) return notice(tone, title, message)
  if (status === 'off') return notice(tone, title, 'Turn on Rekordbox Integration in Settings → STAGELESS Link, then open Rekordbox and load a track.')
  return notice(tone, title, 'Open Rekordbox and load a track.', message)
}

export const rekordboxLayoutNotice = () => notice('warning', 'Switch Rekordbox to 2Deck Horizontal', 'Deck values only show in that layout.')
