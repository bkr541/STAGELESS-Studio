// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EngineDropdownStudies } from './EngineDropdownStudies'
import { REACT_ENGINE_CATALOG, REACT_ENGINE_IDS } from '../reactEngineCatalog'

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('Layout Lab engine dropdown studies', () => {
  it('shows the existing studies and the five selected HTML rows with every engine choice', async () => {
    await act(async () => root.render(<EngineDropdownStudies />))
    const rows = [...host.querySelectorAll<HTMLElement>('[data-engine-study]')]
    expect(rows.map(row => row.dataset.engineStudy)).toEqual(['rail', 'tile', 'wash', 'grid', 'inset', 'cinema-still', 'film-gate', 'sleeve', 'lightbox',
      'luminous-performance-fields', 'engine-architecture-diagrams', 'minimal-dark-material-surfaces', 'branded-abstract-worlds', 'prismatic-optics', 'cinema-concepts'])
    expect(rows.filter(row => row.dataset.engineStudySourceRow).map(row => row.dataset.engineStudySourceRow)).toEqual(['1', '2', '3', '5', '6'])
    for (const row of rows) {
      if (row.dataset.engineStudy === 'cinema-concepts') continue
      const cards = [...row.querySelectorAll<HTMLButtonElement>('button[role="option"]')]
      expect(cards.map(card => card.dataset.engine)).toEqual([...REACT_ENGINE_IDS])
      expect(cards.map(card => card.querySelector('.rv-engine-dropdown-label')?.textContent)).toEqual(REACT_ENGINE_IDS.map(id => REACT_ENGINE_CATALOG[id].label))
      if (row.dataset.engineStudyArtwork === 'true') {
        const sources = cards.map(card => card.querySelector('img')?.getAttribute('src'))
        expect(sources.every(Boolean)).toBe(true)
        expect(new Set(sources).size).toBe(REACT_ENGINE_IDS.length)
        if (row.dataset.engineStudySourceRow) {
          expect(sources).toEqual(REACT_ENGINE_IDS.map(id => `/layout-lab/engine-backgrounds/${row.dataset.engineStudy}-${id}.svg`))
        } else {
          expect(cards.find(card => card.dataset.engine === 'headliner')?.querySelector('img')?.getAttribute('src')).toBe('/layout-lab/headliner.png')
        }
      } else {
        expect(cards.every(card => card.querySelector('.rv-engine-dropdown-icon svg'))).toBe(true)
      }
    }
  })

  it('appends six distinct Cinema concepts and keeps their selection local', async () => {
    await act(async () => root.render(<EngineDropdownStudies />))
    const row = host.querySelector('[data-engine-study="cinema-concepts"]')!
    expect(host.querySelector('.ll-eng-studies')?.lastElementChild).toBe(row)
    const cards = [...row.querySelectorAll<HTMLButtonElement>('[data-cinema-concept]')]
    expect(cards.map(card => card.dataset.cinemaConcept)).toEqual(['miniature-scene', 'transforming-sculpture', 'architectural-world', 'particle-environment', 'sculptural-typography', 'scene-transformation'])
    expect(cards.every(card => card.dataset.engine === 'cinema2' && card.querySelector('.rv-engine-dropdown-label')?.textContent === 'Cinema')).toBe(true)
    expect(new Set(cards.map(card => card.querySelector('img')?.getAttribute('src'))).size).toBe(6)
    await act(async () => cards[3].click())
    expect(cards.map(card => card.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false', 'true', 'false', 'false'])
    expect(host.querySelector('[data-engine-study-item="rail-cinema2"]')?.getAttribute('aria-selected')).toBe('true')
  })

  it('keeps selection local to each row', async () => {
    await act(async () => root.render(<EngineDropdownStudies />))
    const item = (row: string, engine: string) => host.querySelector<HTMLButtonElement>(`[data-engine-study-item="${row}-${engine}"]`)!
    expect(item('rail', 'cinema2').getAttribute('aria-selected')).toBe('true')
    await act(async () => item('rail', 'canvas').click())
    expect(item('rail', 'canvas').getAttribute('aria-selected')).toBe('true')
    expect(item('rail', 'cinema2').getAttribute('aria-selected')).toBe('false')
    expect(item('inset', 'cinema2').getAttribute('aria-selected')).toBe('true')
    await act(async () => item('prismatic-optics', 'headliner').click())
    expect(item('prismatic-optics', 'headliner').getAttribute('aria-selected')).toBe('true')
    expect(item('prismatic-optics', 'cinema2').getAttribute('aria-selected')).toBe('false')
    expect(item('branded-abstract-worlds', 'cinema2').getAttribute('aria-selected')).toBe('true')
    expect(item('rail', 'canvas').getAttribute('aria-selected')).toBe('true')
  })
})
