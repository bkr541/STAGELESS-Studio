import { useMediaStore, type UploadedMedia } from '../../stores/mediaStore'

/**
 * Copying a library item to the clipboard. Only still images can be copied: PNG, JPEG, WebP, GIF and SVG. Browsers accept
 * `image/png` for pasting into other apps, so every image is handed over as a PNG (a PNG is copied as it is). An SVG is
 * also offered as its markup, so it pastes as code into a text editor.
 */
const COPYABLE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/svg+xml'] as const
const COPYABLE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] as const
const FALLBACK_SIDE = 1024

type CopyCandidate = Pick<UploadedMedia, 'type' | 'mimeType' | 'storagePath' | 'name'>

function extensionOf(media: CopyCandidate): string {
  const path = (media.storagePath ?? media.name ?? '').toLowerCase()
  return path.includes('.') ? path.slice(path.lastIndexOf('.') + 1) : ''
}

function isSvg(media: CopyCandidate): boolean {
  const mime = media.mimeType?.toLowerCase().trim()
  return mime ? mime === 'image/svg+xml' : extensionOf(media) === 'svg'
}

/** Whether this browser can write images to the clipboard at all. */
export function clipboardCanCopyImages(): boolean {
  return typeof ClipboardItem !== 'undefined' && typeof navigator !== 'undefined' && typeof navigator.clipboard?.write === 'function'
}

/** Whether a library item is a still image that can be copied. The saved MIME type decides; an item without one is judged by its file extension. */
export function isCopyableMedia(media: CopyCandidate): boolean {
  if (media.type !== 'image') return false
  const mime = media.mimeType?.toLowerCase().trim()
  if (mime) return (COPYABLE_MIME_TYPES as readonly string[]).includes(mime)
  return (COPYABLE_EXTENSIONS as readonly string[]).includes(extensionOf(media))
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The image could not be read.'))
    image.src = url
  })
}

/** Draws the image into a canvas and returns it as a PNG. An SVG with no intrinsic size is drawn at the library's recorded size. */
async function toPng(source: Blob, size: { width: number | null; height: number | null }): Promise<Blob> {
  const url = URL.createObjectURL(source)
  try {
    const image = await loadImage(url)
    const width = image.naturalWidth || size.width || FALLBACK_SIDE
    const height = image.naturalHeight || size.height || FALLBACK_SIDE
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('The image could not be drawn.')
    context.drawImage(image, 0, 0, width, height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The image could not be converted.'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Copies the saved original of a library item. Rejects when the file cannot be fetched or the browser refuses the copy. */
export async function copyMediaToClipboard(media: UploadedMedia): Promise<void> {
  if (!isCopyableMedia(media)) throw new Error('This kind of media cannot be copied.')
  if (!clipboardCanCopyImages()) throw new Error('This browser cannot copy images to the clipboard.')
  const svg = isSvg(media)
  // The clipboard write has to start inside the click, so the file is fetched and converted inside promises handed to ClipboardItem.
  const original = (async () => {
    await useMediaStore.getState().ensureMediaSigned([media.id], 'visible')
    const current = useMediaStore.getState().items.find(item => item.id === media.id) ?? media
    const response = await fetch(current.url, { mode: 'cors' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.blob()
  })()
  // A browser only draws an SVG from a blob that says it is one, whatever the server labelled the file.
  const png = original.then(blob => (blob.type === 'image/png' ? blob : toPng(svg ? new Blob([blob], { type: 'image/svg+xml' }) : blob,{ width: media.metadata.width ?? null, height: media.metadata.height ?? null })))
  const items: Record<string, Promise<Blob>> = { 'image/png': png }
  if (svg) items['text/plain'] = original.then(blob => blob.text()).then(text => new Blob([text], { type: 'text/plain' }))
  await navigator.clipboard.write([new ClipboardItem(items)])
}
