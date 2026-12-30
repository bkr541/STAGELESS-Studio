import { clearPasswordRecoveryPending, isPasswordRecoveryPending, markPasswordRecoveryPending } from './passwordRecoveryState'

/**
 * What the app does with each Supabase auth event (App.tsx). Kept apart from React so the password-recovery rules (audit AUTH-01) can be
 * tested on their own:
 * - verifying a reset code (PASSWORD_RECOVERY) shows Set New Password, and records that a recovery is in progress for that account;
 * - while it is in progress, every other event for that account (SIGNED_IN on returning to the window, TOKEN_REFRESHED, USER_UPDATED,
 *   INITIAL_SESSION after a reload) keeps showing that screen; only a saved password or signing out ends it;
 * - otherwise a session opens the studio, and only server-issued events (not a cached INITIAL_SESSION) count as a confirmed sign-in.
 */
export type AuthGateDecision =
  | { kind: 'password-recovery' }
  | { kind: 'activate'; userId: string; confirmed: boolean }
  | { kind: 'deactivate' }
  | { kind: 'ignore' }

const CONFIRMING_EVENTS = new Set(['SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED'])

export function decideAuthEvent(event: string, userId: string | null): AuthGateDecision {
  if (event === 'PASSWORD_RECOVERY') {
    if (userId) markPasswordRecoveryPending(userId)
    return { kind: 'password-recovery' }
  }
  if (isPasswordRecoveryPending(userId)) return { kind: 'password-recovery' }
  if (userId) return { kind: 'activate', userId, confirmed: CONFIRMING_EVENTS.has(event) }
  // INITIAL_SESSION also carries no user when an expired session could not be refreshed for lack of network. The startup check decides that case.
  if (event === 'INITIAL_SESSION') return { kind: 'ignore' }
  if (event === 'SIGNED_OUT') clearPasswordRecoveryPending()
  return { kind: 'deactivate' }
}

/** The session found when the app starts (or reloads): a recovery still in progress returns to Set New Password. A startup session may be a cached copy, so it never counts as confirmed. */
export function decideStartupSession(userId: string | null): AuthGateDecision | null {
  if (isPasswordRecoveryPending(userId)) return { kind: 'password-recovery' }
  return userId ? { kind: 'activate', userId, confirmed: false } : null
}
