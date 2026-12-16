import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import {
  checkAdminDeletion, parseAdminDeleteUserRequest, USER_SET_NULL_TABLES, USER_STORAGE_BUCKETS, type AdminDeleteUserResult,
} from '../_shared/adminDeleteUserCore.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

/** Every object path under `prefix` in a bucket (folders are listed recursively). */
async function listAll(admin: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const paths: string[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset })
    if (error) throw new Error(`Could not list ${bucket}: ${error.message}`)
    for (const entry of data ?? []) {
      const path = `${prefix}/${entry.name}`
      // Folders have no id; files do.
      if (entry.id == null) paths.push(...await listAll(admin, bucket, path))
      else paths.push(path)
    }
    if (!data || data.length < 1000) break
  }
  return paths
}

/**
 * Admin Console: permanently delete a user and everything they own (see _shared/adminDeleteUserCore.ts for the order and the rules).
 * The caller's token decides who may do this; the service role is used only after that check. Safe to retry: every step is idempotent.
 */
Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' })
  const url = Deno.env.get('SUPABASE_URL'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !service) return json(503, { error: 'User deletion is not configured' })
  let parsed: ReturnType<typeof parseAdminDeleteUserRequest>
  try { parsed = parseAdminDeleteUserRequest(JSON.parse(await request.text())) } catch { return json(400, { error: 'Invalid JSON' }) }
  if (!parsed) return json(400, { error: 'Invalid deletion request' })

  const admin = createClient(url, service, { auth: { persistSession: false } })
  const jwt = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const { data: callerData } = await admin.auth.getUser(jwt)
  const { data: targetData } = await admin.auth.admin.getUserById(parsed.userId)
  const refusal = checkAdminDeletion(callerData.user ?? null, targetData?.user ?? null, parsed)
  if (refusal) return json(refusal.status, { error: refusal.error })
  const target = targetData!.user!

  try {
    let storageObjects = 0
    for (const bucket of USER_STORAGE_BUCKETS) {
      const paths = await listAll(admin, bucket, target.id)
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100))
        if (error) throw new Error(`Could not delete files in ${bucket}: ${error.message}`)
      }
      storageObjects += paths.length
    }
    const rows: Record<string, number> = {}
    for (const table of USER_SET_NULL_TABLES) {
      const { count, error } = await admin.from(table).delete({ count: 'exact' }).eq('user_id', target.id)
      if (error) throw new Error(`Could not delete ${table}: ${error.message}`)
      rows[table] = count ?? 0
    }
    // The invite goes before the account: if it cannot be revoked the account still exists, so a retry reaches this step again instead of stopping at "That user no longer exists".
    let inviteRevoked = false
    if (parsed.revokeInvite && target.email) {
      const { count, error } = await admin.from('beta_invites').delete({ count: 'exact' }).eq('email', target.email.trim().toLowerCase())
      if (error) throw new Error(`Could not revoke the beta invite: ${error.message}`)
      inviteRevoked = (count ?? 0) > 0
    }
    const { error: authError } = await admin.auth.admin.deleteUser(target.id, false)
    if (authError) throw new Error(`Could not delete the account: ${authError.message}`)
    console.log('admin-delete-user', { admin: callerData.user!.id, deleted: target.id, storageObjects, rows, inviteRevoked })
    const result: AdminDeleteUserResult = { deleted: true, storageObjects, rows, inviteRevoked }
    return json(200, result)
  } catch (error) {
    console.error('admin-delete-user failed', { target: target.id, message: error instanceof Error ? error.message : String(error) })
    return json(500, { error: `${error instanceof Error ? error.message : 'Deletion failed'} Nothing already removed is restored; retrying finishes the deletion.` })
  }
})
