// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_REACT_PRESETS, type ReactPalette } from '../../../components/vyzualz/react/ReactTypes'
import { ReactPresetBrowser } from '../../../components/vyzualz/react/ReactPresetBrowser'
import { SettingsModal } from '../../../components/vyzualz/settings/SettingsModal'
import { useMediaStore } from '../../../stores/mediaStore'
import type { BrandKit } from '../BrandKitTypes'
import { useBrandKitStore } from '../brandKitStore'
import { BrandKitSettingsPanel } from '../components/BrandKitSettingsPanel'

vi.mock('../../../lib/profileDb', async importOriginal => {
  const original = await importOriginal<typeof import('../../../lib/profileDb')>()
  return {
    ...original,
    getProfile: vi.fn(async () => ({
      profile: { artist_name: 'DVYDRM', display_name: 'Kody' },
      error: null,
    })),
  }
})

const BRAND: ReactPalette = {
  primary: '#FF3366', secondary: '#20D6A7', accent: '#7C5CFF',
  background: '#05070A', highlight: '#FFE66D', text: '#F7FAFC',
}

function makeKit(): BrandKit {
  return {
    id: 'kit-a', userId: 'user-a', name: 'DVYDRM Brand Kit', palette: BRAND,
    extractedPalette: null, extractionMetadata: null, defaultStrength: 1,
    engineRules: { pixGrid: { mode: 'brand', strength: 1 } },
    presetRules: {}, useForAppAccent: true, autoApply: true,
    createdAt: '', updatedAt: '',
  }
}

let container: HTMLElement
let root: ReturnType<typeof createRoot>
const originalBrandState = useBrandKitStore.getState()
const originalMediaState = useMediaStore.getState()

async function render(element: React.ReactNode) {
  await act(async () => root.render(element))
}

async function openGroup(label: string) {
  const header = [...container.querySelectorAll<HTMLButtonElement>('.drc-header')].find(button => button.textContent === label)!
  await act(async () => header.click())
}

async function clickTab(label: string) {
  const tab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(button => button.textContent === label)!
  await act(async () => tab.click())
}

async function openMenu(kitName: string) {
  const trigger = container.querySelector<HTMLButtonElement>(`[aria-label="${kitName} actions"]`)!
  await act(async () => trigger.click())
}

async function chooseMenuItem(kitName: string, label: string) {
  await openMenu(kitName)
  const item = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(entry => entry.textContent === label)!
  await act(async () => item.click())
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  useBrandKitStore.setState(originalBrandState, true)
  useMediaStore.setState(originalMediaState, true)
  useMediaStore.setState({ items: [], loading: false, storageAvailable: false, authRequired: false })
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  useBrandKitStore.setState(originalBrandState, true)
  useMediaStore.setState(originalMediaState, true)
})

describe('Brand Kit Settings states and accessibility', () => {
  it('renders a loading state while cloud data is being refreshed', async () => {
    useBrandKitStore.setState({ currentUserId: 'user-a', kits: [], activeKit: null, loading: true, syncing: true, error: null })
    await render(<BrandKitSettingsPanel />)
    expect(container.textContent).toContain('Loading from cloud')
    expect(container.querySelector('#bk-first-name')).toBeNull()
  })

  it('renders empty-state onboarding with a labeled name field', async () => {
    useBrandKitStore.setState({ currentUserId: 'user-a', kits: [], activeKit: null, loading: false, syncing: false, error: null })
    await render(<BrandKitSettingsPanel />)
    expect(container.querySelector('.vsm-settings-group h2')?.textContent).toContain('Brand Kit')
    const label = [...container.querySelectorAll('label')].find(candidate => candidate.textContent === 'Brand Kit name') as HTMLLabelElement
    expect(label).toBeTruthy()
    expect(label.control).toBeInstanceOf(HTMLInputElement)
    expect(container.querySelector('button')?.textContent).toContain('Create Brand Kit')
  })

  it('shows an active cached kit, textual status, accessible switches, and retry action', async () => {
    const kit = makeKit()
    const updateKit = vi.fn(async (_id: string, patch: Partial<BrandKit>) => ({ ...kit, ...patch }))
    useBrandKitStore.setState({
      currentUserId: 'user-a', kits: [kit], activeKit: kit, activeAssets: [], assetsByKitId: { [kit.id]: [] },
      loading: false, syncing: false, error: 'Cloud refresh failed', usingCachedActiveKit: true,
      updateKit, loadAssetsForKit: vi.fn(async () => []), refresh: vi.fn(async () => undefined), clearError: vi.fn(),
    })
    await render(<BrandKitSettingsPanel />)

    expect(container.querySelector('[aria-label="Active kit"]')).not.toBeNull()
    expect(container.textContent).toContain('Cloud refresh failed')
    expect(container.querySelector('.bk-sync-status button[title="Retry Cloud Sync"]')).not.toBeNull()

    await openGroup('Personalization')
    const switches = [...container.querySelectorAll<HTMLButtonElement>('button[role="switch"]')]
    expect(switches).toHaveLength(2)
    expect(document.getElementById(switches[0].getAttribute('aria-labelledby')!)?.textContent).toBe('Automatic Visual Personalization')
    expect(switches[0].getAttribute('aria-checked')).toBe('true')
    await act(async () => switches[0].click())
    expect(updateKit).toHaveBeenCalledWith(kit.id, { autoApply: false })

    await clickTab('Engines')
    expect(container.querySelector('.bk-engine-list .dv-underline-dropdown')).toBeTruthy()
    // The engine is a parent group like every other: icon in its header, and each setting is a labelled row.
    expect(container.querySelector('.bk-engine-list > .drc-group[data-drc-depth="0"] > .drc-header .drc-header-icon')).not.toBeNull()
    const triggerSwitch = [...container.querySelectorAll<HTMLElement>('button[role="switch"]')]
      .find(button => document.getElementById(button.getAttribute('aria-labelledby')!)?.textContent === 'Color by Trigger')
    expect(triggerSwitch?.getAttribute('aria-checked')).toBe('true')
    expect([...container.querySelectorAll('.bk-trigger-color')].map(value => value.textContent)).toEqual(['Primary', 'Secondary', 'Accent', 'Highlight'])
    await act(async () => triggerSwitch!.click())
    expect(updateKit).toHaveBeenCalledWith(kit.id, expect.objectContaining({ engineRules: expect.objectContaining({ laserDmx: expect.objectContaining({ preserveTriggerSemantics: false }) }) }))
    await clickTab('Assets')
    const displayAssetLabel = [...container.querySelectorAll('label')].find(label => label.textContent === 'Display Asset') as HTMLLabelElement
    expect(displayAssetLabel.control?.id).toBe('bk-display-asset')
    // Diagnostics are contextual: hidden until asked for from the overflow menu.
    expect(container.textContent).not.toContain('Personalization diagnostics')
    await chooseMenuItem(kit.name, 'Personalization diagnostics')
    expect(container.querySelector('.bk-diagnostics-panel')?.textContent).toContain('Effective mode')
  })

  it('lists every kit, edits the selected one without activating it, and activates only on request', async () => {
    const kits = Array.from({ length: 10 }, (_, index) => ({ ...makeKit(), id: `kit-${index}`, name: `Brand ${index + 1}` }))
    const updateKit = vi.fn(async (id: string, patch: Partial<BrandKit>) => ({ ...kits.find(kit => kit.id === id)!, ...patch }))
    const activateKit = vi.fn(async () => true)
    useBrandKitStore.setState({
      currentUserId: 'user-a', kits, activeKit: kits[0], activeAssets: [], assetsByKitId: {},
      loading: false, syncing: false, error: null, updateKit, activateKit, loadAssetsForKit: vi.fn(async () => []),
      kitSync: { 'kit-9': { status: 'error', lastSyncedAt: null, error: 'Offline' } },
    })
    await render(<BrandKitSettingsPanel />)
    const cards = [...container.querySelectorAll<HTMLButtonElement>('.bk-kit-nav')]
    expect(cards).toHaveLength(10)
    // The active kit is marked by a single dot after its name; the rest are plain nav items.
    expect(cards[0].querySelector('[aria-label="Active kit"]')).not.toBeNull()
    expect(container.querySelectorAll('[aria-label="Active kit"]')).toHaveLength(1)
    expect(cards[9].title).toContain('Sync failed')

    await act(async () => cards[9].click())
    expect(cards[9].getAttribute('aria-current')).toBe('true')
    expect(container.querySelector('#bk-detail-heading')?.textContent).toBe('Brand 10')
    expect(container.querySelector('.bk-preview')?.textContent).toContain('not active in your performance')
    expect(container.querySelector('.bk-detail .bk-sync-status')?.textContent).toContain('Offline')

    await clickTab('Palette')
    const reset = container.querySelector<HTMLButtonElement>('[aria-label="Reset Primary color"]')!
    await act(async () => reset.click())
    expect(updateKit).toHaveBeenCalledWith('kit-9', { palette: { ...BRAND, primary: expect.any(String) } })
    expect(activateKit).not.toHaveBeenCalled()

    await chooseMenuItem('Brand 10', 'Rename')
    const rename = container.querySelector<HTMLInputElement>('#bk-kit-name')!
    expect(rename.value).toBe('Brand 10')
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(rename, 'Renamed')
      rename.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => rename.form!.requestSubmit())
    expect(updateKit).toHaveBeenCalledWith('kit-9', { name: 'Renamed' })
    expect(activateKit).not.toHaveBeenCalled()

    await chooseMenuItem('Brand 10', 'Set as Active')
    expect(activateKit).toHaveBeenCalledWith('kit-9')
  })

  it('puts Delete, Rename, Duplicate and Export in the overflow menu and confirms deletion', async () => {
    const kit = makeKit()
    const duplicateKit = vi.fn(async () => ({ ...kit, id: 'kit-copy', name: 'DVYDRM Brand Kit copy' }))
    const deleteKit = vi.fn(async () => true)
    useBrandKitStore.setState({ currentUserId: 'user-a', kits: [kit], activeKit: kit, assetsByKitId: { [kit.id]: [] }, loading: false, syncing: false, duplicateKit, deleteKit, loadAssetsForKit: vi.fn(async () => []) })
    await render(<BrandKitSettingsPanel />)
    await openMenu(kit.name)
    const labels = [...document.body.querySelectorAll('[role="menuitem"]')].map(item => item.textContent)
    expect(labels).toEqual(expect.arrayContaining(['Rename', 'Duplicate', 'Export', 'Delete']))
    expect(labels).not.toContain('Set as Active')
    await act(async () => ([...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(item => item.textContent === 'Duplicate')!).click())
    expect(duplicateKit).toHaveBeenCalledWith(kit.id)

    await chooseMenuItem(kit.name, 'Delete')
    expect(deleteKit).not.toHaveBeenCalled()
    const confirm = container.querySelector<HTMLButtonElement>('.bk-delete-confirm .dv-icon-chip--danger')!
    await act(async () => confirm.click())
    expect(deleteKit).toHaveBeenCalledWith(kit.id)
  })

  it('uses tabs for the kit sections with nested asset disclosures', async () => {
    const kit = makeKit()
    useBrandKitStore.setState({ currentUserId: 'user-a', kits: [kit], activeKit: kit, assetsByKitId: { [kit.id]: [] }, loading: false, syncing: false, loadAssetsForKit: vi.fn(async () => []) })
    await render(<BrandKitSettingsPanel />)
    expect([...container.querySelectorAll('[role="tab"]')].map(tab => tab.textContent)).toEqual(['Overview', 'Assets', 'Palette', 'Engines'])
    expect([...container.querySelectorAll('.bk-tab-panel > .bk-overview-group .drc-header')].map(header => header.textContent)).toEqual(['Personalization', 'Brand Assets', 'Engine Configuration'])
    // Parent groups, like the Inspector's: depth 0 with a header icon.
    expect([...container.querySelectorAll('.bk-tab-panel > .bk-overview-group')].map(group => group.getAttribute('data-drc-depth'))).toEqual(['0', '0', '0'])
    expect(container.querySelectorAll('.bk-tab-panel > .bk-overview-group > .drc-header .drc-header-icon')).toHaveLength(3)
    expect(container.querySelector('.bk-assets-editor')).toBeNull()
    await clickTab('Assets')
    const editor = container.querySelector('.bk-assets-editor')!
    // Two groups: Canvas branding, and one Linked assets group holding a row for each of the nine asset roles.
    expect([...editor.querySelectorAll(':scope > .drc-group[data-drc-depth="0"] > .drc-header')].map(header => header.textContent)).toEqual(['Canvas branding', 'Linked assets'])
    expect([...editor.querySelectorAll('.bk-asset-row')].map(row => row.getAttribute('data-asset-role'))).toEqual(['primaryLogo', 'secondaryLogo', 'wordmark', 'monogram', 'keyArt', 'watermark', 'texture', 'background', 'paletteSource'])
    expect(editor.querySelectorAll('.bk-asset-row .drc-group')).toHaveLength(0)
    expect(container.querySelector('#bk-display-asset')?.closest('.dv-underline-dropdown')).toBeTruthy()
  })

  it('shows each file in the media picker, with the filter beside the search', async () => {
    const kit = makeKit()
    const addAsset = vi.fn(async () => null)
    useBrandKitStore.setState({ currentUserId: 'user-a', kits: [kit], activeKit: kit, assetsByKitId: { [kit.id]: [] }, loading: false, syncing: false, addAsset, loadAssetsForKit: vi.fn(async () => []) })
    useMediaStore.setState({ items: [{ id: 'm1', dbId: 'db-1', type: 'image', name: 'logo.svg', title: 'Tour logo', mediaRole: 'logo', tags: [], metadata: {}, url: 'blob:logo' }] as never })
    await render(<BrandKitSettingsPanel />)
    await clickTab('Assets')
    await act(async () => container.querySelector<HTMLButtonElement>('[data-asset-role="primaryLogo"] button')!.click())

    const picker = container.querySelector('.bk-picker')!
    expect(picker.querySelector('.bk-picker-toolbar .dv-library-search-row')).not.toBeNull()
    expect(picker.querySelector('.bk-picker-toolbar .bk-picker-filter')?.textContent).toContain('All media')
    const card = picker.querySelector<HTMLButtonElement>('.bk-media-card')!
    // A plain card, not an icon chip (which would hide the thumbnail and name).
    expect(card.classList.contains('dv-icon-chip')).toBe(false)
    expect(card.querySelector('img')).not.toBeNull()
    expect(card.querySelector('strong')?.textContent).toBe('Tour logo')
    await act(async () => card.click())
    expect(addAsset).toHaveBeenCalledWith(expect.objectContaining({ media_item_id: 'db-1', asset_role: 'primaryLogo' }))
  })

  it('keeps Settings navigation keyboard accessible and preserves Escape closing', async () => {
    const onClose = vi.fn()
    await render(<SettingsModal onClose={onClose} />)
    const account = container.querySelector('#vsm-tab-account') as HTMLButtonElement
    const brand = container.querySelector('#vsm-tab-brand') as HTMLButtonElement
    const system = container.querySelector('#vsm-tab-system') as HTMLButtonElement
    const modal = container.querySelector('.vsm-modal') as HTMLDivElement
    const initialModalClassName = modal.className
    expect(account.getAttribute('aria-selected')).toBe('true')
    expect(container.querySelector('#vsm-tab-shortcuts')).toBeNull()

    await act(async () => account.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })))
    expect(brand.getAttribute('aria-selected')).toBe('true')
    expect(container.querySelector('[role="tabpanel"]')?.getAttribute('aria-labelledby')).toBe('vsm-tab-brand')
    expect(container.querySelector('[role="tabpanel"]')?.classList.contains('vsm-content--brand')).toBe(true)
    expect(modal.className).toBe(initialModalClassName)

    await act(async () => system.click())
    expect(container.textContent).toContain('Keyboard Shortcuts')

    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('Brand Kit preset preview surfaces', () => {
  it('renders preset card swatches and engine accents from the effective palette', async () => {
    const kit = makeKit()
    const preset = DEFAULT_REACT_PRESETS.find(candidate => candidate.engine === 'pixGrid')
    if (!preset) throw new Error('Missing PixGrid fixture')
    useBrandKitStore.setState({ currentUserId: 'user-a', kits: [kit], activeKit: kit })

    await render(<ReactPresetBrowser presets={[preset]} activePresetId={preset.id} onSelect={vi.fn()} />)

    const swatches = [...container.querySelectorAll<HTMLElement>('.rv-palette-swatch')]
    expect(swatches.map(swatch => swatch.title)).toEqual(Object.values(BRAND).slice(0, 5))
    const icon = container.querySelector<HTMLElement>('.rv-preset-engine-icon')
    expect(icon?.style.color.toLowerCase()).toBe('rgb(255, 51, 102)')
    const card = container.querySelector<HTMLElement>('.rv-preset-card')
    expect(card?.style.getPropertyValue('--accent')).toBe(BRAND.primary)
  })
})
