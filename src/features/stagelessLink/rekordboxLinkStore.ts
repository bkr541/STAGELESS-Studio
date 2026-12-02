import { create } from 'zustand'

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
  onState(callback: (state: RekordboxLinkState) => void): () => void
}

export const REKORDBOX_LINK_IDLE: RekordboxLinkState = { status: 'off', message: null, layout: '', mode: '', layoutSupported: false, decks: [], readMs: null, updatedAt: null }

export function getNativeRekordboxLink(): NativeRekordboxLinkBridge | null {
  if (typeof window === 'undefined') return null
  const bridge = (window.drmvyzNative as { rekordboxLink?: NativeRekordboxLinkBridge } | undefined)?.rekordboxLink
  return bridge && typeof bridge.start === 'function' && typeof bridge.stop === 'function' && typeof bridge.onState === 'function' ? bridge : null
}

export const useRekordboxLinkStore = create<{ state: RekordboxLinkState; set: (state: RekordboxLinkState) => void }>(set => ({
  state: REKORDBOX_LINK_IDLE,
  set: state => set({ state }),
}))

let unsubscribe: (() => void) | null = null

/** Starts the reader (the Integration setting is on) and mirrors its values into the store. Returns a function that stops it. */
export function startRekordboxLink(): () => void {
  const bridge = getNativeRekordboxLink()
  if (!bridge) { useRekordboxLinkStore.getState().set({ ...REKORDBOX_LINK_IDLE, status: 'unsupported', message: 'STAGELESS Link needs the STAGELESS desktop app.' }); return () => undefined }
  unsubscribe?.()
  unsubscribe = bridge.onState(state => useRekordboxLinkStore.getState().set(state))
  void bridge.start().then(state => useRekordboxLinkStore.getState().set(state)).catch(error => {
    useRekordboxLinkStore.getState().set({ ...REKORDBOX_LINK_IDLE, status: 'error', message: error instanceof Error ? error.message : String(error) })
  })
  return () => {
    unsubscribe?.(); unsubscribe = null
    void bridge.stop().catch(() => undefined)
    useRekordboxLinkStore.getState().set(REKORDBOX_LINK_IDLE)
  }
}
