// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { PresetManagerRecord } from '../../components/vyzualz/presetManager/presetManagerCatalog'
import { PRESET_MANAGER_PRESETS } from '../../components/vyzualz/presetManager/presetManagerCatalog'
import { auditSceneTraits, detectedSceneTraits, sceneTraitMigration } from './sceneTraitAudit'
import declarations from './sceneTraits.json'

const directory = 'supabase/migrations'
const migrations = readdirSync(directory).filter(name => name.endsWith('.sql')).map(name => ({ name, sql: readFileSync(`${directory}/${name}`, 'utf8') }))
const lines = (traits: ReadonlyArray<{ engine: string; scene: string; trait: string }>) => traits.map(t => `${t.engine} ${t.scene} ${t.trait}`)

describe('scene traits', () => {
  // A failure here means a scene was added or changed: run `npm run scene-traits`.
  it('has an entry for every shipped scene and a migration for every trait each one has', () => {
    const { undeclared, missing, stale } = auditSceneTraits(declarations, migrations)
    expect(undeclared.map(record => `${record.artwork} ${record.sourceId}`), 'scenes with no entry: npm run scene-traits').toEqual([])
    expect(lines(missing), 'traits no migration adds: npm run scene-traits').toEqual([])
    expect(lines(stale), 'input traits a scene no longer has: npm run scene-traits').toEqual([])
  })

  it('reads Custom Media, Custom Text and Custom 3D Model from a scene\'s own code', () => {
    const detected = (id: string) => detectedSceneTraits(PRESET_MANAGER_PRESETS.find(record => record.sourceId === `drmvyz.cinema2.${id}`)!)
    expect(detected('circuit-breaker')).toEqual(['custom-image'])
    expect(detected('typepop')).toEqual(['custom-text', 'custom-model'])
  })

  it('writes a migration that settles a new scene, then one that takes a removed input away', () => {
    const scene = (canIntegrateUserMedia: boolean) => ({ artwork: 'canvas', sourceId: 'canvas-new', canIntegrateUserMedia }) as PresetManagerRecord
    const declared = { canvas: { 'canvas-new': ['shader'] } }
    const added = auditSceneTraits(declared, [], [scene(true)])
    expect(lines(added.missing)).toEqual(['canvas canvas-new custom-image', 'canvas canvas-new shader'])
    const first = { name: '0001.sql', sql: sceneTraitMigration(added.missing, added.stale) }
    expect(auditSceneTraits(declared, [first], [scene(true)])).toEqual({ undeclared: [], missing: [], stale: [] })

    const removed = auditSceneTraits(declared, [first], [scene(false)])
    expect(lines(removed.stale)).toEqual(['canvas canvas-new custom-image'])
    const second = { name: '0002.sql', sql: sceneTraitMigration(removed.missing, removed.stale) }
    expect(auditSceneTraits(declared, [second, first], [scene(false)])).toEqual({ undeclared: [], missing: [], stale: [] })
  })
})
