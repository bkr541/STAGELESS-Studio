import type { NoticeCardTone } from '../controls/NoticeCard'
import type { ReactNotice } from '../reactNotices'
import { noticeCause, UNRECOGNIZED_CAUSE } from '../../shared/noticeCause'

/**
 * The wording of the casting, output and recording cards. Layout Lab renders from these too, so the study cannot drift
 * from the app. `reported` is the recorded message, which the card keeps under Show Details.
 */
const sentences = (...parts: string[]) => parts.filter(Boolean).join(' ')
const notice = (tone: NoticeCardTone, title: string, message: string, reported?: string | null): ReactNotice => ({ tone, title, message, reported: reported ?? undefined })
/** A recognized cause, or nothing: these cards already say what to try. */
const knownCause = (reason: string) => {
  const cause = noticeCause(reason)
  return cause === UNRECOGNIZED_CAUSE ? '' : cause
}

/* Casting and output */

export const pictureNotReadyNotice = () => notice('info', 'The picture is not ready to send yet', 'Wait a moment, then start again.')

/** An output provider that is not fully available. */
export function providerNotice(label: string, state: string, message: string | null | undefined): ReactNotice {
  const reported = message ?? null
  const text = message ?? ''
  const be = /s$/.test(label) ? 'are' : 'is'
  if (state === 'available') {
    return notice('info', `${label} ${be} using a backup way to find devices`, 'Devices can still be found and used.', reported)
  }
  if (/is starting|waiting for the local/i.test(text)) return notice('info', `${label} ${be} starting`, 'Wait a moment.', reported)
  const why = state === 'permission-required' ? 'STAGELESS needs permission to use your local network. Allow it in your system’s privacy settings.'
    : state === 'configuration-required' ? 'This copy of STAGELESS is not set up for it. Contact support.'
    : /in this build/i.test(text) ? 'This version of STAGELESS cannot open it.'
    : state === 'unsupported' ? 'This computer does not support it.'
    : /current network/i.test(text) ? 'The network you are on does not allow it. Connect to another network.'
    : /could not (open|be opened|be located)|display (settings|controls)/i.test(text) ? 'STAGELESS could not open your display settings. Open them yourself and connect the display.'
    : sentences(knownCause(text), 'Restart STAGELESS to try again.')
  return notice('warning', `${label} ${be} not available`, why, reported)
}

/** The desktop bridge wraps what it throws: "Error invoking remote method 'x': Error: …". */
const unwrap = (reason: string) => reason.replace(/^Error invoking remote method '[^']*':\s*(\w*Error:\s*)?/, '')
/** STAGELESS's own casting sentences, which already say what happened. */
const OWN_CAST = /no longer available|did not answer in time|did not start consuming|could not consume|could not keep up with the video|needs local-network|Select a window mode|Pairing declined/i
const sentence = (text: string) => `${text.replace(/[.\s]+$/, '')}.`

const castAdvice = (display: boolean) => display
  ? 'Check that the display is connected and turned on, then try again.'
  : 'Check that the device is on and on the same network, then try again.'

export type CastStep = 'discover' | 'action' | 'start' | 'stop'

/** A casting request from this computer that failed. `display` marks a screen plugged into the computer. */
export function castRequestNotice(step: CastStep, device: string, reason: string, display = false): ReactNotice {
  const text = unwrap(reason)
  const own = OWN_CAST.test(text) ? sentence(text) : ''
  if (step === 'discover') return notice('error', 'Cast devices could not be found', own || sentences(knownCause(text), 'Press Refresh output devices.'), reason)
  if (step === 'action') return notice('error', 'The display settings did not open', own || sentences(knownCause(text), 'Open them yourself and connect the display.'), reason)
  if (step === 'stop') return notice('error', `Casting to ${device} did not stop`, own || 'Stop it on the device, or close STAGELESS.', reason)
  return notice('error', `Casting to ${device} could not start`, own || castAdvice(display), reason)
}

/** A live output session that reports an error. */
export function castSessionNotice(device: string, failed: boolean, reason: string, display: boolean): ReactNotice {
  const text = unwrap(reason)
  return notice('error', failed ? `Casting to ${device} failed` : `Casting to ${device} has a problem`, OWN_CAST.test(text) ? sentence(text) : castAdvice(display), reason)
}

/** The web cast, which plays in a receiver's browser. `raw` may start with the session it belongs to. */
export function webCastNotice(raw: string, reconnecting: boolean): ReactNotice {
  const text = raw.replace(/^Cast session [^:]*:\s*/, '')
  if (reconnecting) return notice('warning', 'Casting is reconnecting', 'Check your internet connection.', raw)
  const own = /^(Web casting requires|Sign in to STAGELESS|Connection timed out\. Ask)/.test(text) ? text
    : sentences(knownCause(text), 'Check your internet connection and that the receiver is still open, then try again.')
  return notice('error', 'Web casting failed', own, raw)
}

/* Recording */

export const videoRecordingUnavailableNotice = (desktop: boolean) => desktop
  ? notice('warning', 'This computer cannot record video', 'Screenshots still work.')
  : notice('warning', 'This browser cannot record video', 'Use the desktop app to record. Screenshots still work.')

export const choppyRecordingNotice = (fps: number) =>
  notice('warning', 'Your recording may be choppy', `The picture is running at ${fps} frames per second. Lower the quality or close other apps.`)

/** The recorder's error, which the hook writes as `Recording “file”: what happened`. */
export function recordingErrorNotice(raw: string): ReactNotice & { subject?: string } {
  const [, subject, text = raw] = raw.match(/^(Recording(?: “[^”]*”)?): ([\s\S]*)$/) ?? []
  const stopped = /^(Could not stop recorder|Frame capture failed|Recording error)/.test(text)
  const unsupported = text.match(/^(\w+) recording is not supported/)
  const why = unsupported ? `This computer cannot record ${unsupported[1]}. Choose another video format.`
    : sentences(knownCause(text), stopped ? 'Start recording again.' : 'Try again, or choose another video format.')
  return { ...notice('error', stopped ? 'Recording stopped' : 'Recording did not start', why, raw), subject }
}

export const emptyRecordingNotice = () => notice('warning', 'The recording is empty', 'Nothing was saved. Play something, then record again.')

export const recordingNotSavedNotice = (reason: string, desktop: boolean) =>
  notice('error', 'The recording was not saved', desktop ? 'Check that the folder exists and has free space.' : 'Record again.', reason)

export const recordingWrongFormatNotice = (reported: string) =>
  notice('error', 'The recording was not saved', 'It came out in the wrong file format. Try another format.', reported)

export const fracturesNotRecordableNotice = () => notice('info', 'Fractures cannot be recorded yet', 'It still plays on screen.')

export const nothingToCaptureNotice = () => notice('info', 'There is no picture to capture yet', 'Start a scene, then try again.')

export const screenshotNotice = (reason: string) => notice('error', 'The screenshot was not taken', 'Start a scene, then try again.', reason)
