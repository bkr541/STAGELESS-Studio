// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PresetBlueprintImage } from './PresetBlueprintImage'

const capture = vi.hoisted(() => vi.fn())
vi.mock('./captureCinema2PresetArtwork', () => ({ captureCinema2PresetArtwork: capture }))

const renderedImage = 'data:image/webp;base64,frame'
let host: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  capture.mockReset().mockResolvedValue(renderedImage)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('missing native preset artwork', () => {
  it('loads shipped Cinema images eagerly without rendering a missing image', async () => {
    const id = 'drmvyz.cinema2.monolith'
    await act(async () => root.render(<PresetBlueprintImage presetId={id} />))
    const image = host.querySelector('img')!
    expect(image.src).toContain(`${id}.webp`)
    expect(image.getAttribute('loading')).toBe('eager')
    expect(image.width).toBe(480)
    expect(image.height).toBe(270)
    await act(async () => image.dispatchEvent(new Event('error')))
    expect(image.hidden).toBe(true)
    expect(capture).not.toHaveBeenCalled()
  })

  it('does not invoke the Cinema renderer for non-Cinema assets', async () => {
    await act(async () => root.render(<PresetBlueprintImage presetId="canvas-example" />))
    const image = host.querySelector('img')!
    await act(async () => image.dispatchEvent(new Event('error')))
    expect(image.hidden).toBe(true)
    expect(capture).not.toHaveBeenCalled()
  })
})
