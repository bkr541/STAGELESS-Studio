import assert from 'node:assert/strict'
import test from 'node:test'
import { AUTH_STORAGE_KEY, buildStorageState } from './authStorageState.mjs'

const session = { access_token: 'a', refresh_token: 'r', expires_at: 1, token_type: 'bearer', user: { id: 'user-1' } }

test('stores the whole session under the key the app reads, for the preview origin', () => {
  const state = buildStorageState(session, 'http://127.0.0.1:4173')
  assert.equal(state.origins[0].origin, 'http://127.0.0.1:4173')
  assert.equal(state.origins[0].localStorage[0].name, AUTH_STORAGE_KEY)
  assert.deepEqual(JSON.parse(state.origins[0].localStorage[0].value), session)
})

test('the key matches the one the app uses', async () => {
  const { readFileSync } = await import('node:fs')
  assert.match(readFileSync('src/lib/authSessionStorage.ts', 'utf8'), new RegExp(`AUTH_STORAGE_KEY = '${AUTH_STORAGE_KEY}'`))
})

test('refuses a missing or incomplete session and a bad origin', () => {
  assert.throws(() => buildStorageState(null, 'http://127.0.0.1:4173'), /usable session/)
  assert.throws(() => buildStorageState({ ...session, refresh_token: '' }, 'http://127.0.0.1:4173'), /usable session/)
  assert.throws(() => buildStorageState({ ...session, user: null }, 'http://127.0.0.1:4173'), /usable session/)
  assert.throws(() => buildStorageState(session, 'not a url'))
})
