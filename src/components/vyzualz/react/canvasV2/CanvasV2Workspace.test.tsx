/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useReactStore } from '../../../../stores/reactStore'
import { REACT_ENGINE_CATALOG, REACT_ENGINE_IDS, isSelectableReactEngineId } from '../reactEngineCatalog'
import {
  getReactLeftTabLabel,
  getReactLeftTabs,
  getReactLowerSurfaces,
  isReactLeftTabDisabled,
  resolveReactWorkspaceComposition,
} from '../reactWorkspaceComposition'
import { useMediaStore } from '../../../../stores/mediaStore'
import { CANVAS_V2_DEFAULT_SCENE_ID } from './CanvasV2Scenes'
import { CANVAS_V2_MEDIA_LOAD_TIMEOUT_MS } from './CanvasV2MediaWatch'
import { CANVAS_V2_MEDIA_BANK_CAPACITY, addToMediaBankIds, normalizeCanvasV2Persisted, useCanvasV2Store } from './canvasV2Store'
import { CanvasV2DesignPanel, CanvasV2LayersPanel, CanvasV2ReactivityPanel, CanvasV2ScenesPanel, CanvasV2SourcePanel, CanvasV2Surface } from './CanvasV2Workspace'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root
beforeEach(() => { useCanvasV2Store.setState({ activeSceneId: CANVAS_V2_DEFAULT_SCENE_ID, mediaBankIds: [] }); library.onCardActionRequest = null; host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('Canvas V2 engine', () => {
  it('is a selectable engine listed after the current CANVAS, and the current CANVAS is untouched', () => {
    expect(REACT_ENGINE_IDS).toContain('canvasV2')
    expect(REACT_ENGINE_IDS.indexOf('canvasV2')).toBe(REACT_ENGINE_IDS.indexOf('canvas') + 1)
    expect(isSelectableReactEngineId('canvasV2')).toBe(true)
    expect(REACT_ENGINE_CATALOG.canvasV2.label).toBe('CANVAS V2')
    expect(REACT_ENGINE_CATALOG.canvas.label).toBe('CANVAS')
  })

  it('selects as a standalone engine with no React preset and no CANVAS state reset', () => {
    useReactStore.getState().selectReactEngine('canvas')
    useReactStore.getState().selectReactEngine('canvasV2')
    const state = useReactStore.getState()
    expect(state.activeReactEngineId).toBe('canvasV2')
    expect(state.activeReactPresetId).toBeNull()
  })

  it('gives the left window Source and Layers, and keeps the shared lower workspace', () => {
    const composition = resolveReactWorkspaceComposition('canvasV2')
    expect(getReactLeftTabs(composition).map(tab => getReactLeftTabLabel(tab, composition))).toEqual(['SOURCE', 'LAYERS'])
    expect(getReactLeftTabs(composition).some(tab => isReactLeftTabDisabled(tab, composition))).toBe(false)
    expect(getReactLowerSurfaces(composition)).toEqual(['trackMap', 'performancePads'])
    expect(composition.showTrackMap).toBe(true)
  })
})

const library = vi.hoisted(() => ({ onCardActionRequest: null as null | ((id: string, anchor: { x: number; y: number }) => void) }))
vi.mock('../../media/MediaLibraryBrowser', () => ({ MediaLibraryBrowser: (props: { title?: string; context?: string; capabilities: readonly string[]; onCardActionRequest?: (id: string, anchor: { x: number; y: number }) => void }) => {
  library.onCardActionRequest = props.onCardActionRequest ?? null
  return <div data-testid="media-library" data-title={props.title} data-context={props.context} data-capabilities={props.capabilities.join(',')} />
} }))
vi.mock('../ReactAudioPanel', () => ({ ReactAudioPanel: () => <div data-testid="shared-analysis" /> }))

describe('Canvas V2 panels', () => {
  it('splits the React tab into PERFORMANCE (an empty Reactive Controls group) and ANALYSIS (the shared analysis)', async () => {
    await act(async () => root.render(<CanvasV2ReactivityPanel />))
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    expect(tabs.map(tab => tab.textContent)).toEqual(['PERFORMANCE', 'ANALYSIS'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('[data-canvas-v2-placeholder-group="reactive-controls"]')?.textContent).toContain('Reactive Controls')
    expect(host.querySelector('[data-testid="shared-analysis"]')).toBeNull()
    await act(async () => tabs[1].click())
    expect(host.querySelector('[data-testid="shared-analysis"]')).not.toBeNull()
    expect(host.querySelector('[data-canvas-v2-placeholder-group="reactive-controls"]')).toBeNull()
  })

  it('puts an empty Media Bank first in Source, then the standard Media Library group', async () => {
    await act(async () => root.render(<CanvasV2SourcePanel />))
    const bank = host.querySelector('[data-canvas-v2-media-bank]')!
    const library = host.querySelector('[data-testid="media-library"]')!
    expect(bank.closest('.drc-group')?.textContent).toContain('Media Bank')
    // The group icon is the picture glyph stacked, a relative of the Media Library's picture icon.
    expect(bank.closest('.drc-group')?.querySelector('.drc-header-icon [data-app-icon]')?.getAttribute('data-app-icon')).toBe('imageStack')
    expect(bank.compareDocumentPosition(library) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(library.getAttribute('data-title')).toBe('Media Library')
    expect(library.getAttribute('data-context')).toBe('canvas')
    // Pools are needed by Add to Pool, so the library has its Pools tab for creating them.
    expect(library.getAttribute('data-capabilities')).toContain('pools')
    // Empty, and sized for one row of the library's four-across tiles.
    expect(bank.querySelectorAll('.rv-canvas-v2-media-bank-cell')).toHaveLength(4)
    expect(bank.textContent).toBe('')
  })

  it('opens the standard popover on a library click, and Add to Media Bank adds that item to the bank', async () => {
    useMediaStore.setState({ items: [{ id: 'a', name: 'a.png', title: 'Alpha', type: 'image', url: 'x', thumbnailUrl: 'x', meta: '', favorite: false, mediaRole: 'background', tags: [], collectionIds: [], metadata: {} }] as never, ensureMediaSigned: async () => undefined } as never)
    await act(async () => root.render(<CanvasV2SourcePanel />))
    await act(async () => library.onCardActionRequest!('a', { x: 10, y: 10 }))
    const labels = () => [...document.querySelectorAll('[role="menuitem"]')].map(node => node.textContent?.trim())
    expect(labels()).toEqual(['Add to Media Bank', 'Add to Pool'])
    await act(async () => (document.querySelector('[role="menuitem"]') as HTMLElement).click())
    expect(useCanvasV2Store.getState().mediaBankIds).toEqual(['a'])
    expect(host.querySelector('[data-canvas-v2-media-bank-item="a"]')?.textContent).toContain('Alpha')
    expect(host.querySelectorAll('.rv-canvas-v2-media-bank-cell')).toHaveLength(3)
  })

  it('takes an item out of the bank with its trash button, and leaves it in the library', async () => {
    const removeItem = vi.fn()
    useMediaStore.setState({ items: ['a', 'b'].map(id => ({ id, name: `${id}.png`, type: 'image', url: 'x', thumbnailUrl: 'x', meta: '', favorite: false, mediaRole: 'background', tags: [], collectionIds: [], metadata: {} })) as never, ensureMediaSigned: async () => undefined, removeItem } as never)
    useCanvasV2Store.setState({ mediaBankIds: ['a', 'b'] })
    await act(async () => root.render(<CanvasV2SourcePanel />))
    const trash = host.querySelector<HTMLButtonElement>('[aria-label="Remove a.png from Media Bank"]')!
    expect(trash.title).toBe('Remove from Media Bank')
    await act(async () => trash.click())
    expect(useCanvasV2Store.getState().mediaBankIds).toEqual(['b'])
    expect(host.querySelector('[data-canvas-v2-media-bank-item="a"]')).toBeNull()
    expect(removeItem).not.toHaveBeenCalled()
    expect(useMediaStore.getState().items.map(item => item.id)).toEqual(['a', 'b'])
  })

  it('refuses a duplicate and a fifth item, saying why, and leaves the bank unchanged', async () => {
    useMediaStore.setState({ items: ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, name: `${id}.png`, type: 'image', url: 'x', thumbnailUrl: 'x', meta: '', favorite: false, mediaRole: 'background', tags: [], collectionIds: [], metadata: {} })) as never, ensureMediaSigned: async () => undefined } as never)
    const add = async (id: string) => {
      await act(async () => library.onCardActionRequest!(id, { x: 10, y: 10 }))
      await act(async () => (document.querySelector('[role="menuitem"]') as HTMLElement).click())
    }
    await act(async () => root.render(<CanvasV2SourcePanel />))
    for (const id of ['a', 'b', 'c', 'd']) await add(id)
    await add('a')
    expect(useCanvasV2Store.getState().mediaBankIds).toEqual(['a', 'b', 'c', 'd'])
    await add('e')
    expect(useCanvasV2Store.getState().mediaBankIds).toEqual(['a', 'b', 'c', 'd'])
  })

  it('renders the Layers tab body', async () => {
    await act(async () => root.render(<CanvasV2LayersPanel />))
    expect(host.querySelector('[data-canvas-v2-panel="layers"]')).not.toBeNull()
  })

  it('lists the CLEAN scene, selected by default, under the standard search', async () => {
    await act(async () => root.render(<CanvasV2ScenesPanel />))
    expect(host.querySelector('[aria-label="Search Canvas V2 scenes"]')).not.toBeNull()
    const cards = [...host.querySelectorAll('[data-canvas-v2-scene-id]')]
    expect(cards.map(card => card.getAttribute('data-canvas-v2-scene-id'))).toEqual(['clean'])
    expect(host.textContent).toContain('CLEAN')
    expect(host.querySelector('[data-canvas-v2-scene-id="clean"]')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('renders the four standard Design groups in order', async () => {
    await act(async () => root.render(<CanvasV2DesignPanel />))
    for (const label of ['Master Controls', 'Design', 'Effects', 'Palette']) expect(host.textContent).toContain(label)
    expect(host.textContent!.indexOf('Master Controls')).toBeLessThan(host.textContent!.indexOf('Palette'))
  })

  it('hands the stage canvas to the output on mount and releases it on unmount', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillStyle: '', fillRect: vi.fn() } as unknown as CanvasRenderingContext2D)
    const onCanvasReady = vi.fn()
    await act(async () => root.render(<CanvasV2Surface onCanvasReady={onCanvasReady} />))
    expect(onCanvasReady).toHaveBeenLastCalledWith(host.querySelector('[data-canvas-v2-output-canvas]'))
    await act(async () => root.render(<div />))
    expect(onCanvasReady).toHaveBeenLastCalledWith(null)
  })
})

describe('Canvas V2 Media Bank loading', () => {
  const actions = (({ loadMediaRecords, ensureMediaSigned, retryMediaAsset }) => ({ loadMediaRecords, ensureMediaSigned, retryMediaAsset }))(useMediaStore.getState())
  const record = (id: string, extra: object = {}) => ({ id, name: `${id}.png`, title: 'Alpha', type: 'image', url: `signed:${id}`, thumbnailUrl: 'thumb', storagePath: `u/${id}.png`, meta: '', favorite: false, mediaRole: 'background', tags: [], collectionIds: [], metadata: {}, ...extra })
  let images: EventTarget[]

  beforeEach(() => {
    images = []
    vi.stubGlobal('Image', class extends EventTarget { src = ''; constructor() { super(); images.push(this) } })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    useCanvasV2Store.setState({ mediaBankIds: ['db-1'], mediaProblems: {} })
    useMediaStore.setState({ items: [], ensureMediaSigned: vi.fn(async () => undefined), loadMediaRecords: vi.fn(async () => ({ missing: [], error: null })), retryMediaAsset: vi.fn(async () => false) } as never)
  })
  // Unmounted before the real actions come back, or the watchers would run them against the network.
  afterEach(async () => { await act(async () => root.unmount()); useMediaStore.setState({ ...actions, items: [] }); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers() })

  const render = () => act(async () => root.render(<><CanvasV2SourcePanel /><CanvasV2Surface /></>))
  const tile = () => host.querySelector('[data-canvas-v2-media-bank-item="db-1"]')
  const stageText = () => host.querySelector('.rv-canvas-v2-surface-placeholder')?.textContent
  const chip = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('.dv-notice button')].find(button => button.textContent === label)

  it('says when a bank item no longer exists, and removes it from the bank', async () => {
    useMediaStore.setState({ loadMediaRecords: async () => ({ missing: ['db-1'], error: null }) } as never)
    await render()
    expect(host.querySelector('.dv-notice')?.textContent).toContain('Media Bank item not found')
    expect(tile()?.textContent).toBe('Not found')
    expect(stageText()).toContain('Media unavailable')
    expect(chip('Retry')).toBeUndefined()
    await act(async () => chip('Remove from Media Bank')!.click())
    expect(useCanvasV2Store.getState().mediaBankIds).toEqual([])
    expect(useCanvasV2Store.getState().mediaProblems).toEqual({})
    expect(host.querySelector('.dv-notice')).toBeNull()
  })

  it('signs a record that arrives after the bank asked for it', async () => {
    const ensureMediaSigned = vi.fn(async () => undefined)
    useMediaStore.setState({ ensureMediaSigned, loadMediaRecords: async () => { useMediaStore.setState({ items: [record('db-1', { url: '' })] as never }); return { missing: [], error: null } } } as never)
    ensureMediaSigned.mockClear()
    await render()
    expect(tile()?.textContent).toContain('Alpha')
    expect(ensureMediaSigned.mock.calls.length).toBeGreaterThan(0)
    expect(host.querySelector('.dv-notice')).toBeNull()
  })

  it('offers a retry when the library cannot be asked', async () => {
    const loadMediaRecords = vi.fn(async () => ({ missing: [] as string[], error: 'Failed to fetch' as string | null }))
    useMediaStore.setState({ loadMediaRecords } as never)
    await render()
    expect(host.querySelector('.dv-notice')?.textContent).toContain('Media could not be looked up')
    const calls = loadMediaRecords.mock.calls.length
    await act(async () => chip('Retry')!.click())
    expect(loadMediaRecords.mock.calls.length).toBe(calls + 1)
  })

  it('gives up waiting after the time limit, and recovers if the picture then arrives', async () => {
    vi.useFakeTimers()
    useMediaStore.setState({ items: [record('db-1')] as never })
    await render()
    await act(async () => { vi.advanceTimersByTime(CANVAS_V2_MEDIA_LOAD_TIMEOUT_MS - 1) })
    expect(host.querySelector('.dv-notice')).toBeNull()
    await act(async () => { vi.advanceTimersByTime(1) })
    expect(host.querySelector('.dv-notice')?.textContent).toContain('Media took too long to load')
    expect(tile()?.textContent).toContain('Timed out')
    await act(async () => { images.at(-1)!.dispatchEvent(new Event('load')) })
    expect(host.querySelector('.dv-notice')).toBeNull()
  })

  it('reports a file the stage cannot open once signing it again has failed', async () => {
    const retryMediaAsset = vi.fn(async () => false)
    useMediaStore.setState({ items: [record('db-1')] as never, retryMediaAsset } as never)
    await render()
    await act(async () => { images.at(-1)!.dispatchEvent(new Event('error')) })
    expect(retryMediaAsset).toHaveBeenCalledWith('db-1', 'original')
    expect(host.querySelector('.dv-notice')?.textContent).toContain('Media file could not be loaded')
    expect(stageText()).toContain('Media unavailable')
  })

  it('reports a file that storage cannot sign, on any bank item', async () => {
    useCanvasV2Store.setState({ mediaBankIds: ['db-0', 'db-1'] })
    useMediaStore.setState({ items: [record('db-0'), record('db-1', { url: '', originalSigningError: 'Object not found' })] as never })
    await render()
    expect(tile()?.textContent).toContain('File error')
    expect(host.querySelector('.dv-notice')?.textContent).toContain('Media file could not be loaded')
  })
})

describe('Canvas V2 Media Bank state', () => {
  it('adds in order, and refuses a duplicate or a bank that is full', () => {
    expect(addToMediaBankIds([], 'a')).toEqual({ result: { ok: true }, ids: ['a'] })
    expect(addToMediaBankIds(['a'], 'a')).toEqual({ result: { ok: false, reason: 'duplicate' }, ids: ['a'] })
    const full = ['a', 'b', 'c', 'd']
    expect(full).toHaveLength(CANVAS_V2_MEDIA_BANK_CAPACITY)
    expect(addToMediaBankIds(full, 'e')).toEqual({ result: { ok: false, reason: 'full' }, ids: full })
  })

  it('restores only valid saved data: a known scene, unique string ids, at most four', () => {
    expect(normalizeCanvasV2Persisted({ activeSceneId: 'gone', mediaBankIds: ['a', 'a', 7, '', 'b', 'c', 'd', 'e'] }))
      .toEqual({ activeSceneId: 'clean', mediaBankIds: ['a', 'b', 'c', 'd'] })
    expect(normalizeCanvasV2Persisted(null)).toEqual({ activeSceneId: 'clean', mediaBankIds: [] })
  })
})
