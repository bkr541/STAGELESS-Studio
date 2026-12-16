/**
 * Admin Console user deletion: the checks and the plan, kept pure so they can be tested without Supabase.
 *
 * Deleting a user removes, in order: every object under the user's own folder (`<user id>/...`) in each user-owned storage bucket; the rows
 * whose foreign key would otherwise only be set to NULL (audio tracks, ring-buffer exports, canvas exports); then, if the admin asked to revoke it, the
 * email's beta invite (an invite is what lets that email sign up; it is kept otherwise); and last the auth user itself, which cascades to the
 * profile and every other user-owned table. The invite goes first so a failed revoke leaves the account in place and a retry can finish.
 */

/** Buckets whose objects live under `<user id>/`. Admin-authored buckets (announcements, catalog pack artwork) are not touched. */
export const USER_STORAGE_BUCKETS = Object.freeze(['audio-tracks', 'avatars', 'canvas-exports', 'font-assets', 'media-items', 'model-assets', 'rekordbox-analysis', 'ring-buffers'])

/** Tables whose user foreign key is ON DELETE SET NULL: their rows would survive the auth deletion as ownerless data, so they go first. */
export const USER_SET_NULL_TABLES = Object.freeze(['audio_tracks', 'ring_buffer_exports', 'canvas_exports'])

export interface AdminDeleteUserRequest {
  userId: string
  /** The target's email, typed by the admin: the server checks it matches, so a stale or wrong selection cannot delete someone else. */
  confirmEmail: string
  /** Also delete the email's beta invite, so it cannot sign up again. */
  revokeInvite: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseAdminDeleteUserRequest(value: unknown): AdminDeleteUserRequest | null {
  if (!value || typeof value !== 'object') return null
  const { userId, confirmEmail, revokeInvite } = value as Record<string, unknown>
  if (typeof userId !== 'string' || !UUID.test(userId)) return null
  if (typeof confirmEmail !== 'string' || confirmEmail.trim().length === 0 || confirmEmail.length > 320) return null
  return { userId: userId.toLowerCase(), confirmEmail: confirmEmail.trim().toLowerCase(), revokeInvite: revokeInvite === true }
}

export interface AuthUserLike {
  id: string
  email?: string | null
  app_metadata?: Record<string, unknown> | null
}

/** The same rule as public.is_admin() (migration 0056): only server-managed app_metadata grants admin. */
export const isAdminUser = (user: AuthUserLike | null | undefined) =>
  user?.app_metadata?.role === 'admin' || user?.app_metadata?.is_admin === true || user?.app_metadata?.is_admin === 'true'

export type DeletionRefusal = { status: number; error: string }

/** Who may delete whom. Returns null when the deletion may go ahead. */
export function checkAdminDeletion(caller: AuthUserLike | null, target: AuthUserLike | null, request: AdminDeleteUserRequest): DeletionRefusal | null {
  if (!caller) return { status: 401, error: 'Sign in to STAGELESS first.' }
  if (!isAdminUser(caller)) return { status: 403, error: 'Admin access required.' }
  if (caller.id.toLowerCase() === request.userId) return { status: 400, error: 'You cannot delete your own account from the Admin Console.' }
  if (!target) return { status: 404, error: 'That user no longer exists.' }
  if (isAdminUser(target)) return { status: 403, error: 'Admin accounts cannot be deleted here. Remove the admin role first.' }
  if ((target.email ?? '').trim().toLowerCase() !== request.confirmEmail) return { status: 400, error: 'The confirmation email does not match this user.' }
  return null
}

export interface AdminDeleteUserResult {
  deleted: true
  storageObjects: number
  rows: Record<string, number>
  inviteRevoked: boolean
}
