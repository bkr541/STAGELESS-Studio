/**
 * Whether a library item really has a transparent background, read from the pixels of the original file. `metadata.hasAlpha` is a guess from
 * the item's role and locally made thumbnails are JPEG, so neither can answer this.
 */
import { useEffect, useState } from 'react'
import { BoundedLruCache } from '../../../lib/boundedLru'
import type { UploadedMedia } from '../../../stores/mediaStore'

const SAMPLE_SIZE = 128
const TIMEOUT_MS = 8000
const PARALLEL = 3
/** Share of the picture, and of its outer edge, that must be see-through. Rounded corners and soft edges alone stay below these. */
const CLEAR_AREA = .04
const CLEAR_EDGE = .02

export interface TransparencyProbe { key: string; url: string; kind: 'image' | 'video' }

/** What to decode for an item, or null when its format cannot be transparent or its original is not available yet. */
export function transparencyProbe(item: UploadedMedia): TransparencyProbe | null {
  const mime = item.mimeType?.toLowerCase() ?? ''
  const extension = /\.([a-z0-9]+)(?:$|\?)/i.exec(item.storagePath || item.name)?.[1]?.toLowerCase() ?? ''
  if (mime === 'image/jpeg' || extension === 'jpg' || extension === 'jpeg') return null
  // Of the video formats the library takes, only WebM carries alpha in the browser.
  if (item.type === 'video' && mime !== 'video/webm' && extension !== 'webm') return null
  const thumbnail = item.type === 'image' && item.thumbnailUrl && !item.thumbnailUrl.startsWith('data:image/jpeg') ? item.thumbnailUrl : ''
  const url = item.url || thumbnail
  return url ? { key: `${item.id}|${item.storagePath ?? url}|${item.revision ?? ''}`, url, kind: item.type } : null
}

export function hasTransparentBackground(pixels: Uint8ClampedArray, width: number, height: number): boolean {
  let clear = 0, edge = 0, clearEdge = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const see = pixels[(y * width + x) * 4 + 3]! < 16
    if (see) clear++
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) { edge++; if (see) clearEdge++ }
  }
  return edge > 0 && clear >= width * height * CLEAR_AREA && clearEdge >= edge * CLEAR_EDGE
}

function sample(source: CanvasImageSource, sourceWidth: number, sourceHeight: number): boolean {
  const scale = SAMPLE_SIZE / Math.max(sourceWidth, sourceHeight)
  const width = Math.max(1, Math.round(sourceWidth * scale)), height = Math.max(1, Math.round(sourceHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No 2D context')
  context.drawImage(source, 0, 0, width, height)
  return hasTransparentBackground(context.getImageData(0, 0, width, height).data, width, height)
}

/** Resolves null when the file could not be read, so it is tried again with the next signed URL. */
export function readTransparency({ url, kind }: Pick<TransparencyProbe, 'url' | 'kind'>): Promise<boolean | null> {
  return new Promise(resolve => {
    const element = kind === 'video' ? document.createElement('video') : new Image()
    const finish = (result: boolean | null) => {
      clearTimeout(timer)
      element.onerror = null; element.onload = null
      if (element instanceof HTMLVideoElement) { element.onloadedmetadata = null; element.onseeked = null; element.removeAttribute('src'); element.load() }
      resolve(result)
    }
    const read = (width: number, height: number) => { try { finish(sample(element, width || SAMPLE_SIZE, height || SAMPLE_SIZE)) } catch { finish(null) } }
    const timer = setTimeout(() => finish(null), TIMEOUT_MS)
    element.onerror = () => finish(null)
    element.crossOrigin = 'anonymous'
    if (element instanceof HTMLVideoElement) {
      element.muted = true; element.playsInline = true; element.preload = 'auto'
      element.onloadedmetadata = () => {
        element.onseeked = () => read(element.videoWidth, element.videoHeight)
        element.currentTime = Math.min((Number.isFinite(element.duration) ? element.duration : 1) * .1, .5)
      }
    } else element.onload = () => read(element.naturalWidth, element.naturalHeight)
    element.src = url
  })
}

const results = new BoundedLruCache<string, boolean>({ maxEntries: 1024 })
const pending = new Map<string, Promise<void>>()
const waiting: (() => void)[] = []
let running = 0

function inspect(probe: TransparencyProbe): Promise<void> {
  let job = pending.get(probe.key)
  if (job) return job
  job = new Promise<void>(done => {
    const start = () => {
      running++
      void readTransparency(probe).then(result => {
        if (result !== null) results.set(probe.key, result)
        running--; pending.delete(probe.key); done(); waiting.shift()?.()
      })
    }
    if (running < PARALLEL) start(); else waiting.push(start)
  })
  pending.set(probe.key, job)
  return job
}

export function useTransparentBackground(item: UploadedMedia): boolean {
  const probe = transparencyProbe(item)
  const key = probe?.key, url = probe?.url, kind = probe?.kind
  const [, setChecked] = useState(0)
  useEffect(() => {
    if (!key || !url || !kind || results.has(key)) return
    let mounted = true
    void inspect({ key, url, kind }).then(() => { if (mounted) setChecked(count => count + 1) })
    return () => { mounted = false }
  }, [key, url, kind])
  return key ? results.peek(key) === true : false
}
