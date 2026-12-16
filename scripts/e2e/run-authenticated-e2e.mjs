// Release gate: signs in to the STAGING Supabase project with a dedicated test account, then runs the signed-in browser tests against the
// production build served by `npm run preview`. Build first with the same staging VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (CI does).
// Required environment: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, E2E_USER_EMAIL, E2E_USER_PASSWORD. Never point it at production or a real person's account.
import { mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { buildStorageState } from './authStorageState.mjs'

const root = process.cwd()
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anonKey, E2E_USER_EMAIL: email, E2E_USER_PASSWORD: password } = process.env
const missing = Object.entries({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anonKey, E2E_USER_EMAIL: email, E2E_USER_PASSWORD: password }).filter(([, value]) => !value).map(([name]) => name)
if (missing.length) {
  console.error(`[authenticated e2e] Not run: ${missing.join(', ')} not set. These tests need a staging project and a dedicated test account.`)
  process.exit(1)
}

const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
const { data, error } = await supabase.auth.signInWithPassword({ email, password })
if (error) { console.error(`[authenticated e2e] Could not sign in the test account: ${error.message}`); process.exit(1) }

const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173').origin
const stateFile = path.join(root, 'artifacts', 'e2e-auth', 'state.json')
mkdirSync(path.dirname(stateFile), { recursive: true })
writeFileSync(stateFile, JSON.stringify(buildStorageState(data.session, origin)), { mode: 0o600 })

const result = spawnSync(process.execPath, [
  path.join(root, 'node_modules/@playwright/test/cli.js'), 'test',
  'src/test/e2e/authenticatedStudioEntry.spec.ts', 'src/test/e2e/floatingWorkspaceAuthenticated.spec.ts', '--project=chromium',
], { cwd: root, stdio: 'inherit', env: { ...process.env, DRMVYZ_E2E_AUTH_STORAGE_STATE: stateFile, DRMVYZ_FLOATING_WORKSPACE_BROWSER: '1', DRMVYZ_E2E_AUTHENTICATED: '1' } })
process.exit(result.status ?? 1)
