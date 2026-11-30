// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Cinema2TextLibraryPanel } from './Cinema2TextLibraryPanel'
import { Cinema2TextInputPanel } from './Cinema2TextInputPanel'
import { cinema2NativePresetRegistry } from '../cinema2/presets/Cinema2PresetRegistry'
import { Cinema2ParameterState } from '../cinema2/parameters/Cinema2ParameterState'
import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import type { Cinema2PresetId } from '../cinema2/contracts/Cinema2NativePresetManifest'
import { emptyTextLibrary, type Cinema2TextPresetId } from '../cinema2/text/Cinema2TextConfiguration'
import { useCinema2TextLibraryStore } from '../../../features/cinema2Text/cinema2TextStore'
import { requestTextSceneNavigation, useTextSceneNavigation } from '../../../features/cinema2Text/textSceneNavigation'
import { useReactStore } from '../../../stores/reactStore'
import { useVisualStore } from '../../../stores/visualStore'

let host: HTMLDivElement, root: Root
const testStorage = globalThis.localStorage
const originalLibrary = useCinema2TextLibraryStore.getState()
const originalWorkspace = useReactStore.getState().cinema2Workspace
beforeEach(() => {
  vi.stubGlobal('localStorage', testStorage)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  useVisualStore.setState({ textInputPauseEnabled: false })
  useCinema2TextLibraryStore.setState({ userId: 'alice', data: emptyTextLibrary(), pending: emptyTextLibrary(), syncing: false, error: null, sync: vi.fn(async () => {}) })
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  useTextSceneNavigation.setState({ session: null, pending: null, error: null })
  useCinema2TextLibraryStore.setState(originalLibrary)
  useReactStore.setState({ cinema2Workspace: originalWorkspace })
  vi.unstubAllGlobals()
})
function runtimeFor(presetId: Cinema2TextPresetId) {
  const compiled = cinema2NativePresetRegistry.compile(presetId as Cinema2PresetId)
  if (!compiled.ok) throw new Error('Expected text preset')
  const state = new Cinema2ParameterState(compiled.plan.parameters)
  return { state, runtime: {
    getCompiledPresetPlan: () => compiled.plan, getParameterState: () => state,
    getMediaSlotRuntime: () => ({ subscribe: () => () => {}, getSnapshot: () => ({ slots: [] }) }),
    getMediaSlotRuntimeSnapshot: () => ({ slots: [] }), serializeParameterState: () => state.serialize(),
  } as unknown as Cinema2Runtime }
}
async function click(text: string) {
  const button = [...document.querySelectorAll('button')].find(element => element.getAttribute('aria-label') === text || element.textContent === text)
  if (!button) throw new Error(`Missing button: ${text}`)
  expect(button.disabled, `${text} should be enabled`).toBe(false)
  await act(async () => button.click())
}
async function input(selector: string, value: string) {
  const element = host.querySelector<HTMLInputElement>(selector)!
  expect(element).toBeTruthy()
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Cinema 2.0 text scene library UI', () => {
  const NAME = '#cinema2-text-scene-name'

  it('uses the canonical dialog for dirty Back navigation and preserves the name on Cancel', async () => {
    const { runtime } = runtimeFor('drmvyz.cinema2.say-it')
    await act(async () => root.render(<Cinema2TextLibraryPanel runtime={runtime} />))
    await click('Save Current Text')
    await input(NAME, 'Unsaved opening')
    await click('Back to Text Scenes')
    const dialog = document.querySelector('[role="alertdialog"]')!
    expect(dialog.classList.contains('dv-confirm-dialog')).toBe(true)
    expect([...dialog.querySelectorAll('.dv-confirm-actions button')].map(button => button.textContent)).toEqual(['Cancel', 'Discard Changes', 'Save'])
    await act(async () => (dialog.querySelector('button') as HTMLButtonElement).click())
    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
    expect(host.querySelector<HTMLInputElement>(NAME)?.value).toBe('Unsaved opening')
    const unload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(unload)
    expect(unload.defaultPrevented).toBe(true)
    await click('Back to Text Scenes')
    const discard = [...document.querySelectorAll('.dv-confirm-actions button')].find(button => button.textContent === 'Discard Changes') as HTMLButtonElement
    await act(async () => discard.click())
    expect(host.querySelector('[aria-label="Search text scenes"]')).toBeTruthy()
    expect(useCinema2TextLibraryStore.getState().data.records).toHaveLength(0)
  })

  it('leaves an unnamed save without a prompt and treats only a typed name as unsaved', async () => {
    const { runtime } = runtimeFor('drmvyz.cinema2.say-it')
    await act(async () => root.render(<Cinema2TextLibraryPanel runtime={runtime} />))
    await click('Save Current Text')
    expect(useTextSceneNavigation.getState().session?.isDirty()).toBe(false)
    const unload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(unload)
    expect(unload.defaultPrevented).toBe(false)
    await click('Back to Text Scenes')
    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
    expect(host.querySelector('[aria-label="Search text scenes"]')).toBeTruthy()
    await click('Save Current Text')
    await input(NAME, 'Changed')
    expect(useTextSceneNavigation.getState().session?.isDirty()).toBe(true)
    await input(NAME, '')
    expect(useTextSceneNavigation.getState().session?.isDirty()).toBe(false)
    const navigate = vi.fn()
    await act(async () => requestTextSceneNavigation(navigate))
    expect(navigate).toHaveBeenCalledOnce()
    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
  })

  it('blocks navigation after a failed dialog Save and continues only after a successful save', async () => {
    const { state, runtime } = runtimeFor('drmvyz.cinema2.say-it')
    state.setPersistentValues({ 'say-it-text': '', 'say-it-line-2-text': '' })
    const navigate = vi.fn()
    await act(async () => root.render(<Cinema2TextLibraryPanel runtime={runtime} />))
    await click('Save Current Text')
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Enter at least one text message.')
    await input(NAME, 'Saved before leaving')
    await act(async () => requestTextSceneNavigation(navigate))
    const dialogSave = () => [...document.querySelectorAll<HTMLButtonElement>('.dv-confirm-actions button')].find(button => button.textContent === 'Save')!
    await act(async () => dialogSave().click())
    expect(navigate).not.toHaveBeenCalled()
    expect(document.querySelector('.dv-confirm-dialog')?.textContent).toContain('Enter at least one text message')
    const cancel = document.querySelector<HTMLButtonElement>('.dv-confirm-actions button')!
    await act(async () => cancel.click())
    await act(async () => { state.setPersistentValues({ 'say-it-text': 'HELLO' }) })
    await act(async () => requestTextSceneNavigation(navigate))
    await act(async () => dialogSave().click())
    expect(navigate).toHaveBeenCalledOnce()
    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
    expect(useCinema2TextLibraryStore.getState().data.records[0].name).toBe('Saved before leaving')
    expect(useCinema2TextLibraryStore.getState().data.records[0].parameters['say-it-text']).toBe('HELLO')
    expect(host.querySelector('[aria-label="Search text scenes"]')).toBeTruthy()
  })

  it.each([
    ['drmvyz.cinema2.say-it', 'say-it-text'], ['drmvyz.cinema2.marquee', 'marquee-front-text'], ['drmvyz.cinema2.nightshift', 'nightshift-sign-text'],
  ] as const)('saves the text typed in Input for %s and recalls it through the existing runtime', async (presetId, field) => {
    const { state, runtime } = runtimeFor(presetId)
    if (presetId === 'drmvyz.cinema2.nightshift') state.setPersistentValues({ 'nightshift-enable-signs': true })
    await act(async () => root.render(<><Cinema2TextInputPanel runtime={runtime} /><Cinema2TextLibraryPanel runtime={runtime} /></>))
    const action = host.querySelector<HTMLButtonElement>('button[aria-label="Save Current Text"]')!
    expect(action.closest('.drc-group')?.querySelector('.drc-header')?.textContent).toBe('Text Scenes')
    expect(action.classList.contains('vz-header-icon-key')).toBe(true)
    expect(action.closest('.drc-body')?.classList.contains('dv-library-body')).toBe(true)
    const toolbar = action.closest('[role="toolbar"]')!
    expect(toolbar.getAttribute('aria-label')).toBe('Text scene actions')
    expect(toolbar.querySelectorAll('button')).toHaveLength(1)
    expect(toolbar.parentElement?.classList.contains('dv-library-search-row')).toBe(true)
    expect(toolbar.previousElementSibling?.classList.contains('vz-md-view-toggles')).toBe(true)
    expect(action.querySelector('svg')?.getAttribute('width')).toBe('12')
    await input(`#cinema2-input-${field}`, 'SAVED')
    expect(state.getValue(field as Parameters<Cinema2ParameterState['getValue']>[0])).toBe('SAVED')
    await click('Save Current Text')
    expect(host.querySelector('[aria-label="Search text scenes"]')).toBeNull()
    expect(host.querySelector('[aria-label="Back to Text Scenes"]')).toBeTruthy()
    expect(host.querySelector('[aria-label="Save Current Text"]')).toBeNull()
    expect([...host.querySelectorAll('.drc-header')].map(header => header.textContent)).toContain('New Text Scene')
    expect(host.querySelector('[data-cinema2-text-scene-preview]')?.textContent).toContain('SAVED')
    const inputIds = [...host.querySelectorAll('input[id]')].map(element => element.id)
    expect(new Set(inputIds).size).toBe(inputIds.length)
    await input(NAME, 'Opening')
    await click('Save')
    expect(host.querySelector('[role="alert"]')?.textContent).toBeUndefined()
    expect(useCinema2TextLibraryStore.getState().data.records[0]?.name).toBe('Opening')
    await input(`#cinema2-input-${field}`, 'OTHER')
    await click('Opening actions')
    await click('Make Active')
    expect(state.getValue(field as Parameters<Cinema2ParameterState['getValue']>[0])).toBe('SAVED')
    expect(host.querySelector<HTMLInputElement>(`#cinema2-input-${field}`)?.value).toBe('SAVED')
    expect(host.textContent).toContain('Active')
  })

  it('searches, toggles view, and manages pool membership', async () => {
    const { state, runtime } = runtimeFor('drmvyz.cinema2.say-it')
    state.setPersistentValues({ 'say-it-line-mode': 'one', 'say-it-line-2-text': 'BACKUP' })
    const before = state.serialize()
    await act(async () => root.render(<Cinema2TextLibraryPanel runtime={runtime} />))
    await click('Save Current Text')
    await input(NAME, 'Opening')
    await click('Save')
    expect(state.serialize()).toBe(before)
    await input('[aria-label="Search text scenes"]', 'BACKUP')
    expect(host.querySelectorAll('[role="listitem"]')).toHaveLength(1)
    await input('[aria-label="Search text scenes"]', 'unmatched')
    expect(host.querySelectorAll('[role="listitem"]')).toHaveLength(0)
    await click('Clear search')
    expect(host.querySelectorAll('.dv-library-view-toggle button')).toHaveLength(1)
    await click('List view')
    expect(host.querySelector('.rv-cinema2-text-records.is-list')).toBeTruthy()
    expect(host.querySelector('[aria-label="List view"]')).toBeNull()
    await click('Grid view')
    expect(host.querySelector('.rv-cinema2-text-records.is-grid')).toBeTruthy()
    await act(async () => root.render(<Cinema2TextLibraryPanel runtime={runtime} mode="pool" />))
    await input('[aria-label="New pool name"]', 'Set one')
    const form = host.querySelector('form')!
    await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(useCinema2TextLibraryStore.getState().data.pools[0].name).toBe('Set one')
    await act(async () => root.render(<Cinema2TextLibraryPanel runtime={runtime} />))
    const card = host.querySelector('[aria-label="Opening actions"]')!
    await act(async () => card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 })))
    await click('Add to Pool')
    await click('Set one')
    expect(useCinema2TextLibraryStore.getState().data.memberships).toHaveLength(1)
    await act(async () => root.render(<Cinema2TextLibraryPanel runtime={runtime} mode="pool" />))
    expect(host.querySelector('[aria-label="Opening actions"]')).toBeTruthy()
  })
})
