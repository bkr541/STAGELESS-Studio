import { onCanvasFrameRendered } from '../../lib/canvasFrameReadiness'

/** The size of the shipped scene artwork (public/preset-artwork). */
export const SCENE_THUMBNAIL_SIZE = { width: 480, height: 270 } as const
const FRAME_WAIT_MS = 4000
/** PixGrid's fallback when the GPU is unavailable: a 2D canvas, which can be read at any time and announces no frames. */
const READ_ANY_TIME = '.rv-pix-grid-surface:not(.rv-pix-grid-surface--gpu)'

/** The part of the source that fills the thumbnail without stretching: the centre, cropped to 16:9. */
export function thumbnailCrop(width: number, height: number) {
  const ratio = SCENE_THUMBNAIL_SIZE.width / SCENE_THUMBNAIL_SIZE.height
  const cropWidth = Math.min(width, height * ratio)
  const cropHeight = cropWidth / ratio
  return { x: (width - cropWidth) / 2, y: (height - cropHeight) / 2, width: cropWidth, height: cropHeight }
}

/**
 * A picture of what a live preview canvas is showing. A WebGL canvas can only be read in the task that drew it, so the copy
 * is made on the renderer's next announced frame. The source is never asked for a context: doing so before its renderer
 * has started would stop the renderer getting one.
 */
export function captureSceneThumbnail(source: HTMLCanvasElement): Promise<string> {
  const target = document.createElement('canvas')
  target.width = SCENE_THUMBNAIL_SIZE.width
  target.height = SCENE_THUMBNAIL_SIZE.height
  const copy = () => {
    const context = target.getContext('2d')
    if (!context || !source.width || !source.height) throw new Error('The preview has nothing to capture yet.')
    const crop = thumbnailCrop(source.width, source.height)
    context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, target.width, target.height)
    return target.toDataURL('image/webp', 0.9)
  }
  return new Promise((resolve, reject) => {
    const settle = () => {
      try { resolve(copy()) } catch (error) { reject(error instanceof Error ? error : new Error(String(error))) }
    }
    if (source.matches(READ_ANY_TIME)) { settle(); return }
    const stop = onCanvasFrameRendered(source, () => { clearTimeout(timer); stop(); settle() })
    const timer = setTimeout(() => { stop(); reject(new Error('The preview did not draw a frame in time.')) }, FRAME_WAIT_MS)
  })
}
