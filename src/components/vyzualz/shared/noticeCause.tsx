import { NoticeDetailList, type NoticeDetailGroup } from '../react/controls/NoticeCard'

/** Sentences STAGELESS writes itself that already say why, in plain words. They are shown as they are. */
const OWN_SENTENCES: RegExp[] = [
  /^(Title|Font name|Track title|Collection name) is required\.$/,
  /^BPM must be a positive number\.$/,
  /^(Apply or cancel|There are no edits|A save is already|Select an image or video|Enter a name|Use \d+ characters)/,
  /^(That media|That media item|That collection|That audio track) is no longer available\./,
  /^A collection named /,
  /^(No supported image|Upload audio and visual files|The original file or stable upload session)/,
  /^(This media has not finished syncing|This media is busy|This kind of media|This browser cannot copy|This runtime cannot)/,
  /^(Vector SVG media|Animated GIFs) /,
  /^(Deck references could not be updated|The deletion could not finish|File already exists in storage)/,
  /^Upload (cancelled|cleanup stopped because a path)/,
  /^Rendering stalled\./,
]

/** What a recorded message means. First match wins. */
const CAUSES: { match: RegExp; why: string }[] = [
  { match: /not configured|bucket not found/i, why: 'Cloud storage is not set up.' },
  { match: /column .* does not exist|relation .* does not exist|schema cache|could not find the .*(column|table|function)|database migration|server revision/i,
    why: 'The database has not been updated for this version of STAGELESS. Contact support.' },
  { match: /permission denied|row-level security|\brls\b|not authorized|belongs to another account/i, why: 'Your account is not allowed to do this. Contact support.' },
  { match: /session expired|\bsign(ed)? ?in\b|\bjwt\b|unauthorized|not authenticated/i, why: 'Your sign-in has expired. Sign out, then sign in again.' },
  { match: /failed to fetch|fetch failed|network ?error|network request|load failed|timed? ?out|offline|response was not received|before a canonical result/i,
    why: 'STAGELESS could not reach the server. Check your internet connection.' },
  { match: /too large|exceeded the maximum|maximum allowed size/i, why: 'The file is larger than STAGELESS accepts. Use a smaller file.' },
  { match: /could not be decoded|no decodable|corrupt|unsupported (file|image|media)/i, why: 'The file is damaged or in a format STAGELESS does not support.' },
  { match: /cannot provide|GPU rendering is unavailable|WebGL2? is unavailable/i, why: 'Graphics acceleration is not available on this computer.' },
  { match: /context lost|webgl|\bgpu\b|graphics|shader|framebuffer/i, why: 'Your computer’s graphics stopped responding. Restart STAGELESS if it keeps happening.' },
]

export const UNRECOGNIZED_CAUSE = 'STAGELESS does not recognize this error. Send support the text under Show Details.'

/** A recorded error message as a plain sentence. Empty when nothing was recorded. */
export function noticeCause(reason: string | null | undefined): string {
  const text = reason?.trim()
  if (!text) return ''
  if (OWN_SENTENCES.some(pattern => pattern.test(text))) return text
  return CAUSES.find(cause => cause.match.test(text))?.why ?? UNRECOGNIZED_CAUSE
}

/** The recorded message, kept word for word under Show Details. */
export function reportedGroups(reason: string | null | undefined): NoticeDetailGroup[] | undefined {
  const text = reason?.trim()
  return text ? [{ heading: 'Technical details', rows: [{ label: 'Reported message', value: text }] }] : undefined
}

export function reportedDetails(reason: string | null | undefined) {
  const groups = reportedGroups(reason)
  return groups && <NoticeDetailList groups={groups} />
}

/** The affected item as it reads inside a sentence: its quoted name, or its kind and saved ID. */
export function noticeName(name: string | null | undefined, kind: string, id?: string | number | null): string {
  if (name?.trim()) return `“${name.trim()}”`
  return id != null && String(id).trim() ? `${kind} ${id}` : `This ${kind.toLowerCase()}`
}
