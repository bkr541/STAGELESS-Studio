// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { explainFontSelection, formatFontBytes, isFontEntryUploadable, isFontUploadFile, type FontQueueEntry } from './mediaUploadFonts'

const mocks = vi.hoisted(() => ({
  uploadOscillatorFont: vi.fn(),
  describeFontFile: vi.fn(),
  fontUploadError: null as string | null,
  addFilesToUploadQueue: vi.fn(),
  queue: [] as unknown[],
  activeKey: null as string | null,
}))

vi.mock('../../stores/mediaStore', () => {
  const state = {
    get uploadQueue() { return mocks.queue }, uploadDrafts: {}, get activeUploadDraftKey() { return mocks.activeKey }, analyzingAudioTempIds: new Set(), collections: [], items: [],
    mutationStates: {}, loadError: null,
    addFilesToUploadQueue: mocks.addFilesToUploadQueue, removeUploadQueueItem: vi.fn(), clearUploadQueue: vi.fn(), setActiveUploadDraftKey: vi.fn(),
    applyUploadDraftToAllQueued: vi.fn(), setUploadDraftRole: vi.fn(), setUploadDraftTitle: vi.fn(), setUploadDraftDescription: vi.fn(),
    setUploadDraftTags: vi.fn(), setUploadDraftCollections: vi.fn(), setUploadDraftMetadata: vi.fn(), replaceUploadDraftMetadata: vi.fn(),
    setUploadDraftAudioArtist: vi.fn(), setUploadDraftAudioGenre: vi.fn(), setUploadDraftAudioBpm: vi.fn(), setUploadDraftAudioMusicalKey: vi.fn(),
    resetUploadDraft: vi.fn(), uploadQueuedMedia: vi.fn(), saveMediaEdits: vi.fn(), createCollection: vi.fn(), loadCollections: vi.fn(),
    clearLoadError: vi.fn(), retryMediaMutation: vi.fn(), reapplyMediaMutation: vi.fn(), clearMediaMutation: vi.fn(),
  }
  return {
    mediaMutationKey: (id: string, kind: string) => `${id}:${kind}`,
    DEFAULT_UPLOAD_DRAFT: { role: 'background_video', title: '', description: '', tags: [], collectionIds: [], metadata: {}, audioArtist: '', audioGenre: '', audioBpm: '', audioMusicalKey: '' },
    useMediaStore: Object.assign((selector: (value: unknown) => unknown) => selector(state), { getState: () => state }),
  }
})
vi.mock('../../stores/audioStore', () => ({
  useAudioStore: Object.assign((selector: (value: unknown) => unknown) => selector({ savedTracks: [] }), { getState: () => ({ savedTracks: [] }) }),
}))
vi.mock('../../stores/reactStore', () => ({
  useReactStore: Object.assign(() => undefined, {
    getState: () => ({ uploadOscillatorFont: mocks.uploadOscillatorFont, fontUploadError: mocks.fontUploadError }),
  }),
}))
vi.mock('./react/renderers/fontGlyphUtils', () => ({ describeFontFile: mocks.describeFontFile }))
vi.mock('./react/renderers/svgCapabilityAnalysis', () => ({ analyzeSvgCapabilities: () => ({ isValidSvg: true, hasVectorGeometry: true }) }))

import { MediaUploadModal } from './MediaUploadModal'
import { NotificationPageProvider, useNotificationStore } from '../../stores/notificationStore'
import { useMediaStore } from '../../stores/mediaStore'

const details = {
  name: 'Headline Display Regular', fileName: 'Headline.ttf', fontFamilyName: 'Headline Display', styleName: 'Regular',
  format: 'TTF' as const, mimeType: 'font/ttf' as const, fileSize: 84_000, glyphCount: 512,
}

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  mocks.uploadOscillatorFont.mockReset().mockResolvedValue('font-db-1')
  mocks.describeFontFile.mockReset().mockResolvedValue(details)
  mocks.addFilesToUploadQueue.mockReset()
  mocks.fontUploadError = null
  mocks.queue = []
  mocks.activeKey = null
})
afterEach(() => { act(() => root.unmount()); container.remove() })

async function chooseFiles(files: File[]) {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { value: files, configurable: true })
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })) })
  await act(async () => { await Promise.resolve() })
}

const fontFile = (name = 'Headline.ttf') => new File([new Uint8Array(8)], name, { type: 'font/ttf' })
const text = () => container.textContent ?? ''
const value = (id: string) => (container.querySelector<HTMLInputElement>(`#${id}`)?.value)
/** The read-only file panel, as label → value. */
const facts = () => Object.fromEntries([...container.querySelectorAll('.mum-upload-facts > div')].map(row => [row.querySelector('dt')!.textContent, row.querySelector('dd')!.textContent]))
const uploadButton = (label: RegExp = /^Upload( \d+ files?)?$/) => [...container.querySelectorAll('button')].find(item => label.test((item.textContent ?? '').trim()))!

describe('font helpers', () => {
  it('recognises fonts by extension or type and describes why a mixed selection cannot be queued', () => {
    expect(isFontUploadFile({ name: 'A.TTF', type: '' })).toBe(true)
    expect(isFontUploadFile({ name: 'a.otf', type: '' })).toBe(true)
    expect(isFontUploadFile({ name: 'a.woff2', type: 'font/woff2' })).toBe(false)
    expect(isFontUploadFile({ name: 'a.png', type: 'image/png' })).toBe(false)
    const font = { name: 'a.ttf', type: '' }
    const png = { name: 'a.png', type: 'image/png' }
    expect(explainFontSelection({ files: [font], mediaQueued: 0, fontsQueued: 0, audioOnly: false })).toBeNull()
    expect(explainFontSelection({ files: [font, png], mediaQueued: 0, fontsQueued: 0, audioOnly: false })).toMatch(/separate batch/)
    expect(explainFontSelection({ files: [font], mediaQueued: 2, fontsQueued: 0, audioOnly: false })).toMatch(/separate batch/)
    expect(explainFontSelection({ files: [font], mediaQueued: 0, fontsQueued: 0, audioOnly: true })).toMatch(/audio/)
    expect(explainFontSelection({ files: [png], mediaQueued: 0, fontsQueued: 1, audioOnly: false })).toMatch(/Fonts are queued/)
    expect(formatFontBytes(84_000)).toBe('82 KB')
  })

  it('only allows uploading a parsed font that has a name', () => {
    const base: FontQueueEntry = { id: 'a', file: fontFile(), details, fileError: null, name: 'X', description: '', tags: [], collectionIds: [], status: 'ready' }
    expect(isFontEntryUploadable(base)).toBe(true)
    expect(isFontEntryUploadable({ ...base, name: '  ' })).toBe(false)
    expect(isFontEntryUploadable({ ...base, details: null })).toBe(false)
    expect(isFontEntryUploadable({ ...base, fileError: 'Font file too large (max 2 MB)' })).toBe(false)
    expect(isFontEntryUploadable({ ...base, status: 'done' })).toBe(false)
  })
})

describe('media upload dialog with a font', () => {
  it('opens on the drop target alone, then shows the file, its fields and the strip until the queue is cleared', async () => {
    await act(async () => { root.render(<MediaUploadModal onClose={() => undefined} />) })
    expect(container.querySelector('.mum-upload-drop')).not.toBeNull()
    expect(container.querySelector('.mum-upload-form')).toBeNull()
    const picker = vi.spyOn(container.querySelector<HTMLInputElement>('input[type="file"]')!, 'click')
    await act(async () => container.querySelector<HTMLButtonElement>('.mum-browse-btn')!.click())
    expect(picker).toHaveBeenCalledOnce()

    await chooseFiles([fontFile()])
    expect(container.querySelector('.mum-upload-drop')).toBeNull()
    expect(container.querySelector('.mum-upload-form')).not.toBeNull()
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Add more media"]')!.click())
    expect(picker).toHaveBeenCalledTimes(2)

    const clear = [...container.querySelectorAll('button')].find(button => button.textContent === 'Clear all files' || button.getAttribute('aria-label') === 'Clear all files')!
    await act(async () => clear.click())
    expect(container.querySelector('.mum-upload-drop')).not.toBeNull()
  })

  it('offers fonts in the drop zone and shows the shared fields once a font is chosen', async () => {
    await act(async () => { root.render(<MediaUploadModal onClose={() => undefined} />) })
    expect(text()).toContain('MEDIA UPLOAD')
    expect(text()).toContain('Drag & Drop Media Here')
    expect(text()).toContain('TTF · OTF')
    expect(container.querySelector<HTMLInputElement>('input[type="file"]')!.accept).toContain('.ttf')
    expect(text()).not.toContain('MEDIA ROLE')

    await chooseFiles([fontFile()])
    expect(container.querySelector('.mum-upload-type')!.textContent).toBe('Font')
    for (const label of ['TITLE', 'MEDIA ROLE', 'DESCRIPTION', 'TAGS', 'COLLECTIONS', 'FONT SETTINGS', 'PREVIEW TEXT']) expect(text()).toContain(label)
    expect(facts()).toEqual({ FORMAT: 'TTF', 'FILE SIZE': '82 KB', FAMILY: 'Headline Display', STYLE: 'Regular', GLYPHS: '512' })
    expect(container.querySelector('.mum-upload-filename')!.textContent).toBe('Headline.ttf')
    expect(value('mum-title')).toBe('Headline Display Regular')
    const role = container.querySelector<HTMLButtonElement>('#mum-role')!
    expect(role.disabled).toBe(true)
    expect(role.textContent).toContain('Font')
    // Media-only fields are absent.
    for (const label of ['DURATION', 'RESOLUTION', 'FPS', 'HAS ALPHA', 'LOOPABLE']) expect(text()).not.toContain(label)
    expect(uploadButton().textContent).toContain('Upload 1 file')
    expect(mocks.addFilesToUploadQueue).not.toHaveBeenCalled()
  })

  it('uploads through the Font Library with the edited name, then closes', async () => {
    const onClose = vi.fn()
    await act(async () => { root.render(<MediaUploadModal onClose={onClose} />) })
    await chooseFiles([fontFile()])
    const name = container.querySelector<HTMLInputElement>('#mum-title')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(name, 'Show Headline')
      name.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(value('mum-title')).toBe('Show Headline')
    const description = container.querySelector<HTMLTextAreaElement>('#mum-description')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(description, 'Big show lettering')
      description.dispatchEvent(new Event('input', { bubbles: true }))
    })

    await act(async () => { uploadButton().click() })
    await act(async () => { await Promise.resolve() })
    expect(mocks.uploadOscillatorFont).toHaveBeenCalledTimes(1)
    expect(mocks.uploadOscillatorFont.mock.calls[0]![1]).toEqual({ name: 'Show Headline', description: 'Big show lettering', tags: [], collectionIds: [] })
    expect(onClose).toHaveBeenCalled()
  })

  it('keeps a failed font in the list with the reason so it can be retried, and does not close', async () => {
    mocks.uploadOscillatorFont.mockResolvedValue(null)
    mocks.fontUploadError = 'Sign in to upload fonts'
    const onClose = vi.fn()
    await act(async () => { root.render(<MediaUploadModal onClose={onClose} />) })
    await chooseFiles([fontFile()])
    await act(async () => { uploadButton().click() })
    await act(async () => { await Promise.resolve() })
    expect(onClose).not.toHaveBeenCalled()
    expect(text()).toContain('Sign in to upload fonts')
    expect(uploadButton().textContent).toContain('Upload 1 file')
  })

  it('shows why an unreadable font cannot be uploaded and disables the upload', async () => {
    mocks.describeFontFile.mockRejectedValue(new Error('Font file too large (max 2 MB)'))
    await act(async () => { root.render(<MediaUploadModal onClose={() => undefined} />) })
    await chooseFiles([fontFile('Huge.otf')])
    expect(text()).toContain('Font file too large (max 2 MB)')
    expect(uploadButton().disabled).toBe(true)
  })

  it('refuses to mix fonts with images in one batch', async () => {
    await act(async () => { root.render(<MediaUploadModal onClose={() => undefined} />) })
    await chooseFiles([fontFile(), new File([new Uint8Array(4)], 'a.png', { type: 'image/png' })])
    expect(container.querySelector('.mum-inline-error')?.textContent).toContain('Upload fonts in a separate batch')
    expect(text()).toContain('MEDIA UPLOAD')
    expect(mocks.addFilesToUploadQueue).not.toHaveBeenCalled()
  })

  it('rejects fonts in the audio-only dialog', async () => {
    await act(async () => { root.render(<MediaUploadModal audioOnly onClose={() => undefined} />) })
    await chooseFiles([fontFile()])
    expect(container.querySelector('.mum-inline-error')?.textContent).toBe('Only audio files can be uploaded here.')
  })
})

describe('upload feedback', () => {
  const events = () => useNotificationStore.getState().events['media-manager']
  const renderInMediaManager = async () => {
    await act(async () => {
      root.render(<NotificationPageProvider value="media-manager"><MediaUploadModal onClose={() => undefined} /></NotificationPageProvider>)
    })
  }
  const clickUpload = async (label: RegExp) => {
    const upload = [...container.querySelectorAll('button')].find(button => label.test(button.textContent ?? ''))!
    await act(async () => { upload.click() })
    await act(async () => { await Promise.resolve() })
  }
  beforeEach(() => { useNotificationStore.setState({ events: { ...useNotificationStore.getState().events, 'media-manager': [] } }) })

  it('reports a mixed audio and visual selection directly above the footer and clears it after a valid selection', async () => {
    await renderInMediaManager()
    await chooseFiles([new File([], 'clip.wav', { type: 'audio/wav' }), new File([], 'still.png', { type: 'image/png' })])
    const error = container.querySelector('.mum-inline-error[role="alert"]')
    expect(error?.textContent).toContain('separate batches')
    expect(error?.nextElementSibling?.classList.contains('mum-footer')).toBe(true)
    expect(events()).toHaveLength(0)
    expect(mocks.addFilesToUploadQueue).not.toHaveBeenCalled()
    await chooseFiles([new File([], 'still.png', { type: 'image/png' })])
    expect(container.querySelector('.mum-inline-error')).toBeNull()
  })

  it('posts a success card naming the font after it uploads', async () => {
    await renderInMediaManager()
    await chooseFiles([fontFile()])
    await clickUpload(/Upload 1 file$/)
    expect(events()).toHaveLength(1)
    expect(events()[0]).toMatchObject({ tone: 'success', title: 'Font uploaded', unread: true })
    expect(events()[0]!.message).toContain('was added to your font library')
  })

  it('shows an inline error when the font fails to upload', async () => {
    mocks.uploadOscillatorFont.mockResolvedValue(null)
    await renderInMediaManager()
    await chooseFiles([fontFile()])
    await clickUpload(/Upload 1 file$/)
    expect(events()).toHaveLength(0)
    expect(container.querySelector('.mum-inline-error')?.textContent).toBe('The font could not be uploaded.')
  })

  it('posts a success card for uploaded media, and reports the count for a batch', async () => {
    const state = useMediaStore.getState() as unknown as { uploadQueuedMedia: ReturnType<typeof vi.fn> }
    const item = (name: string) => ({ tempId: `t-${name}`, file: new File([new Uint8Array(4)], name, { type: 'image/png' }), previewUrl: `blob:${name}`, isAudio: false, suggestedRole: 'background_image' })
    mocks.queue = [item('logo.png')]
    mocks.activeKey = 't-logo.png'
    state.uploadQueuedMedia.mockResolvedValue({ total: 1, succeeded: 1, failures: [] })
    await renderInMediaManager()
    await clickUpload(/Upload 1 file$/)
    expect(events()[0]).toMatchObject({ tone: 'success', title: 'Media uploaded', message: '"logo.png" was uploaded to your media library.' })

    act(() => root.unmount())
    root = createRoot(container)
    mocks.queue = [item('a.png'), item('b.png')]
    mocks.activeKey = 't-a.png'
    state.uploadQueuedMedia.mockResolvedValue({ total: 2, succeeded: 2, failures: [] })
    await renderInMediaManager()
    expect(container.querySelector('.mum-upload-thumb[aria-pressed="true"]')?.getAttribute('aria-label')).toBe('Edit details for a.png')
    await clickUpload(/^Apply tags & collections to all$/)
    expect(useMediaStore.getState().applyUploadDraftToAllQueued).toHaveBeenCalled()
    await clickUpload(/Upload 2 files$/)
    expect(events()[0]).toMatchObject({ title: 'Media items uploaded', message: '2 media items were uploaded to your media library.' })
  })

  it('posts nothing when the dialog is not inside a page with a Notifications drawer', async () => {
    await act(async () => { root.render(<MediaUploadModal onClose={() => undefined} />) })
    await chooseFiles([fontFile()])
    await clickUpload(/Upload 1 file$/)
    expect(events()).toHaveLength(0)
  })
})

describe('type settings show only fields that apply to the file', () => {
  const queued = (name: string, type: string) => ({
    tempId: `t-${name}`, file: new File([new Uint8Array(4)], name, { type }), previewUrl: `blob:${name}`, isAudio: type.startsWith('audio/'),
    suggestedRole: name.endsWith('.svg') ? 'svg' : name.match(/\.(mp4|mov|webm)$/) ? 'background_video' : 'background_image',
  })
  const show = async (name: string, type: string) => {
    mocks.queue = [queued(name, type)]
    mocks.activeKey = `t-${name}`
    await act(async () => { root.render(<MediaUploadModal onClose={() => undefined} />) })
    const settings = container.querySelector('.mum-upload-settings')!
    const result = {
      chip: container.querySelector('.mum-upload-type')!.textContent,
      section: settings.getAttribute('aria-label'),
      fields: [...settings.querySelectorAll('.mum-upload-metadata .mum-field-label')].map(node => (node.textContent ?? '').trim()),
      facts: Object.keys(facts()),
      text: settings.textContent ?? '',
    }
    act(() => root.unmount())
    root = createRoot(container)
    return result
  }

  it('gives a still image energy and alpha, and reports its size beside the preview', async () => {
    expect(await show('logo.png', 'image/png')).toMatchObject({ chip: 'Image', section: 'IMAGE SETTINGS', fields: ['ENERGY', 'HAS ALPHA'], facts: ['FORMAT', 'FILE SIZE', 'RESOLUTION', 'ALPHA CHANNEL'] })
  })

  it('does not offer alpha for a JPEG', async () => {
    expect((await show('photo.jpg', 'image/jpeg')).fields).toEqual(['ENERGY'])
  })

  it('adds loopable for a GIF', async () => {
    expect(await show('spin.gif', 'image/gif')).toMatchObject({ chip: 'GIF', fields: ['ENERGY', 'LOOPABLE', 'HAS ALPHA'] })
  })

  it('gives a video the timing and music fields, with alpha only for formats that can carry it', async () => {
    expect(await show('clip.mp4', 'video/mp4')).toMatchObject({ section: 'VIDEO SETTINGS', fields: ['BPM', 'KEY', 'FPS', 'ENERGY', 'LOOPABLE'], facts: ['FORMAT', 'FILE SIZE', 'RESOLUTION', 'DURATION'] })
    expect((await show('clip.webm', 'video/webm')).fields).toContain('HAS ALPHA')
  })

  it('gives audio the track fields, a locked role and the same shared fields as everything else', async () => {
    mocks.queue = [queued('song.wav', 'audio/wav')]
    mocks.activeKey = 't-song.wav'
    await act(async () => { root.render(<MediaUploadModal onClose={() => undefined} />) })
    const role = container.querySelector<HTMLButtonElement>('#mum-role')!
    expect(role.disabled).toBe(true)
    expect(role.textContent).toContain('Audio Track')
    for (const id of ['mum-title', 'mum-description', 'mum-tags-input', 'mum-track-artist', 'mum-track-genre', 'mum-track-bpm']) expect(container.querySelector(`#${id}`)).not.toBeNull()
    expect(container.querySelector('#mum-track-key')).not.toBeNull()
    expect(container.querySelector('.mum-upload-settings')!.getAttribute('aria-label')).toBe('TRACK SETTINGS')
    expect(Object.keys(facts())).toEqual(['FORMAT', 'FILE SIZE', 'DURATION', 'SAMPLE RATE', 'CHANNELS'])
  })

  it('has no extra settings for an SVG', async () => {
    const svg = await show('glyph.svg', 'image/svg+xml')
    expect(svg.fields).toEqual([])
    expect(svg.text).toContain('SVG files need no extra settings.')
  })
})


describe('looking around during an upload', () => {
  it('shows another file without moving the store selection', async () => {
    const state = useMediaStore.getState() as unknown as { uploadQueuedMedia: ReturnType<typeof vi.fn>; setActiveUploadDraftKey: ReturnType<typeof vi.fn> }
    const item = (name: string) => ({ tempId: `t-${name}`, file: new File([new Uint8Array(4)], name, { type: 'image/png' }), previewUrl: `blob:${name}`, isAudio: false, suggestedRole: 'logo' })
    mocks.queue = [item('a.png'), item('b.png')]
    mocks.activeKey = 't-a.png'
    let finish!: (result: unknown) => void
    state.uploadQueuedMedia.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    await act(async () => root.render(<MediaUploadModal preserveQueuedFiles onClose={() => {}} />))
    await act(async () => uploadButton().click())
    state.setActiveUploadDraftKey.mockClear()

    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label^="Edit details for b.png"]')!.click())

    expect(container.querySelector('.mum-upload-filename')!.textContent).toBe('b.png')
    expect(state.setActiveUploadDraftKey).not.toHaveBeenCalled()
    await act(async () => finish({ total: 2, succeeded: 2, failures: [] }))
  })
})

describe('verified visual upload completion', () => {
  it('returns only completed image records from this upload operation', async () => {
    const state = useMediaStore.getState() as unknown as { items: import('../../stores/mediaStore').UploadedMedia[]; uploadQueuedMedia: ReturnType<typeof vi.fn> }
    const file = new File([new Uint8Array(4)], 'logo.png', { type: 'image/png' })
    mocks.queue = [{ tempId: 'logo-temp', operationId: 'own-upload', file, previewUrl: 'blob:logo', isAudio: false, suggestedRole: 'logo' }]
    mocks.activeKey = 'logo-temp'
    const own = { id: 'own', dbId: 'own', type: 'image', uploadOperationId: 'own-upload' } as import('../../stores/mediaStore').UploadedMedia
    const unrelated = { ...own, id: 'other', dbId: 'other', uploadOperationId: 'external-upload' }
    state.uploadQueuedMedia.mockImplementationOnce(async () => { state.items = [own, unrelated]; return { total: 1, succeeded: 1, failures: [] } })
    const onVisualUploaded = vi.fn()
    await act(async () => root.render(<MediaUploadModal preserveQueuedFiles onClose={() => {}} onVisualUploaded={onVisualUploaded} />))
    const upload = [...container.querySelectorAll<HTMLButtonElement>('button')].find(button => /Upload 1 file$/.test(button.textContent ?? ''))!
    await act(async () => upload.click())
    expect(onVisualUploaded).toHaveBeenCalledWith([own])
    state.items = []
  })
})
