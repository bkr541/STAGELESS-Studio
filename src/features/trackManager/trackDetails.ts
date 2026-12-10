import { create } from 'zustand'
import type { SavedAudioMetadataPatch } from '../../stores/audioStore'
import type { LyricManagerTrack } from '../lyrics/lyricManagerTypes'

/** The Info tab's editable fields as typed: strings throughout, parsed only when saved, as in the Media Manager's track editor. */
export interface TrackDetailsDraft {
  title: string
  artist: string
  genre: string
  bpm: string
  musicalKey: string
}

export type TrackDetailsField = keyof TrackDetailsDraft

type DraftSource = Pick<LyricManagerTrack, 'title' | 'artist' | 'genre' | 'bpm' | 'musicalKey'>

export function draftFromTrack(track: DraftSource): TrackDetailsDraft {
  return {
    title: track.title,
    artist: track.artist ?? '',
    genre: track.genre ?? '',
    bpm: track.bpm != null ? String(track.bpm) : '',
    musicalKey: track.musicalKey ?? '',
  }
}

export function isDraftDirty(draft: TrackDetailsDraft, track: DraftSource): boolean {
  const saved = draftFromTrack(track)
  return (Object.keys(saved) as TrackDetailsField[]).some(field => draft[field].trim() !== saved[field].trim())
}

export type DraftPatch = { ok: true; patch: SavedAudioMetadataPatch } | { ok: false; error: string }

/** The same checks the Media Manager's track editor makes before it saves. */
export function draftToPatch(draft: TrackDetailsDraft): DraftPatch {
  const title = draft.title.trim()
  if (!title) return { ok: false, error: 'Title is required.' }
  const bpm = draft.bpm.trim() ? Number(draft.bpm) : null
  if (bpm !== null && (!Number.isFinite(bpm) || bpm <= 0)) return { ok: false, error: 'BPM must be a positive number.' }
  return {
    ok: true,
    patch: { title, artist: draft.artist.trim() || null, genre: draft.genre.trim() || null, bpm, musicalKey: draft.musicalKey.trim() || null },
  }
}

interface TrackDetailsGuardState {
  /** The selected track's Info fields differ from what is saved. */
  dirty: boolean
  /** Saves the edited fields; resolves false when they are invalid or the save failed. */
  save: (() => Promise<boolean>) | null
  discard: (() => void) | null
  register: (state: Pick<TrackDetailsGuardState, 'dirty' | 'save' | 'discard'>) => void
}

/**
 * Lets the app shell see Track Manager's unsaved Info edits, so leaving the workspace asks to Save or Discard them the way it
 * does for lyric edits (the shell cannot reach into the view's state).
 */
export const useTrackDetailsGuard = create<TrackDetailsGuardState>(set => ({
  dirty: false,
  save: null,
  discard: null,
  register: state => set(state),
}))
