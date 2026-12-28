// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NoticeCardStudies } from './NoticeCardStudies'
import { NOTICE_CATALOG, NOTICE_GROUPS } from './noticeCardCatalog'

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('Layout Lab Notice Cards', () => {
  it('starts with every page collapsed and expands a page on its header', async () => {
    await act(async () => root.render(<NoticeCardStudies />))
    const headers = [...host.querySelectorAll<HTMLButtonElement>('.drc-group[data-drc-depth="0"] > .drc-header')]
    expect(headers.map(header => header.getAttribute('aria-expanded'))).toEqual(NOTICE_GROUPS.map(() => 'false'))
    expect(host.querySelectorAll('.dv-notice')).toHaveLength(0)
    await act(async () => headers[0].click())
    expect(headers[0].getAttribute('aria-expanded')).toBe('true')
    expect(host.querySelectorAll('.dv-notice')).toHaveLength(NOTICE_CATALOG.filter(entry => entry.group === NOTICE_GROUPS[0].id).length)
    await act(async () => headers[0].click())
    expect(host.querySelectorAll('.dv-notice')).toHaveLength(0)
  })

  it('renders every catalog entry with the production NoticeCard, grouped page → state → how it is shown', async () => {
    await act(async () => root.render(<NoticeCardStudies defaultOpen />))
    expect(host.querySelectorAll('.dv-notice')).toHaveLength(NOTICE_CATALOG.length)
    const label = (group: Element) => group.querySelector(':scope > .drc-header .drc-header-label span:last-child, :scope > .drc-header > span:first-child')?.textContent
    const toneLabels = { error: 'Error', warning: 'Warning', info: 'Info', success: 'Success' }
    const originLabels = { registered: 'Shown while the condition holds', event: 'One-off, stays until dismissed', fixed: 'Fixed card' }
    for (const cell of host.querySelectorAll<HTMLElement>('.ll-notice-cell')) {
      const groups = [...host.querySelectorAll('.drc-group')].filter(group => group.contains(cell)).sort((x, y) => Number(x.getAttribute('data-drc-depth')) - Number(y.getAttribute('data-drc-depth')))
      expect(groups).toHaveLength(3)
      const entry = NOTICE_CATALOG.find(candidate => candidate.source === cell.querySelector('.ll-notice-source')?.textContent && candidate.when === cell.querySelector('.ll-notice-when')?.firstChild?.textContent)!
      if (entry.subject) expect(cell.querySelector('.dv-notice-body')?.textContent).toContain(`${entry.subject}: `)
      expect(label(groups[0])).toBe(NOTICE_GROUPS.find(group => group.id === entry.group)!.label)
      expect(label(groups[1])).toBe(toneLabels[entry.tone])
      expect(label(groups[2])).toBe(originLabels[entry.origin])
    }
    for (const group of NOTICE_GROUPS) {
      const parent = [...host.querySelectorAll('.drc-group[data-drc-depth="0"]')].find(candidate => label(candidate) === group.label)!
      expect(parent.querySelectorAll('.ll-notice-cell').length, group.label).toBe(NOTICE_CATALOG.filter(entry => entry.group === group.id).length)
    }
  })

  it('shows each optional part only where its source passes it: button, action, dismiss, details', async () => {
    await act(async () => root.render(<NoticeCardStudies defaultOpen />))
    const cardFor = (source: string, title: string) => [...host.querySelectorAll<HTMLElement>('.ll-notice-cell')]
      .find(cell => cell.querySelector('.ll-notice-source')?.textContent === source && cell.querySelector('.dv-notice-title')?.textContent === title)!
    // Same info tone, with and without the sync action.
    expect(cardFor('RekordboxSyncPrompt.tsx:27', 'Syncing your Rekordbox library').querySelector('.dv-notice-action button')).toBeNull()
    const sync = cardFor('RekordboxSyncPrompt.tsx:38', 'USB-DJ has a newer Rekordbox export')
    expect(sync.querySelector('.dv-notice-action button')?.textContent).toBe('Sync now')
    expect(sync.querySelector('.dv-notice-dismiss')?.getAttribute('aria-label')).toBe('Not now')
    // Inline chip, only on the variant whose source renders one.
    const videoCards = [...host.querySelectorAll<HTMLElement>('.ll-notice-cell')].filter(cell => cell.querySelector('.dv-notice-title')?.textContent === 'The video could not be played')
    expect(videoCards.map(cell => cell.querySelector('.dv-notice-action button')?.getAttribute('aria-label') ?? null)).toEqual(['Retry'])
    // Show Details only where the entry has details.
    const withDetails = [...host.querySelectorAll('.dv-notice-details-toggle')]
    expect(withDetails).toHaveLength(NOTICE_CATALOG.filter(entry => entry.details).length)
    const cinema = [...withDetails].find(toggle => toggle.closest('.ll-notice-cell')?.querySelector('.dv-notice-title')?.textContent === 'Part of this scene did not load') as HTMLButtonElement
    await act(async () => cinema.click())
    expect(host.querySelector('.dv-notice-details')?.textContent).toContain('Preset ID')
    // Events always carry the drawer's dismiss chip; registered cards only when their source passes onDismiss.
    for (const cell of host.querySelectorAll<HTMLElement>('[data-notice-origin="event"]')) expect(cell.querySelector('.dv-notice-dismiss'), cell.textContent ?? '').not.toBeNull()
    for (const cell of host.querySelectorAll<HTMLElement>('[data-notice-origin="fixed"]')) expect(cell.querySelector('.dv-notice-dismiss')).toBeNull()
  })

  it('uses the producing components’ own button wrappers, and their rules still match the source stylesheets', async () => {
    await act(async () => root.render(<NoticeCardStudies defaultOpen />))
    const cell = (source: string) => [...host.querySelectorAll<HTMLElement>('.ll-notice-cell')].find(c => c.querySelector('.ll-notice-source')?.textContent === source)!
    // The producers' wrappers are written as in the source; the card lifts their buttons into its right column and drops a wrapper left empty.
    for (const source of ['MediaUploadModal.tsx:1570', 'AiLyricExtractor.tsx:1034', 'HeadlinerWorkspace.tsx:298', 'ReactCanvasEngineShell.tsx:248']) {
      expect(cell(source).querySelector('.dv-notice-body button'), source).toBeNull()
      expect(cell(source).querySelector('.dv-notice-side .dv-notice-action button'), source).not.toBeNull()
    }
    expect(cell('ReactCanvasEngineShell.tsx:248').querySelector('.dv-notice-body > .rv-canvas-override-flag__content > .rv-canvas-override-flag__message')).not.toBeNull()
    const squash = (css: string) => css.replace(/\/\*[^]*?\*\//g, '').replace(/\s+/g, ' ')
    const lab = squash(readFileSync(join(process.cwd(), 'src/components/vyzualz/react/layoutLab/noticeCardStudies.css'), 'utf8'))
    const rules: [string, string][] = [
      ['src/styles/mediaUploadModal.css', '.mum-conflict-actions'], ['src/styles/lyricManager.css', '.lmv-import-actions'],
      ['src/styles/reactView.css', '.rv-ctrl-action-row'], ['src/styles/reactView.css', '.rv-canvas-override-flag__content'],
      ['src/styles/reactView.css', '.rv-canvas-override-flag__message'], ['src/styles/reactView.css', '.rv-canvas-override-flag__action.dv-icon-chip'],
    ]
    for (const [file, selector] of rules) {
      const ruleOf = (css: string) => new RegExp(`(^|\\})\\s*${selector.replace(/\./g, '\\.')} \\{([^}]*)\\}`).exec(css)?.[2]?.replace(/\s+/g, ' ').trim().replace(/;$/, '')
      expect(ruleOf(lab), selector).toBeDefined()
      expect(ruleOf(lab), selector).toBe(ruleOf(squash(readFileSync(join(process.cwd(), file), 'utf8'))))
    }
  })

  it('covers every source file that can put a card in a Notifications drawer', () => {
    const root = join(process.cwd(), 'src')
    const files: string[] = []
    const walk = (dir: string) => { for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) { if (!['__tests__', '__fixtures__', 'layoutLab'].includes(entry.name)) walk(path) }
      else if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)) files.push(path)
    } }
    walk(root)
    // The notice components and the store are the machinery, not producers.
    const machinery = /(shared\/(DrawerNotice|PostedNotice)\.tsx|media\/MediaNoticeCard\.tsx|stores\/notificationStore\.ts)$/
    const producers = files.filter(file => {
      if (machinery.test(file)) return false
      const text = readFileSync(file, 'utf8')
      return /<(DrawerNotice|PostedNotice|MediaNoticeCard)\b/.test(text)
        || (/\bnotify(Page)?\(\s*(\{|'|"|[A-Za-z]+,)/.test(text) && /from '[./]*(stores\/)?notificationStore'/.test(text))
    }).map(file => relative(root, file).split('/').pop()!)
    const catalogued = NOTICE_CATALOG.map(entry => entry.source).join(' | ')
    const missing = [...new Set(producers)].filter(name => !catalogued.includes(name))
    expect(missing).toEqual([])
  })
})

it('uses named examples and saved-ID fallbacks for the audited production failures', () => {
  const subjectFor = (title: string) => NOTICE_CATALOG.find(entry => entry.title === title)?.subject
  const messageFor = (title: string) => NOTICE_CATALOG.find(entry => entry.title === title)?.body
  expect(messageFor('The shader has a code error')).toContain('“Pulse Rings”')
  expect(NOTICE_CATALOG.some(entry => entry.title === 'Layer layer-2 was not moved')).toBe(true)
  expect(NOTICE_CATALOG.some(entry => entry.title === '“Spectrum backdrop.mp4” could not be used in the scene')).toBe(true)
  expect(subjectFor('Lyrics not saved')).toBe('Lyrics “Night Drive”')
  expect(NOTICE_CATALOG.some(entry => entry.title === '“Torus” (v1) could not be shown in this scene')).toBe(true)
})
