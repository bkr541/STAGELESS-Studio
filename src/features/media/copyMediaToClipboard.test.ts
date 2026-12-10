import { describe, expect, it } from 'vitest'
import { isCopyableMedia } from './copyMediaToClipboard'

describe('isCopyableMedia', () => {
  it('accepts still images by their saved MIME type', () => {
    for (const mimeType of ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']) {
      expect(isCopyableMedia({ type: 'image', mimeType, name: 'a' })).toBe(true)
    }
  })
  it('judges an item with no MIME type by its file extension', () => {
    expect(isCopyableMedia({ type: 'image', name: 'logo.SVG' })).toBe(true)
    expect(isCopyableMedia({ type: 'image', name: 'photo.heic' })).toBe(false)
  })
  it('refuses videos and image types a browser cannot copy', () => {
    expect(isCopyableMedia({ type: 'video', mimeType: 'video/mp4', name: 'clip.mp4' })).toBe(false)
    expect(isCopyableMedia({ type: 'image', mimeType: 'image/tiff', name: 'scan.tif' })).toBe(false)
  })
})
