// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppIcon, AppIconAppearanceContext } from './AppIcon'
import { APP_ICON_INVENTORY } from './__fixtures__/appIconInventory'
import { LINE_GLYPHS, type LineGlyphKind } from './lineGlyphs'
import { SUPPLIED_GLYPHS, type SuppliedGlyphKind } from './suppliedGlyphs'

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

describe('approved production icons', () => {
  it('uses different monoline artwork only inside the opt-in study', async () => {
    await act(async () => root.render(<><AppIcon kind="tap" /><AppIconAppearanceContext.Provider value="outline"><AppIcon kind="tap" size={20} /></AppIconAppearanceContext.Provider></>))
    const [production, study] = container.querySelectorAll('svg')
    expect(production.getAttribute('viewBox')).toBe('0 0 32 32')
    expect(study.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(study.style.fill).toBe('none')
    expect(study.querySelector('path')?.getAttribute('d')).not.toBe(production.querySelector('path')?.getAttribute('d'))
  })

  it('preserves artwork across sizes for every inventoried production icon', async () => {
    const kinds = [...new Set(APP_ICON_INVENTORY.map(icon => icon.kind))]
    await act(async () => root.render(<>{kinds.map(kind => (
      <div key={kind}><AppIcon kind={kind} /><AppIcon kind={kind} size={36} /></div>
    ))}</>))
    for (const pair of container.children) {
      const [production, gallery] = pair.querySelectorAll('svg')
      expect(production.getAttribute('viewBox')).toBe('0 0 32 32')
      expect(production.getAttribute('aria-hidden')).toBe('true')
      expect(production.getAttribute('width')).toBe('18')
      expect(gallery.getAttribute('width')).toBe('36')
      expect([...production.querySelectorAll('path')].map(path => path.getAttribute('d')))
        .toEqual([...gallery.querySelectorAll('path')].map(path => path.getAttribute('d')))
      const glyph = ['app-icon--carbon', 'app-icon--line', 'app-icon--supplied'].some(name => production.classList.contains(name))
      expect(production.querySelector(glyph ? '.app-icon__glyph path' : '.app-icon__signal')?.getAttribute('d')).toBeTruthy()
    }
  })

  it('preserves caller sizing, color, hooks and animation classes on a Carbon glyph while protecting its fill', async () => {
    await act(async () => root.render(<AppIcon kind="devices" size={16} color="red" className="header-ring" signalClassName="header-spin" style={{ opacity: 0.5, strokeWidth: 9, fill: 'none', stroke: 'red' }} data-testid="activity" />))
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('width')).toBe('16')
    expect(svg.getAttribute('color')).toBe('red')
    expect(svg.classList.contains('header-ring')).toBe(true)
    expect(svg.classList.contains('app-icon--carbon')).toBe(true)
    expect(svg.getAttribute('data-testid')).toBe('activity')
    expect(svg.style.opacity).toBe('0.5')
    expect(svg.style.fill).toBe('currentcolor')
    expect(svg.style.stroke).toBe('none')
    expect(svg.querySelector('.app-icon__glyph.header-spin path')).not.toBeNull()
  })

  it('preserves caller sizing, color, hooks and animation classes on a redrawn icon while protecting its strokes', async () => {
    await act(async () => root.render(<AppIcon kind="rekordbox" size={16} color="red" className="header-ring" signalClassName="header-spin" style={{ opacity: 0.5, strokeWidth: 9, fill: 'red' }} data-testid="activity" />))
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('width')).toBe('16')
    expect(svg.getAttribute('color')).toBe('red')
    expect(svg.classList.contains('header-ring')).toBe(true)
    expect(svg.style.strokeWidth).toBe('3.35')
    expect(svg.style.fill).toBe('none')
    expect(svg.querySelector('.app-icon__glyph.header-spin path')).not.toBeNull()
  })

  it('draws the supplied artwork in the control\'s ink, keeping each part\'s own fill and line weight', async () => {
    const kinds = Object.keys(SUPPLIED_GLYPHS) as SuppliedGlyphKind[]
    await act(async () => root.render(<>{kinds.map(kind => <AppIcon key={kind} kind={kind} size={16} />)}</>))
    const drawn = [...container.querySelectorAll('svg')]
    expect(drawn.map(svg => svg.querySelectorAll('path').length)).toEqual(kinds.map(kind => SUPPLIED_GLYPHS[kind].length))
    for (const path of container.querySelectorAll('path')) {
      expect(['currentcolor', 'none']).toContain(path.style.fill.toLowerCase())
      expect(['currentcolor', 'none']).toContain(path.style.stroke.toLowerCase())
    }
    const timeline = container.querySelector('[data-app-icon="trackTimeline"]')!
    expect(new Set([...timeline.querySelectorAll('path')].map(path => path.style.strokeWidth))).toEqual(new Set(['3.35', '', '2.8']))
  })

  it('fills the favourite star and leaves the unfavourite one an outline', async () => {
    await act(async () => root.render(<><AppIcon kind="star" /><AppIcon kind="starOff" /></>))
    const [filled, outline] = container.querySelectorAll('svg path')
    expect(filled.getAttribute('fill')).toBe('currentColor')
    expect(outline.hasAttribute('fill')).toBe(false)
  })

  it('draws the redrawn icons in one ink and line weight, also inside the outline study', async () => {
    const kinds = Object.keys(LINE_GLYPHS) as LineGlyphKind[]
    await act(async () => root.render(<AppIconAppearanceContext.Provider value="outline">{kinds.map(kind => <AppIcon key={kind} kind={kind} />)}</AppIconAppearanceContext.Provider>))
    const drawn = [...container.querySelectorAll('svg')]
    expect(drawn).toHaveLength(kinds.length)
    for (const svg of drawn) {
      expect(svg.classList.contains('app-icon--line')).toBe(true)
      expect(svg.getAttribute('viewBox')).toBe('0 0 32 32')
      expect(svg.style.strokeWidth).toBe('3.35')
      expect(svg.querySelector('.app-icon__signal')).toBeNull()
    }
  })
})
