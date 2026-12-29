export interface NativeAppCloseBridge {
  /** Called when a close or quit was held because the page has unsaved work. Returns the unsubscribe. */
  onBlocked?: (callback: () => void) => () => void
  /** Finishes the close or quit that was held. Call it once nothing is unsaved. */
  proceed?: () => void
}

function getNativeAppCloseBridge(): NativeAppCloseBridge | null {
  if (typeof window === 'undefined') return null
  return window.drmvyzNative?.appClose ?? null
}

export function onAppCloseBlocked(callback: () => void): () => void {
  return getNativeAppCloseBridge()?.onBlocked?.(callback) ?? (() => {})
}

export function proceedWithAppClose(): void {
  getNativeAppCloseBridge()?.proceed?.()
}
