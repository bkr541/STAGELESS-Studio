/**
 * The user's "Auto-enable BPM Sync" setting (Settings > System Settings), read by every engine's BPM Sync toggle.
 * On (the default): a scene starts however it was authored. Off: no scene turns BPM Sync on by itself; the user still can.
 * Engines never import an app store for it; the visual store publishes it here.
 */
let autoEnable = true
const listeners = new Set<(value: boolean) => void>()

export function getBpmSyncAutoEnable(): boolean {
  return autoEnable
}

export function setBpmSyncAutoEnable(value: boolean): void {
  if (autoEnable === value) return
  autoEnable = value
  listeners.forEach(listener => listener(value))
}

/** Called each time the setting actually changes. */
export function subscribeBpmSyncAutoEnable(listener: (value: boolean) => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
