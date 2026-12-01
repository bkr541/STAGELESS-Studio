import { supabase } from '../../lib/supabase'
import type { Json, RekordboxTrackInsert } from '../../types/database'
import type {
  NativeRekordboxBridge,
  RekordboxImportPlaylist,
  RekordboxImportProgress,
  RekordboxImportTrack,
  RekordboxLibraryImportSession,
} from '../rekordboxImport/nativeBridge'

/** Private bucket for plain waveforms; objects live under `<user id>/waveforms/`. */
export const REKORDBOX_ANALYSIS_BUCKET = 'rekordbox-analysis'
const PAGE = 1000
const TRACK_BATCH = 100
const ROW_BATCH = 500
const WAVEFORM_CONCURRENCY = 4

export interface RekordboxCloudCounts {
  added: number
  updated: number
  unchanged: number
  waveformsUploaded: number
  playlists: number
}

export interface ExistingTrack { id: string; fingerprint: string }

/** A track needs writing when it is new or anything stored for it changed (the native fingerprint covers all of it). */
export function classifyTrack(existing: ReadonlyMap<string, ExistingTrack>, track: Pick<RekordboxImportTrack, 'identityKey' | 'fingerprint'>): 'added' | 'updated' | 'unchanged' {
  const current = existing.get(track.identityKey)
  if (!current) return 'added'
  return current.fingerprint === track.fingerprint ? 'unchanged' : 'updated'
}

export function waveformStoragePath(userId: string, objectName: string): string {
  return `${userId}/waveforms/${objectName}`
}

export function toTrackRow(track: RekordboxImportTrack, userId: string): RekordboxTrackInsert {
  return {
    user_id: userId,
    identity_key: track.identityKey,
    master_db_id: track.masterDbId,
    master_content_id: track.masterContentId,
    title: track.title,
    artist: track.artist,
    remixer: track.remixer,
    original_artist: track.originalArtist,
    album: track.album,
    genre: track.genre,
    label: track.label,
    musical_key: track.key,
    color: track.color,
    bpm: track.bpm,
    duration_sec: track.durationSec,
    rating: track.rating,
    comment: track.comment,
    release_year: track.releaseYear,
    date_added: track.dateAdded,
    file_name: track.fileName,
    file_size: track.fileSize,
    file_type: track.fileType,
    bitrate: track.bitrate,
    bit_depth: track.bitDepth,
    sample_rate: track.sampleRate,
    isrc: track.isrc,
    cues: track.cues as Json,
    beat_grid: track.beatGrid as unknown as Json,
    phrases: track.phrases as Json,
    pssi_integrity: track.pssiIntegrity as Json,
    waveform_preview: track.waveformPreview,
    waveform_path: track.waveformObjectName ? waveformStoragePath(userId, track.waveformObjectName) : null,
    fingerprint: track.fingerprint,
    import_format: 1,
  }
}

/** Playlists in parent-before-child order with membership resolved to library track ids (unknown tracks are skipped). */
export function playlistMembership(playlists: readonly RekordboxImportPlaylist[], trackIds: ReadonlyMap<string, string>) {
  return playlists.map(playlist => ({
    playlist,
    trackIds: playlist.trackIdentityKeys.map(key => trackIds.get(key)).filter((id): id is string => Boolean(id)),
  }))
}

function fail(error: { message: string } | null, action: string): void {
  if (error) throw new Error(`${action}: ${error.message}`)
}

async function fetchExistingTracks(userId: string): Promise<Map<string, ExistingTrack>> {
  const existing = new Map<string, ExistingTrack>()
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('rekordbox_tracks')
      .select('id, identity_key, fingerprint')
      .eq('user_id', userId)
      .order('identity_key')
      .range(from, from + PAGE - 1)
    fail(error, 'Could not read your Rekordbox library')
    for (const row of data ?? []) existing.set(row.identity_key, { id: row.id, fingerprint: row.fingerprint })
    if (!data || data.length < PAGE) return existing
  }
}

async function mapLimit<T>(items: readonly T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await worker(items[next++]!)
  }))
}

async function insertInBatches<T extends object>(table: 'rekordbox_track_sources' | 'rekordbox_playlist_tracks', rows: T[], action: string) {
  for (let i = 0; i < rows.length; i += ROW_BATCH) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + ROW_BATCH) as never)
    fail(error, action)
  }
}

/**
 * Uploads an import session into the user's merged library. Unchanged tracks (same fingerprint) are not rewritten.
 * The USB's own track locations and playlists are replaced as a whole, so they always match the latest export.
 */
export async function uploadRekordboxImport({ session, bridge, userId, onProgress }: {
  session: RekordboxLibraryImportSession
  bridge: Required<Pick<NativeRekordboxBridge, 'getImportBatch'>>
  userId: string
  onProgress?: (progress: RekordboxImportProgress) => void
}): Promise<{ counts: RekordboxCloudCounts; sourceId: string }> {
  const { summary } = session
  const counts: RekordboxCloudCounts = { added: 0, updated: 0, unchanged: 0, waveformsUploaded: 0, playlists: 0 }
  const total = summary.trackCount
  onProgress?.({ stage: 'uploading', completed: 0, total, message: 'Preparing your library' })

  const { data: source, error: sourceError } = await supabase.from('rekordbox_sources').upsert({
    user_id: userId,
    source_key: summary.sourceKey,
    root_name: summary.rootName,
    device_name: summary.deviceName,
    parser_mode: summary.parserMode,
    db_version: summary.dbVersion,
    db_created_date: summary.dbCreatedDate,
    master_db_id: summary.masterDbId,
    export_modified_at: summary.exportModifiedAt,
    track_count: summary.trackCount,
    playlist_count: summary.playlistCount,
    last_synced_at: null,
  }, { onConflict: 'user_id,source_key' }).select('id').single()
  fail(sourceError, 'Could not save this USB')
  const sourceId = source!.id

  const { data: importRow } = await supabase.from('rekordbox_imports')
    .insert({ user_id: userId, source_id: sourceId, status: 'running', stage: 'uploading' })
    .select('id').single()
  const finishImportRow = async (patch: { status: 'succeeded' | 'failed'; error?: string | null }) => {
    if (!importRow) return
    await supabase.from('rekordbox_imports').update({
      ...patch,
      stage: patch.status === 'succeeded' ? 'complete' : 'uploading',
      counts: { ...counts, tracks: summary.trackCount, cues: summary.cueCount } as unknown as Json,
      warnings: summary.warnings.slice(0, 100) as Json,
      finished_at: new Date().toISOString(),
    }).eq('id', importRow.id)
  }

  try {
    const existing = await fetchExistingTracks(userId)
    const trackIds = new Map<string, string>()
    const locations: { user_id: string; source_id: string; track_id: string; content_id: number | null; device_path: string | null; analysis_path: string | null }[] = []

    for (let offset = 0; offset < total; offset += TRACK_BATCH) {
      const { tracks } = await bridge.getImportBatch(session.sessionId, offset, TRACK_BATCH)
      const changed = tracks.filter(track => classifyTrack(existing, track) !== 'unchanged')
      for (const track of tracks) {
        const kind = classifyTrack(existing, track)
        counts[kind] += 1
        if (kind === 'unchanged') trackIds.set(track.identityKey, existing.get(track.identityKey)!.id)
      }
      await mapLimit(changed.filter(track => track.waveformGzip && track.waveformObjectName), WAVEFORM_CONCURRENCY, async track => {
        const { error } = await supabase.storage.from(REKORDBOX_ANALYSIS_BUCKET).upload(
          waveformStoragePath(userId, track.waveformObjectName!),
          new Blob([track.waveformGzip! as BlobPart], { type: 'application/gzip' }),
          { upsert: true, contentType: 'application/gzip' },
        )
        fail(error, `Could not upload the waveform for "${track.title}"`)
        counts.waveformsUploaded += 1
      })
      if (changed.length > 0) {
        const { data, error } = await supabase.from('rekordbox_tracks')
          .upsert(changed.map(track => toTrackRow(track, userId)), { onConflict: 'user_id,identity_key' })
          .select('id, identity_key')
        fail(error, 'Could not save tracks')
        for (const row of data ?? []) trackIds.set(row.identity_key, row.id)
      }
      for (const track of tracks) {
        const trackId = trackIds.get(track.identityKey)
        if (trackId) locations.push({ user_id: userId, source_id: sourceId, track_id: trackId, content_id: track.contentId, device_path: track.devicePath, analysis_path: track.analysisPath })
      }
      onProgress?.({ stage: 'uploading', completed: Math.min(total, offset + tracks.length), total, message: 'Uploading tracks' })
    }

    // This USB's track locations and playlists are replaced as a whole (playlist membership cascades with its playlist).
    fail((await supabase.from('rekordbox_track_sources').delete().eq('source_id', sourceId)).error, 'Could not refresh track locations')
    await insertInBatches('rekordbox_track_sources', locations, 'Could not save track locations')
    fail((await supabase.from('rekordbox_playlists').delete().eq('source_id', sourceId)).error, 'Could not refresh playlists')
    const membership = playlistMembership(session.playlists, trackIds)
    if (membership.length > 0) {
      const { data: rows, error } = await supabase.from('rekordbox_playlists').insert(membership.map(({ playlist }) => ({
        user_id: userId,
        source_id: sourceId,
        source_playlist_id: playlist.playlistId,
        parent_source_playlist_id: playlist.parentId,
        name: playlist.name,
        sort_order: playlist.sortOrder,
        attribute: playlist.attribute,
        is_folder: playlist.isFolder,
      }))).select('id, source_playlist_id')
      fail(error, 'Could not save playlists')
      const playlistIds = new Map((rows ?? []).map(row => [row.source_playlist_id, row.id]))
      const members = membership.flatMap(({ playlist, trackIds: ids }) => {
        const playlistId = playlistIds.get(playlist.playlistId)
        return playlistId ? ids.map((trackId, position) => ({ playlist_id: playlistId, user_id: userId, track_id: trackId, position })) : []
      })
      await insertInBatches('rekordbox_playlist_tracks', members, 'Could not save playlist tracks')
      counts.playlists = membership.filter(({ playlist }) => !playlist.isFolder).length
    }

    fail((await supabase.from('rekordbox_sources').update({ last_synced_at: new Date().toISOString() }).eq('id', sourceId)).error, 'Could not finish the sync')
    await finishImportRow({ status: 'succeeded' })
    onProgress?.({ stage: 'complete', completed: total, total })
    return { counts, sourceId }
  } catch (error) {
    await finishImportRow({ status: 'failed', error: error instanceof Error ? error.message : String(error) }).catch(() => undefined)
    throw error
  }
}
