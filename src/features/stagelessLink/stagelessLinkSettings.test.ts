// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { STAGELESS_LINK_SHOW_DECKS_KEY, readShowRekordboxDecks, subscribeShowRekordboxDecks, writeShowRekordboxDecks, readStagelessLinkIntegrationEnabled, subscribeStagelessLinkIntegration, writeStagelessLinkIntegrationEnabled } from './stagelessLinkSettings'

describe('STAGELESS Link integration gate', () => {
  beforeEach(() => { try { window.localStorage.clear() } catch { /* storage unavailable */ } })
  it('is off by default, persists, and notifies subscribers', () => {
    expect(typeof window.localStorage?.getItem).toBe('function')
    const listener = vi.fn(); const stop = subscribeStagelessLinkIntegration(listener)
    expect(readStagelessLinkIntegrationEnabled()).toBe(false)
    writeStagelessLinkIntegrationEnabled(true)
    expect(readStagelessLinkIntegrationEnabled()).toBe(true); expect(listener).toHaveBeenCalledTimes(1)
    writeStagelessLinkIntegrationEnabled(false)
    expect(readStagelessLinkIntegrationEnabled()).toBe(false); expect(listener).toHaveBeenCalledTimes(2)
    stop(); writeStagelessLinkIntegrationEnabled(true); expect(listener).toHaveBeenCalledTimes(2)
  })
})

describe('Rekordbox decks display preference', () => {
  beforeEach(() => window.localStorage.clear())
  it('defaults off, persists independently of integration, and notifies local and cross-window subscribers', () => {
    const listener = vi.fn()
    const stop = subscribeShowRekordboxDecks(listener)
    expect(readShowRekordboxDecks()).toBe(false)
    writeShowRekordboxDecks(true)
    expect(readShowRekordboxDecks()).toBe(true)
    expect(readStagelessLinkIntegrationEnabled()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(1)
    window.localStorage.setItem(STAGELESS_LINK_SHOW_DECKS_KEY, 'false')
    window.dispatchEvent(new StorageEvent('storage', { key: STAGELESS_LINK_SHOW_DECKS_KEY }))
    expect(readShowRekordboxDecks()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    writeShowRekordboxDecks(true)
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
