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
    expect(rows.map(row => row.dataset.engineStudy)).toEqual(['scene-current', 'scene-bright', 'scene-underline', 'scene-tag', 'scene-left', 'rail', 'tile', 'wash', 'grid', 'inset', 'cinema-still', 'film-gate', 'sleeve', 'lightbox',
      'luminous-performance-fields', 'engine-architecture-diagrams', 'minimal-dark-material-surfaces', 'branded-abstract-worlds', 'prismatic-optics', 'cinema-concepts', 'canvas-concepts', 'cinema-hybrids', 'cinema-portals', 'cinema-domes'])
    expect(rows.filter(row => row.dataset.engineStudySourceRow).map(row => row.dataset.engineStudySourceRow)).toEqual(['1', '2', '3', '5', '6'])
    for (const row of rows) {
      if (row.dataset.engineStudySceneName !== undefined) {
        const names = [...row.querySelectorAll('.rv-engine-dropdown-preset-value')].map(name => name.textContent)
        expect(row.querySelectorAll('button[role="option"]')).toHaveLength(REACT_ENGINE_IDS.length)
        expect(names.every(name => name?.trim())).toBe(true)
        continue
      }
      if (['cinema-concepts', 'canvas-concepts', 'cinema-hybrids', 'cinema-portals', 'cinema-domes'].includes(row.dataset.engineStudy!)) continue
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
    expect(row.nextElementSibling?.getAttribute('data-engine-study')).toBe('canvas-concepts')
    const cards = [...row.querySelectorAll<HTMLButtonElement>('[data-cinema-concept]')]
    expect(cards.map(card => card.dataset.cinemaConcept)).toEqual(['miniature-scene', 'transforming-sculpture', 'architectural-world', 'particle-environment', 'sculptural-typography', 'scene-transformation'])
    expect(cards.every(card => card.dataset.engine === 'cinema2' && card.querySelector('.rv-engine-dropdown-label')?.textContent === 'Cinema')).toBe(true)
    expect(new Set(cards.map(card => card.querySelector('img')?.getAttribute('src'))).size).toBe(6)
    await act(async () => cards[3].click())
    expect(cards.map(card => card.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false', 'true', 'false', 'false'])
    expect(host.querySelector('[data-engine-study-item="rail-cinema2"]')?.getAttribute('aria-selected')).toBe('true')
    const canvas = host.querySelector('[data-engine-study="canvas-concepts"]')!
    expect(canvas.nextElementSibling?.getAttribute('data-engine-study')).toBe('cinema-hybrids')
    const options = [...canvas.querySelectorAll<HTMLButtonElement>('[data-canvas-concept]')]
    expect(options.map(card => card.dataset.canvasConcept)).toEqual(['layered-media', 'fracture-field', 'particle-imprint', 'liquid-motion', 'kinetic-collage'])
    expect(options.every(card => card.dataset.engine === 'canvas' && card.querySelector('.rv-engine-dropdown-label')?.textContent === 'CANVAS')).toBe(true)
    expect(new Set(options.map(card => card.querySelector('img')?.getAttribute('src'))).size).toBe(5)
    await act(async () => options[2].click())
    expect(options.map(card => card.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false', 'false'])
    expect(cards[3].getAttribute('aria-selected')).toBe('true')
    const hybrids = host.querySelector('[data-engine-study="cinema-hybrids"]')!
    expect(hybrids.nextElementSibling?.getAttribute('data-engine-study')).toBe('cinema-portals')
    const hybridCards = [...hybrids.querySelectorAll<HTMLButtonElement>('[data-cinema-hybrid]')]
    expect(hybridCards.map(card => card.dataset.cinemaHybrid)).toEqual(['core-weave', 'twin-satellites', 'rising-helix', 'fractured-halo', 'ribbon-bridge'])
    expect(hybridCards.every(card => card.dataset.engine === 'cinema2' && card.querySelector('.rv-engine-dropdown-label')?.textContent === 'Cinema')).toBe(true)
    expect(new Set(hybridCards.map(card => card.querySelector('img')?.getAttribute('src'))).size).toBe(5)
    await act(async () => hybridCards[1].click())
    expect(hybridCards.map(card => card.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false', 'false'])
    expect(options[2].getAttribute('aria-selected')).toBe('true')
    const portals = host.querySelector('[data-engine-study="cinema-portals"]')!
    expect(portals.nextElementSibling?.getAttribute('data-engine-study')).toBe('cinema-domes')
    const portalCards = [...portals.querySelectorAll<HTMLButtonElement>('[data-cinema-portal]')]
    expect(portalCards.map(card => card.dataset.cinemaPortal)).toEqual(['world-window', 'vr-horizon', 'infinite-threshold', 'folded-realities', 'worlds-in-motion'])
    expect(portalCards.every(card => card.dataset.engine === 'cinema2' && card.querySelector('.rv-engine-dropdown-label')?.textContent === 'Cinema')).toBe(true)
    expect(new Set(portalCards.map(card => card.querySelector('img')?.getAttribute('src'))).size).toBe(5)
    expect(portalCards.every(card => card.querySelector('img')?.getAttribute('src')?.includes('.svg?'))).toBe(true)
    await act(async () => portalCards[0].click())
    expect(portalCards.map(card => card.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false', 'false'])
    expect(hybridCards[1].getAttribute('aria-selected')).toBe('true')
    const domes = host.querySelector('[data-engine-study="cinema-domes"]')!
    expect(host.querySelector('.ll-eng-studies')?.lastElementChild).toBe(domes)
    const domeCards = [...domes.querySelectorAll<HTMLButtonElement>('[data-cinema-dome]')]
    expect(domeCards).toHaveLength(5)
    await act(async () => domeCards[2].click())
    expect(domeCards.map(card => card.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false', 'false'])
    expect(portalCards[0].getAttribute('aria-selected')).toBe('true')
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
