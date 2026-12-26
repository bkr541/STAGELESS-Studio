import { useCallback } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { registerAccountScopedStore, scopeStorageToAccount } from '../../lib/accountScopedPersistence'
import type { ReactSectionType } from '../../components/vyzualz/react/ReactTypes'

/**
 * Track Section colours (Settings > Appearance > Track Section Colors). Every view that draws a section asks
 * `resolveSectionColor`, so a colour chosen there shows in the Track Map, Track Timeline, Show Manager, Track Manager,
 * Lyric Manager and STAGELESS Link alike.
 */

/** STAGELESS's own section types, in the order they are listed, with the names and colours they start with. */
export const DEFAULT_SECTION_TYPES: ReadonlyArray<{ type: ReactSectionType; name: string; color: string }> = [
  { type: 'intro', name: 'Intro', color: '#61d6aa' },
  { type: 'verse', name: 'Verse', color: '#4ac7db' },
  { type: 'build', name: 'Build', color: '#d8b95a' },
  { type: 'preDrop', name: 'Pre-Drop', color: '#f0a060' },
  { type: 'drop', name: 'Drop', color: '#c0314a' },
  { type: 'breakdown', name: 'Breakdown', color: '#b84fc9' },
  { type: 'bridge', name: 'Bridge', color: '#5b8def' },
  { type: 'outro', name: 'Outro', color: '#80dfc0' },
  { type: 'unknown', name: 'Unknown', color: '#6a7a8a' },
]

export const DEFAULT_SECTION_COLORS = Object.fromEntries(
  DEFAULT_SECTION_TYPES.map(entry => [entry.type, entry.color]),
) as Record<ReactSectionType, string>

/** The colours the picker offers, eight to a row: hues across, light to dark down. Every default above is one of them. */
export const SECTION_COLOR_PRESETS: readonly string[] = [
  '#ffb3b8', '#ffd0a8', '#fff1a8', '#d4f7a1', '#c3f5e3', '#b8f0fa', '#bcd3ff', '#e6c4ff',
  '#ff8088', '#ffb77d', '#ffe45c', '#b2ee5b', '#80dfc0', '#7fe3f5', '#8fb4ff', '#d08cf2',
  '#ff4d5e', '#f0a060', '#ffd000', '#8ad62f', '#61d6aa', '#4ac7db', '#5b8def', '#b84fc9',
  '#e5383b', '#ff8a3d', '#e8b923', '#4fc24a', '#2fc99a', '#22b8e6', '#3b6fe0', '#a855f7',
  '#c0314a', '#f26b1d', '#d8b95a', '#2ea043', '#14b8a6', '#0e96c4', '#2a52be', '#8b3fd6',
  '#96223a', '#c4520f', '#a8861f', '#1f7a34', '#0f8a7e', '#0b7196', '#233f94', '#6a2fa8',
  '#6b1a2c', '#8a3a0c', '#755c14', '#165626', '#0b625a', '#094f6a', '#1c2f6b', '#4b2277',
  '#ff9ecf', '#ff4fa3', '#d6247a', '#ffffff', '#d5dde3', '#a8b4bf', '#6a7a8a', '#46525e',
]

export interface NamedSectionColor {
  id: string
  name: string
  color: string
}

export interface SectionColorSettings {
  /** Only the types whose colour the user changed. */
  typeColors: Partial<Record<ReactSectionType, string>>
  /** The user's own section names. */
  names: NamedSectionColor[]
  /** When these were last edited (ISO), so the newer of two copies wins; null when never edited. */
  changedAt: string | null
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

/** Case, spaces and punctuation do not separate names: "Pre Drop", "pre-drop" and "PREDROP" are one. */
export function normalizeSectionName(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

/** Whether `name` is already a STAGELESS name or one of the user's own (other than `exceptId`). */
export function isSectionNameTaken(name: string, names: readonly NamedSectionColor[], exceptId?: string): boolean {
  const key = normalizeSectionName(name)
  return DEFAULT_SECTION_TYPES.some(entry => normalizeSectionName(entry.name) === key)
    || names.some(entry => entry.id !== exceptId && normalizeSectionName(entry.name) === key)
}

/** The section type for a type string, including the free-form ones analysis can produce. */
export function sectionTypeFor(type: string): ReactSectionType {
  const key = type.toLowerCase().replace(/[^a-z]/g, '')
  const exact = DEFAULT_SECTION_TYPES.find(entry => entry.type.toLowerCase() === key)
  if (exact) return exact.type
  if (key.includes('predrop') || key.includes('prebuild')) return 'preDrop'
  if (key.includes('break')) return 'breakdown'
  if (key.includes('drop')) return 'drop'
  if (key.includes('build') || key.includes('rise')) return 'build'
  if (key.includes('intro')) return 'intro'
  if (key.includes('outro')) return 'outro'
  if (key.includes('bridge')) return 'bridge'
  if (key.includes('verse') || key.includes('chorus') || key.includes('hook')) return 'verse'
  return 'unknown'
}

/**
 * The colour a section is drawn in. Its name decides first: the whole name, then the name without the number STAGELESS
 * appends ("Drop 8" is a Drop). A name that is in neither list falls back to the section's type.
 */
export function resolveSectionColor(
  section: { type: string; label?: string | null },
  settings: Pick<SectionColorSettings, 'typeColors' | 'names'> = useSectionColorStore.getState(),
): string {
  const typeColor = (type: ReactSectionType) => settings.typeColors[type] ?? DEFAULT_SECTION_COLORS[type]
  const label = section.label ?? ''
  for (const candidate of [label, label.replace(/[\s#_-]*\d+\s*$/, '')]) {
    const key = normalizeSectionName(candidate)
    if (!key) continue
    const builtIn = DEFAULT_SECTION_TYPES.find(entry => normalizeSectionName(entry.name) === key)
    if (builtIn) return typeColor(builtIn.type)
    const own = settings.names.find(entry => normalizeSectionName(entry.name) === key)
    if (own) return own.color
  }
  return typeColor(sectionTypeFor(section.type))
}

interface SectionColorState extends SectionColorSettings {
  setTypeColor(type: ReactSectionType, color: string): void
  resetTypeColor(type: ReactSectionType): void
  /** False when the name is empty or already listed. `id` lets a row being typed keep its identity once saved. */
  addName(name: string, color: string, id?: string): boolean
  updateName(id: string, patch: Partial<Pick<NamedSectionColor, 'name' | 'color'>>): void
  removeName(id: string): void
}

export function newSectionNameId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `section-name-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** The time of an edit: always later than the copy being edited, even if that came from a device whose clock runs ahead. */
function editTime(previous: string | null): string {
  return new Date(Math.max(Date.now(), (previous ? Date.parse(previous) : 0) + 1)).toISOString()
}

/** Saved data is user-editable: anything that is not a six-digit colour on a known type or a named entry is dropped. */
export function readSavedSettings(saved: unknown): SectionColorSettings {
  const { typeColors, names, changedAt } = (saved ?? {}) as { typeColors?: unknown; names?: unknown; changedAt?: unknown }
  const settings: SectionColorSettings = {
    typeColors: Object.fromEntries(DEFAULT_SECTION_TYPES.flatMap(({ type }) => {
      const color = (typeColors as Record<string, unknown> | undefined)?.[type]
      return typeof color === 'string' && HEX_COLOR.test(color) ? [[type, color]] : []
    })),
    names: Array.isArray(names)
      ? names.filter((entry): entry is NamedSectionColor => !!entry
        && typeof entry.id === 'string' && typeof entry.name === 'string'
        && typeof entry.color === 'string' && HEX_COLOR.test(entry.color))
      : [],
    changedAt: typeof changedAt === 'string' && Number.isFinite(Date.parse(changedAt)) ? changedAt : null,
  }
  // Colors saved before they synced carry no time: they count as the oldest possible edit.
  if (!settings.changedAt && (settings.names.length || Object.keys(settings.typeColors).length)) settings.changedAt = new Date(0).toISOString()
  return settings
}

const STORAGE_NAME = 'stageless:section-colors'

export const useSectionColorStore = create<SectionColorState>()(persist(
  (set, get) => ({
    typeColors: {},
    names: [],
    changedAt: null,
    setTypeColor(type, color) {
      if (!HEX_COLOR.test(color)) return
      set(state => ({ typeColors: { ...state.typeColors, [type]: color.toLowerCase() }, changedAt: editTime(state.changedAt) }))
    },
    resetTypeColor(type) {
      set(state => {
        const typeColors = { ...state.typeColors }
        delete typeColors[type]
        return { typeColors, changedAt: editTime(state.changedAt) }
      })
    },
    addName(name, color, id = newSectionNameId()) {
      const trimmed = name.trim()
      if (!normalizeSectionName(trimmed) || !HEX_COLOR.test(color) || isSectionNameTaken(trimmed, get().names)) return false
      set(state => ({ names: [...state.names, { id, name: trimmed, color: color.toLowerCase() }], changedAt: editTime(state.changedAt) }))
      return true
    },
    updateName(id, patch) {
      if (patch.color !== undefined && !HEX_COLOR.test(patch.color)) return
      set(state => ({ names: state.names.map(entry => (entry.id === id ? { ...entry, ...patch } : entry)), changedAt: editTime(state.changedAt) }))
    },
    removeName(id) {
      set(state => ({ names: state.names.filter(entry => entry.id !== id), changedAt: editTime(state.changedAt) }))
    },
  }),
  {
    name: STORAGE_NAME,
    version: 1,
    storage: scopeStorageToAccount(createJSONStorage<SectionColorSettings>(() => localStorage)!),
    partialize: state => ({ typeColors: state.typeColors, names: state.names, changedAt: state.changedAt }),
    merge: (saved, current) => ({ ...current, ...readSavedSettings(saved) }),
  },
))

// Saved per signed-in account (lib/accountScopedPersistence.ts).
registerAccountScopedStore(STORAGE_NAME, useSectionColorStore)

/** `resolveSectionColor` for components: they redraw when a colour or name changes. */
export function useSectionColor(): (section: { type: string; label?: string | null }) => string {
  const typeColors = useSectionColorStore(state => state.typeColors)
  const names = useSectionColorStore(state => state.names)
  return useCallback(section => resolveSectionColor(section, { typeColors, names }), [typeColors, names])
}
