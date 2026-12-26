// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_ICON_KINDS, UNUSED_APP_ICON_KINDS } from '../../../components/shared/icons/AppIcon'
import { iconFiles } from './exportIcons'
import { ICON_CATALOG, stepperEntries } from './iconCatalog'
import { IconsTab } from './IconsTab'
import usage from './iconUsage.generated.json'

const publications = vi.hoisted(() => ({ fetch: vi.fn<() => Promise<string[]>>(), set: vi.fn<(id: string, on: boolean) => Promise<void>>() }))
vi.mock('./iconPublicationsApi', () => ({ fetchPublishedIcons: publications.fetch, setIconPublished: publications.set }))
beforeEach(() => {
  publications.fetch.mockReset().mockResolvedValue([])
  publications.set.mockReset().mockResolvedValue(undefined)
})

let cleanup: (() => void) | null = null
afterEach(() => { cleanup?.(); cleanup = null })

function mount() {
  const container = document.createElement('div'); document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(<IconsTab />))
  cleanup = () => { act(() => root.unmount()); container.remove() }
  return container
}

describe('Admin → Design → Icons', () => {
  it('lists every icon under column headers and switches to a grid', () => {
    const view = mount()
    expect([...view.querySelectorAll('.adm-icon-table th')].map(th => th.textContent)).toEqual(['Icon', 'States', 'Set', 'Page', 'File type', 'Source', 'Published'])
    expect(view.querySelectorAll('.adm-icon-table tbody tr')).toHaveLength(ICON_CATALOG.length)
    act(() => view.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(view.querySelector('.adm-icon-table')).toBeNull()
    expect(view.querySelectorAll('.adm-icon-grid > li')).toHaveLength(ICON_CATALOG.length)
    expect(view.querySelector('[aria-label="List view"]')).not.toBeNull()
  })

  it('marks an icon Published in either view, and undoes the mark if it cannot be saved', async () => {
    publications.fetch.mockResolvedValue(['interface/cart'])
    const view = mount()
    await act(async () => { await Promise.resolve() })
    const box = (id: string) => view.querySelector<HTMLInputElement>(`[data-icon-id="${id}"] input[type="checkbox"]`)!
    expect(box('interface/cart').checked).toBe(true)
    expect(box('interface/delete').checked).toBe(false)
    await act(async () => { box('interface/delete').click() })
    expect(publications.set).toHaveBeenLastCalledWith('interface/delete', true)
    expect(box('interface/delete').checked).toBe(true)

    act(() => view.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(box('interface/delete').checked).toBe(true)
    publications.set.mockRejectedValue(new Error('offline'))
    await act(async () => { box('interface/cart').click() })
    expect(publications.set).toHaveBeenLastCalledWith('interface/cart', false)
    expect(box('interface/cart').checked).toBe(true)
  })

  it('keeps the checkboxes off when the marks cannot be read', async () => {
    publications.fetch.mockRejectedValue(new Error("Could not find the table 'public.admin_icon_publications' in the schema cache"))
    const view = mount()
    await act(async () => { await Promise.resolve() })
    expect([...view.querySelectorAll<HTMLInputElement>('.adm-icon-published input')].every(input => input.disabled)).toBe(true)
  })

  it('lists the pages for each icon and filters by page', () => {
    const view = mount()
    const rows = () => [...view.querySelectorAll<HTMLTableRowElement>('.adm-icon-table tbody tr')]
    const cart = view.querySelector('[data-icon-id="interface/cart"] .adm-icon-pages')
    expect(cart?.textContent).toBe('Scene Manager')
    const choose = (label: string) => {
      act(() => view.querySelector<HTMLButtonElement>('.adm-icon-filter--page button')!.click())
      act(() => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent === label)!.click())
    }
    choose('Show Manager')
    expect(rows().length).toBeGreaterThan(0)
    expect(rows().length).toBeLessThan(ICON_CATALOG.length)
    expect(rows().every(row => row.querySelector('.adm-icon-pages')!.textContent!.split(', ').includes('Show Manager'))).toBe(true)
    choose('Not on any page')
    expect(rows().length).toBeGreaterThan(0)
    expect(rows().every(row => row.querySelector('.adm-icon-pages')!.textContent === 'Not on any page')).toBe(true)
  })

  it('draws each other state of an icon in its row, in both views', () => {
    const view = mount()
    const states = (id: string) => [...view.querySelectorAll(`[data-icon-id="${id}"] [data-icon-state]`)].map(node => node.getAttribute('data-icon-state'))
    expect(states('interface/delete')).toEqual(expect.arrayContaining(['Default', 'Hover', 'Disabled', 'Danger']))
    expect(states('navigation/navPreset')).toEqual(['Default', 'Hover', 'Active'])
    act(() => view.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(states('navigation/navPreset')).toEqual(['Default', 'Hover', 'Active'])
  })

  it('has page data only for icons that are listed', () => {
    const ids = new Set(ICON_CATALOG.map(icon => icon.id))
    // The stepper's two are left out of the catalog here, because the test runner empties CSS imports.
    const unknown = Object.keys(usage.icons).filter(id => !ids.has(id) && !id.startsWith('control/stepper-'))
    expect(unknown, 'run npm run icons:usage').toEqual([])
    expect(Object.keys(usage.states).filter(id => !ids.has(id) && !id.startsWith('control/stepper-')), 'run npm run icons:usage').toEqual([])
    for (const list of Object.values(usage.icons)) expect(list.every(page => usage.pages.includes(page))).toBe(true)
  })

  it('has one entry per id, covering every set', () => {
    const ids = ICON_CATALOG.map(icon => icon.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(ICON_CATALOG.map(icon => icon.set)).size).toBe(7)
    expect(ICON_CATALOG.filter(icon => icon.set === 'Scene Trait')).toHaveLength(6)
    // The test runner empties CSS imports, so the stylesheet is read directly here.
    const css = readFileSync(join(process.cwd(), 'src/components/vyzualz/react/controls/canonicalControls.css'), 'utf8')
    expect(stepperEntries(css).map(icon => icon.key)).toEqual(['stepper-plus', 'stepper-minus'])
    expect(ICON_CATALOG.filter(icon => icon.set === 'Interface').length).toBe(APP_ICON_KINDS.length - UNUSED_APP_ICON_KINDS.length + 5)
  })

  it('writes a standalone .svg for every icon and each of its states', () => {
    const files = iconFiles(ICON_CATALOG)
    const states = usage.states as Record<string, { name: string }[]>
    const named = ICON_CATALOG.flatMap(icon => [`${icon.id}.svg`, ...(states[icon.id] ?? []).map(state => `${icon.id}--${state.name.toLowerCase().replace(/ /g, '-')}.svg`)])
    expect(Object.keys(files).sort()).toEqual(named.sort())
    for (const [path, svg] of Object.entries(files)) {
      const document_ = new DOMParser().parseFromString(svg, 'image/svg+xml')
      expect(document_.querySelector('parsererror'), path).toBeNull()
      expect(document_.documentElement.nodeName, path).toBe('svg')
      expect(document_.documentElement.namespaceURI, path).toBe('http://www.w3.org/2000/svg')
    }
    expect(document.body.querySelector('[data-icon]')).toBeNull()
  })

  it("writes a state's colour, fade and filter into its file", () => {
    // A file icon: the test runner does not compute SVG paint, so drawn icons' colours are only real in a browser.
    const preset = ICON_CATALOG.find(entry => entry.id === 'navigation/navPreset')!
    const files = iconFiles([preset], {
      'navigation/navPreset': [
        { name: 'Disabled', color: 'rgba(255, 0, 0, 0.5)', opacity: 0.4, in: 'sidebar' },
        { name: 'Active', color: 'rgb(74, 199, 219)', filter: 'drop-shadow(rgba(74, 199, 219, 0.4) 0px 0px 6px)', in: 'sidebar' },
      ],
    })
    const faded = files['navigation/navPreset--disabled.svg']!
    expect(faded).toContain('#ff0000')
    expect(faded).toMatch(/(fill|stroke)-opacity="0.5"/)
    expect(faded).toContain('opacity="0.4"')
    const active = files['navigation/navPreset--active.svg']!
    expect(active).toContain('#4ac7db')
    expect(active).toContain('filter:drop-shadow')
    expect(active).not.toMatch(/#000\b|#000000|black/)
    expect(files['navigation/navPreset.svg']).not.toContain('#4ac7db')
  })

  it('leaves out only the AppIcon kinds that nothing draws', () => {
    const sources: string[] = []
    const walk = (directory: string) => {
      for (const item of readdirSync(directory, { withFileTypes: true })) {
        const path = join(directory, item.name)
        if (item.isDirectory()) { if (!/__tests__|__fixtures__|layoutLab|^dev$|^test$/i.test(item.name)) walk(path) }
        else if (/\.tsx?$/.test(path) && !/\.test\.|LayoutLab|shared\/icons\/(AppIcon|carbonGlyphs|outlineGlyphs)|features\/admin\/design/.test(path)) sources.push(readFileSync(path, 'utf8'))
      }
    }
    walk(join(process.cwd(), 'src'))
    for (const kind of UNUSED_APP_ICON_KINDS) expect(sources.some(source => /icon/i.test(source) && new RegExp(`['"]${kind}['"]`).test(source)), kind).toBe(false)
  })
})
