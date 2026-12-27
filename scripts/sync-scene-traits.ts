/**
 * `npm run scene-traits`: run after creating or changing a scene.
 *   1. adds any scene that has no entry to src/features/presetCatalog/sceneTraits.json;
 *   2. writes a migration for traits the database is missing, and for input traits a scene no longer has;
 *   3. applies every pending migration to the linked Supabase project (`supabase db push`).
 * Step 3 happens only when a person runs this in a terminal. Scripts and coding agents, and `-- --no-apply`, stop after writing the files.
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const DECLARATIONS = 'src/features/presetCatalog/sceneTraits.json'
const MIGRATIONS = 'supabase/migrations'

// The app modules the scenes are read from expect a browser's storage.
const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => { store.set(key, value) },
  removeItem: (key: string) => { store.delete(key) },
} })
const { auditSceneTraits, detectedSceneTraits, sceneTraitMigration } = await import('../src/features/presetCatalog/sceneTraitAudit')

const declarations = JSON.parse(readFileSync(DECLARATIONS, 'utf8'))
const migrations = readdirSync(MIGRATIONS).filter(name => name.endsWith('.sql')).map(name => ({ name, sql: readFileSync(`${MIGRATIONS}/${name}`, 'utf8') }))

const { undeclared } = auditSceneTraits(declarations, migrations)
if (undeclared.length) {
  for (const record of undeclared) (declarations[record.artwork] ??= {})[record.sourceId] = []
  const sorted = (value: Record<string, unknown>) => Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
  const engines = Object.entries(declarations as Record<string, Record<string, string[]>>).map(([engine, scenes]) => [engine, sorted(scenes)] as const)
  writeFileSync(DECLARATIONS, `${JSON.stringify(sorted(Object.fromEntries(engines)), null, 2)}\n`)
  console.log(`Added to ${DECLARATIONS}. Traits read from the code are automatic; add any others (shader, world, lyrics, …) to the entry and run again:`)
  for (const record of undeclared) console.log(`  ${record.artwork} ${record.sourceId}: ${detectedSceneTraits(record).join(', ') || 'no traits read from the code'}`)
}

const { missing, stale } = auditSceneTraits(declarations, migrations)
if (missing.length || stale.length) {
  const next = Math.max(0, ...migrations.map(m => Number.parseInt(m.name, 10) || 0)) + 1
  const scenes = [...new Set([...missing, ...stale].map(t => t.scene.split('.').pop()!.replace(/[^a-z0-9]+/gi, '_').toLowerCase()))]
  const path = `${MIGRATIONS}/${String(next).padStart(4, '0')}_scene_traits_${scenes.length === 1 ? scenes[0] : 'sync'}.sql`
  writeFileSync(path, sceneTraitMigration(missing, stale), { flag: 'wx' })
  console.log(`Wrote ${path}`)
  for (const t of missing) console.log(`  add     ${t.engine} ${t.scene} ${t.trait}`)
  for (const t of stale) console.log(`  remove  ${t.engine} ${t.scene} ${t.trait}`)
} else console.log('Every scene\'s traits are covered by a migration.')

if (process.argv.includes('--no-apply')) console.log('Nothing was applied to the database (--no-apply).')
else if (!process.stdin.isTTY || !process.stdout.isTTY) console.log('Nothing was applied to the database: run `npm run scene-traits` in a terminal to apply.')
else {
  // Lists what is pending first, so the output records exactly what was applied.
  execFileSync('supabase', ['db', 'push', '--dry-run'], { stdio: 'inherit' })
  execFileSync('supabase', ['db', 'push', '--yes'], { stdio: 'inherit' })
}
process.exit(0)
