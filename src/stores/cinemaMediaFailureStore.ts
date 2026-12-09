import { create } from 'zustand'
import type { Cinema2StatusDetailGroup } from '../components/vyzualz/cinema2/runtime/Cinema2Runtime'

/** One media slot the Cinema engine currently reports as failed, in the terms the header search shows it. */
export interface CinemaMediaFailure {
  /** The library media id, or null when the slot has no media attached. */
  mediaId: string | null
  mediaName: string
  slot: string
  showing: string
  error: string
  /** The scene (preset id) the failing slot belongs to. */
  sceneId: string | null
}

const rowValue = (group: Cinema2StatusDetailGroup, label: string) => group.rows.find(row => row.label === label)?.value ?? null

/** Reads the engine's failure notice details (one group per failed slot, plus a Scene group) back into one record per slot. */
export function cinemaMediaFailuresFromDetails(groups: readonly Cinema2StatusDetailGroup[] | null | undefined): CinemaMediaFailure[] {
  if (!groups?.length) return []
  const sceneId = groups.map(group => (group.heading === 'Scene' ? rowValue(group, 'Preset ID') : null)).find(Boolean) ?? null
  return groups.filter(group => rowValue(group, 'Slot') != null).map(group => ({
    mediaId: rowValue(group, 'Media ID'),
    mediaName: rowValue(group, 'Media') ?? group.heading,
    slot: rowValue(group, 'Slot') ?? '',
    showing: rowValue(group, 'Showing') ?? '',
    error: rowValue(group, 'Error') ?? '',
    sceneId,
  }))
}

interface CinemaMediaFailureState {
  failures: readonly CinemaMediaFailure[]
  setFailures: (failures: readonly CinemaMediaFailure[]) => void
}

/** The media the Cinema engine is reporting as failed right now. Published by the Cinema stage, read by the header search. */
export const useCinemaMediaFailureStore = create<CinemaMediaFailureState>((set, get) => ({
  failures: [],
  setFailures: failures => {
    if (JSON.stringify(failures) !== JSON.stringify(get().failures)) set({ failures })
  },
}))
