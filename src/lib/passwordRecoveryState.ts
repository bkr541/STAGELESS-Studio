/**
 * Password recovery in progress (audit AUTH-01).
 *
 * Verifying a reset code signs the user in with a recovery session. Until a new password is saved, that session must lead only to the
 * "Set New Password" screen: Supabase keeps sending ordinary sign-in events while it is open (returning to the window sends SIGNED_IN, a
 * refresh sends TOKEN_REFRESHED, a reload or restart restores the session), and none of them may open the studio. The pending state is kept
 * in local storage, per account, so it survives a reload or a restart; it ends when the new password is saved or the user signs out.
 */
const KEY = 'stageless:auth:password-recovery-pending:v1'

export function markPasswordRecoveryPending(userId: string): void {
  try { localStorage.setItem(KEY, userId) } catch { /* Without storage the screen still holds for this session through the in-memory gate. */ }
}

export function isPasswordRecoveryPending(userId: string | null | undefined): boolean {
  if (!userId) return false
  try { return localStorage.getItem(KEY) === userId } catch { return false }
}

export function clearPasswordRecoveryPending(): void {
  try { localStorage.removeItem(KEY) } catch { /* Nothing to clear. */ }
}
