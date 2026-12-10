// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true
import React, { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NoticeCard, NoticeDetailList, type NoticeCardTone } from './NoticeCard'
import { IconChipButton } from './IconChipButton'
let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => { container = document.createElement('div'); document.body.append(container); root = createRoot(container) })
afterEach(async () => { await act(async () => root.unmount()); container.remove() })
const empty: Array<[string, ReactNode]> = [
  ['missing', undefined], ['null', null], ['false', false], ['empty string', ''], ['whitespace', ' \n '],
  ['empty list', []], ['empty fragment', <>{false}</>], ['empty paragraph', <p />],
  ['action-only', <button>Retry</button>],
]
for (const tone of ['info', 'success', 'warning', 'error'] satisfies NoticeCardTone[]) {
  it.each(empty)(`${tone} always has a heading and supporting text when content is %s`, async (_name, content) => {
    await act(async () => root.render(<NoticeCard tone={tone} title=" ">{content}</NoticeCard>))
    expect(container.querySelector('.dv-notice-title')?.textContent?.trim()).toBeTruthy()
    const body = container.querySelector('.dv-notice-body')!.cloneNode(true) as HTMLElement
    body.querySelectorAll('button').forEach(el => el.remove())
    expect(body.textContent?.trim().length).toBeGreaterThan(20)
  })
}
it('preserves authored explanations, rich content, and notice actions', async () => {
  const dismiss = vi.fn(), open = vi.fn()
  await act(async () => root.render(<NoticeCard title="Track unavailable" onDismiss={dismiss} onOpen={open}>
    Reconnect <strong>your audio device</strong> and retry.
  </NoticeCard>))
  expect(container.querySelector('.dv-notice-body')?.textContent).toBe('Reconnect your audio device and retry.')
  expect(container.querySelector('.dv-notice-dismiss')?.classList.contains('dv-icon-chip')).toBe(false)
  expect(container.querySelector('.dv-notice-open')?.classList.contains('dv-icon-chip')).toBe(true)
  await act(async () => { container.querySelector<HTMLButtonElement>('.dv-notice-dismiss')!.click(); container.querySelector<HTMLButtonElement>('.dv-notice-open')!.click() })
  expect(dismiss).toHaveBeenCalledOnce()
  expect(open).toHaveBeenCalledOnce()
})
it('lays the card out in two columns: icon and title over the description on the left, close, buttons and details arrow on the right', async () => {
  const sync = vi.fn()
  await act(async () => root.render(<NoticeCard title="Newer export" onDismiss={() => {}} action={<button type="button" onClick={sync}>Sync now</button>} details={<p>More</p>}>Sync to bring in new tracks.</NoticeCard>))
  const card = container.querySelector('.dv-notice')!
  expect([...card.children].map(child => child.className)).toEqual(['dv-notice-hdr', 'dv-notice-body', 'dv-notice-side'])
  expect([...card.querySelector('.dv-notice-hdr')!.children].map(child => child.className)).toEqual(['dv-notice-icon', 'dv-notice-title'])
  const side = card.querySelector('.dv-notice-side')!
  expect([...side.children].map(child => child.className)).toEqual(['dv-notice-side-top', 'dv-notice-action', 'dv-notice-side-bottom'])
  expect(side.querySelector('.dv-notice-side-top .dv-notice-dismiss')).not.toBeNull()
  expect(side.querySelector('.dv-notice-side-bottom .dv-notice-details-toggle')).not.toBeNull()
  expect(card.querySelector('.dv-notice-body')?.textContent).toBe('Sync to bring in new tracks.')
  await act(async () => side.querySelector<HTMLButtonElement>('.dv-notice-action button')!.click())
  expect(sync).toHaveBeenCalledOnce()
})
it('draws every action button as the regular uncoloured chip, whatever tone or class its producer gave it', async () => {
  await act(async () => root.render(<NoticeCard title="Newer export" action={<IconChipButton tone="primary">Sync now</IconChipButton>}>
    Text <IconChipButton tone="primary">Retry</IconChipButton><IconChipButton className="dv-icon-chip--danger">Discard</IconChipButton>
  </NoticeCard>))
  const chips = [...container.querySelectorAll('.dv-notice-action .dv-icon-chip')]
  expect(chips).toHaveLength(3)
  for (const chip of chips) expect(chip.className).not.toMatch(/--primary|--danger/)
})
it('lifts buttons a producer wrote into the description into the right column, in order, and drops a wrapper left empty', async () => {
  const retry = vi.fn()
  await act(async () => root.render(<NoticeCard title="Media changes were not saved.">
    <p>Your changes could not be saved.</p>
    <div className="mum-conflict-actions"><IconChipButton onClick={retry}>Use Server Version</IconChipButton><IconChipButton tone="primary">Retry Save</IconChipButton></div>
    <div className="flag"><span>Message</span><IconChipButton>Retry</IconChipButton></div>
    The request failed. <IconChipButton>Refresh</IconChipButton>
  </NoticeCard>))
  const body = container.querySelector('.dv-notice-body')!
  expect(body.querySelector('button')).toBeNull()
  expect(body.querySelector('.mum-conflict-actions')).toBeNull()
  expect(body.querySelector('.flag span')?.textContent).toBe('Message') // a wrapper that still has content stays
  expect(body.textContent).toContain('The request failed.')
  expect([...container.querySelectorAll('.dv-notice-side .dv-notice-action button')].map(button => button.getAttribute('aria-label'))).toEqual(['Use Server Version', 'Retry Save', 'Retry', 'Refresh'])
  await act(async () => container.querySelector<HTMLButtonElement>('.dv-notice-action button')!.click())
  expect(retry).toHaveBeenCalledOnce()
})
it('offers a down arrow at the bottom of the right column, opens the details below the description, and closes again', async () => {
  await act(async () => root.render(<NoticeCard title="Cinema" details={<NoticeDetailList groups={[{ heading: 'Night Drive', rows: [{ label: 'Error', value: 'Request failed (404)' }] }]} />}>Cinema is still running.</NoticeCard>))
  const toggle = () => container.querySelector<HTMLButtonElement>('.dv-notice-details-toggle')!
  expect(toggle().textContent).toBe('')
  expect(toggle().querySelector('[data-app-icon="chevronDown"]')).not.toBeNull()
  expect(toggle().getAttribute('aria-label')).toBe('Show Details')
  expect(toggle().getAttribute('aria-expanded')).toBe('false')
  expect(container.querySelector('.dv-notice-details')).toBeNull()
  await act(async () => toggle().click())
  expect(toggle().getAttribute('aria-label')).toBe('Hide Details')
  expect(toggle().getAttribute('aria-expanded')).toBe('true')
  expect([...container.querySelector('.dv-notice')!.children].map(child => child.className)).toEqual(['dv-notice-hdr', 'dv-notice-body', 'dv-notice-details', 'dv-notice-side'])
  expect(container.querySelector('.dv-notice-details')?.textContent).toContain('Request failed (404)')
  expect(container.querySelector('.dv-notice-details')?.id).toBe(toggle().getAttribute('aria-controls'))
  await act(async () => toggle().click())
  expect(container.querySelector('.dv-notice-details')).toBeNull()
})
it('has no details toggle without details', async () => {
  await act(async () => root.render(<NoticeCard title="Plain">Nothing more.</NoticeCard>))
  expect(container.querySelector('.dv-notice-details-toggle')).toBeNull()
})

it('includes the affected object in the supporting message and preserves fallback guidance', async () => {
  await act(async () => root.render(<NoticeCard tone="error" title="Save failed" subject="Model “Torus”" action={<IconChipButton>Retry</IconChipButton>}>Storage is offline.</NoticeCard>))
  expect(container.querySelector('.dv-notice-body')?.textContent).toBe('Model “Torus”: Storage is offline.')
  expect(container.querySelector('.dv-notice-title')?.textContent).toBe('Save failed')
  expect(container.querySelector('.dv-notice-action button')).not.toBeNull()
  await act(async () => root.render(<NoticeCard tone="error" title="Save failed" subject="Model model-123" />))
  expect(container.querySelector('.dv-notice-body')?.textContent).toMatch(/^Model model-123: .+/)
})
