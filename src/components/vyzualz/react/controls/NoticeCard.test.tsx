// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true
import React, { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NoticeCard, NoticeDetailList, type NoticeCardTone } from './NoticeCard'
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
  expect(container.querySelector('.dv-notice-dismiss')?.classList.contains('dv-icon-chip')).toBe(true)
  expect(container.querySelector('.dv-notice-open')?.classList.contains('dv-icon-chip')).toBe(true)
  await act(async () => { container.querySelector<HTMLButtonElement>('.dv-notice-dismiss')!.click(); container.querySelector<HTMLButtonElement>('.dv-notice-open')!.click() })
  expect(dismiss).toHaveBeenCalledOnce()
  expect(open).toHaveBeenCalledOnce()
})
it('puts a notice action in the same row as the supporting text, after it', async () => {
  const sync = vi.fn()
  await act(async () => root.render(<NoticeCard title="Newer export" action={<button type="button" onClick={sync}>Sync now</button>}>Sync to bring in new tracks.</NoticeCard>))
  const row = container.querySelector('.dv-notice-row')!
  expect([...row.children].map(child => child.className)).toEqual(['dv-notice-body', 'dv-notice-action'])
  expect(row.querySelector('.dv-notice-body')?.textContent).toBe('Sync to bring in new tracks.')
  await act(async () => row.querySelector<HTMLButtonElement>('.dv-notice-action button')!.click())
  expect(sync).toHaveBeenCalledOnce()
})
it('offers Show Details at the bottom right, opens that card downward, and closes again', async () => {
  await act(async () => root.render(<NoticeCard title="Cinema" details={<NoticeDetailList groups={[{ heading: 'Night Drive', rows: [{ label: 'Error', value: 'Request failed (404)' }] }]} />}>Cinema is still running.</NoticeCard>))
  const toggle = () => container.querySelector<HTMLButtonElement>('.dv-notice-details-toggle')!
  expect(toggle().textContent).toBe('Show Details')
  expect(toggle().getAttribute('aria-expanded')).toBe('false')
  expect(container.querySelector('.dv-notice-details')).toBeNull()
  expect(container.querySelector('.dv-notice')?.lastElementChild?.className).toBe('dv-notice-footer') // the last row of the card
  await act(async () => toggle().click())
  expect(toggle().textContent).toBe('Hide Details')
  expect(container.querySelector('.dv-notice-details')?.textContent).toContain('Request failed (404)')
  expect(container.querySelector('.dv-notice-details')?.id).toBe(toggle().getAttribute('aria-controls'))
  await act(async () => toggle().click())
  expect(container.querySelector('.dv-notice-details')).toBeNull()
})
it('has no details toggle without details', async () => {
  await act(async () => root.render(<NoticeCard title="Plain">Nothing more.</NoticeCard>))
  expect(container.querySelector('.dv-notice-details-toggle')).toBeNull()
})
