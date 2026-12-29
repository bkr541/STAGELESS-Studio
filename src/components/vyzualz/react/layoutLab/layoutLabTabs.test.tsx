// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LayoutLabMockup } from '../LayoutLabMockup'
import { LAYOUT_LAB_STORAGE_KEY } from './layoutLabTabs'

const resizeObserverDescriptor = Object.getOwnPropertyDescriptor(window, 'ResizeObserver')
let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => {
  // Production blueprint artwork uses SVG layout APIs absent from jsdom.
  Object.defineProperty(SVGElement.prototype, 'getScreenCTM', { configurable: true, value: () => null })
  Object.defineProperty(window, 'ResizeObserver', { configurable: true, value: class { observe() {} disconnect() {} } })
  // The Auth mockups draw their animations on canvases, which jsdom cannot draw on.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  window.localStorage.clear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  window.localStorage.clear()
  vi.restoreAllMocks()
  Reflect.deleteProperty(SVGElement.prototype, 'getScreenCTM')
  if (resizeObserverDescriptor) Object.defineProperty(window, 'ResizeObserver', resizeObserverDescriptor)
  else Reflect.deleteProperty(window, 'ResizeObserver')
})
const render = async () => { await act(async () => root.render(<LayoutLabMockup />)) }
const tab = (index: number) => host.querySelector<HTMLButtonElement>(`#layout-lab-tab-${String(index).padStart(2, '0')}`)!
const input = () => host.querySelector<HTMLInputElement>('.ll-tab-name-input')!
async function type(value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), value)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function key(value: string) {
  await act(async () => input().dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true })))
}

describe('persistent Layout Lab tabs', () => {
  it('adds the Notice Cards tab with its own permanent id', async () => {
    await render()
    expect(tab(22).textContent).toBe('Notice Cards')
    expect(host.querySelector('#layout-lab-tab-22-panel')).not.toBeNull()
  })

  it('adds the Scene Thumbnail tab opening on the current card and the six second-round mockups', async () => {
    await render()
    expect(tab(23).textContent).toBe('Scene Thumbnail')
    const columns = [...host.querySelectorAll('#layout-lab-tab-23-panel .ll-st-column')]
    expect(columns).toHaveLength(7)
    const counts = columns.map(column => column.querySelectorAll('[data-preset-card]').length)
    expect(counts[0]).toBeGreaterThan(0)
    expect(new Set(counts).size).toBe(1)
  })

  it('adds the Media Upload tab: a drop target first, then the same fields in one fixed dialog', async () => {
    await render()
    expect(tab(24).textContent).toBe('Media Upload')
    const panel = host.querySelector<HTMLElement>('#layout-lab-tab-24-panel')!
    expect(panel.querySelector('.ll-mu-drop')).not.toBeNull()
    expect(panel.querySelector('.ll-mu-form')).toBeNull()

    await act(async () => panel.querySelector<HTMLButtonElement>('.mum-browse-btn')!.click())
    const labels = () => [...panel.querySelectorAll('.ll-mu-form > :not(section) .mum-field-label')].map(label => label.textContent)
    const shared = ['TITLE', 'MEDIA ROLE*', 'DESCRIPTION', 'TAGS', 'COLLECTIONS']
    expect(labels()).toEqual(shared)

    const states = [...panel.querySelectorAll<HTMLButtonElement>('.ll-mu-states [role="tab"]')]
    expect(states.map(state => state.textContent)).toEqual(['Empty', 'Image', 'GIF', 'Video', 'SVG', 'Audio', 'Font', '3D Model', 'Batch', 'Uploading'])
    for (const state of states.slice(1)) {
      await act(async () => state.click())
      expect(labels()).toEqual(shared)
      expect(panel.querySelectorAll('.ll-mu-dialog')).toHaveLength(1)
    }
  })

  it.each([16, 17, 18, 21])('retires slot %s and migrates its saved selection without changing remaining names or IDs', async slot => {
    const retiredIds = [16,17,18,21].map(id => `layout-lab-tab-${id}`)
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({
      version: 1, activeTabId: `layout-lab-tab-${slot}`,
      tabs: [...retiredIds.map(id => ({ id, name: 'Renamed retired study' })), { id: 'layout-lab-tab-03', name: 'My engines' }],
    }))
    await render()
    for(const id of retiredIds) {
      expect(host.querySelector(`[data-layout-lab-tab-id="${id}"]`)).toBeNull()
      expect(host.querySelector(`#${id}-panel`)).toBeNull()
    }
    expect(tab(3).textContent).toBe('My engines')
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.ll-output-studies, .ll-preset-filter-studies, .ll-audio-dock-studies')).toBeNull()
    const saved = JSON.parse(window.localStorage.getItem(LAYOUT_LAB_STORAGE_KEY)!)
    expect(saved.activeTabId).toBe('layout-lab-tab-03')
    expect(saved.tabs.some((entry: { id: string }) => retiredIds.includes(entry.id))).toBe(false)
  })

  it('adds Record Listing with independent production grid/list cards and local selection', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({
      version: 1, activeTabId: 'layout-lab-tab-03', tabs: [{ id: 'layout-lab-tab-03', name: 'My engine menu' }],
    }))
    await render()
    expect(tab(3).textContent).toBe('My engine menu')
    expect(tab(9).textContent).toBe('Record Listing')
    await act(async () => tab(9).click())
    const panel = host.querySelector('#layout-lab-tab-09-panel')!
    const presets = panel.querySelector('[data-record-section="presets"]')!
    const audio = panel.querySelector('[data-record-section="audio"]')!
    const models = panel.querySelector('[data-record-section="models"]')!
    expect(presets.querySelectorAll('.pmv-card')).toHaveLength(4)
    expect(audio.querySelectorAll('.vz-track-row')).toHaveLength(4)
    expect(models.querySelectorAll('.mm-model-card')).toHaveLength(4)
    await act(async () => presets.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(presets.getAttribute('data-view')).toBe('grid')
    expect(presets.querySelectorAll('.pmv-thumbnail.rv-preset-spotlight-thumb--frame')).toHaveLength(4)
    expect(presets.querySelector('.rv-preset-card')).toBeNull()
    expect(presets.querySelector('.pmv-card-copy strong')?.textContent).toBe('Afterhours')
    expect(presets.querySelector('[aria-label="3D Environment"]')).toBeNull()
    expect(audio.getAttribute('data-view')).toBe('list')
    expect(models.getAttribute('data-view')).toBe('grid')
    await act(async () => audio.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(audio.getAttribute('data-view')).toBe('grid')
    await act(async () => models.querySelector<HTMLButtonElement>('[aria-label="List view"]')!.click())
    expect(models.querySelectorAll('.mm-model-card--list')).toHaveLength(4)
    const model = models.querySelectorAll<HTMLButtonElement>('.mm-model-card-select')[1]
    await act(async () => model.click())
    expect(model.getAttribute('aria-pressed')).toBe('true')
    await act(async () => models.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click())
    expect(models.querySelectorAll('.mm-model-card-select')[1].getAttribute('aria-pressed')).toBe('true')

  })

  it('removes the Performance Pad slot from saved workspaces and preserves the remaining names and IDs', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({
      version: 1, activeTabId: 'layout-lab-tab-01',
      tabs: [{ id: 'layout-lab-tab-01', name: 'Performance Pad' }, { id: 'layout-lab-tab-03', name: 'My engines' }],
    }))
    await render()
    expect(host.querySelector('[data-layout-lab-tab-id="layout-lab-tab-01"]')).toBeNull()
    expect(host.querySelector('#layout-lab-tab-01-panel, .ll-pad-studies')).toBeNull()
    expect(tab(3).textContent).toBe('My engines')
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
    const saved = JSON.parse(window.localStorage.getItem(LAYOUT_LAB_STORAGE_KEY)!)
    expect(saved.activeTabId).toBe('layout-lab-tab-03')
    expect(saved.tabs.some((entry: { id: string }) => entry.id === 'layout-lab-tab-01')).toBe(false)
  })

  it('keeps content identity through renaming, switching tabs and reopening', async () => {
    await render()
    expect(host.querySelectorAll('[aria-label="Layout Lab tabs"] [role="tab"]')).toHaveLength(13)
    expect(host.querySelectorAll('[role="tabpanel"][id$="-panel"]')).toHaveLength(13)
    const panel = host.querySelector<HTMLElement>('#layout-lab-tab-03-panel')!
    const studies = panel.querySelector('.ll-eng-studies')
    expect(studies).not.toBeNull()
    const child = document.createElement('div')
    child.dataset.study = 'retained-element'
    panel.append(child)
    await act(async () => tab(3).click())
    await type('Casting studies')
    await key('Enter')
    expect(tab(3).textContent).toBe('Casting studies')
    expect(tab(3).getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.querySelector('[data-study]')).toBe(child)
    expect(panel.querySelector('.ll-eng-studies')).toBe(studies)
    await act(async () => tab(7).click())
    expect(panel.hidden).toBe(true)
    await act(async () => tab(3).click())
    expect(panel.hidden).toBe(false)
    expect(panel.querySelector('[data-study]')).toBe(child)
    await act(async () => root.unmount())
    root = createRoot(host)
    await render()
    expect(tab(3).textContent).toBe('Casting studies')
    expect(tab(3).getAttribute('aria-controls')).toBe('layout-lab-tab-03-panel')
    expect(JSON.parse(window.localStorage.getItem(LAYOUT_LAB_STORAGE_KEY)!).tabs[0]).toEqual({ id: 'layout-lab-tab-03', name: 'Casting studies' })
  })

  it('cancels edits with Escape, rejects blank names and supports keyboard selection', async () => {
    await render()
    await act(async () => tab(3).click())
    await type('Discard this')
    await key('Escape')
    expect(tab(3).textContent).toBe('Engine dropdown')
    await act(async () => tab(3).click())
    await type('   ')
    await key('Enter')
    expect(tab(3).textContent).toBe('Engine dropdown')
    await act(async () => tab(3).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })))
    expect(tab(24).getAttribute('aria-selected')).toBe('true')
    await act(async () => tab(24).dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true })))
    await type('Geometry')
    await act(async () => input().blur())
    expect(tab(24).textContent).toBe('Geometry')
  })

  it('adds the UI Preview tab, with its own permanent id and one window frame', async () => {
    await render()
    expect(tab(12).textContent).toBe('UI Preview')
    expect(host.querySelectorAll('#layout-lab-tab-12-panel iframe.ll-ui-preview-frame')).toHaveLength(1)
  })

  it('keeps the Mobile tab and its three layout studies of a DJ set and a party', async () => {
    await render()
    expect(tab(13).textContent).toBe('Mobile')
    const panel = host.querySelector('#layout-lab-tab-13-panel')!
    expect([...panel.querySelectorAll('[data-mobile-study]')].map(study => (study as HTMLElement).dataset.mobileStudy)).toEqual(['a', 'b', 'c'])
    // The controller-mode studies come first: pairing, connected and connection lost, then the Design tab and the laptop side.
    expect([...panel.querySelectorAll('[data-mobile-controller]')].map(study => (study as HTMLElement).dataset.mobileController)).toEqual(['flow', 'design'])
    expect(panel.querySelectorAll('iframe.ll-mobile-frame')).toHaveLength(5)
  })

  it('drops the retired Audio Dock tab from saved workspaces and selects Engine dropdown', async () => {
    const retiredId = 'layout-lab-tab-14'
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({
      version: 1, activeTabId: retiredId, tabs: [{ id: retiredId, name: 'My dock' }],
    }))
    await render()
    expect(tab(14)).toBeNull()
    expect(host.querySelector(`#${retiredId}-panel`)).toBeNull()
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
    expect(JSON.parse(window.localStorage.getItem(LAYOUT_LAB_STORAGE_KEY)!).tabs)
      .not.toContainEqual(expect.objectContaining({ id: retiredId }))
  })

  it('adds an Audio Source tab with eight inline designs, each only the production left card, with STAGELESS Link available', async () => {
    await render()
    expect(tab(20).textContent).toBe('Audio Source')
    await act(async () => tab(20).click())
    const panel = host.querySelector('#layout-lab-tab-20-panel')!
    const studies = [...panel.querySelectorAll('[data-audio-source-study]')]
    expect(studies.map(row => row.getAttribute('data-audio-source-study'))).toEqual(['keys', 'cycle', 'dropdown', 'title-tabs', 'picker-row', 'link-hub', 'detail-row', 'rail'])
    for (const study of studies) {
      // Only the left card, in the production compact dock markup; no centre or right card, no popover.
      expect(study.querySelectorAll('.az-dock.vz-transport-dock.vz-transport-dock--compact')).toHaveLength(1)
      expect(study.querySelectorAll('.vz-dock-card')).toHaveLength(1)
      expect(study.querySelector('.vz-dock-left.vz-dock-card')).not.toBeNull()
      expect(study.querySelector('.vz-dock-center, .vz-dock-right')).toBeNull()
      expect(study.querySelector('[role="dialog"], .drm-info-popover')).toBeNull()
      // The left card keeps the production controls, in the production order.
      const left = study.querySelector('[data-dock-left-card]')!
      expect(left.querySelector('.vz-dock-track-row .vz-dock-track-title')).not.toBeNull()
      expect([...left.querySelectorAll('.vz-dock-transport-row button, .vz-dock-transport-row label')].slice(0, 5).map(b => b.getAttribute('aria-label'))).toEqual(['Add track', 'Playlist', 'Previous track', 'Pause', 'Next track'])
    }
    // STAGELESS Link is reachable in every design (some keep it behind the source key, the list or the cycle until used).
    const click = async (el: Element | null) => act(async () => (el as HTMLElement).click())
    const reaches = (study: Element) => (study.textContent ?? '').includes('STAGELESS Link') || study.querySelector('[aria-label*="STAGELESS Link"], [title*="STAGELESS Link"]') !== null
    for (const study of studies) {
      const id = study.getAttribute('data-audio-source-study')
      if (id === 'picker-row') await click(study.querySelector('.vz-dock-source-trigger'))
      if (id === 'cycle' || id === 'detail-row') { await click(study.querySelector('.vz-dock-source-trigger')); await click(study.querySelector('.vz-dock-source-trigger')) }
      if (id === 'dropdown') { await click(study.querySelector('[id$="-src"]')); expect(document.body.textContent).toContain('STAGELESS Link'); continue }
      expect(reaches(study), id ?? '').toBe(true)
    }
  })

  it('switches source and connects STAGELESS Link from the title row, with the left card following', async () => {
    vi.useFakeTimers()
    try {
      await render()
      await act(async () => tab(20).click())
      const study = host.querySelector('[data-audio-source-study="keys"]')!
      const key = (name: string) => study.querySelector<HTMLButtonElement>(`[role="radio"][aria-label="${name}"]`)!
      const title = () => study.querySelector('.vz-dock-track-title')?.textContent
      const action = () => study.querySelector<HTMLButtonElement>('.ll-as-textlink')
      expect(title()).toBe('Desire (PAPAJAY REMIX)'); expect(action()).toBeNull()
      await act(async () => key('Live Input').click())
      expect(title()).toBe('Live Input')
      expect(study.querySelector<HTMLButtonElement>('[aria-label="Previous track"]')!.disabled).toBe(true)
      await act(async () => key('STAGELESS Link').click())
      expect(title()).toBe('STAGELESS Link'); expect(study.querySelector('.vz-dock-track-artist')?.textContent).toBe('Not connected')
      expect(action()?.textContent).toBe('Connect')
      await act(async () => action()!.click())
      expect(action()?.textContent).toBe('Looking…'); expect(action()?.disabled).toBe(true)
      await act(async () => { vi.advanceTimersByTime(1200) })
      expect(title()).toBe('Desire (PAPAJAY REMIX)'); expect(action()?.textContent).toBe('Master')
      await act(async () => action()!.click())
      expect(action()?.textContent).toBe('Deck 1')
      await act(async () => action()!.click())
      expect(title()).toBe('Demo Track 02')
    } finally { vi.useRealTimers() }
  })

  it('swaps rows inside the card for the Source Row, Link Hub and Detail Row, and adds the Rail, without changing the card', async () => {
    await render()
    await act(async () => tab(20).click())
    const study = (id: string) => host.querySelector(`[data-audio-source-study="${id}"]`)!
    const click = async (el: Element | null) => act(async () => (el as HTMLElement).click())
    // Source Row: the transport row gives way to the three sources, then comes back after a choice.
    const row = study('picker-row')
    expect(row.querySelector('.vz-dock-play-slot')).not.toBeNull()
    await click(row.querySelector('.vz-dock-source-trigger'))
    expect(row.querySelectorAll('.ll-as-picker [role="radio"]')).toHaveLength(3)
    expect(row.querySelector('.vz-dock-play-slot')).toBeNull()
    await click(row.querySelector('.ll-as-picker [aria-label="Live Input"]'))
    expect(row.querySelector('.ll-as-picker')).toBeNull(); expect(row.querySelector('.vz-dock-play-slot')).not.toBeNull()
    expect(row.querySelector('.vz-dock-track-title')?.textContent).toBe('Live Input')
    // Link Hub: both rows become the Link view.
    const hub = study('link-hub')
    await click(hub.querySelector('[aria-label="STAGELESS Link"]'))
    expect(hub.querySelector('.vz-dock-track-row .ll-as-hub-title')?.textContent).toContain('STAGELESS Link')
    expect(hub.querySelectorAll('.vz-dock-transport-row [role="tab"]')).toHaveLength(3)
    expect(hub.querySelector('.vz-dock-track-row [aria-label="Deck to follow"]')).not.toBeNull()
    // Detail Row: the settings key swaps the transport row for the source's settings.
    const detail = study('detail-row')
    await click(detail.querySelector('[aria-label="Source settings"]'))
    expect(detail.querySelector('.ll-as-detail-text')?.textContent).toBe('Desire (PAPAJAY REMIX)')
    expect(detail.querySelector('.vz-dock-play-slot')).toBeNull()
    // Rail: three keys inside the card.
    expect(study('rail').querySelectorAll('.vz-dock-left .ll-as-rail [role="radio"]')).toHaveLength(3)
    for (const id of ['picker-row', 'link-hub', 'detail-row', 'rail']) expect(study(id).querySelectorAll('.vz-dock-card')).toHaveLength(1)
  })

  it('shows four static Live Input mockups, including both spectrum disclosure states', async () => {
    await render()
    expect(tab(15).textContent).toBe('Live Input')
    await act(async () => tab(15).click())
    const panel = host.querySelector('#layout-lab-tab-15-panel')!
    const rows = [...panel.querySelectorAll('[data-live-input-study]')]
    expect(rows.map(row => row.querySelector('h2')?.textContent)).toEqual([
      'Level Meter', 'Frequency Bars', 'Live Scope', 'Meter with Expandable Detail',
    ])
    const [meter, spectrum, scope, expandable] = rows
    expect(meter.querySelector('.ll-li-meter')).not.toBeNull()
    expect(spectrum.querySelector('.ll-li-spectrum')).not.toBeNull()
    expect(scope.querySelector('.ll-li-scope')).not.toBeNull()
    const [collapsed, expanded] = expandable.querySelectorAll('.ll-li-detail-state')
    expect(collapsed.textContent).toContain('Collapsed')
    expect(collapsed.querySelector('.ll-li-expanded')).toBeNull()
    expect(expanded.textContent).toContain('Expanded')
    expect(expanded.querySelector('.ll-li-expanded .ll-li-spectrum')).not.toBeNull()
    expect(panel.querySelector('button, input, select, canvas, audio')).toBeNull()
  })

  it('has no Nav Bar Icons tab, and a saved selection of it falls back to the first tab', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({ version: 1, activeTabId: 'layout-lab-tab-04', tabs: [{ id: 'layout-lab-tab-04', name: 'Nav bar icons' }] }))
    await render()
    expect([...host.querySelectorAll('[role="tab"]')].map(item => item.textContent)).not.toContain('Nav bar icons')
    expect(host.querySelector('#layout-lab-tab-04')).toBeNull()
    expect(host.querySelector('[aria-label="Navigation icon studies"]')).toBeNull()
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
  })

  it('has no PixGrid Deck tab, and a saved selection of it falls back to the first tab', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({ version: 1, activeTabId: 'layout-lab-tab-10', tabs: [{ id: 'layout-lab-tab-10', name: 'PixGrid Deck' }] }))
    await render()
    expect([...host.querySelectorAll('[role="tab"]')].map(item => item.textContent)).not.toContain('PixGrid Deck')
    expect(host.querySelector('#layout-lab-tab-10')).toBeNull()
    expect(host.querySelector('[aria-label="PixGrid Deck popover studies"]')).toBeNull()
    expect(host.querySelectorAll('[aria-label="Layout Lab tabs"] [role="tab"]')).toHaveLength(13)
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
  })

  it('has exactly one Brand Kit tab (slot 7), and also shows it in an empty slot someone has renamed Brand Kit', async () => {
    await render()
    expect([...host.querySelectorAll('[role="tab"]')].filter(item => item.textContent === 'Brand Kit')).toHaveLength(1)
    expect(tab(7).textContent).toBe('Brand Kit')
    expect(host.querySelector('#layout-lab-tab-07-panel [data-brand-kit]')).not.toBeNull()
    expect(host.querySelector('#layout-lab-tab-11')).toBeNull()
    // Slot 6 is empty until it is renamed; a slot named Brand Kit (any capitals or spaces) gets the same page.
    expect(host.querySelector('#layout-lab-tab-06-panel [data-brand-kit]')).toBeNull()
    await act(async () => root.unmount())
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({ version: 1, tabs: [{ id: 'layout-lab-tab-07', name: '  brand KIT ' }, { id: 'layout-lab-tab-03', name: 'brand kit' }], activeTabId: 'layout-lab-tab-07' }))
    root = createRoot(host)
    await render()
    expect(tab(7).textContent).toBe('brand KIT')
    expect(host.querySelector('#layout-lab-tab-07-panel [data-brand-kit]')).not.toBeNull()
    // Only the empty slots do this: a tab that has its own content keeps it.
    expect(host.querySelector('#layout-lab-tab-03-panel [data-brand-kit]')).toBeNull()
  })

  it('recovers invalid saved state and reports unavailable persistence', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, 'broken json')
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => { throw new Error('Storage blocked') })
    await render()
    expect(host.querySelectorAll('[aria-label="Layout Lab tabs"] [role="tab"]')).toHaveLength(13)
    expect(host.querySelector('[role="status"]')?.textContent).toContain('could not be saved')
    await act(async () => tab(3).click())
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
  })

  it('removes the retired preset card slot from a saved workspace', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({
      version: 1,
      activeTabId: 'layout-lab-tab-02',
      tabs: [
        { id: 'layout-lab-tab-02', name: 'My card studies' },
        { id: 'layout-lab-tab-03', name: 'My engine menu' },
      ],
    }))
    await render()
    expect(host.querySelector('[data-layout-lab-tab-id="layout-lab-tab-02"]')).toBeNull()
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
    await act(async () => tab(3).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    expect(tab(3).textContent).toBe('My engine menu')
    expect(tab(6).getAttribute('aria-selected')).toBe('true')
    const saved = JSON.parse(window.localStorage.getItem(LAYOUT_LAB_STORAGE_KEY)!)
    expect(saved.activeTabId).toBe('layout-lab-tab-06')
    expect(saved.tabs).not.toContainEqual({ id: 'layout-lab-tab-02', name: 'My card studies' })
  })

  it('adds AUTH to saved workspaces and shows palette mockups on desktop and mobile, each with log in and sign up', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({
      version: 1,
      activeTabId: 'layout-lab-tab-03',
      tabs: [{ id: 'layout-lab-tab-03', name: 'My engine menu' }],
    }))
    await render()
    expect(tab(3).textContent).toBe('My engine menu')
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
    expect(tab(8).textContent).toBe('AUTH')
    await act(async () => tab(8).click())
    const panel = host.querySelector('#layout-lab-tab-08-panel')!
    // The isolated palette study on two devices; each device shows log in and sign up.
    expect([...panel.querySelectorAll('[data-auth-section]')].map(section => (section as HTMLElement).dataset.authSection)).toEqual(['desktop', 'mobile'])
    expect([...panel.querySelectorAll('[data-auth-device]')].map(frame => `${(frame as HTMLElement).dataset.authDevice}:${(frame as HTMLElement).dataset.authInitial}`)).toEqual(['desktop:login', 'desktop:signup', 'mobile:login', 'mobile:signup'])
    expect(panel.querySelectorAll('iframe.ll-auth-frame')).toHaveLength(4)
    expect(panel.querySelectorAll('[data-auth-study]')).toHaveLength(0)
    // The mobile frames are phone-width, so the production CSS's max-width: 640px rules apply inside them.
    expect([...panel.querySelectorAll<HTMLIFrameElement>('[data-auth-device="mobile"] iframe')].map(frame => frame.style.width)).toEqual(['390px', '390px'])
  })

  it('removes the retired left nav tab from saved workspaces without renumbering other tabs', async () => {
    window.localStorage.setItem(LAYOUT_LAB_STORAGE_KEY, JSON.stringify({
      version: 1,
      activeTabId: 'layout-lab-tab-05',
      tabs: [
        { id: 'layout-lab-tab-05', name: 'My navigation' },
        { id: 'layout-lab-tab-06', name: 'My geometry' },
      ],
    }))
    await render()
    expect(host.querySelector('[data-layout-lab-tab-id="layout-lab-tab-05"]')).toBeNull()
    expect(host.querySelector('[data-left-nav-study], .az-sidebar')).toBeNull()
    expect(tab(3).getAttribute('aria-selected')).toBe('true')
    expect(tab(6).textContent).toBe('My geometry')
    await act(async () => tab(3).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    expect(tab(6).getAttribute('aria-selected')).toBe('true')
    const saved = JSON.parse(window.localStorage.getItem(LAYOUT_LAB_STORAGE_KEY)!)
    expect(saved.tabs.some((item: { id: string }) => item.id === 'layout-lab-tab-05')).toBe(false)
    expect(saved.activeTabId).toBe('layout-lab-tab-06')
  })
})
