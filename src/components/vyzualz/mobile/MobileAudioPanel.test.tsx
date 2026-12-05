// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { describeUnplayableFile, MAX_PHONE_TRACK_BYTES, PHONE_TRACK_ACCEPT } from './mobileAudioFiles'

const engine = {
  source: 'file' as 'file' | 'microphone',
  liveInputActive: false,
  micError: null as string | null,
  trackLoadError: null as string | null,
  currentTrack: null as { name: string; title?: string } | null,
  currentAudioTrackId: null as string | null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  replaceTracks: vi.fn((files: File[]) => files.map(file => ({ id: file.name }))),
  setSource: vi.fn(async () => {}),
  play: vi.fn(),
  pause: vi.fn(),
}

vi.mock('../../../context/AudioEngineContext', () => ({ useSharedAudio: () => engine }))
vi.mock('../../../stores/audioStore', () => {
  const state = { savedTracks: [] as unknown[], loading: false, loadError: null, loadSavedTracks: vi.fn(), getSignedUrl: vi.fn() }
  const useAudioStore = Object.assign((selector: (s: typeof state) => unknown) => selector(state), { getState: () => state })
  return { useAudioStore }
})

const loads: { options: { shouldCommit?: () => boolean }; resolve: () => void; reject: (error: Error) => void }[] = []
vi.mock('../../../audio/savedTrackLoader', () => ({
  SavedTrackLoadCancelledError: class extends Error {},
  loadSavedTrackIntoEngine: vi.fn((_engine, _track, _deps, options) => new Promise<void>((resolve, reject) => { loads.push({ options, resolve, reject }) })),
}))

const { MobileAudioPanel } = await import('./MobileAudioPanel')
const { useAudioStore } = await import('../../../stores/audioStore')

let container: HTMLElement
let root: ReturnType<typeof createRoot>

beforeEach(async () => {
  Object.assign(engine, { source: 'file', currentTrack: null, micError: null, liveInputActive: false })
  engine.replaceTracks.mockClear(); engine.setSource.mockClear(); engine.play.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => root.render(<MobileAudioPanel />))
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

async function choose(file: File) {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })) })
}

describe('phone microphone', () => {
  it('requests the default microphone from the button tap', async () => {
    await act(async () => [...container.querySelectorAll('button')].find(b => b.textContent === 'Mic')!.click())
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Start listening"]')!
    expect(button.textContent).toContain('Start listening')
    await act(async () => button.click())
    expect(engine.setSource).toHaveBeenCalledWith('microphone', { useSystemMicrophone: true })
  })
  it('shows recovery instructions and leaves retry available after permission denial', async () => {
    engine.micError = 'Live Input access failed: Permission denied'
    await act(async () => root.render(<MobileAudioPanel />))
    await act(async () => [...container.querySelectorAll('button')].find(b => b.textContent === 'Mic')!.click())
    expect(container.textContent).toContain('allow Microphone')
    expect(container.querySelector<HTMLButtonElement>('button[aria-label="Start listening"]')?.disabled).toBe(false)
  })
})

describe('phone file picker', () => {
  it('offers the system file picker for audio files', () => {
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    expect(input.accept).toBe(PHONE_TRACK_ACCEPT)
    expect(input.multiple).toBe(false)
    expect(container.textContent).toContain('Choose a file from this phone')
  })

  it('opens the picker from the button tap', async () => {
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    const click = vi.spyOn(input, 'click')
    const button = [...container.querySelectorAll('button')].find(b => b.textContent?.includes('Choose a file'))!
    await act(async () => button.click())
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('loads the chosen file into the audio engine and plays it', async () => {
    const file = new File(['abc'], 'set.mp3', { type: 'audio/mpeg' })
    await choose(file)
    expect(engine.replaceTracks).toHaveBeenCalledWith([file])
    expect(engine.setSource).not.toHaveBeenCalled()
    expect(engine.play).toHaveBeenCalledTimes(1)
  })

  it('switches from the microphone to file playback', async () => {
    engine.source = 'microphone'
    await choose(new File(['abc'], 'set.m4a', { type: '' }))
    expect(engine.setSource).toHaveBeenCalledWith('file')
    expect(engine.play).toHaveBeenCalled()
  })

  it('refuses files that are not audio, without touching the engine', async () => {
    await choose(new File(['x'], 'notes.pdf', { type: 'application/pdf' }))
    expect(engine.replaceTracks).not.toHaveBeenCalled()
    expect(engine.play).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('not an audio file')
  })

  it('names the track that is playing', async () => {
    engine.currentTrack = { name: 'set.mp3' }
    await act(async () => root.render(<MobileAudioPanel />))
    expect(container.querySelector('.mobile-audio-now strong')?.textContent).toBe('set.mp3')
  })
})

describe('a slow saved track', () => {
  beforeEach(async () => {
    loads.length = 0
    useAudioStore.getState().savedTracks.splice(0, Infinity, { dbId: 'a', title: 'Slow one', fileName: 'a.mp3', storagePath: 'a' } as never)
    await act(async () => root.render(<MobileAudioPanel />))
    await act(async () => container.querySelector<HTMLButtonElement>('.mobile-track')!.click())
  })
  afterEach(() => { useAudioStore.getState().savedTracks.length = 0 })

  it('may start while it is still the latest choice', () => {
    expect(loads[0].options.shouldCommit!()).toBe(true)
  })
  it('gives way to a file chosen from the phone, without showing an error later', async () => {
    await choose(new File(['abc'], 'newer.mp3', { type: 'audio/mpeg' }))
    expect(loads[0].options.shouldCommit!()).toBe(false)
    await act(async () => loads[0].reject(new Error('stale failure')))
    expect(container.textContent).not.toContain('stale failure')
  })
  it('gives way to the microphone', async () => {
    await act(async () => [...container.querySelectorAll('button')].find(b => b.textContent === 'Mic')!.click())
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Start listening"]')!.click())
    expect(loads[0].options.shouldCommit!()).toBe(false)
  })
})

describe('describeUnplayableFile', () => {
  it('accepts audio by type or by extension', () => {
    expect(describeUnplayableFile({ name: 'a.mp3', type: 'audio/mpeg', size: 10 })).toBeNull()
    expect(describeUnplayableFile({ name: 'a.FLAC', type: '', size: 10 })).toBeNull()
    expect(describeUnplayableFile({ name: 'voice', type: 'audio/x-m4a', size: 10 })).toBeNull()
  })
  it('rejects other files, empty files and files too large for a phone', () => {
    expect(describeUnplayableFile({ name: 'a.pdf', type: 'application/pdf', size: 10 })).toMatch(/not an audio file/)
    expect(describeUnplayableFile({ name: 'a.mp3', type: 'audio/mpeg', size: 0 })).toMatch(/empty/)
    expect(describeUnplayableFile({ name: 'a.wav', type: 'audio/wav', size: MAX_PHONE_TRACK_BYTES + 1 })).toMatch(/too large/)
  })
})
