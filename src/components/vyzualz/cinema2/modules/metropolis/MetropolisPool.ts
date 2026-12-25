import { cinema2StableId, type Cinema2MediaSlotId } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2MediaPoolSource } from '../../media/Cinema2MediaPoolSource'
import type { Cinema2ManagedMediaResource, Cinema2MediaSlotRuntime } from '../../media/Cinema2MediaSlotRuntime'
import { METRO_SCREEN_COUNT } from './MetropolisDomain'

const CHANNELS = Array.from({ length: METRO_SCREEN_COUNT }, (_, i) => cinema2StableId<Cinema2MediaSlotId>(`metropolis-pool-channel-${i}`))
export const METROPOLIS_POOL_SLOTS = CHANNELS.map((id, i) => ({ id, label: `Screen Feed ${i + 1}`, accepts: ['image', 'video', 'svg'] as const }))

/** The first four items of the selected media pool, one per screen. Reloads only when the selection or its membership changes. */
export class MetropolisPool {
  private scope = ''
  private generation = 0
  private disposed = false

  constructor(private readonly source: Cinema2MediaPoolSource, private readonly slots: Cinema2MediaSlotRuntime) {}

  update(paused: boolean) {
    if (this.disposed) return
    const selection = this.source.getSelection()
    const ids = [...new Set(selection?.mediaIds ?? [])].slice(0, CHANNELS.length)
    const scope = JSON.stringify([selection?.id ?? null, ids])
    if (scope !== this.scope) {
      this.scope = scope
      const generation = ++this.generation
      CHANNELS.forEach((slot, i) => {
        this.slots.remove(slot)
        const id = ids[i]
        if (id === undefined) return
        void this.source.resolve(id).then(source => {
          if (this.disposed || generation !== this.generation || !source) return
          return this.slots.replace(slot, source, { fit: 'cover' })
        }).catch(() => { /* That screen keeps its built-in art. */ })
      })
    }
    this.slots.updateVideoTextures(paused)
  }

  /** The feeds that have loaded, in pool order. */
  getResources(): Readonly<Cinema2ManagedMediaResource>[] {
    return CHANNELS.map(id => this.slots.getManagedResource(id)).filter((r): r is Readonly<Cinema2ManagedMediaResource> => r !== null)
  }

  dispose() { this.disposed = true; this.generation++; this.slots.dispose() }
}
