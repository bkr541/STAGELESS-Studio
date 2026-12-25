import { describe, expect, it } from 'vitest'
import type { UploadedMedia } from '../../../stores/mediaStore'
import { hasTransparentBackground, transparencyProbe } from './mediaTransparency'

/** A 20×20 picture, opaque wherever `solid` says so. */
const picture = (solid: (x: number, y: number) => boolean) => {
  const pixels = new Uint8ClampedArray(20 * 20 * 4)
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) pixels[(y * 20 + x) * 4 + 3] = solid(x, y) ? 255 : 0
  return pixels
}
const item = (patch: Partial<UploadedMedia>) => ({ id: 'a', name: 'a.png', type: 'image', url: 'https://x/a', thumbnailUrl: null, ...patch }) as UploadedMedia

describe('media transparency', () => {
  it('marks a cut-out subject and ignores opaque pictures, rounded corners and inner holes', () => {
    expect(hasTransparentBackground(picture((x, y) => x > 4 && x < 15 && y > 4 && y < 15), 20, 20)).toBe(true)
    expect(hasTransparentBackground(picture(() => true), 20, 20)).toBe(false)
    expect(hasTransparentBackground(picture((x, y) => !((x === 0 || x === 19) && (y === 0 || y === 19))), 20, 20)).toBe(false)
    expect(hasTransparentBackground(picture((x, y) => !(x > 6 && x < 13 && y > 6 && y < 13)), 20, 20)).toBe(false)
  })
  it('reads the original, never a JPEG, and only formats that can hold alpha', () => {
    expect(transparencyProbe(item({}))?.url).toBe('https://x/a')
    expect(transparencyProbe(item({ url: '', thumbnailUrl: 'https://x/thumb' }))?.url).toBe('https://x/thumb')
    expect(transparencyProbe(item({ url: '', thumbnailUrl: 'data:image/jpeg;base64,AA' }))).toBeNull()
    expect(transparencyProbe(item({ name: 'a.jpg' }))).toBeNull()
    expect(transparencyProbe(item({ type: 'video', name: 'a.mp4' }))).toBeNull()
    expect(transparencyProbe(item({ type: 'video', name: 'a.webm' }))?.kind).toBe('video')
  })
})
