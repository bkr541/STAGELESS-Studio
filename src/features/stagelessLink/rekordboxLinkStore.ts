import { useEffect } from 'react'
import { create } from 'zustand'
import { useStagelessLinkIntegrationEnabled } from './stagelessLinkSettings'

/** What the STAGELESS Link reader reads from one Rekordbox deck (null: Rekordbox's window did not show it). */
export interface RekordboxLinkDeck {
  deck: 1 | 2
  loaded: boolean
  /** Inferred from the elapsed time moving; Rekordbox's window does not show play state. */
  playing: boolean
  title: string
  artist: string
  /** Seconds, to 0.1 s. */
  elapsed: number | null
  remaining: number | null
  trackBpm: number | null
  currentBpm: number | null
  key: string
  pitchPercent: number | null
  pitchRange: string
  beatSync: boolean | null
}

export type RekordboxLinkStatus = 'off' | 'starting' | 'unsupported' | 'missing-reader' | 'permission-missing' | 'not-running' | 'connected' | 'error'

export interface RekordboxLinkState {
  status: RekordboxLinkStatus
  message: string | null
  layout: string
  mode: string
  layoutSupported: boolean
  decks: RekordboxLinkDeck[]
  readMs: number | null
  updatedAt: number | null
}

export interface NativeRekordboxLinkBridge {
  start(): Promise<RekordboxLinkState>
  stop(): Promise<RekordboxLinkState>
  getState(): Promise<RekordboxLinkState>
  /** Starts (true) or ends (false) a test-log session; `available` is false unless the app was started with STAGELESS_LINK_LOG. */
  setTestLog?(enabled: boolean): Promise<{ available: boolean; active: boolean }>
  getTestLog?(): Promise<{ available: boolean; active: boolean }>
  onState(callback: (state: RekordboxLinkState) => void): () => void
}

export const REKORDBOX_LINK_IDLE: RekordboxLinkState = { status: 'off', message: null, layout: '', mode: '', layoutSupported: false, decks: [], readMs: null, updatedAt: null }

export function getNativeRekordboxLink(): NativeRekordboxLinkBridge | null {
  if (typeof window === 'undefined') return null
  const bridge = (window.drmvyzNative as { rekordboxLink?: NativeRekordboxLinkBridge } | undefined)?.rekordboxLink
  return bridge && typeof bridge.start === 'function' && typeof bridge.stop === 'function' && typeof bridge.onState === 'function' ? bridge : null
}

export const useRekordboxLinkStore = create<{ state: RekordboxLinkState; set: (state: RekordboxLinkState) => void; testLogActive: boolean; testLogAvailable: boolean }>(set => ({
  state: REKORDBOX_LINK_IDLE,
  set: state => set({ state }),
  testLogActive: false,
  testLogAvailable: false,
}))

/** Reads whether the test log is available (the app was started with STAGELESS_LINK_LOG) and whether a session is running. */
export async function refreshRekordboxLinkTestLog(): Promise<void> {
  const result = await getNativeRekordboxLink()?.getTestLog?.().catch(() => null)
  useRekordboxLinkStore.setState({ testLogAvailable: result?.available === true, testLogActive: result?.active === true })
}

/** The Settings switch: starts or ends a test-log session. It does not depend on any window being open. */
export async function setRekordboxLinkTestLog(enabled: boolean): Promise<void> {
  const result = await getNativeRekordboxLink()?.setTestLog?.(enabled).catch(() => null)
  useRekordboxLinkStore.setState({ testLogAvailable: result?.available === true, testLogActive: result?.active === true })
}

let unsubscribe: (() => void) | null = null

/** Starts the reader (the Integration setting is on) and mirrors its values into the store. Returns a function that stops it. */
export function startRekordboxLink(): () => void {
  const bridge = getNativeRekordboxLink()
  if (!bridge) { useRekordboxLinkStore.getState().set({ ...REKORDBOX_LINK_IDLE, status: 'unsupported', message: 'STAGELESS Link needs the STAGELESS desktop app.' }); return () => undefined }
  unsubscribe?.()
  unsubscribe = bridge.onState(state => useRekordboxLinkStore.getState().set(state))
  void refreshRekordboxLinkTestLog()
  void bridge.start().then(state => useRekordboxLinkStore.getState().set(state)).catch(error => {
    useRekordboxLinkStore.getState().set({ ...REKORDBOX_LINK_IDLE, status: 'error', message: error instanceof Error ? error.message : String(error) })
  })
  return () => {
    unsubscribe?.(); unsubscribe = null
    void bridge.stop().catch(() => undefined)
    useRekordboxLinkStore.getState().set(REKORDBOX_LINK_IDLE)
  }
}

/**
 * Runs the Rekordbox reader for the whole app, for as long as Settings → STAGELESS Link → Integration is on. It is mounted once at the app's
 * root, so it keeps reading whichever page is showing and whether or not the STAGELESS Link window is open; nothing else is needed for the
 * values to be read and kept up to date in the store.
 */
export function useRekordboxLinkRuntime(): void {
  const enabled = useStagelessLinkIntegrationEnabled()
  useEffect(() => (enabled ? startRekordboxLink() : undefined), [enabled])
}
