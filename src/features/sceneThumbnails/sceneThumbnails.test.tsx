// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import 'fake-indexeddb/auto'
import { act, createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PresetBlueprintImage } from '../../components/vyzualz/react/PresetBlueprintImage'
import { ReactPresetArtwork } from '../../components/vyzualz/react/ReactPresetCard'
import { notifyCanvasFrameRendered } from '../../lib/canvasFrameReadiness'
import { captureSceneThumbnail, thumbnailCrop } from './captureSceneThumbnail'
import { SceneThumbnailCapture } from './SceneThumbnailCapture'
import { useSceneThumbnailStore } from './sceneThumbnailStore'

const PICTURE = 'data:image/webp;base64,CAPTURED'
let cleanup: (() => void) | null = null

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(PICTURE)
})
afterEach(async () => {
  cleanup?.(); cleanup = null
  vi.restoreAllMocks()
  await useSceneThumbnailStore.getState().remove('scene-a')
  useSceneThumbnailStore.getState().clearForSignedOut()
})

function mount(node: React.ReactNode) {
  const container = document.createElement('div'); document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(node))
  cleanup = () => { act(() => root.unmount()); container.remove() }
  return container
}
/** IndexedDB answers over several tasks. */
const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 30)))
const button = (label: string) => [...document.querySelectorAll('button')].find(item => item.textContent === label || item.getAttribute('aria-label') === label)!

describe('captured scene thumbnails', () => {
  it('crops the centre of the preview to 16:9', () => {
    expect(thumbnailCrop(1000, 1000)).toEqual({ x: 0, y: 218.75, width: 1000, height: 562.5 })
    expect(thumbnailCrop(2000, 900)).toEqual({ x: 200, y: 0, width: 1600, height: 900 })
  })

  it('copies the canvas only once its renderer has drawn a frame', async () => {
    const source = document.createElement('canvas')
    let picture: string | null = null
    const done = captureSceneThumbnail(source).then(value => { picture = value })
    await Promise.resolve()
    expect(picture).toBeNull()
    notifyCanvasFrameRendered(source)
    await done
    expect(picture).toBe(PICTURE)
  })

  it('replaces the card artwork only after confirming, keeps it for that account, and can restore the original', async () => {
    await act(() => useSceneThumbnailStore.getState().initializeForUser('user-1'))
    const preview = createRef<HTMLDivElement>()
    const view = mount(<>
      <div ref={preview}><canvas /></div>
      <SceneThumbnailCapture scene={{ id: 'scene-a', name: 'Scene A' }} preview={preview} available />
      <div data-testid="card"><ReactPresetArtwork id="scene-a" /></div>
      <div data-testid="plain"><PresetBlueprintImage presetId="scene-a" /></div>
    </>)
    const src = (id: string) => view.querySelector(`[data-testid="${id}"] img`)?.getAttribute('src')
    const shipped = src('card')
    const take = async () => {
      await act(async () => { button('Capture thumbnail').click() })
      await act(async () => { notifyCanvasFrameRendered(view.querySelector('canvas')!) })
    }

    await take()
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('Scene A')
    expect(document.querySelector('[alt="Captured preview of Scene A"]')?.getAttribute('src')).toBe(PICTURE)
    act(() => button('Cancel').click())
    expect(src('card')).toBe(shipped)

    await take()
    act(() => button('Replace').click())
    await settle()
    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
    expect(src('card')).toBe(PICTURE)
    expect(src('plain')).toBe(PICTURE)

    // Another account does not see it; signing back in does.
    await act(() => useSceneThumbnailStore.getState().initializeForUser('user-2'))
    expect(src('card')).toBe(shipped)
    await act(() => useSceneThumbnailStore.getState().initializeForUser('user-1'))
    expect(src('card')).toBe(PICTURE)

    await take()
    act(() => button('Restore original').click())
    await settle()
    expect(src('card')).toBe(shipped)
  })

  it('offers no capture when there is no live preview', () => {
    mount(<SceneThumbnailCapture scene={{ id: 'scene-a', name: 'Scene A' }} preview={createRef()} available={false} />)
    expect((button('Capture thumbnail') as HTMLButtonElement).disabled).toBe(true)
  })
})
