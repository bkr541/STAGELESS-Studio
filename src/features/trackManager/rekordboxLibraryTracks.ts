import { supabase } from '../../lib/supabase'
import type { ReactTrackSection } from '../../components/vyzualz/react/ReactTypes'
import type { BeatMarkerMI } from '../musicIntelligence/types'
import { buildRekordboxAuthoritativeSections } from '../musicIntelligence/rekordboxSectionAnalysis'
import type { RekordboxPhrase, RekordboxPssiIntegrity } from '../rekordboxImport/sourceTypes'
import type { LyricManagerTrack } from '../lyrics/lyricManagerTypes'
import { REKORDBOX_ANALYSIS_BUCKET } from '../rekordboxLibrary/rekordboxLibraryCloud'

/** One track of the user's imported Rekordbox library, as Track Manager lists it (the heavy analysis loads on selection). */
export interface RekordboxLibraryTrack {
  id: string
  identityKey: string
  title: string
  artist: string | null
  album: string | null
  genre: string | null
  musicalKey: string | null
  bpm: number | null
  durationSec: number | null
  fileName: string | null
  createdAt: string
  /** The USBs this track was imported from. */
  sources: string[]
  sourceIds?: string[]
  fileSize?: number | null
  cueCount?: number
  /** Set by collapseDuplicateTracks: the most copies of this track any one USB holds, and the hidden copies' file names. */
  copies?: number
  otherFileNames?: string[]
  /** The other copies on that USB (copies - 1 of them), which the list shows when the count is opened. */
  duplicates?: RekordboxLibraryTrack[]
}

/** A Rekordbox cue as the native importer stores it. */
export interface RekordboxStoredCue {
  kind: 'hot_cue' | 'memory_cue' | 'loop'
  slot?: string | null
  name?: string | null
  startSec: number
  endSec?: number | null
  color?: string | null
}

export interface RekordboxTrackDetail {
  cues: RekordboxStoredCue[]
  beatGrid: BeatMarkerMI[]
  sections: ReactTrackSection[]
  peaks: number[] | null
  durationSec: number | null
}

const PAGE = 1000
const LIST_COLUMNS = 'id, identity_key, title, artist, album, genre, musical_key, bpm, duration_sec, file_name, file_size, cues, created_at'

/** Track Manager ids for Rekordbox-only tracks, so they never collide with uploaded tracks' UUIDs. */
export const REKORDBOX_TRACK_PREFIX = 'rekordbox:'
export const isRekordboxOnlyTrack = (track: Pick<LyricManagerTrack, 'dbId'> | null | undefined) => Boolean(track?.dbId.startsWith(REKORDBOX_TRACK_PREFIX))
export const rekordboxIdFromTrack = (track: Pick<LyricManagerTrack, 'dbId'>) => track.dbId.slice(REKORDBOX_TRACK_PREFIX.length)

export async function fetchRekordboxLibraryTracks(): Promise<RekordboxLibraryTrack[]> {
  const rows: RekordboxLibraryTrack[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('rekordbox_tracks').select(LIST_COLUMNS).order('title').range(from, from + PAGE - 1)
    if (error) throw new Error(`Could not load your Rekordbox library: ${error.message}`)
    for (const row of data ?? []) {
      rows.push({
        id: row.id, identityKey: row.identity_key, title: row.title, artist: row.artist, album: row.album, genre: row.genre,
        musicalKey: row.musical_key, bpm: row.bpm, durationSec: row.duration_sec, fileName: row.file_name, createdAt: row.created_at, sources: [], sourceIds: [], fileSize: row.file_size, cueCount: Array.isArray(row.cues) ? row.cues.length : 0,
      })
    }
    if (!data || data.length < PAGE) break
  }
  if (rows.length === 0) return rows
  const { data: sources } = await supabase.from('rekordbox_sources').select('id, root_name')
  const sourceNames = new Map((sources ?? []).map(source => [source.id, source.root_name]))
  const byId = new Map(rows.map(row => [row.id, row]))
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('rekordbox_track_sources').select('track_id, source_id').range(from, from + PAGE - 1)
    if (error) break
    for (const link of data ?? []) {
      const name = sourceNames.get(link.source_id)
      const track = byId.get(link.track_id)
      if (name && track && !track.sources.includes(name)) track.sources.push(name)
      if (track && !track.sourceIds!.includes(link.source_id)) track.sourceIds!.push(link.source_id)
    }
    if (!data || data.length < PAGE) break
  }
  return rows
}

/** Identical tracks share title, artist, length (to the second) and file size. File names are ignored: USBs often truncate one copy's. */
function duplicateKey(track: RekordboxLibraryTrack): string {
  if (!track.durationSec || !track.fileSize) return track.id // not enough to call two tracks identical
  const text = (value: string | null) => (value ?? '').toLocaleLowerCase().replace(/\s+/g, ' ').trim()
  return JSON.stringify([text(track.title), text(track.artist), Math.round(track.durationSec), track.fileSize])
}

/**
 * One entry per identical track, for Track Manager's list; the library itself keeps every copy. The copy with the most cues is the one
 * shown (then the newest), so cues set on only one copy are not hidden.
 */
export function collapseDuplicateTracks(library: readonly RekordboxLibraryTrack[]): RekordboxLibraryTrack[] {
  const groups = new Map<string, RekordboxLibraryTrack[]>()
  for (const track of library) {
    const key = duplicateKey(track)
    const group = groups.get(key)
    if (group) group.push(track)
    else groups.set(key, [track])
  }
  return [...groups.values()].map(group => {
    if (group.length === 1) return group[0]!
    const ranked = [...group].sort((a, b) => (b.cueCount ?? 0) - (a.cueCount ?? 0) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
    const shown = ranked[0]!
    const perUsb = new Map<string, RekordboxLibraryTrack[]>()
    for (const track of ranked) {
      for (const usb of track.sourceIds ?? track.sources) perUsb.set(usb, [...(perUsb.get(usb) ?? []), track])
    }
    const busiest = [...perUsb.values()].reduce<RekordboxLibraryTrack[]>((most, held) => (held.length > most.length ? held : most), [])
    const copies = Math.max(1, busiest.length)
    return {
      ...shown,
      sources: [...new Set(group.flatMap(track => track.sources))],
      copies,
      duplicates: busiest.filter(track => track !== shown).slice(0, copies - 1),
      otherFileNames: group.flatMap(track => (track !== shown && track.fileName ? [track.fileName] : [])),
    }
  })
}

const normalize = (value: string | null | undefined) => (value ?? '').toLocaleLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Links uploaded tracks to Rekordbox tracks: the same file name first, then the same title and artist. A Rekordbox track
 * links to at most one uploaded track, and an ambiguous name (two candidates) is left unlinked.
 */
export function matchRekordboxTracks(uploaded: readonly Pick<LyricManagerTrack, 'dbId' | 'fileName' | 'title' | 'artist'>[], library: readonly RekordboxLibraryTrack[]) {
  const byFile = new Map<string, RekordboxLibraryTrack[]>()
  const byTitle = new Map<string, RekordboxLibraryTrack[]>()
  for (const track of library) {
    for (const file of new Set([track.fileName, ...(track.otherFileNames ?? [])].map(normalize))) {
      if (file) byFile.set(file, [...(byFile.get(file) ?? []), track])
    }
    const title = `${normalize(track.title)}|${normalize(track.artist)}`
    if (normalize(track.title)) byTitle.set(title, [...(byTitle.get(title) ?? []), track])
  }
  const matches = new Map<string, RekordboxLibraryTrack>()
  const used = new Set<string>()
  const take = (candidates: RekordboxLibraryTrack[] | undefined) => {
    const open = (candidates ?? []).filter(candidate => !used.has(candidate.id))
    return open.length === 1 ? open[0]! : null
  }
  for (const track of uploaded) {
    const match = take(byFile.get(normalize(track.fileName))) ?? take(byTitle.get(`${normalize(track.title)}|${normalize(track.artist)}`))
    if (match) { matches.set(track.dbId, match); used.add(match.id) }
  }
  return matches
}

/** A Rekordbox-only track in Track Manager's list shape. It has no stored audio, lyric versions or analysis of its own. */
export function rekordboxTrackToManagerTrack(track: RekordboxLibraryTrack): LyricManagerTrack {
  return {
    id: `${REKORDBOX_TRACK_PREFIX}${track.id}`,
    dbId: `${REKORDBOX_TRACK_PREFIX}${track.id}`,
    title: track.title,
    fileName: track.fileName ?? track.title,
    storagePath: null,
    durationSec: track.durationSec,
    sampleRate: null,
    channels: null,
    fileSizeByte: null,
    mimeType: null,
    transcriptionAssets: null,
    artist: track.artist,
    genre: track.genre,
    bpm: track.bpm,
    musicalKey: track.musicalKey,
    createdAt: track.createdAt,
    isRekordbox: true,
    copyCount: track.copies,
    copyTracks: track.duplicates?.map(rekordboxTrackToManagerTrack),
    lyricVersionCount: 0,
    activeLyricDocumentId: null,
    activeLyricDocumentName: null,
    needsReview: false,
    analysisPayload: null,
  }
}

/** The importer's compact beat grid (times, downbeat indexes, tempo changes) as beat markers. */
export function expandBeatGrid(compact: unknown): BeatMarkerMI[] {
  const grid = compact as { timesMs?: number[]; downbeats?: number[]; tempo?: [number, number][] } | null
  if (!grid?.timesMs?.length) return []
  const downbeats = new Set(grid.downbeats ?? [])
  const tempo = [...(grid.tempo ?? [])].sort((a, b) => a[0] - b[0])
  let tempoIndex = 0
  return grid.timesMs.map((timeMs, index) => {
    while (tempoIndex + 1 < tempo.length && tempo[tempoIndex + 1]![0] <= index) tempoIndex += 1
    const bpm = tempo[tempoIndex] && tempo[tempoIndex]![0] <= index ? tempo[tempoIndex]![1] : undefined
    return { timeSec: timeMs / 1000, confidence: 0.98, isDownbeat: downbeats.has(index), ...(bpm ? { bpm } : {}) }
  })
}

/**
 * Rekordbox's plain waveform (PWV3: one byte per 1/150 s, height in the low 5 bits) reduced to `bins` peaks in 0..1,
 * the shape the Track Timeline's waveform lane draws.
 */
export function pwv3ToPeaks(bytes: Uint8Array, bins = 2400): number[] {
  if (bytes.length === 0) return []
  const count = Math.min(bins, bytes.length)
  const peaks = new Array<number>(count).fill(0)
  for (let index = 0; index < bytes.length; index++) {
    const bin = Math.min(count - 1, Math.floor((index / bytes.length) * count))
    const height = (bytes[index]! & 0x1f) / 31
    if (height > peaks[bin]!) peaks[bin] = height
  }
  return peaks
}

export function phrasesToSections(phrases: unknown, durationSec: number, integrity: unknown): ReactTrackSection[] {
  const result = buildRekordboxAuthoritativeSections({
    phrases: phrases as RekordboxPhrase[],
    durationSec,
    barFeatures: [],
    pssiIntegrity: integrity as RekordboxPssiIntegrity | null,
  })
  if (!result.valid) return []
  return result.sections.map(section => ({
    id: section.id,
    label: section.label,
    type: section.type,
    startSec: section.startSec,
    endSec: section.endSec,
    intensity: section.intensity,
    source: 'imported',
    provenance: { authority: 'imported', originalId: section.id, analysisSource: 'rekordbox' },
  }))
}

async function gunzip(blob: Blob): Promise<Uint8Array> {
  const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Cues, beat grid, sections and waveform for one Rekordbox track. */
export async function fetchRekordboxTrackDetail(trackId: string): Promise<RekordboxTrackDetail> {
  const { data, error } = await supabase.from('rekordbox_tracks')
    .select('cues, beat_grid, phrases, pssi_integrity, waveform_path, duration_sec')
    .eq('id', trackId)
    .single()
  if (error || !data) throw new Error(`Could not load this Rekordbox track: ${error?.message ?? 'not found'}`)
  const beatGrid = expandBeatGrid(data.beat_grid)
  const lastBeat = beatGrid.length ? beatGrid[beatGrid.length - 1]!.timeSec : 0
  let peaks: number[] | null = null
  let waveformSec = 0
  if (data.waveform_path) {
    const { data: blob } = await supabase.storage.from(REKORDBOX_ANALYSIS_BUCKET).download(data.waveform_path)
    if (blob) {
      const bytes = await gunzip(blob)
      waveformSec = bytes.length / 150
      peaks = bytes.length ? pwv3ToPeaks(bytes) : null
    }
  }
  const durationSec = data.duration_sec ?? (waveformSec || lastBeat || null)
  return {
    cues: Array.isArray(data.cues) ? (data.cues as unknown as RekordboxStoredCue[]) : [],
    beatGrid,
    sections: phrasesToSections(data.phrases, durationSec ?? lastBeat, data.pssi_integrity),
    peaks,
    durationSec,
  }
}
