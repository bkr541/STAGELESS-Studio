// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { APP_ICON_KINDS, UNUSED_APP_ICON_KINDS } from '../../../components/shared/icons/AppIcon'
import { iconFiles } from './exportIcons'
import { ICON_CATALOG, stepperEntries } from './iconCatalog'
import { IconsTab } from './IconsTab'
import usage from './iconUsage.generated.json'

beforeEach(() => localStorage.clear())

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
    expect([...view.querySelectorAll('.adm-icon-table th')].map(th => th.textContent)).toEqual(['', 'Icon', 'States', 'Set', 'Page', 'File type', 'Source', 'Published'])
    expect(view.querySelectorAll('.adm-icon-table tbody tr')).toHaveLength(ICON_CATALOG.length)
    act(() => view.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(view.querySelector('.adm-icon-table')).toBeNull()
    expect(view.querySelectorAll('.adm-icon-grid > li')).toHaveLength(ICON_CATALOG.length)
    expect(view.querySelector('[aria-label="List view"]')).not.toBeNull()
  })

  it('keeps an icon marked Published, in either view and after reopening the page', () => {
    let view = mount()
    const box = () => view.querySelector<HTMLInputElement>('[data-icon-id="interface/delete"] input[aria-label$=" published"]')!
    expect(box().checked).toBe(false)
    act(() => box().click())
    act(() => view.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(box().checked).toBe(true)

    cleanup!()
    view = mount()
    expect(box().checked).toBe(true)
    act(() => box().click())
    cleanup!()
    view = mount()
    expect(box().checked).toBe(false)
  })

  it('ticks icons for export, one at a time or every one shown', () => {
    const view = mount()
    const box = (label: string) => view.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
    const rowBoxes = () => [...view.querySelectorAll<HTMLInputElement>('.adm-icon-table tbody .adm-cell-check input')]
    const all = () => box('Select all shown icons for export')
    expect(view.textContent).toContain('Export SVGs')
    act(() => rowBoxes()[0]!.click())
    expect(view.textContent).toContain('Export selected (1)')
    expect(all().indeterminate).toBe(true)
    act(() => all().click())
    expect(rowBoxes().every(input => input.checked)).toBe(true)
    expect(view.textContent).toContain(`Export selected (${ICON_CATALOG.length})`)
    act(() => all().click())
    expect(rowBoxes().some(input => input.checked)).toBe(false)
    expect(view.textContent).toContain('Export SVGs')
  })

  it('exports a sidebar icon alone with its own Active drawing', () => {
    const preset = ICON_CATALOG.find(entry => entry.id === 'navigation/navPerformance')!
    const active = ICON_CATALOG.find(entry => entry.id === 'navigation/navPerformanceActive')!
    const states = { [preset.id]: [{ name: 'Active', color: 'rgb(74, 199, 219)', in: 'sidebar' }] }
    const alone = iconFiles([preset], states)[`${preset.id}--active.svg`]
    expect(alone).toBeDefined()
    expect(alone).toBe(iconFiles([preset, active], states)[`${preset.id}--active.svg`])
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
    choose('Left Navigation')
    expect(rows().map(row => row.dataset['iconId'])).toEqual(expect.arrayContaining(['navigation/navReact', 'navigation/navAdmin', 'interface/sliders']))
    expect(rows()).toHaveLength(14)
    const ids = () => rows().map(row => row.dataset['iconId'])
    choose('Notifications Drawer')
    expect(ids().sort()).toEqual(['interface/chevronDown', 'interface/close', 'interface/info', 'interface/open'])
    choose('Header')
    expect(ids()).toEqual(expect.arrayContaining(['interface/save', 'interface/scissors', 'interface/render', 'interface/pixGrid', 'status/health-ok']))
    expect(ids()).not.toContain('interface/userProfile')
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
    expect(new Set(ICON_CATALOG.map(icon => icon.set)).size).toBe(8)
    expect(ICON_CATALOG.filter(icon => icon.set === 'Scene Trait')).toHaveLength(6)
    // The test runner empties CSS imports, so the stylesheet is read directly here.
    const css = readFileSync(join(process.cwd(), 'src/components/vyzualz/react/controls/canonicalControls.css'), 'utf8')
    expect(stepperEntries(css).map(icon => icon.key)).toEqual(['stepper-plus', 'stepper-minus'])
    expect(ICON_CATALOG.filter(icon => icon.set === 'Interface').length).toBe(APP_ICON_KINDS.length - UNUSED_APP_ICON_KINDS.length + 9)
    expect(ICON_CATALOG.filter(icon => icon.set === 'Text Symbol').map(icon => icon.key)).toContain('symbol-times')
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
