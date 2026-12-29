/**
 * Keeps each Media Library group at its finished height while its contents are still on the way, so nothing below it moves. Every view of a
 * group remembers how many cards it last held and whether more pages followed, and shows that many placeholders until the real ones arrive.
 */
import { useEffect, useMemo } from 'react'

const STORAGE_KEY = 'stageless.mediaLibrary.groupSizes'

export interface LibraryGroupSize { cards: number; more: boolean }

function readAll(): Record<string, LibraryGroupSize> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return stored && typeof stored === 'object' ? stored as Record<string, LibraryGroupSize> : {}
  } catch { return {} }
}

export function readGroupSize(view: string): LibraryGroupSize | null {
  const size = readAll()[view]
  return size && Number.isInteger(size.cards) && size.cards >= 0 ? { cards: size.cards, more: size.more === true } : null
}

export function rememberGroupSize(view: string, size: LibraryGroupSize): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readAll(), [view]: size })) } catch { /* Placeholders fall back to their defaults. */ }
}

/**
 * The reservation for a paged media group. `awaitingFirst` covers everything that can still bring the group its first card; `fetchingMore` is
 * a later page on its way. `remember` is false for a searched or failed view, whose size says nothing about the next visit.
 */
export function useMediaGroupReservation(view: string, { count, awaitingFirst, fetchingMore, hasMore, remember, defaultCards, maxCards }: {
  count: number; awaitingFirst: boolean; fetchingMore: boolean; hasMore: boolean; remember: boolean; defaultCards: number; maxCards: number
}) {
  // Read once per view: the sizes written while pages arrive must not shrink the reservation they are filling.
  const target = useMemo(() => readGroupSize(view) ?? { cards: defaultCards, more: false }, [view, defaultCards])
  const busy = count === 0 ? awaitingFirst : fetchingMore
  const cards = Math.min(target.cards, maxCards)
  const settling = busy && (count === 0 || count < cards)
  useEffect(() => {
    if (!busy && remember) rememberGroupSize(view, { cards: count, more: hasMore })
  }, [view, busy, remember, count, hasMore])
  return {
    settling,
    placeholders: settling ? Math.max(0, cards - count) : 0,
    /** Whether the "Load more media" button belongs under the group. */
    showMore: settling ? target.more : hasMore,
    /** The finished group ends with an "End of library" line that is not on screen yet. */
    reserveEndLine: settling && !fetchingMore && !target.more && cards > 0,
  }
}
