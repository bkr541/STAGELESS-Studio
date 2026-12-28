import { describe, expect, it } from 'vitest'
import { DEFAULT_REACT_PRESETS } from '../ReactTypes'
import {
  filterReactPresetLibrary,
  readReactPresetFavorites,
  sanitizeReactPresetFavorites,
  writeReactPresetFavorites,
} from '../reactPresetLibraryState'

function createMemoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null,
    removeItem: key => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
}

describe('React preset library state', () => {

  it('keeps all-engine browsing explicit and favorites engine-agnostic', () => {
    const cinematic = DEFAULT_REACT_PRESETS.find(preset => preset.engine === 'cinematicPortal')!
    const pixGrid = DEFAULT_REACT_PRESETS.find(preset => preset.engine === 'pixGrid')!
    const favorites = new Set([cinematic.id, pixGrid.id])

    expect(filterReactPresetLibrary(DEFAULT_REACT_PRESETS, 'pixGrid', 'all', favorites))
      .toHaveLength(DEFAULT_REACT_PRESETS.length)
    expect(filterReactPresetLibrary(DEFAULT_REACT_PRESETS, 'pixGrid', 'favorites', favorites).map(preset => preset.id))
      .toEqual([cinematic.id, pixGrid.id])
  })

  it('persists unique favorite ids and tolerates malformed storage', () => {
    const storage = createMemoryStorage()
    writeReactPresetFavorites(['one', 'two', 'one'], storage)
    expect(readReactPresetFavorites(storage)).toEqual(['one', 'two'])

    storage.setItem('drmvyz.reactPresetFavorites.v1', '{not-json')
    expect(readReactPresetFavorites(storage)).toEqual([])
  })

  it('removes retired and ghost favorites without disturbing valid order', () => {
    const storage = createMemoryStorage()
    const valid = DEFAULT_REACT_PRESETS.slice(0, 2).map(preset => preset.id)
    writeReactPresetFavorites([
      valid[1],
      'preset-nl-acid-magenta',
      'missing-preset',
      valid[0],
      valid[1],
    ], storage)

    expect(sanitizeReactPresetFavorites(valid, storage)).toEqual([valid[1], valid[0]])
    expect(readReactPresetFavorites(storage)).toEqual([valid[1], valid[0]])
  })
})
