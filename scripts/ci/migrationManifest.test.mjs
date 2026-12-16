import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

// docs/beta-operations.md names the recent migrations the operator must apply. This fails when a migration is added (or one of the listed
// ones is renamed) without the guide being updated, which is how the guide fell behind in the pre-beta audit (P0-02).
const FIRST_LISTED = 64
const migrations = readdirSync('supabase/migrations').filter(name => name.endsWith('.sql')).sort()
const guide = readFileSync('docs/beta-operations.md', 'utf8')

test('every migration from 0064 on is in the beta operations guide', () => {
  const recent = migrations.filter(name => Number(name.slice(0, 4)) >= FIRST_LISTED).map(name => name.replace(/\.sql$/, ''))
  assert.ok(recent.length > 0)
  const missing = recent.filter(name => !guide.includes('`' + name + '`'))
  assert.deepEqual(missing, [], `Add these to the migration table in docs/beta-operations.md: ${missing.join(', ')}`)
})

test('the guide lists no migration that does not exist, and its rollback column matches the rollback folder', () => {
  const have = new Set(migrations.map(name => name.replace(/\.sql$/, '')))
  const rollbacks = new Set(readdirSync('supabase/rollback').map(name => name.replace(/\.rollback\.sql$/, '')))
  const rows = [...guide.matchAll(/^\s*\| `(\d{4}_[a-z0-9_]+)` \|.*\| (yes|no) \|$/gm)]
  assert.ok(rows.length >= 13)
  for (const [, name, rollback] of rows) {
    assert.ok(have.has(name), `${name} is in the guide but not in supabase/migrations`)
    assert.equal(rollbacks.has(name) ? 'yes' : 'no', rollback, `${name}: rollback column`)
  }
})
