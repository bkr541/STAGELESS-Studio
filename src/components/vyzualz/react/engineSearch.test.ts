import { describe, expect, it } from 'vitest'
import { normalizeEngineSearchQuery } from './engineSearch'
import { REACT_ENGINE_CATALOG, REACT_ENGINE_IDS } from './reactEngineCatalog'
import { HELP_SEARCH_ENTRIES } from '../help/helpSearchEntries'
import { searchHelpEntries } from '../help/searchHelpEntries'
import { DEFAULT_STORE_QUERY, MOCK_STORE_CATALOG, matchStoreItems, storeEngineNames } from '../presetManager/storeCatalog'
import { presetMatchesDiscoveryQuery } from './presetDiscovery'

describe('Cinema product name compatibility', () => {
  it('renames the live engine without reusing the retired identity', () => {
    expect(REACT_ENGINE_CATALOG.cinema2).toMatchObject({ id: 'cinema2', label: 'Cinema', shortLabel: 'Cinema' })
    expect(REACT_ENGINE_CATALOG.cinema.label).toBe('Legacy Cinema')
    expect(REACT_ENGINE_IDS).toContain('cinema2')
    expect(REACT_ENGINE_IDS).not.toContain('cinema')
  })

  it.each(['Cinema 2.0', 'CINEMA 2', 'cinema2'])('keeps %s searchable in help and presets', alias => {
    expect(searchHelpEntries(alias, HELP_SEARCH_ENTRIES)).toEqual(searchHelpEntries('Cinema', HELP_SEARCH_ENTRIES))
    expect(presetMatchesDiscoveryQuery(`${alias} portal`, { name: 'Cinema portal' })).toBe(true)
    expect(presetMatchesDiscoveryQuery(`${alias} custom`, { name: 'Cinema 2.0 custom' })).toBe(true)
    expect(matchStoreItems(MOCK_STORE_CATALOG, { ...DEFAULT_STORE_QUERY, text: alias }))
      .toEqual(matchStoreItems(MOCK_STORE_CATALOG, { ...DEFAULT_STORE_QUERY, text: 'Cinema' }))
  })

  it('accepts an old engine-name filter while displaying only the new store label', () => {
    const renamed = matchStoreItems(MOCK_STORE_CATALOG, { ...DEFAULT_STORE_QUERY, engine: 'Cinema' })
    expect(renamed.length).toBeGreaterThan(0)
    expect(matchStoreItems(MOCK_STORE_CATALOG, { ...DEFAULT_STORE_QUERY, engine: 'Cinema 2.0' })).toEqual(renamed)
    expect(storeEngineNames(MOCK_STORE_CATALOG)).toContain('Cinema')
    expect(storeEngineNames(MOCK_STORE_CATALOG)).not.toContain('Cinema 2.0')
  })

  it('leaves stored IDs and unrelated version strings untouched', () => {
    for (const value of ['drmvyz.cinema2.portal', 'cinema2Workspace', 'Cinema 2.1', 'Cinema 20']) {
      expect(normalizeEngineSearchQuery(value)).toBe(value)
    }
  })
})

describe('Sound Drawing product name compatibility', () => {
  it('renames only the live display name and distinguishes the retired engine', () => {
    expect(REACT_ENGINE_CATALOG.xyScope).toMatchObject({ id: 'xyScope', label: 'Sound Drawing', shortLabel: 'Draw' })
    expect(REACT_ENGINE_CATALOG.oscilloscope.label).toBe('Legacy Sound Drawing')
    expect(REACT_ENGINE_IDS).toContain('xyScope')
    expect(REACT_ENGINE_IDS).not.toContain('oscilloscope')
  })

  it.each(['Sound Drawing XY', 'SOUND DRAWING XY', 'sound drawing xy'])('keeps %s searchable', alias => {
    expect(searchHelpEntries(alias, HELP_SEARCH_ENTRIES)).toEqual(searchHelpEntries('Sound Drawing', HELP_SEARCH_ENTRIES))
    expect(searchHelpEntries(alias, HELP_SEARCH_ENTRIES).map(entry => entry.title)).toContain('Sound Drawing')
    expect(presetMatchesDiscoveryQuery(`${alias} custom`, { name: 'Sound Drawing custom' })).toBe(true)
    expect(presetMatchesDiscoveryQuery('Sound Drawing custom', { name: `${alias} custom` })).toBe(true)
    const renamed = matchStoreItems(MOCK_STORE_CATALOG, { ...DEFAULT_STORE_QUERY, engine: 'Sound Drawing' })
    expect(renamed.length).toBeGreaterThan(0)
    expect(matchStoreItems(MOCK_STORE_CATALOG, { ...DEFAULT_STORE_QUERY, engine: alias })).toEqual(renamed)
  })

  it('preserves technical XY queries and stored identities', () => {
    for (const value of ['xyScope', 'xyScopeSettings', 'oscilloscope', 'soundDrawing', 'XY waveform']) {
      expect(normalizeEngineSearchQuery(value)).toBe(value)
    }
  })
})
