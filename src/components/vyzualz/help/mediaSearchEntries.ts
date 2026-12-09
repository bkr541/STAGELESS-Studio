import { useMemo } from 'react'
import { useMediaStore, type UploadedMedia } from '../../../stores/mediaStore'
import { useCinemaMediaFailureStore, type CinemaMediaFailure } from '../../../stores/cinemaMediaFailureStore'
import type { HelpSearchEntry } from './helpSearchEntries'

const kindLabel = (kind: string) => (kind === 'video' ? 'Video' : kind === 'image' ? 'Image' : kind)

function failureSections(failures: readonly CinemaMediaFailure[]): NonNullable<HelpSearchEntry['sections']> {
  return failures.map(failure => ({
    label: failures.length > 1 ? `Where it failed: ${failure.slot}` : 'Where it failed',
    tone: 'warning' as const,
    lines: [
      `Cinema, scene ${failure.sceneId ?? 'unknown'}`,
      `Slot: ${failure.slot}`,
      `Showing: ${failure.showing}`,
      `Error: ${failure.error || 'No error text was recorded'}`,
    ],
  }))
}

/**
 * The library's media as header-search entries, so typing part of a name finds the item. When the Cinema engine is reporting that
 * media as failed, the entry says so and its detail shows where it failed (scene, slot, what is showing instead, and the error).
 * Failed media that is not in the loaded library is still listed, from the failure itself.
 */
export function buildMediaSearchEntries(items: readonly UploadedMedia[], failures: readonly CinemaMediaFailure[]): HelpSearchEntry[] {
  const failuresById = new Map<string, CinemaMediaFailure[]>()
  for (const failure of failures) {
    if (!failure.mediaId) continue
    failuresById.set(failure.mediaId, [...(failuresById.get(failure.mediaId) ?? []), failure])
  }
  const seen = new Set<string>()
  const entries: HelpSearchEntry[] = []
  for (const item of items) {
    if (item.uploading) continue
    const itemFailures = failuresById.get(item.id) ?? (item.dbId ? failuresById.get(item.dbId) : undefined) ?? []
    seen.add(item.id)
    if (item.dbId) seen.add(item.dbId)
    const title = (item.title ?? item.name).trim() || item.name
    const first = itemFailures[0]
    entries.push({
      id: `media:${item.id}`,
      title,
      category: 'Media',
      summary: first ? `Failed in Cinema: ${first.error || 'it did not load'}` : `${kindLabel(item.type)} in your media library.`,
      keywords: [item.name, ...item.tags],
      sections: [
        ...failureSections(itemFailures),
        { label: 'In your library', lines: [`${kindLabel(item.type)}${item.meta ? ` · ${item.meta}` : ''}`, ...(itemFailures.length ? [] : ['Cinema reports no problem with it.'])] },
      ],
      footer: 'Media · Media library',
    })
  }
  for (const failure of failures) {
    if (failure.mediaId && seen.has(failure.mediaId)) continue
    entries.push({
      id: `media-failure:${failure.mediaId ?? failure.slot}`,
      title: failure.mediaName,
      category: 'Media',
      summary: `Failed in Cinema: ${failure.error || 'it did not load'}`,
      keywords: [failure.slot],
      sections: [...failureSections([failure]), { label: 'In your library', lines: ['This media is not in the loaded library.'] }],
      footer: 'Media · Cinema failure',
    })
  }
  return entries
}

/** The header search's media entries, kept current with the library and with the Cinema engine's failures. */
export function useMediaSearchEntries(): HelpSearchEntry[] {
  const items = useMediaStore(state => state.items)
  const failures = useCinemaMediaFailureStore(state => state.failures)
  return useMemo(() => buildMediaSearchEntries(items, failures), [items, failures])
}
