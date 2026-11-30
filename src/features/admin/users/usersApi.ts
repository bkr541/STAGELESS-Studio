import { supabase, supabaseConfigured } from '../../../lib/supabase'
import { AdminApiError, adminDb, adminRequest } from '../adminApi'
import type { AdminUser } from './userDirectory'

/** Every registered user, newest first (migration 0056: admin_list_users, which checks for an admin itself). Read-only. */
export const loadAdminUsers = () => adminRequest<AdminUser[]>(() => adminDb.rpc('admin_list_users')).then(rows => rows ?? [])

export interface AdminDeleteUserResult { deleted: true; storageObjects: number; rows: Record<string, number>; inviteRevoked: boolean }

/**
 * Permanently deletes a user, their stored files and every row they own (edge function `admin-delete-user`, which checks for an admin itself and
 * refuses self-deletion and admin accounts). `confirmEmail` must match the user's email. Keeping the beta invite lets the email sign up again.
 */
export async function deleteAdminUser(userId: string, confirmEmail: string, revokeInvite: boolean): Promise<AdminDeleteUserResult> {
  if (!supabaseConfigured) throw new AdminApiError('Supabase is not configured.')
  const { data, error } = await supabase.functions.invoke<AdminDeleteUserResult>('admin-delete-user', { body: { userId, confirmEmail, revokeInvite } })
  if (error) {
    // A refused request carries its reason in the JSON body.
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null) as { error?: string } | null
    throw new AdminApiError(body?.error ?? error.message, /admin access required/i.test(body?.error ?? ''))
  }
  if (!data?.deleted) throw new AdminApiError('The user could not be deleted.')
  return data
}
