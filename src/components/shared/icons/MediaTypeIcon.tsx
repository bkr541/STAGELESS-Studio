import { MEDIA_TYPE_LETTERS, MEDIA_TYPE_LINE_WIDTH, MEDIA_TYPE_OUTLINE, type MediaTypeCode } from './mediaTypeGlyphs'

/** The mark on a media thumbnail saying what the item is for. Decorative: the badge holding it carries the name. */
export function MediaTypeIcon({ code, size }: { code: MediaTypeCode; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" fill="none" aria-hidden="true" focusable="false" data-media-type={code}>
      <path d={`${MEDIA_TYPE_OUTLINE} ${MEDIA_TYPE_LETTERS[code]}`} stroke="currentColor" strokeWidth={MEDIA_TYPE_LINE_WIDTH} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
