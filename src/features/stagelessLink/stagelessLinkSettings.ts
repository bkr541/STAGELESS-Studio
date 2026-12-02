import { useSyncExternalStore } from 'react'

/** STAGELESS Link preferences (this device). The integration gate defaults to off; nothing reads Rekordbox until it is on. */
export const STAGELESS_LINK_INTEGRATION_KEY = 'drmvyz.settings.stagelessLink.integration.v1'
export const STAGELESS_LINK_REKORDBOX_VERSION_KEY = 'drmvyz.settings.stagelessLink.rekordboxVersion.v1'

/** Rekordbox major versions, current first. 7.2.17 is the build the live-link tests ran on (2026-12-01); the others are untested. */
export const REKORDBOX_VERSIONS = [
  { value: '7', label: 'Rekordbox 7 (current)', description: 'Tested on 7.2.17' },
  { value: '6', label: 'Rekordbox 6' },
  { value: '5', label: 'Rekordbox 5' },
] as const
export type RekordboxVersion = typeof REKORDBOX_VERSIONS[number]['value']
export const DEFAULT_REKORDBOX_VERSION: RekordboxVersion = '7'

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
  return REKORDBOX_VERSIONS.find(entry => entry.value === stored)?.value ?? DEFAULT_REKORDBOX_VERSION
}
export function writeRekordboxVersion(version: string): void { write(STAGELESS_LINK_REKORDBOX_VERSION_KEY, version) }
