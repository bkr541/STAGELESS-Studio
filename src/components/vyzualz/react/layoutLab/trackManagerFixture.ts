import type { LyricManagerTrack } from '../../../../features/lyrics/lyricManagerTypes'
import { LTR_DOCUMENTS, LTR_TRACKS } from './layoutLabLyricTracksFixture'
import { TM_BPM, TM_DURATION_SEC, TM_PHRASES, TM_SECTIONS } from './layoutLabTrackMapFixture'

// Placeholder data for Layout Lab's Track Manager mockup. Every field shown is one the app already stores or reads, except where noted:
// - track details, BPM and key: `audio_tracks` (SavedAudioTrack);
// - analysis: `track_analyses` (Audio Intelligence: BPM and confidence, beat/bar grid, sections, phrases);
// - lyrics: lyric versions and the active version;
// - Rekordbox: what the desktop app reads from the user's Rekordbox library when the track loads (RekordboxTrackMetadata);
// - stems: today only a vocal reference is stored (migration 0029); drums, bass and other stems are the proposed addition;
// - Used in: Show Manager shows linked to the track (`linkedAudioTrackId`).

export type TrackAnalysisState = 'detected' | 'temporary' | 'analyzing' | 'failed' | 'none'
export type StemKind = 'vocals' | 'drums' | 'bass' | 'other'

export interface TrackManagerStatus {
  analysis: TrackAnalysisState
  rekordbox: boolean
  stems: number
  shows: number
}

/** The selected track has the full timeline fixture, so its duration matches the Track Map and waveform. */
export const TMG_SELECTED_ID = 'lab-track-1'

export const TMG_TRACKS: LyricManagerTrack[] = LTR_TRACKS.map(track => track.dbId === TMG_SELECTED_ID
  ? { ...track, durationSec: Math.round(TM_DURATION_SEC), bpm: TM_BPM, genre: 'Melodic Techno', isRekordbox: true }
  : track)

export const TMG_STATUS: Record<string, TrackManagerStatus> = {
  'lab-track-1': { analysis: 'detected', rekordbox: true, stems: 4, shows: 2 },
  'lab-track-2': { analysis: 'detected', rekordbox: true, stems: 1, shows: 1 },
  'lab-track-3': { analysis: 'temporary', rekordbox: false, stems: 0, shows: 0 },
  'lab-track-4': { analysis: 'none', rekordbox: false, stems: 0, shows: 0 },
  'lab-track-5': { analysis: 'analyzing', rekordbox: true, stems: 0, shows: 0 },
}
export const statusFor = (dbId: string): TrackManagerStatus => TMG_STATUS[dbId] ?? { analysis: 'none', rekordbox: false, stems: 0, shows: 0 }

export const TMG_FILTERS = [
  { value: 'all', label: 'All tracks' },
  { value: 'loaded', label: 'Loaded' },
  { value: 'analysed', label: 'Analysed' },
  { value: 'not-analysed', label: 'Not analysed' },
  { value: 'has-lyrics', label: 'Has lyrics' },
  { value: 'no-lyrics', label: 'No lyrics' },
  { value: 'needs-review', label: 'Needs lyric review' },
  { value: 'rekordbox', label: 'Rekordbox' },
  { value: 'has-stems', label: 'Has stems' },
  { value: 'in-show', label: 'Used in a Show' },
] as const

export const TMG_ANALYSIS = {
  bpm: TM_BPM,
  bpmConfidence: 0.96,
  barGridConfidence: 0.95,
  timeSignature: '4 / 4',
  beatGridSource: 'Rekordbox (imported)',
  sections: TM_SECTIONS.length,
  phrases: TM_PHRASES.length,
  analysedAt: 'Nov 28, 2026',
  version: 'Audio Intelligence v2',
}

export const TMG_VERSIONS = LTR_DOCUMENTS[TMG_SELECTED_ID] ?? []
export const TMG_LYRICS = {
  versions: TMG_VERSIONS.length,
  active: TMG_VERSIONS.find(document => document.isActive) ?? TMG_VERSIONS[0],
  review: { unreviewed: 3, lowConfidence: 1, warnings: 0 },
}

export const TMG_REKORDBOX = {
  source: 'USB · rekordbox export',
  album: 'Neon Cathedral EP',
  label: 'Independent',
  comments: 'Peak-time opener. Vocal in at bar 33.',
  rating: 4,
  color: 'Aqua',
  hotCues: [
    { slot: 'A', name: 'Intro', time: '0:00.13', color: '#3ad6c5' },
    { slot: 'B', name: 'Vocal In', time: '0:29.90', color: '#f2c14e' },
    { slot: 'C', name: 'Build', time: '0:59.67', color: '#e0526f' },
    { slot: 'D', name: 'Drop', time: '1:14.55', color: '#4a8cff' },
  ],
  memoryCues: 3,
  loops: 1,
  phrases: TM_PHRASES.length,
  beatGrid: `${TM_BPM} BPM · imported`,
}

export interface StemRow { id: string; kind: StemKind; title: string; durationSec: number; usedForLyrics: boolean }
export const TMG_STEMS: StemRow[] = [
  { id: 'stem-vocals', kind: 'vocals', title: 'Neon Cathedral — Vocals', durationSec: Math.round(TM_DURATION_SEC), usedForLyrics: true },
  { id: 'stem-drums', kind: 'drums', title: 'Neon Cathedral — Drums', durationSec: Math.round(TM_DURATION_SEC), usedForLyrics: false },
  { id: 'stem-bass', kind: 'bass', title: 'Neon Cathedral — Bass', durationSec: Math.round(TM_DURATION_SEC), usedForLyrics: false },
  { id: 'stem-other', kind: 'other', title: 'Neon Cathedral — Synths', durationSec: Math.round(TM_DURATION_SEC), usedForLyrics: false },
]
export const STEM_LABELS: Record<StemKind, string> = { vocals: 'Vocals', drums: 'Drums', bass: 'Bass', other: 'Other' }

export const TMG_SHOWS = [
  { id: 'show-1', name: 'Friday Main Stage', engines: 'Cinema 2.0 · LaserDMX' },
  { id: 'show-2', name: 'Warehouse Set', engines: 'PixGrid' },
]

export const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
