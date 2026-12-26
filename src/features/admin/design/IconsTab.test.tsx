// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { APP_ICON_KINDS, UNUSED_APP_ICON_KINDS } from '../../../components/shared/icons/AppIcon'
import { iconFiles } from './exportIcons'
import { ICON_CATALOG, stepperEntries } from './iconCatalog'
import { IconsTab } from './IconsTab'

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
    expect([...view.querySelectorAll('.adm-icon-table th')].map(th => th.textContent)).toEqual(['Icon', 'Set', 'File type', 'Source'])
    expect(view.querySelectorAll('.adm-icon-table tbody tr')).toHaveLength(ICON_CATALOG.length)
    act(() => view.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(view.querySelector('.adm-icon-table')).toBeNull()
    expect(view.querySelectorAll('.adm-icon-grid > li')).toHaveLength(ICON_CATALOG.length)
    expect(view.querySelector('[aria-label="List view"]')).not.toBeNull()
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

  it('writes a standalone .svg for every icon', () => {
    const files = iconFiles(ICON_CATALOG)
    expect(Object.keys(files).sort()).toEqual(ICON_CATALOG.map(icon => `${icon.id}.svg`).sort())
    for (const [path, svg] of Object.entries(files)) {
      const document_ = new DOMParser().parseFromString(svg, 'image/svg+xml')
      expect(document_.querySelector('parsererror'), path).toBeNull()
      expect(document_.documentElement.nodeName, path).toBe('svg')
      expect(document_.documentElement.namespaceURI, path).toBe('http://www.w3.org/2000/svg')
    }
    expect(document.body.querySelector('[data-icon]')).toBeNull()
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
