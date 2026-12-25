// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Cinema2TextInputPanel } from './Cinema2TextInputPanel'
import { cinema2NativePresetRegistry } from '../cinema2/presets/Cinema2PresetRegistry'
import { Cinema2ParameterState } from '../cinema2/parameters/Cinema2ParameterState'
import { createCinema2DesignParentGroupModel, readCinema2SourceInputRole } from '../cinema2/parameters/Cinema2InspectorModel'
import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import type { Cinema2JsonValue, Cinema2PresetId } from '../cinema2/contracts/Cinema2NativePresetManifest'
import { useReactStore } from '../../../stores/reactStore'
import { useVisualStore } from '../../../stores/visualStore'
import { CINEMA2_TEXT_INPUT_PAUSE_MS } from './Cinema2TextInputPanel'

let host: HTMLDivElement, root: Root
const testStorage = globalThis.localStorage
const originalWorkspace = useReactStore.getState().cinema2Workspace
beforeEach(() => {
  vi.stubGlobal('localStorage', testStorage)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  // Most tests check what each edit does; the pause itself is covered below.
  useVisualStore.setState({ textInputPauseEnabled: false })
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  useReactStore.setState({ cinema2Workspace: originalWorkspace })
  useVisualStore.setState({ textInputPauseEnabled: true })
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function runtimeFor(presetId: string, values: Record<string, Cinema2JsonValue> = {}) {
  const compiled = cinema2NativePresetRegistry.compile(presetId as Cinema2PresetId)
  if (!compiled.ok) throw new Error(`Expected ${presetId} to compile`)
  const state = new Cinema2ParameterState(compiled.plan.parameters)
  if (Object.keys(values).length) expect(state.setPersistentValues(values as Parameters<typeof state.setPersistentValues>[0]).ok).toBe(true)
  return { state, plan: compiled.plan, runtime: {
    getCompiledPresetPlan: () => compiled.plan, getParameterState: () => state,
    getMediaSlotRuntime: () => ({ subscribe: () => () => {}, getSnapshot: () => ({ slots: [] }) }),
    getMediaSlotRuntimeSnapshot: () => ({ slots: [] }), serializeParameterState: () => state.serialize(),
  } as unknown as Cinema2Runtime }
}
const value = (state: Cinema2ParameterState, id: string) => state.getValue(id as Parameters<Cinema2ParameterState['getValue']>[0])
const field = (id: string) => host.querySelector<HTMLInputElement>(`#cinema2-input-${id}`)
const inputIds = () => [...host.querySelectorAll<HTMLElement>('[data-cinema2-input-group] [data-cinema2-control-id]')].map(element => element.dataset.cinema2ControlId)
async function type(id: string, text: string) {
  const element = field(id)!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, text)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function press(label: string) {
  const button = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!button) throw new Error(`Missing button: ${label}`)
  await act(async () => button.click())
}

describe('Cinema 2.0 Source Input group', () => {
  it('shows ATL HOE two sign lines that stop at six and five characters', async () => {
    const { state, runtime } = runtimeFor('drmvyz.cinema2.atl-hoe')
    await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
    expect(inputIds()).toEqual(['atl-hoe-sign-line-1', 'atl-hoe-sign-line-2'])
    expect([field('atl-hoe-sign-line-1'), field('atl-hoe-sign-line-2')].map(input => [input!.value, input!.maxLength])).toEqual([['WAFFLE', 6], ['HOUSE', 5]])
    await type('atl-hoe-sign-line-1', 'PEACHY')
    expect(value(state, 'atl-hoe-sign-line-1')).toBe('PEACHY')
  })

  it.each([
    ['drmvyz.cinema2.final-boss', {}, ['final-boss-hero-name']],
    ['drmvyz.cinema2.particle-dust', {}, ['particle-dust-text', 'particle-dust-line-2-text']],
    ['drmvyz.cinema2.say-it', {}, ['say-it-text', 'say-it-line-2-text']],
    ['drmvyz.cinema2.submerge', {}, ['submerge-text', 'submerge-line-2-text']],
    ['drmvyz.cinema2.orbital', {}, ['orbital-text', 'orbital-line-2-text']],
    ['drmvyz.cinema2.livewire', {}, ['livewire-text']],
    ['drmvyz.cinema2.crate-paradox-weave', {}, ['parallax-cipher-text', 'parallax-cipher-line-two-text']],
    ['drmvyz.cinema2.marquee', {}, ['marquee-front-text', 'marquee-left-text', 'marquee-right-text']],
    ['drmvyz.cinema2.nightshift', { 'nightshift-enable-signs': true }, ['nightshift-enable-signs', 'nightshift-sign-text', 'nightshift-sign-text-left', 'nightshift-sign-text-front', 'nightshift-sign-text-right']],
    ['drmvyz.cinema2.monument', {}, ['monument-font', 'monument-text']],
    ['drmvyz.cinema2.word-salad', {}, ['word-salad-font', 'word-salad-text']],
    ['drmvyz.cinema2.overdrive', { 'overdrive-mode': 'text' }, ['overdrive-text']],
    ['drmvyz.cinema2.limit-break', { 'overdrive-mode': 'text' }, ['overdrive-text']],
  ] as const)('%s: typed text is in Input and no longer in the Design tab', async (presetId, values, expected) => {
    const { runtime, plan, state } = runtimeFor(presetId, values)
    await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
    expect(host.querySelector('[data-cinema2-input-group]')?.closest('.drc-group')?.querySelector('.drc-header')?.textContent).toBe('Input')
    expect(inputIds()).toEqual(expected)
    const design = new Set(createCinema2DesignParentGroupModel(plan, state.getSnapshot())
      .flatMap(parent => [...parent.controls, ...parent.groups.flatMap(group => group.controls)]).map(control => control.definition.id as string))
    const inputs = plan.parameters.definitions.filter(item => readCinema2SourceInputRole(item.metadata)).map(item => item.id as string)
    expect(inputs.length).toBeGreaterThan(0)
    for (const id of inputs) expect(design.has(id), `${id} should not be in Design`).toBe(false)
    // Styling stays in Design.
    expect(design.size).toBeGreaterThan(0)
  })

  it('adds and removes the second line through Line Mode, keeping the menu out of view', async () => {
    const { state, runtime } = runtimeFor('drmvyz.cinema2.say-it', { 'say-it-line-mode': 'one', 'say-it-line-2-text': '' })
    await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
    expect(inputIds()).toEqual(['say-it-text'])
    expect(host.querySelector('[aria-label="Clear and remove Line 1"]')).toBeNull()
    await press('Add text line')
    expect(value(state, 'say-it-line-mode')).toBe('two')
    expect(inputIds()).toEqual(['say-it-text', 'say-it-line-2-text'])
    const add = host.querySelector<HTMLButtonElement>('button[aria-label="Add text line"]')!
    expect(add.disabled).toBe(true)
    expect(add.title).toBe('Maximum of 2 text lines')
    await type('say-it-line-2-text', 'TWO')
    expect(value(state, 'say-it-line-2-text')).toBe('TWO')
    await press('Clear and remove Line 2')
    expect(value(state, 'say-it-line-mode')).toBe('one')
    expect(value(state, 'say-it-line-2-text')).toBe('')
    expect(inputIds()).toEqual(['say-it-text'])
    expect(useReactStore.getState().cinema2Workspace).not.toBe(originalWorkspace)
  })

  it('grows Monument to three lines and moves later lines up when one is removed', async () => {
    const { state, runtime } = runtimeFor('drmvyz.cinema2.monument')
    await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
    expect(inputIds()).toEqual(['monument-font', 'monument-text'])
    await press('Add text line')
    await type('monument-line-2', 'MIDDLE')
    await press('Add text line')
    await type('monument-line-3', 'LAST')
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Add text line"]')!.disabled).toBe(true)
    await press('Clear and remove Line 2')
    expect([value(state, 'monument-text'), value(state, 'monument-line-2'), value(state, 'monument-line-3')]).toEqual(['STAGELESS', 'LAST', ''])
    expect(inputIds()).toEqual(['monument-font', 'monument-text', 'monument-line-2'])
  })

  it('grows WORD SALAD to three lines through the standard controls and preserves text on removal', async () => {
    const { state, runtime } = runtimeFor('drmvyz.cinema2.word-salad')
    await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
    await press('Add text line')
    await type('word-salad-line-2', 'Middle')
    await press('Add text line')
    await type('word-salad-line-3', 'Étage!')
    expect(value(state, 'word-salad-line-mode')).toBe('three')
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Add text line"]')!.disabled).toBe(true)
    await press('Clear and remove Line 2')
    expect(value(state, 'word-salad-line-mode')).toBe('two')
    expect([value(state, 'word-salad-text'), value(state, 'word-salad-line-2'), value(state, 'word-salad-line-3')]).toEqual(['WORD SALAD', 'Étage!', ''])
  })

  it('shows nothing while the preset is not showing typed text', async () => {
    const { runtime } = runtimeFor('drmvyz.cinema2.overdrive', { 'overdrive-mode': 'procedural' })
    await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
    expect(host.querySelector('[data-cinema2-input-group]')).toBeNull()
    const monument = runtimeFor('drmvyz.cinema2.monument', { 'monument-content-type': 'model' })
    await act(async () => root.render(<Cinema2TextInputPanel runtime={monument.runtime} />))
    expect(host.querySelector('[data-cinema2-input-group]')).toBeNull()
    const corridor = runtimeFor('drmvyz.cinema2.corridor')
    await act(async () => root.render(<Cinema2TextInputPanel runtime={corridor.runtime} />))
    expect(host.innerHTML).toBe('')
  })

  it('keeps typed text editable while Auto Performance runs', async () => {
    const { state, runtime, plan } = runtimeFor('drmvyz.cinema2.say-it')
    const auto = plan.parameters.definitions.find(definition => definition.label === 'Auto Performance')
    if (auto) state.setPersistentValues({ [auto.id]: true } as Parameters<typeof state.setPersistentValues>[0])
    await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
    expect(field('say-it-text')!.disabled).toBe(false)
    await type('say-it-text', 'LIVE')
    expect(value(state, 'say-it-text')).toBe('LIVE')
  })

  describe('Pause before updating text', () => {
    beforeEach(() => { vi.useFakeTimers(); useVisualStore.setState({ textInputPauseEnabled: true }) })

    it('keeps typing in the field and sends the whole word a second after typing stops', async () => {
      const { state, runtime } = runtimeFor('drmvyz.cinema2.say-it')
      await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
      await type('say-it-text', 'H')
      await act(async () => { vi.advanceTimersByTime(CINEMA2_TEXT_INPUT_PAUSE_MS - 100) })
      await type('say-it-text', 'HELLO')
      expect(field('say-it-text')!.value).toBe('HELLO')
      await act(async () => { vi.advanceTimersByTime(CINEMA2_TEXT_INPUT_PAUSE_MS - 100) })
      expect(value(state, 'say-it-text')).toBe('SAY IT')
      await act(async () => { vi.advanceTimersByTime(100) })
      expect(value(state, 'say-it-text')).toBe('HELLO')
      expect(field('say-it-text')!.value).toBe('HELLO')
    })

    it('sends at once on Enter and on leaving the field', async () => {
      const { state, runtime } = runtimeFor('drmvyz.cinema2.marquee')
      await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
      await type('marquee-front-text', 'NOW SHOWING')
      await act(async () => { field('marquee-front-text')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
      expect(value(state, 'marquee-front-text')).toBe('NOW SHOWING')
      await type('marquee-left-text', 'TONIGHT')
      await act(async () => { field('marquee-left-text')!.focus(); field('marquee-left-text')!.blur() })
      expect(value(state, 'marquee-left-text')).toBe('TONIGHT')
    })

    it('keeps an unsent line when a line is removed or added, and sends text still pending when the option is turned off', async () => {
      const { state, runtime } = runtimeFor('drmvyz.cinema2.monument')
      await act(async () => root.render(<Cinema2TextInputPanel runtime={runtime} />))
      await press('Add text line')
      await type('monument-line-2', 'MIDDLE')
      await press('Add text line')
      expect(value(state, 'monument-line-2')).toBe('MIDDLE')
      await type('monument-line-3', 'LAST')
      await act(async () => { useVisualStore.setState({ textInputPauseEnabled: false }) })
      expect(value(state, 'monument-line-3')).toBe('LAST')
    })
  })
})
