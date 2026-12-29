// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
import React, { act } from 'react'
import { existsSync } from 'node:fs'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SURFACE_TEXTURE_IDS, modelSwatchUrl } from '../../../features/models/domain/modelTextures'
import { MODEL_MATERIAL_PRESETS } from '../../../features/models/materials/modelMaterials'

const mocks = vi.hoisted(() => ({ list: vi.fn(), render: vi.fn() }))
vi.mock('../../../features/models/materials/modelMaterialLibrary', async original => ({ ...await original<object>(), listModelLibraryMaterials: mocks.list }))
vi.mock('../../../features/models/materials/renderMaterialSwatch', () => ({ renderMaterialSwatch: mocks.render }))
vi.mock('../../../stores/mediaStore', () => ({ useMediaStore: (select: (s: { accountId: string }) => unknown) => select({ accountId: 'owner' }) }))
import { ModelSurfaceLibrary } from './ModelSurfaceLibrary'

let host: HTMLDivElement, root: ReturnType<typeof createRoot>
const group = (search = '') => ({ search, viewMode: 'grid' as const, searchControl: null })
const names = (label: string) => [...host.querySelectorAll(`[aria-label="${label}"] .vz-media-sheet-name`)].map(node => node.textContent)
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear(); mocks.list.mockResolvedValue([]); mocks.render.mockResolvedValue(new Blob(['png']))
  URL.createObjectURL = vi.fn(() => 'blob:swatch')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('model surface library', () => {
  it('has a rendered thumbnail on disk for every built-in material and surface texture', () => {
    const urls = [...Object.keys(MODEL_MATERIAL_PRESETS).map(name => modelSwatchUrl('materials', name)), ...SURFACE_TEXTURE_IDS.map(id => modelSwatchUrl('textures', id))]
    for (const url of urls) expect(existsSync(`public/${url.replace(/^\//, '')}`), url).toBe(true)
  })
  it('lists materials and surface textures in separate groups, each with its own search', async () => {
    await act(async () => root.render(<ModelSurfaceLibrary materials={group()} textures={group('wood')} />))
    expect(names('Materials')).toEqual(Object.keys(MODEL_MATERIAL_PRESETS))
    expect(names('Surface Texture')).toEqual(['Wood grain'])
  })
  it('reports the picked card and marks it as pressed', async () => {
    const onSelect = vi.fn()
    await act(async () => root.render(<ModelSurfaceLibrary materials={group('gold')} textures={group('wood')} activeKey="textures:wood-grain" onSelect={onSelect} />))
    const [gold, wood] = [...host.querySelectorAll<HTMLButtonElement>('button.mm-surface-card')]
    act(() => gold!.click())
    expect(onSelect).toHaveBeenCalledWith({ key: 'materials:Gold', name: 'Gold', surface: { material: 'Gold' } })
    expect(gold!.getAttribute('aria-pressed')).toBe('false')
    expect(wood!.getAttribute('aria-pressed')).toBe('true')
  })
  it('draws an imported material on this device', async () => {
    mocks.list.mockResolvedValue([{ id: 'abc:0', name: 'My Foil', warnings: [] }])
    await act(async () => root.render(<ModelSurfaceLibrary materials={group('foil')} textures={group()} />))
    await vi.waitFor(() => expect(host.querySelector('img[src="blob:swatch"]')).not.toBeNull())
    expect(mocks.render).toHaveBeenCalledWith({ material: 'abc:0' })
    expect(names('Materials')).toEqual(['My Foil'])
  })
  it('holds a place for each imported material it had last time, so Surface Texture stays put', async () => {
    mocks.list.mockResolvedValue([{ id: 'abc:0', name: 'My Foil', warnings: [] }])
    await act(async () => root.render(<ModelSurfaceLibrary materials={group()} textures={group()} />))
    act(() => root.unmount())
    root = createRoot(host)
    mocks.list.mockReturnValue(new Promise(() => {}))
    await act(async () => root.render(<ModelSurfaceLibrary materials={group()} textures={group()} />))
    expect(host.querySelectorAll('[aria-label="Materials"] .vz-media-card--skeleton')).toHaveLength(1)
  })
})
