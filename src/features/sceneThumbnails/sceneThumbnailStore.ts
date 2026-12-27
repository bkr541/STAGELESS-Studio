import { create } from 'zustand'

/**
 * Card images a user captured for scenes, shown in place of the shipped artwork. Kept on this device only, per signed-in
 * account, in IndexedDB (localStorage is too small for images). The shipped artwork is never changed.
 */
interface SceneThumbnailState {
  currentUserId: string | null
  /** Scene id (a preset's source id) → data URL. */
  thumbnails: Readonly<Record<string, string>>
  initializeForUser(userId: string): Promise<void>
  clearForSignedOut(): void
  /** False when the image could not be stored. */
  save(sceneId: string, dataUrl: string): Promise<boolean>
  /** Goes back to the shipped artwork. False when the stored image could not be removed. */
  remove(sceneId: string): Promise<boolean>
}

const DATABASE = 'stageless-scene-thumbnails'
const TABLE = 'thumbnails'
interface StoredThumbnail { key: string; sceneId: string; dataUrl: string }

/** With no account (tests, harnesses) images are filed under the device. */
const owner = (userId: string | null) => userId ?? 'device'

async function run<T>(mode: IDBTransactionMode, work: (table: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE, { keyPath: 'key' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(TABLE, mode)
      const request = work(transaction.objectStore(TABLE))
      // Resolved when the transaction commits, so a write that fails at commit (a full disk) is not reported as saved.
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
      transaction.onerror = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

let generation = 0

export const useSceneThumbnailStore = create<SceneThumbnailState>((set, get) => ({
  currentUserId: null,
  thumbnails: {},
  async initializeForUser(userId) {
    const current = ++generation
    if (get().currentUserId !== userId) set({ currentUserId: userId, thumbnails: {} })
    try {
      const prefix = `${owner(userId)}:`
      const rows = await run('readonly', table => table.getAll(IDBKeyRange.bound(prefix, `${prefix}\uffff`)) as IDBRequest<StoredThumbnail[]>)
      // A slow read must never show one account's images to the next; an image saved while it ran wins.
      if (current === generation) set(state => ({ thumbnails: { ...Object.fromEntries(rows.map(row => [row.sceneId, row.dataUrl])), ...state.thumbnails } }))
    } catch {
      // Storage is unavailable: every scene keeps its shipped artwork.
    }
  },
  clearForSignedOut() {
    generation += 1
    set({ currentUserId: null, thumbnails: {} })
  },
  async save(sceneId, dataUrl) {
    const userId = get().currentUserId
    try { await run('readwrite', table => table.put({ key: `${owner(userId)}:${sceneId}`, sceneId, dataUrl } satisfies StoredThumbnail)) }
    catch { return false }
    if (get().currentUserId === userId) set(state => ({ thumbnails: { ...state.thumbnails, [sceneId]: dataUrl } }))
    return true
  },
  async remove(sceneId) {
    const userId = get().currentUserId
    try { await run('readwrite', table => table.delete(`${owner(userId)}:${sceneId}`)) }
    catch { return false }
    if (get().currentUserId === userId) {
      set(state => {
        const thumbnails = { ...state.thumbnails }
        delete thumbnails[sceneId]
        return { thumbnails }
      })
    }
    return true
  },
}))

/** The captured card image for a scene, if the user replaced its shipped one. */
export function useSceneThumbnail(sceneId: string): string | undefined {
  return useSceneThumbnailStore(state => state.thumbnails[sceneId])
}
