// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HelpSearch } from './HelpSearch'

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => { container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container) })
afterEach(async () => { await act(async () => root.unmount()); container.remove() })

const button = () => container.querySelector<HTMLButtonElement>('button.az-sidebar-search')!
const input = () => document.querySelector<HTMLInputElement>('.hs-panel input[type="search"]')!
const openPanel = async () => { await act(async () => root.render(<HelpSearch />)); await act(async () => button().click()) }
const type = async (value: string) => act(async () => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input(), value)
  input().dispatchEvent(new Event('input', { bubbles: true }))
})
const key = async (name: string) => act(async () => { input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })) })
const options = () => [...document.querySelectorAll('.hs-option-title')].map(el => el.textContent)
const detail = () => document.querySelector('[role="dialog"].hs-detail-popover')

describe('HelpSearch (navigation rail icon)', () => {
  it('is an icon button that opens a popover with a focused field and a hint, and closes again', async () => {
    await act(async () => root.render(<HelpSearch />))
    expect(button().getAttribute('aria-label')).toBe('Search')
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(document.querySelector('.hs-panel')).toBeNull()
    await act(async () => button().click())
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(document.querySelector('.hs-panel')).not.toBeNull()
    expect(document.activeElement).toBe(input())
    expect(document.querySelector('.hs-empty')?.textContent).toContain('Type to search')
    await act(async () => button().click())
    expect(document.querySelector('.hs-panel')).toBeNull()
  })
  it('lists only matching topics once something is typed', async () => {
    await openPanel()
    expect(options()).toEqual([])
    await type('tap')
    expect(options()).toEqual(['Tap Tempo'])
    await type('manager')
    expect(options()).toEqual(['Scene Manager', 'Show Manager', 'Media Manager', 'Track Manager'])
  })
  it('says so when nothing matches', async () => {
    await openPanel()
    await type('zzzz')
    expect(document.querySelector('.hs-empty')?.textContent).toContain('zzzz')
  })
  it('moves through the results with the arrow keys and chooses with Enter, keeping the list open', async () => {
    const onSelect = vi.fn()
    await act(async () => root.render(<HelpSearch onSelect={onSelect} />))
    await act(async () => button().click())
    await type('manager')
    expect(input().getAttribute('aria-expanded')).toBe('true')
    await key('ArrowDown')
    expect(document.querySelector('[aria-selected="true"] .hs-option-title')?.textContent).toBe('Show Manager')
    expect(input().getAttribute('aria-activedescendant')).toBe(document.querySelector('[aria-selected="true"]')?.id)
    await key('Enter')
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0].title).toBe('Show Manager')
    expect(document.querySelector('.hs-panel')).not.toBeNull()
    expect(detail()?.querySelector('.drm-info-popover__title')?.textContent).toBe('Show Manager')
  })
  it('opens a detail popover for the chosen topic and clears it when typing again or on Escape', async () => {
    await openPanel()
    await type('tap')
    await act(async () => { (document.querySelector('.hs-option') as HTMLElement).click() })
    expect(detail()?.querySelector('.drm-info-popover__title')?.textContent).toBe('Tap Tempo')
    expect(detail()?.querySelector('.drm-info-popover__description')?.textContent).toBe('Sets the beats per minute by tapping along.')
    expect([...detail()!.querySelectorAll('.drm-info-popover__section-label')].map(el => el.textContent)).toEqual(['What it does', 'When to use it', 'What it affects', 'Tip'])
    await type('tapp')
    expect(detail()).toBeNull()
    await type('tap')
    await key('Enter')
    expect(detail()).not.toBeNull()
    await key('Escape')
    expect(detail()).toBeNull()
    expect(document.querySelector('.hs-panel')).not.toBeNull()
  })
  it('closes on a second Escape and when pressing outside, and keeps its text for next time', async () => {
    await openPanel()
    await type('mood')
    await key('Escape')
    expect(document.querySelector('.hs-panel')).toBeNull()
    await act(async () => button().click())
    expect(input().value).toBe('mood')
    expect(options()).toEqual(['Mood Conductor'])
    await act(async () => { document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    expect(document.querySelector('.hs-panel')).toBeNull()
  })
})
