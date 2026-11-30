import { checkAdminDeletion, parseAdminDeleteUserRequest, USER_STORAGE_BUCKETS } from './adminDeleteUserCore.ts'

const assertEquals = (actual: unknown, expected: unknown) => { if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`) }

const id = '11111111-2222-3333-4444-555555555555'
const adminId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
const admin = { id: adminId, email: 'owner@example.com', app_metadata: { role: 'admin' } }
const target = { id, email: 'Tester@Example.com', app_metadata: {} }

Deno.test('parses a deletion request and normalises the email', () => {
  assertEquals(parseAdminDeleteUserRequest({ userId: id.toUpperCase(), confirmEmail: ' Tester@Example.com ', revokeInvite: true }), { userId: id, confirmEmail: 'tester@example.com', revokeInvite: true })
  assertEquals(parseAdminDeleteUserRequest({ userId: 'not-a-uuid', confirmEmail: 'a@b.co' }), null)
  assertEquals(parseAdminDeleteUserRequest({ userId: id, confirmEmail: '' }), null)
  assertEquals(parseAdminDeleteUserRequest({ userId: id, confirmEmail: 'a@b.co' })?.revokeInvite, false)
})

Deno.test('only an admin may delete, never themselves, never another admin, and only with the matching email', () => {
  const request = parseAdminDeleteUserRequest({ userId: id, confirmEmail: 'tester@example.com' })!
  assertEquals(checkAdminDeletion(admin, target, request), null)
  assertEquals(checkAdminDeletion(null, target, request)?.status, 401)
  assertEquals(checkAdminDeletion({ ...target, id: adminId, app_metadata: { role: 'user' } }, target, request)?.status, 403)
  assertEquals(checkAdminDeletion(admin, admin, { ...request, userId: adminId })?.status, 400)
  assertEquals(checkAdminDeletion(admin, { ...target, app_metadata: { is_admin: true } }, request)?.status, 403)
  assertEquals(checkAdminDeletion(admin, null, request)?.status, 404)
  assertEquals(checkAdminDeletion(admin, target, { ...request, confirmEmail: 'someone@else.com' })?.status, 400)
})

Deno.test('never touches the admin-authored buckets', () => {
  assertEquals(USER_STORAGE_BUCKETS.includes('announcements'), false)
  assertEquals(USER_STORAGE_BUCKETS.includes('catalog-pack-artwork'), false)
})
