/** @vitest-environment jsdom */
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SectionColorSettingsPanel } from '../SectionColorSettingsPanel'
import { useSectionColorStore } from '../sectionColors'

let root: Root
let host: HTMLDivElement

beforeEach(async () => {
  useSectionColorStore.setState({ typeColors: {}, names: [], changedAt: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => { root.render(<SectionColorSettingsPanel />) })
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const button = (name: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!
const nameInputs = () => [...document.querySelectorAll<HTMLInputElement>('input[aria-label="Section name"]')]
const popover = () => document.querySelector('.vsm-section-color-popover')
const click = (element: HTMLElement) => act(async () => { element.click() })

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Track Section Colors settings', () => {
  it('shows an empty row from the add button and saves it once it is named', async () => {
    expect(nameInputs()).toHaveLength(0)
    await click(button('Add section name'))
    const [input] = nameInputs()
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(useSectionColorStore.getState().names).toHaveLength(0)

    await type(input, 'V')
    await type(input, 'Vocal')
    expect(useSectionColorStore.getState().names).toMatchObject([{ name: 'Vocal' }])
    // The same field, so typing carries on without losing focus.
    expect(nameInputs()).toEqual([input])
    expect(document.activeElement).toBe(input)
  })

  it('picks a color from 64 presets, and Escape closes only the picker', async () => {
    const windowEscape = vi.fn()
    window.addEventListener('keydown', windowEscape)

    await click(button('Drop color'))
    expect(popover()!.querySelectorAll('button')).toHaveLength(64)
    await act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(popover()).toBeNull()
    expect(windowEscape).not.toHaveBeenCalled()

    await click(button('Drop color'))
    await click(button('#ff4fa3'))
    expect(popover()).toBeNull()
    expect(useSectionColorStore.getState().typeColors.drop).toBe('#ff4fa3')

    // Picking the default again removes the override.
    await click(button('Drop color'))
    await click(button('#c0314a (default)'))
    expect(useSectionColorStore.getState().typeColors.drop).toBeUndefined()
    window.removeEventListener('keydown', windowEscape)
  })
})
