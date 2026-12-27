// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import customMediaIcon from '../../../assets/preset-trait-icons/custommedia.svg'
import shaderTraitIcon from '../../../assets/preset-trait-icons/shader.svg'
import { useNotificationStore } from '../../../stores/notificationStore'
import type { PresetMetadataRow } from '../../presetCatalog/presetMetadata'

const data = vi.hoisted(() => ({
  rows: [] as unknown[],
  saves: [] as { key: string; status: string | null; name: string | null; before: number }[],
  packs: [] as { id: string; name: string; description: string | null; display_order: number; thumbnail_path?: string | null; subtitle?: string | null }[],
  members: [] as { pack_id: string; engine_id: string; preset_key: string; position: number }[],
  traits: [] as { id: string; label: string; description: string | null; icon_key: string; trait_group: string | null; display_order: number; active: boolean }[],
  traitAssignments: [] as { engine_id: string; preset_key: string; trait_id: string }[],
  traitsError: null as string | null,
  failOn: null as string | null,
  uploads: [] as { id: string; name: string }[],
}))

vi.mock('../../../lib/adminAccess', () => ({ useAdminAccess: () => true, useAdminAccessStatus: () => 'granted', hasAdminAccess: () => true }))
vi.mock('../../../context/AudioEngineContext', () => ({ useSharedAudio: () => ({ source: 'file' }) }))
vi.mock('../../../components/vyzualz/shared/VyzualzHeaderActions', () => ({ VyzualzHeaderActions: () => <div data-react-header-status /> }))
vi.mock('../../../components/vyzualz/react/LayoutLabModal', () => ({ LayoutLabModal: () => null }))
vi.mock('../../../components/vyzualz/react/Cinema2Stage', () => ({ Cinema2Stage: () => null }))
vi.mock('../users/UsersTab', () => ({ UsersTab: () => <p>Users</p> }))
vi.mock('../messages/MessagesTab', () => ({ MessagesTab: () => <p>Messages</p> }))
vi.mock('../../../components/vyzualz/presetManager/presetManagerCatalog', () => {
  const make = (sourceId: string, name: string) => ({
    id: `cinema2:${sourceId}`, sourceId, name, description: `${name} description`, engineName: 'Cinema', category: 'cinematic', tags: ['one'], artwork: 'cinema2', activation: 'cinema2',
    hasCamera: false, canIntegrateUserMedia: false, is3dEnvironment: false, sourceData: {},
  })
  return { PRESET_MANAGER_PRESETS: [make('alpha', 'Alpha'), make('bravo', 'Bravo'), make('charlie', 'Charlie')] }
})
vi.mock('./presetsApi', () => ({
  loadPresetMetadata: async () => data.rows,
  loadPacks: async () => data.packs,
  loadPackMembers: async () => data.members,
  // Like the real one: the rows it is given are the rows it builds on.
  savePresetMetadata: async (engineId: string, presetKey: string, row: PresetMetadataRow | null, current: readonly PresetMetadataRow[]) => {
    if (data.failOn === presetKey) throw new Error('The database refused it.')
    data.saves.push({ key: presetKey, status: row?.publication_status ?? null, name: row?.name ?? null, before: current.length })
    const others = current.filter(entry => !(entry.engine_id === engineId && entry.preset_key === presetKey))
    return row ? [...others, row] : others
  },
  loadTraits: async () => { if (data.traitsError) throw new Error(data.traitsError); return data.traits },
  loadTraitAssignments: async () => data.traitAssignments,
  createTrait: async (trait: typeof data.traits[number] extends infer T ? Omit<T & object, 'active'> : never) => { const created = { ...trait, active: true }; data.traits = [...data.traits, created]; return created },
  updateTrait: async (id: string, patch: Partial<typeof data.traits[number]>) => { const saved = { ...data.traits.find(trait => trait.id === id)!, ...patch }; data.traits = data.traits.map(trait => trait.id === id ? saved : trait); return saved },
  deleteTrait: async (id: string) => { data.traits = data.traits.filter(trait => trait.id !== id); data.traitAssignments = data.traitAssignments.filter(item => item.trait_id !== id) },
  deleteTraits: async (ids: string[]) => { data.traits = data.traits.filter(trait => !ids.includes(trait.id)); data.traitAssignments = data.traitAssignments.filter(item => !ids.includes(item.trait_id)) },
  addTraitAssignments: async (assignments: typeof data.traitAssignments) => { data.traitAssignments = [...data.traitAssignments, ...assignments.filter(item => !data.traitAssignments.some(existing => existing.preset_key === item.preset_key && existing.trait_id === item.trait_id))] },
  removeTraitAssignments: async (engineId: string, traitId: string, keys: string[]) => { data.traitAssignments = data.traitAssignments.filter(item => !(item.engine_id === engineId && item.trait_id === traitId && keys.includes(item.preset_key))) },
  addTraitAssignment: async (assignment: typeof data.traitAssignments[number]) => { data.traitAssignments = [...data.traitAssignments, assignment]; return assignment },
  removeTraitAssignment: async (assignment: typeof data.traitAssignments[number]) => { data.traitAssignments = data.traitAssignments.filter(item => !(item.preset_key === assignment.preset_key && item.trait_id === assignment.trait_id)) },
  PACK_IMAGE_ACCEPT: 'image/jpeg,image/png,image/webp',
  loadPackArtwork: async () => new Blob(['test'], { type: 'image/png' }),
  uploadPackArtwork: async (pack: typeof data.packs[number], file: File) => {
    data.uploads.push({ id: pack.id, name: file.name })
    const saved = { ...pack, thumbnail_path: `${pack.id}/art.png` }
    data.packs = data.packs.map(item => item.id === pack.id ? saved : item)
    return saved
  },
  addPackMember: async (member: typeof data.members[number]) => { data.members = [...data.members, member]; return member }, removePackMember: async () => undefined, addPackMembers: async (list: typeof data.members) => { data.members = [...data.members, ...list.filter(item => !data.members.some(member => member.pack_id === item.pack_id && member.preset_key === item.preset_key))] }, removePackMembers: async (packId: string, _engine: string, keys: string[]) => { data.members = data.members.filter(member => !(member.pack_id === packId && keys.includes(member.preset_key))) }, createPack: async (name: string, order: number) => { const pack = { id: `pack-${data.packs.length + 1}`, name, description: null, display_order: order }; data.packs = [...data.packs, pack]; return pack }, updatePack: async () => undefined, deletePack: async () => undefined, movePackMember: async () => undefined,
}))

import { AdminView } from '../AdminView'
import { ApplicationWorkspaceFrame } from '../../../components/vyzualz/layout/ApplicationWorkspaceFrame'

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>

const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve() }) }
const until = async (done: () => boolean) => { for (let i = 0; i < 200 && !done(); i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)) }) }
const q = (selector: string) => host.querySelector<HTMLElement>(selector)
const qa = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)]
const click = async (element: Element | null) => { expect(element).not.toBeNull(); await act(async () => { (element as HTMLElement).click(); await Promise.resolve() }); await flush() }

/** The sidebar's sections, and the drawer the open record is shown in. */
const nav = (section: 'users' | 'scenes' | 'packs' | 'traits' | 'messages') => click(q(`.adm-nav-item[data-section="${section}"]`))
const pane = () => q('.adm-pane[data-active="true"]')!
const inPane = (selector: string) => qa(`.adm-pane[data-active="true"] ${selector}`)
const buttonNamed = (selector: string, text: string) => qa(selector).find(button => button.textContent === text) ?? null
const typeInto = async (input: HTMLInputElement, value: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })) })
const fieldInput = (label: string) => inPane('.rv-ctrl-row').find(entry => entry.querySelector('label')?.textContent === label)!.querySelector<HTMLInputElement>('input')!
const closeDrawer = () => click(q('.adm-pane[data-active="true"] .adm-drawer-close'))
const openScene = (name: string) => click(q(`.adm-pane[data-active="true"] [aria-label="Select ${name}"]`))
const editSelected = () => click(q('.adm-pane[data-active="true"] .adm-selection-keys button[aria-label="Edit selected"]'))
const addTrait = async (label: string) => {
  await click(buttonNamed('.adm-pane[data-active="true"] .adm-page-head button', 'New trait'))
  await typeInto(pane().querySelector<HTMLInputElement>('.adm-drawer input')!, label)
  const count = data.traits.length
  await click(buttonNamed('.adm-pane[data-active="true"] .adm-drawer-foot button', 'Add Trait'))
  await until(() => data.traits.length === count + 1)
  await closeDrawer()
}

beforeEach(async () => {
  for (const event of useNotificationStore.getState().events.admin) useNotificationStore.getState().dismissEvent('admin', event.id)
  data.rows = []; data.saves = []; data.uploads = []; data.failOn = null; data.traitsError = null; data.traitAssignments = [{ engine_id: 'cinema2', preset_key: 'bravo', trait_id: 'world' }]; data.traits = [{ id: 'world', label: '3D World', description: 'A real 3D space.', icon_key: 'trait-world', trait_group: 'Look', display_order: 10, active: true }, { id: 'custom-text', label: 'Custom Text', description: null, icon_key: 'trait-text', trait_group: 'Bring your own', display_order: 20, active: true }]; data.packs = [{ id: 'p1', name: 'Starters', description: 'The first pack.', display_order: 1 }]; data.members = [{ pack_id: 'p1', engine_id: 'cinema2', preset_key: 'bravo', position: 1 }]
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  await act(async () => root.render(<ApplicationWorkspaceFrame appView="admin" onAppViewChange={() => {}}><AdminView /></ApplicationWorkspaceFrame>))
  await until(() => !!q('[data-testid="admin-view"]'))
  await nav('scenes')
  await until(() => !!q('.adm-pc'))
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('Admin Preset Catalog inside the real Admin page', () => {
  it('shows the Scenes page in one catalog window and puts its actions in the page header', () => {
    expect(qa('.adm-nav-item[data-section]').map(item => item.textContent)).toEqual(['User Accounts', 'Scenes', 'Packs', 'Traits', 'Message Center', 'Icons'])
    expect(q('.adm-nav-item[data-section="scenes"]')!.getAttribute('aria-current')).toBe('page')
    expect(q('.adm-catalog-shell')).not.toBeNull()
    expect(pane().querySelector('.adm-page-title')!.textContent).toBe('Scene Catalog')
    expect(qa('.fw-app-header [data-app-header-slot="controls"] .adm-header-actions button').map(button => button.getAttribute('aria-label'))).toEqual(['Save changes', 'Publish scene', 'Reset to shipped', 'Discard unsaved changes'])
    // The header is the page's own, so the stand-in is not showing.
    expect(q('.fw-app-header-fallback')!.hidden).toBe(true)
    expect(qa('.adm-list [data-preset-id]')).toHaveLength(3)
  })

  it('takes the header actions away again when another section opens, and brings them back', async () => {
    await nav('messages')
    expect(q('.adm-pc')).toBeNull()
    expect(qa('.adm-header-actions button')).toHaveLength(0)
    await nav('scenes')
    await until(() => !!q('.adm-pc'))
    expect(qa('.adm-header-actions button')).toHaveLength(4)
  })

  it('publishes several presets in a row and shows every one of them as published afterwards (each save builds on the rows the one before left)', async () => {
    await click(q('[aria-label="Select Alpha for bulk actions"]'))
    await click(q('[aria-label="Select Bravo for bulk actions"]'))
    await click(q('[aria-label="Select Charlie for bulk actions"]'))
    await click(q('.adm-header-actions button[aria-label="Publish 3 scenes"]'))
    await click([...document.querySelectorAll('button')].find(button => button.textContent === 'Publish' && !button.closest('.adm-bulk') && !button.closest('.adm-publish')) ?? null)
    await until(() => qa('.adm-list [data-preset-id][data-status="published"]').length === 3)
    expect(data.saves.map(save => [save.key, save.status, save.before])).toEqual([['alpha', 'published', 0], ['bravo', 'published', 1], ['charlie', 'published', 2]])
    expect(qa('.adm-list [data-preset-id]').map(card => card.getAttribute('data-status'))).toEqual(['published', 'published', 'published'])
    expect(qa('[aria-label="Filter by engine"] [role="tab"][aria-selected="true"]').map(tab => tab.textContent)).toEqual(['All scenes'])
  })

  it('keeps the ones that were saved when a later one fails, and reports where it stopped', async () => {
    data.failOn = 'bravo'
    await click(q('[aria-label="Select Alpha for bulk actions"]'))
    await click(q('[aria-label="Select Bravo for bulk actions"]'))
    await click(q('[aria-label="Select Charlie for bulk actions"]'))
    await editSelected()
    await bulkPick('Status', 'Draft')
    await click(bulkApplyButton())
    await confirmWith('Apply')
    await until(() => !!useNotificationStore.getState().events.admin[0]?.message.includes('of 3 scenes'))
    expect(useNotificationStore.getState().events.admin[0]?.message).toContain('Saved 1 of 3 scenes')
    expect(q('[data-preset-id="cinema2:alpha"]')!.getAttribute('data-status')).toBe('draft')
    expect(q('[data-preset-id="cinema2:bravo"]')!.getAttribute('data-status')).toBe('unset')
    expect(q('[data-preset-id="cinema2:charlie"]')!.getAttribute('data-status')).toBe('unset')
  })

  it('keeps the catalog window in place when opening Packs, and makes the page that is not showing inert', async () => {
    const shell = q('.adm-catalog-shell')!
    await nav('packs')
    expect(q('.adm-catalog-shell')).toBe(shell)
    expect(q('.adm-pane[data-active="false"]')!.hasAttribute('inert')).toBe(true)
    expect(q('.adm-pane[data-active="false"]')!.getAttribute('aria-hidden')).toBe('true')
    expect(pane().hasAttribute('inert')).toBe(false)
    expect(inPane('.adm-card').map(card => card.textContent)).toEqual([expect.stringContaining('Starters')])
  })

  it('opens a pack in the drawer with its facts and fields, with Save pack and Delete pack as header icons', async () => {
    await nav('packs')
    expect(qa('.adm-header-actions button')).toHaveLength(0)
    await click(inPane('.adm-card-button')[0]!)
    const stage = pane().querySelector('.adm-drawer .adm-stage')!
    expect(pane().querySelector('.adm-drawer-title')!.textContent).toBe('Starters')
    expect(stage.textContent).toContain('The first pack.')
    expect(stage.querySelectorAll('.adm-pack-grid .adm-tile')).toHaveLength(1)
    expect(stage.querySelector('.adm-pack-grid')!.textContent).toContain('Bravo')
    expect(inPane('.adm-drawer .rv-ctrl-row label').map(label => label.textContent)).toEqual(expect.arrayContaining(['Name', 'Description', 'Display Order']))
    expect(qa('.adm-header-actions button').map(button => button.getAttribute('aria-label'))).toEqual(['Save pack', 'Delete pack'])
    expect(qa('.adm-header-actions button').every(button => button.textContent === '')).toBe(true)
    expect((qa('.adm-header-actions button')[0] as HTMLButtonElement).disabled).toBe(true)
  })

  it('asks before closing a pack with unsaved changes', async () => {
    await nav('packs')
    await click(inPane('.adm-card-button')[0]!)
    await typeInto(fieldInput('Name'), 'Starters Two')
    await closeDrawer()
    expect(document.body.textContent).toContain('Discard unsaved changes?')
    await click([...document.querySelectorAll('button')].find(button => button.textContent === 'Keep editing') ?? null)
    expect(fieldInput('Name').value).toBe('Starters Two')
    await closeDrawer()
    await click([...document.querySelectorAll('button')].find(button => button.textContent === 'Discard') ?? null)
    expect(pane().querySelector('.adm-drawer')).toBeNull()
  })

  it('creates a pack from the New pack drawer and opens it', async () => {
    await nav('packs')
    await click(buttonNamed('.adm-pane[data-active="true"] .adm-page-head button', 'New pack'))
    await typeInto(pane().querySelector<HTMLInputElement>('.adm-drawer input')!, 'Late Night')
    await click(buttonNamed('.adm-pane[data-active="true"] .adm-drawer-foot button', 'Create Pack'))
    await until(() => inPane('.adm-card').length === 2)
    expect(pane().querySelector('.adm-drawer-title')!.textContent).toBe('Late Night')
  })

  it('renders an artwork grid, opens the file picker and saves artwork without changing the pack membership', async () => {
    await nav('packs')
    const card = q('.adm-pack-covers .adm-pack-cover')!
    expect(card.querySelector('img')).toBeNull()
    const fileInput = card.querySelector<HTMLInputElement>('input[type="file"]')!
    const picker = vi.spyOn(fileInput, 'click').mockImplementation(() => undefined)
    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    URL.createObjectURL = vi.fn(() => 'blob:pack-cover')
    URL.revokeObjectURL = vi.fn()
    try {
      await click(card.querySelector('[aria-label="Upload artwork for Starters"]'))
      expect(picker).toHaveBeenCalledOnce()
      Object.defineProperty(fileInput, 'files', { configurable: true, value: [new File(['image'], 'cover.png', { type: 'image/png' })] })
      await act(async () => fileInput.dispatchEvent(new Event('change', { bubbles: true })))
      await until(() => !!card.querySelector('img'))
      expect(data.uploads).toEqual([{ id: 'p1', name: 'cover.png' }])
      expect(card.querySelector('img')?.getAttribute('src')).toBe('blob:pack-cover')
      expect(data.members).toHaveLength(1)
    } finally { picker.mockRestore(); URL.createObjectURL = originalCreate; URL.revokeObjectURL = originalRevoke }
  })

  it('uses the shared thumbnail smart search and excludes existing members before adding', async () => {
    await nav('packs')
    await click(q('.adm-pack-cover-copy'))
    await click(qa('.adm-drawer-tabs [role="tab"]').find(tab => tab.textContent === 'Scenes (1)')!)
    const input = q('input[aria-label="Add Scene"]') as HTMLInputElement
    await act(async () => input.focus())
    const menu = () => document.querySelector('.rv-visual-preset-search-portal')!
    expect(menu().querySelectorAll('[role="option"]')).toHaveLength(2)
    expect(menu().textContent).not.toContain('Bravo')
    expect(menu().querySelectorAll('.ll-pfp-artwork')).toHaveLength(2)
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'CIN'); input.dispatchEvent(new Event('input', { bubbles: true })) })
    expect(menu().querySelector('mark')?.textContent?.toLowerCase()).toBe('cin')
    await click(menu().querySelector('[role="option"]'))
    await click(qa('.adm-pack-add button').find(button => button.textContent === 'Add')!)
    await until(() => data.members.length === 2)
    expect(data.members[1]).toMatchObject({ pack_id: 'p1', preset_key: 'alpha' })
    expect(input.value).toBe('')
  })

  it('keeps unsaved scene edits while Packs is open, and the header takes only the showing page\'s actions', async () => {
    await openScene('Alpha')
    await typeInto(fieldInput('Name'), 'Alpha Edited')
    expect(qa('.adm-header-actions button').map(button => button.getAttribute('aria-label'))[0]).toBe('Save changes (1)')
    await nav('packs')
    expect(qa('.adm-header-actions button')).toHaveLength(0)
    await nav('scenes')
    expect(fieldInput('Name').value).toBe('Alpha Edited')
    expect(qa('.adm-header-actions button').map(button => button.getAttribute('aria-label'))[0]).toBe('Save changes (1)')
  })

  it('lists the master list of traits with how many scenes have each, and edits one from the header icons', async () => {
    await nav('traits')
    const rows = () => inPane('tr[data-trait-id]')
    expect(rows().map(row => row.textContent)).toEqual([expect.stringContaining('3D World'), expect.stringContaining('Custom Text')])
    expect(rows()[0]!.textContent).toContain('1 scene')
    expect(rows()[1]!.textContent).toContain('0 scenes')
    expect(qa('.adm-header-actions button')).toHaveLength(0)
    await click(rows()[0]!)
    expect(qa('.adm-header-actions button').map(button => button.getAttribute('aria-label'))).toEqual(['Save trait', 'Delete trait'])
    expect((qa('.adm-header-actions button')[0] as HTMLButtonElement).disabled).toBe(true)
    await typeInto(fieldInput('Label'), '3D Space')
    await click(qa('.adm-header-actions button')[0]!)
    await until(() => data.traits[0]!.label === '3D Space')
    expect(rows()[0]!.textContent).toContain('3D Space')
  })

  it('shows the Custom Media SVG when a renamed trait retains an unsupported old icon key', async () => {
    await nav('traits')
    await click(pane().querySelector('[data-trait-id="custom-text"]')!)
    await typeInto(fieldInput('Label'), 'Custom Media')
    await typeInto(fieldInput('Icon Key'), 'trait-image')
    expect(pane().querySelector('.adm-drawer img[alt="Custom Media"]')?.getAttribute('src')).toBe(customMediaIcon)
    await click(qa('.adm-header-actions button')[0]!)
    await until(() => data.traits[1]!.label === 'Custom Media')
    const row = pane().querySelector('[data-trait-id="custom-text"]')!
    expect(row.querySelector('.adm-identity-icon img')?.getAttribute('src')).toBe(customMediaIcon)
    expect(row.querySelector('.adm-identity-icon svg')).toBeNull()
    expect(data.traits[1]!.icon_key).toBe('trait-image')
    // An explicitly supported icon choice still wins over the name fallback.
    await typeInto(fieldInput('Icon Key'), 'trait-shader')
    expect(pane().querySelector('.adm-drawer img[alt="Custom Media"]')?.getAttribute('src')).toBe(shaderTraitIcon)
  })

  it('shows the selection actions in the search row, so checking a trait adds no row above the table', async () => {
    await nav('traits')
    const above = () => [...pane().querySelector('.adm-table-wrap')!.parentElement!.children].map(child => child.className)
    const before = above()
    await click(inPane('tbody input[type="checkbox"]')[0]!)
    expect(above()).toEqual(before)
    const keys = [...pane().querySelectorAll('.adm-toolbar .adm-selection button')]
    expect(keys.map(key => key.getAttribute('aria-label'))).toEqual(['Delete selected', 'Clear selection'])
    // Buttons inside the page are icon chips, not header keys, and delete keeps its red.
    expect(keys.every(key => key.classList.contains('dv-icon-chip--icon-only') && key.querySelector('svg.app-icon--carbon, svg.app-icon--line'))).toBe(true)
    expect(keys.map(key => key.classList.contains('dv-icon-chip--danger'))).toEqual([true, false])
  })

  it('adds a trait to the master list with a key made from its label, and refuses a duplicate', async () => {
    await nav('traits')
    await click(buttonNamed('.adm-pane[data-active="true"] .adm-page-head button', 'New trait'))
    const input = pane().querySelector<HTMLInputElement>('.adm-drawer input')!
    await typeInto(input, 'custom text')
    expect(pane().querySelector('.adm-field-error')!.textContent).toContain('already exists')
    await typeInto(input, 'Build & Drop Hits')
    expect(pane().textContent).toContain('Key: build-and-drop-hits')
    await click(buttonNamed('.adm-pane[data-active="true"] .adm-drawer-foot button', 'Add Trait'))
    await until(() => data.traits.length === 3)
    expect(data.traits[2]).toMatchObject({ id: 'build-and-drop-hits', label: 'Build & Drop Hits', icon_key: 'trait-build-and-drop-hits', display_order: 30 })
  })

  it('checks traits with their boxes and Shift + click, and deletes the checked ones together after confirming', async () => {
    await nav('traits')
    for (const label of ['Strobe', 'Haze']) await addTrait(label)
    const boxes = () => inPane('tbody input[type="checkbox"]') as HTMLInputElement[]
    const cards = () => inPane('tbody .adm-row-button')
    const checked = () => boxes().map(box => box.checked)
    const shiftClick = async (element: Element) => act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })) })

    await click(boxes()[0]!)
    await shiftClick(boxes()[2]!)
    expect(checked()).toEqual([true, true, true, false])
    // Shift + click on a checked box unchecks from the starting trait (still the first) through the clicked one.
    await shiftClick(boxes()[1]!)
    expect(checked()).toEqual([false, false, true, false])
    // Shift + click on the trait itself checks the range too.
    await shiftClick(cards()[2]!)
    expect(checked()).toEqual([true, true, true, false])
    expect(q('.adm-pane[data-active="true"] .adm-selection-count')!.textContent).toBe('3 selected')

    const doomed = data.traits.length - 1
    await click(q('[aria-label="Delete 3 traits selected"]'))
    expect(data.traits).toHaveLength(doomed + 1)
    await click([...document.body.querySelectorAll('button')].find(button => button.textContent === 'Delete')!)
    await until(() => data.traits.length === 1)
    expect(data.traits[0]!.label).toBe('Haze')
    expect(useNotificationStore.getState().events.admin[0]?.message).toMatch(/^3 traits deleted: “.+”, “.+”, “Strobe”\.$/)
    expect(data.traitAssignments).toEqual([])
    expect(q('.adm-pane[data-active="true"] .adm-selection-count')).toBeNull()
  })

  it('shows the traits a scene has, in the table and on its Overview, and assigns and removes them from the scene itself', async () => {
    const row = () => qa('.adm-list [data-preset-id]').find(entry => entry.textContent?.includes('Bravo'))!
    expect(row().querySelector('.adm-trait-tag')!.textContent).toBe('3D World')
    await click(row())
    const chips = () => inPane('.adm-chips[aria-label="Traits this scene has"] li')
    expect(chips().map(chip => chip.textContent)).toEqual([expect.stringContaining('3D World')])
    await click(chips()[0]!.querySelector('button'))
    await until(() => data.traitAssignments.length === 0)
    expect(chips()).toHaveLength(0)
    expect(row().querySelector('.adm-trait-tag')).toBeNull()
  })

  it('still opens the catalog when the traits cannot be read, and says why in the Traits tab', async () => {
    await act(async () => root.unmount()); host.remove()
    data.traitsError = 'relation "preset_traits" does not exist'
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
    await act(async () => root.render(<ApplicationWorkspaceFrame appView="admin" onAppViewChange={() => {}}><AdminView /></ApplicationWorkspaceFrame>))
    await until(() => !!q('[data-testid="admin-view"]'))
    await nav('scenes')
    await until(() => !!q('.adm-pc'))
    expect(qa('.adm-list [data-preset-id]')).toHaveLength(3)
    await nav('traits')
    expect(q('.adm-pane[data-active="true"]')!.textContent).toContain('Traits are not available yet')
    expect(q('.adm-pane[data-active="true"]')!.textContent).toContain('0074')
  })

  const options = () => [...document.body.querySelectorAll('[role="listbox"] [role="option"]')] as HTMLElement[]
  const pick = async (label: string, option: string) => { await click(q(`[aria-label="${label}"]`)); await click(options().find(entry => entry.textContent?.startsWith(option)) ?? null) }
  const listed = () => qa('.adm-list [data-preset-id]').map(row => row.getAttribute('data-preset-id'))
  const bulkPick = async (label: string, option: string) => { await click(q(`.adm-bulk-editor [aria-label="${label}"]`)); await click(options().find(entry => entry.textContent?.startsWith(option)) ?? null) }
  const bulkApplyButton = () => qa('.adm-bulk-apply button').find(button => button.textContent?.startsWith('Apply to')) as HTMLButtonElement
  const confirmWith = (label: string) => click([...document.querySelectorAll('[role="alertdialog"] button')].find(button => button.textContent === label) ?? null)

  it('filters the scenes by a trait, and finds the ones that have no trait yet', async () => {
    expect(listed()).toEqual(['cinema2:alpha', 'cinema2:bravo', 'cinema2:charlie'])
    await pick('Filter by trait', '3D World')
    expect(listed()).toEqual(['cinema2:bravo'])
    await pick('Filter by trait', 'Custom Text')
    expect(listed()).toEqual([])
    await pick('Filter by trait', 'No Trait')
    expect(listed()).toEqual(['cinema2:alpha', 'cinema2:charlie'])
    await pick('Filter by trait', 'All Traits')
    expect(listed()).toHaveLength(3)
  })

  it('gives a trait to several selected scenes at once, leaving the ones that already have it alone, and takes it off again', async () => {
    await click(q('[aria-label="Select Alpha for bulk actions"]'))
    await click(q('[aria-label="Select Bravo for bulk actions"]'))
    await editSelected()
    expect(bulkApplyButton().disabled).toBe(true)
    await bulkPick('Add Trait', '3D World')
    expect(q('.adm-bulk-editor [aria-label="Traits to add"]')!.textContent).toContain('3D World')
    await click(bulkApplyButton())
    expect(document.body.textContent).toContain('Add traits: 3D World')
    await confirmWith('Apply')
    await until(() => data.traitAssignments.length === 2)
    expect(data.traitAssignments).toEqual([{ engine_id: 'cinema2', preset_key: 'bravo', trait_id: 'world' }, { engine_id: 'cinema2', preset_key: 'alpha', trait_id: 'world' }])
    expect(useNotificationStore.getState().events.admin[0]?.message).toMatch(/^.+\. Applied to 2 scenes: “.+”, “.+”\.$/)
    await pick('Filter by trait', '3D World')
    expect(listed()).toEqual(['cinema2:alpha', 'cinema2:bravo'])

    await bulkPick('Remove Trait', '3D World')
    await click(bulkApplyButton())
    await confirmWith('Apply')
    await until(() => data.traitAssignments.length === 0)
    expect(listed()).toEqual([])
  })

  it('adds the checked scenes to a pack and takes them out again, in one request each', async () => {
    await click(q('[aria-label="Select Alpha for bulk actions"]'))
    await click(q('[aria-label="Select Bravo for bulk actions"]'))
    await editSelected()
    await bulkPick('Add to Pack', 'Starters')
    await click(bulkApplyButton())
    await confirmWith('Apply')
    // Bravo was already in Starters, so only Alpha is added.
    await until(() => data.members.length === 2)
    expect(data.members.map(member => member.preset_key)).toEqual(['bravo', 'alpha'])
    await bulkPick('Remove from Pack', 'Starters')
    await click(bulkApplyButton())
    await confirmWith('Apply')
    await until(() => data.members.length === 0)
  })

  it('keeps the page transition and its reduced-motion rule in the stylesheet', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/features/admin/admin.css'), 'utf8')
    expect(css).toContain('prefers-reduced-motion: reduce')
    expect(css).toContain('clip-path: inset(0 0 100% 0)')
  })
})
