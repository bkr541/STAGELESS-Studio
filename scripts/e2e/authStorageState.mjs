// Builds the Playwright storage-state file for the authenticated browser tests from a real Supabase session.
// The app keeps its session in localStorage under one fixed key (src/lib/authSessionStorage.ts, AUTH_STORAGE_KEY); keep the two in step.
export const AUTH_STORAGE_KEY = 'drmvyz-auth-token'

/** A Playwright storage state that is already signed in as `session.user` on `origin`. Throws if the session is unusable. */
export function buildStorageState(session, origin) {
  if (!session || typeof session.access_token !== 'string' || !session.access_token || typeof session.refresh_token !== 'string' || !session.refresh_token || !session.user?.id) {
    throw new Error('The sign-in did not return a usable session (access token, refresh token and user are all required).')
  }
  new URL(origin)
  return { cookies: [], origins: [{ origin, localStorage: [{ name: AUTH_STORAGE_KEY, value: JSON.stringify(session) }] }] }
}
