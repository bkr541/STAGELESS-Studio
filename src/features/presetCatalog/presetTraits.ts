import { presetMetadataKey } from './presetMetadata'

/** Admin-authored trait definitions and scene assignments (migration 0074). */
export interface PresetTrait {
  id: string
  label: string
  description: string | null
  icon_key: string
  trait_group: string | null
  display_order: number
  active: boolean
  created_at?: string
  updated_at?: string
}

export interface TraitAssignment { engine_id: string; preset_key: string; trait_id: string }

export function indexPresetTraits(traits: readonly PresetTrait[], assignments: readonly TraitAssignment[]): ReadonlyMap<string, readonly PresetTrait[]> {
  const byId = new Map(traits.filter(trait => trait.active).map(trait => [trait.id, trait]))
  const index = new Map<string, PresetTrait[]>()
  for (const assignment of assignments) {
    const trait = byId.get(assignment.trait_id)
    if (!trait) continue
    const key = presetMetadataKey(assignment.engine_id, assignment.preset_key)
    const assigned = index.get(key) ?? []
    if (!assigned.some(item => item.id === trait.id)) assigned.push(trait)
    index.set(key, assigned)
  }
  for (const assigned of index.values()) assigned.sort((a, b) => a.display_order - b.display_order || a.label.localeCompare(b.label))
  return index
}
