import { useSyncExternalStore } from 'react'

/** STAGELESS Link preferences (this device). The integration gate defaults to off; nothing reads Rekordbox until it is on. */
export const STAGELESS_LINK_INTEGRATION_KEY = 'drmvyz.settings.stagelessLink.integration.v1'
export const STAGELESS_LINK_SHOW_DECKS_KEY = 'drmvyz.settings.stagelessLink.showRekordboxDecks.v1'
export const STAGELESS_LINK_REKORDBOX_VERSION_KEY = 'drmvyz.settings.stagelessLink.rekordboxVersion.v1'

/**
 * Every Rekordbox 6 and 7 release listed on https://rekordbox.com/en/support/releasenote/ (8 pages, read 2026-12-02), newest first.
 * The page lists no 5.x release. 7.2.17 is the build the live-link tests ran on (2026-12-01); the others are untested.
 */
export const REKORDBOX_VERSION_NUMBERS = [
  '7.2.20', '7.2.19', '7.2.18', '7.2.17', '7.2.16', '7.2.14', '7.2.13', '7.2.11', '7.2.10', '7.2.9', '7.2.8', '7.2.7', '7.2.6', '7.2.5',
  '7.2.4', '7.2.3', '7.2.2', '7.2.0', '7.1.5', '7.1.4', '7.1.3', '7.1.2', '7.1.1', '7.1.0', '7.0.9', '7.0.8', '7.0.7', '7.0.6', '7.0.5',
  '7.0.4', '7.0.3', '7.0.2', '7.0.1', '7.0.0',
  '6.8.8', '6.8.7', '6.8.6', '6.8.5', '6.8.4', '6.8.3', '6.8.2', '6.8.1', '6.8.0', '6.7.7', '6.7.6', '6.7.5', '6.7.4', '6.7.3', '6.7.2',
  '6.7.1', '6.7.0', '6.6.11', '6.6.10', '6.6.9', '6.6.8', '6.6.7', '6.6.6', '6.6.5', '6.6.4', '6.6.3', '6.6.2', '6.6.1', '6.6.0', '6.5.3',
  '6.5.2', '6.5.1', '6.5.0', '6.4.2', '6.4.1', '6.4.0', '6.3.0', '6.2.0', '6.1.1', '6.1.0', '6.0.4', '6.0.3', '6.0.2', '6.0.1', '6.0.0',
] as const
export type RekordboxVersion = typeof REKORDBOX_VERSION_NUMBERS[number]
export const TESTED_REKORDBOX_VERSION: RekordboxVersion = '7.2.17'
export const REKORDBOX_VERSIONS = REKORDBOX_VERSION_NUMBERS.map(value => ({ value, label: value, ...(value === TESTED_REKORDBOX_VERSION ? { description: 'Tested' } : {}) }))
export const DEFAULT_REKORDBOX_VERSION: RekordboxVersion = TESTED_REKORDBOX_VERSION

const read = (key: string): string | null => { try { return window.localStorage.getItem(key) } catch { return null } }
const write = (key: string, value: string) => { try { window.localStorage.setItem(key, value) } catch { /* optional preference */ } }

export function readStagelessLinkIntegrationEnabled(): boolean { return read(STAGELESS_LINK_INTEGRATION_KEY) === 'true' }
const integrationListeners = new Set<() => void>()
export function writeStagelessLinkIntegrationEnabled(enabled: boolean): void {
  write(STAGELESS_LINK_INTEGRATION_KEY, String(enabled))
  integrationListeners.forEach(listener => listener())
}
/** For useSyncExternalStore: changes made here, and (storage events) in another window. */
export function subscribeStagelessLinkIntegration(listener: () => void): () => void {
  integrationListeners.add(listener)
  const onStorage = (event: StorageEvent) => { if (event.key === STAGELESS_LINK_INTEGRATION_KEY || event.key === null) listener() }
  window.addEventListener('storage', onStorage)
  return () => { integrationListeners.delete(listener); window.removeEventListener('storage', onStorage) }
}
/** The gate for everything STAGELESS Link adds to the app (the dock key, the Audio Source option, the window). Off by default. */
export function useStagelessLinkIntegrationEnabled(): boolean {
  return useSyncExternalStore(subscribeStagelessLinkIntegration, readStagelessLinkIntegrationEnabled, () => false)
}
export function readRekordboxVersion(): RekordboxVersion {
  const stored = read(STAGELESS_LINK_REKORDBOX_VERSION_KEY)
  return REKORDBOX_VERSION_NUMBERS.find(value => value === stored) ?? DEFAULT_REKORDBOX_VERSION
}
export function writeRekordboxVersion(version: string): void { write(STAGELESS_LINK_REKORDBOX_VERSION_KEY, version) }

/** Display preference only: the integration gate continues to own the native reader. */
export function readShowRekordboxDecks(): boolean { return read(STAGELESS_LINK_SHOW_DECKS_KEY) === 'true' }
const showDecksListeners = new Set<() => void>()
export function writeShowRekordboxDecks(enabled: boolean): void {
  write(STAGELESS_LINK_SHOW_DECKS_KEY, String(enabled))
  showDecksListeners.forEach(listener => listener())
}
export function subscribeShowRekordboxDecks(listener: () => void): () => void {
  showDecksListeners.add(listener)
  const onStorage = (event: StorageEvent) => { if (event.key === STAGELESS_LINK_SHOW_DECKS_KEY || event.key === null) listener() }
  window.addEventListener('storage', onStorage)
  return () => { showDecksListeners.delete(listener); window.removeEventListener('storage', onStorage) }
}
export function useShowRekordboxDecks(): boolean {
  return useSyncExternalStore(subscribeShowRekordboxDecks, readShowRekordboxDecks, () => false)
}
