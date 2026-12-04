import { useEffect, useState } from 'react'
import type { BeatMarkerMI } from '../musicIntelligence/types'
import type { RekordboxLibraryTrack, RekordboxTrackDetail } from '../trackManager/rekordboxLibraryTracks'

/** What the user's library holds about the track on a deck: the imported Rekordbox analysis and, for an uploaded copy, its lyric timing. */

export interface LinkLyricCue { id: string; startSec: number; endSec: number; text: string }
export interface LinkDeckAnalysis { detail: RekordboxTrackDetail; lyrics: LinkLyricCue[] }
export type LinkDeckAnalysisState =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; analysis: LinkDeckAnalysis }
  | { status: 'error'; message: string }

const PAGE = 1000

/** The active lyrics of the uploaded track that matches this library track (the same matching Track Manager uses); none when there is no such upload. */
async function loadLyrics(trackId: string, library: readonly RekordboxLibraryTrack[]): Promise<LinkLyricCue[]> {
  const { supabase } = await import('../../lib/supabase')
  const { matchRekordboxTracks } = await import('../trackManager/rekordboxLibraryTracks')
  const uploaded: { dbId: string; fileName: string; title: string; artist: string | null }[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('audio_tracks').select('id, file_name, title, artist').eq('lifecycle_status', 'complete').range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    for (const row of data ?? []) uploaded.push({ dbId: row.id, fileName: row.file_name, title: row.title, artist: row.artist ?? null })
    if (!data || data.length < PAGE) break
  }
  const upload = [...matchRekordboxTracks(uploaded, library)].find(([, track]) => track.id === trackId)?.[0]
  if (!upload) return []
  const { getActiveLyricDocumentForAudioTrack, getLyricCuesForDocument } = await import('../../lib/lyricsDb')
  const document = await getActiveLyricDocumentForAudioTrack(upload)
  if (!document) return []
  const cues = await getLyricCuesForDocument(document.id)
  return cues.map(cue => ({ id: cue.id, startSec: cue.startMs / 1000, endSec: cue.endMs / 1000, text: cue.text }))
}

export async function loadLinkDeckAnalysis(trackId: string, library: readonly RekordboxLibraryTrack[]): Promise<LinkDeckAnalysis> {
  const { fetchRekordboxTrackDetail } = await import('../trackManager/rekordboxLibraryTracks')
  const [detail, lyrics] = await Promise.all([
    fetchRekordboxTrackDetail(trackId),
    loadLyrics(trackId, library).catch(() => []), // lyrics are an extra: the rest still shows without them
  ])
  return { detail, lyrics }
}

/** Loads once per track put on a deck; the live readings in between do not reload it. */
export function useLinkDeckAnalysis(trackId: string | null, library: readonly RekordboxLibraryTrack[]): LinkDeckAnalysisState {
  const [result, setResult] = useState<{ trackId: string; state: LinkDeckAnalysisState } | null>(null)
  useEffect(() => {
    if (!trackId) { setResult(null); return }
    let cancelled = false
    loadLinkDeckAnalysis(trackId, library)
      .then(analysis => { if (!cancelled) setResult({ trackId, state: { status: 'ready', analysis } }) })
      .catch(error => { if (!cancelled) setResult({ trackId, state: { status: 'error', message: error instanceof Error ? error.message : String(error) } }) })
    return () => { cancelled = true }
    // `library` is read at load time only; a library reload must not blank a deck that is already shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId])
  if (!trackId) return { status: 'idle' }
  return result?.trackId === trackId ? result.state : { status: 'loading' }
}

/**
 * The deck's position in the library track's own time. Rekordbox's elapsed and remaining normally add up to the track's length; when they
 * do not (a tempo-adjusted counter), the same fraction of the library length is used.
 */
export function trackPosition(elapsed: number | null, remaining: number | null, durationSec: number | null): number | null {
  if (elapsed === null) return null
  if (remaining === null || !durationSec) return elapsed
  const total = elapsed + remaining
  return total > 0 && Math.abs(total - durationSec) > 1.5 ? (elapsed / total) * durationSec : elapsed
}

/** Bar and beat (both from 1) at a position on the beat grid; null before the first downbeat. */
export function barBeatAt(beatGrid: readonly BeatMarkerMI[], positionSec: number): { bar: number; beat: number } | null {
  let bar = 0, beat = 0
  for (const marker of beatGrid) {
    if (marker.timeSec > positionSec + 0.05) break
    if (marker.isDownbeat) { bar += 1; beat = 1 } else if (bar) beat += 1
  }
  return bar ? { bar, beat } : null
}
