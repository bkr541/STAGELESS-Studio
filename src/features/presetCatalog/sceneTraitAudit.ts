/**
 * Keeps scene cards' traits in step with the scenes. A scene's traits are what its code takes (Custom Text, Custom 3D Model, Custom Media)
 * plus what is written down for it in sceneTraits.json. Migrations put them in the database; sceneTraitAudit.test.ts fails when one is
 * missing, and `npm run scene-traits` writes and applies the migration that fixes it.
 */
import { PRESET_MANAGER_PRESETS, type PresetManagerRecord } from '../../components/vyzualz/presetManager/presetManagerCatalog'
import { findCinema2UserModelParameter } from '../../components/vyzualz/react/Cinema2ModelSourcePanel'
import type { Cinema2NativePresetManifest } from '../../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import { readCinema2SourceInputRole } from '../../components/vyzualz/cinema2/parameters/Cinema2InspectorModel'
import { isCinema2TextPreset } from '../../components/vyzualz/cinema2/text/Cinema2TextConfiguration'

/** Trait ids in `preset_traits`, with the labels migration 0078 matched them by. */
export const INPUT_TRAITS: Readonly<Record<string, string>> = Object.freeze({
  'custom text': 'custom-text',
  'custom 3d model': 'custom-model',
  'custom media': 'custom-image',
})
const INPUT_TRAIT_IDS: ReadonlySet<string> = new Set(Object.values(INPUT_TRAITS))

/** `{ engine: { sceneKey: [trait ids the code cannot show] } }`. Every shipped scene has an entry, even an empty one. */
export type SceneTraitDeclarations = Record<string, Record<string, string[]>>

export interface SceneTrait { engine: string; scene: string; trait: string }
const keyOf = (t: SceneTrait) => `${t.engine}|${t.scene}|${t.trait}`
const fromKey = (key: string): SceneTrait => { const [engine, scene, trait] = key.split('|') as [string, string, string]; return { engine, scene, trait } }

/** The input traits a scene's own code shows it takes. */
export function detectedSceneTraits(record: Readonly<PresetManagerRecord>): string[] {
  if (record.artwork === 'canvas') return record.canIntegrateUserMedia ? ['custom-image'] : []
  // PixGrid, Headliner and LaserDMX media inputs differ per scene, so they are declared in sceneTraits.json.
  if (record.artwork !== 'cinema2') return []
  const manifest = record.sourceData as unknown as Readonly<Cinema2NativePresetManifest>
  const takesText = isCinema2TextPreset(manifest.id) || (manifest.parameters ?? []).some(parameter =>
    parameter.exposure !== 'hidden' && parameter.exposure !== 'diagnostic' && readCinema2SourceInputRole(parameter.metadata) !== null)
  return [
    ...(takesText ? ['custom-text'] : []),
    ...(findCinema2UserModelParameter(manifest) ? ['custom-model'] : []),
    ...(record.canIntegrateUserMedia ? ['custom-image'] : []),
  ]
}

/** The trait assignments the migrations leave behind, applied in file order. */
export function migratedSceneTraits(migrations: ReadonlyArray<{ name: string; sql: string }>): Set<string> {
  const assigned = new Set<string>()
  const traitId = (value: string) => INPUT_TRAITS[value] ?? value
  for (const { sql } of [...migrations].sort((a, b) => a.name.localeCompare(b.name))) {
    for (const statement of sql.replace(/--.*$/gm, '').split(';')) {
      if (!statement.includes('preset_trait_assignments')) continue
      const removes = /DELETE\s+FROM\s+public\.preset_trait_assignments/i.test(statement)
      const rows = [
        ...statement.matchAll(/\(\s*'([^']+)',\s*'([^']+)',\s*'([^']+)'\s*\)/g),
        // One scene picked out by label, as in 0079.
        ...statement.matchAll(/SELECT\s+'([^']+)',\s*'([^']+)',\s*trait\.id[\s\S]*?btrim\(trait\.label\)\)\s*=\s*'([^']+)'/g),
      ]
      for (const [, engine, scene, trait] of rows) {
        const key = keyOf({ engine: engine!, scene: scene!, trait: traitId(trait!) })
        if (removes) assigned.delete(key)
        else assigned.add(key)
      }
    }
  }
  return assigned
}

export function auditSceneTraits(
  declarations: Readonly<SceneTraitDeclarations>,
  migrations: ReadonlyArray<{ name: string; sql: string }>,
  records: ReadonlyArray<Readonly<PresetManagerRecord>> = PRESET_MANAGER_PRESETS,
): { undeclared: PresetManagerRecord[]; missing: SceneTrait[]; stale: SceneTrait[] } {
  const migrated = migratedSceneTraits(migrations)
  const wanted = new Set<string>()
  const shipped = new Set<string>()
  const undeclared: PresetManagerRecord[] = []
  for (const record of records) {
    const engine = record.artwork, scene = record.sourceId
    shipped.add(`${engine}|${scene}`)
    const declared = declarations[engine]?.[scene]
    if (!declared) undeclared.push(record)
    for (const trait of new Set([...detectedSceneTraits(record), ...declared ?? []])) wanted.add(keyOf({ engine, scene, trait }))
  }
  return {
    undeclared,
    missing: [...wanted].filter(key => !migrated.has(key)).map(fromKey),
    // Only a shipped scene's input traits are ever taken away; look traits and removed scenes are left alone.
    stale: [...migrated].filter(key => !wanted.has(key)).map(fromKey)
      .filter(t => INPUT_TRAIT_IDS.has(t.trait) && shipped.has(`${t.engine}|${t.scene}`)),
  }
}

/** The migration that adds what is missing and takes away input traits a scene no longer has. */
export function sceneTraitMigration(missing: ReadonlyArray<SceneTrait>, stale: ReadonlyArray<SceneTrait>): string {
  const quote = (value: string) => `'${value.replace(/'/g, "''")}'`
  const rows = (traits: ReadonlyArray<SceneTrait>) => traits.map(t => `  (${quote(t.engine)}, ${quote(t.scene)}, ${quote(t.trait)})`).sort().join(',\n')
  const parts = ['-- Scene traits, written by `npm run scene-traits` from the scenes\' code and src/features/presetCatalog/sceneTraits.json.']
  if (missing.length) {
    const ids = [...new Set(missing.map(t => t.trait))].sort()
    parts.push(`DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(wanted, ', ') INTO missing
  FROM unnest(ARRAY[${ids.map(quote).join(', ')}]) AS wanted
  WHERE NOT EXISTS (SELECT 1 FROM public.preset_traits t WHERE t.id = wanted);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Missing scene trait(s): %. Create them on the admin Traits page first.', missing;
  END IF;
END
$$;`, `INSERT INTO public.preset_trait_assignments (engine_id, preset_key, trait_id) VALUES
${rows(missing)}
ON CONFLICT (engine_id, preset_key, trait_id) DO NOTHING;`)
  }
  if (stale.length) parts.push(`DELETE FROM public.preset_trait_assignments WHERE (engine_id, preset_key, trait_id) IN (
${rows(stale)}
);`)
  return `${parts.join('\n\n')}\n`
}
