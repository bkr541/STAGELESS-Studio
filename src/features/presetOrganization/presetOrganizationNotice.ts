import type { PresetOrganizationError } from './presetOrganizationStore'

/** What a reported reason means, and what the person can do about it. First match wins. */
const CAUSES: { match: RegExp; why: string; fix: string }[] = [
  { match: /failed to fetch|fetch failed|networkerror|network request|load failed|timed? ?out/i,
    why: 'STAGELESS could not reach the server.', fix: 'Check your internet connection.' },
  { match: /column .* does not exist|relation .* does not exist|schema cache|could not find the .*(column|table)/i,
    why: 'The database has not been updated for this version of STAGELESS.', fix: 'Apply the latest database update, or contact support.' },
  { match: /permission denied|row-level security|not authorized/i,
    why: 'Your account is not allowed to do this.', fix: 'Sign out and sign in again. If it still happens, contact support.' },
  { match: /sign ?in|auth session|jwt|not authenticated/i,
    why: 'You are not signed in, or your sign-in expired.', fix: 'Sign out, then sign in again.' },
  { match: /violates .*constraint|value too long|invalid input/i,
    why: 'The database did not accept one of the values.', fix: 'Use a shorter or simpler name or tag.' },
]

const UNRECOGNIZED = { why: 'The server returned a problem STAGELESS does not recognize.', fix: 'Send support the exact message under Show Details.' }

/** The Scene Manager card for a failed load or save: what happened, why in plain words, what to do, and the reported message as a detail. */
export function describeSceneDetailsProblem({ action, reason }: PresetOrganizationError) {
  const { why, fix } = CAUSES.find(cause => cause.match.test(reason)) ?? UNRECOGNIZED
  return {
    title: action === 'load' ? 'Scene details could not be loaded' : 'Scene details were not saved',
    message: action === 'load'
      ? `Your display names, tags and collections did not load, so editing them is locked. ${why} ${fix} Then select another scene to try again.`
      : `Your last change to the display name, tags or collections was not saved. It still shows on screen, but it will be lost. ${why} ${fix} Then reload STAGELESS and make the change again.`,
    details: [{ heading: 'Technical details', rows: [{ label: 'Reported message', value: reason }] }],
  }
}
