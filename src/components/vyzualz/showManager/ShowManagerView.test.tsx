// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import type { ShowManagerShowRecord } from './ShowManagerDomain'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fixture = vi.hoisted(() => ({
  audioLibrary: {
    savedTracks: [{
      id: 'audio-audio-db-1',
      dbId: 'audio-db-1',
      title: 'Selected Audio Track',
      fileName: 'selected-audio-track.wav',
      storagePath: 'user/audio/selected-audio-track.wav',
      durationSec: 240,
      sampleRate: 48000,
      channels: 2,
      fileSizeByte: 1234,
      mimeType: 'audio/wav',
      transcriptionAssets: null,
      artist: 'DVYDRM',
      genre: null,
      bpm: 128,
      musicalKey: null,
      createdAt: '2026-08-11T00:00:00.000Z',
    }],
    loading: false,
    loadError: null as string | null,
    loadSavedTracks: vi.fn(async () => undefined),
    getSignedUrl: vi.fn(async (storagePath: string) => `signed:${storagePath}`),
  },
  loadSavedTrackIntoEngine: vi.fn(async () => ({ input: {}, reusedRuntimeTrack: false })),
  media: {
    collections: [{ id: 'collection-1', name: 'Festival' }],
    loadCollections: vi.fn(async () => undefined),
    items: [{
      id: 'media-video-1',
      name: 'aurora-loop.mp4',
      title: 'Aurora Loop',
      type: 'video',
      url: 'blob:aurora-loop',
      thumbnailUrl: null,
      meta: 'MP4 · 0:08',
      favorite: false,
      mediaRole: 'background_video',
      tags: [],
      collectionIds: [],
      metadata: { duration: 8 },
      mimeType: 'video/mp4',
    }],
  },
  audio: {
    analyserMaster: null,
    currentTrackId: 'audio-track-1',
    currentAudioTrackId: 'audio-db-1',
    currentAnalysisStatus: 'complete',
    currentAnalysisError: null as string | null,
    currentTrack: {
      id: 'audio-track-1',
      displayName: 'Selected Audio Track',
      artist: 'DVYDRM',
    },
    currentTime: 42,
    duration: 240,
    isPlaying: false,
    getCurrentTime: (): number => 42,
    currentEffectiveBpm: 128,
    currentEffectiveBeatGrid: [
      { timeSec: 0, beatIndex: 0, isDownbeat: true },
      { timeSec: 0.46875, beatIndex: 1, isDownbeat: false },
    ],
    currentAnalysis: {
      analysisVersion: 'analysis-v3',
      createdAt: '2026-08-11T00:00:00.000Z',
      durationMs: 240000,
      beatGridOffsetSec: 0.02,
      sections: [{
        id: 'section-1',
        label: 'Intro',
        type: 'intro',
        startSec: 0,
        endSec: 64,
        intensity: 0.35,
        confidence: 0.9,
        source: 'automatic',
      }],
    },
  },
  state: {
    reactPresets: [{
      id: 'pix-grid-test',
      name: 'Test PixGrid',
      description: 'Test preset',
      engine: 'pixGrid',
      palette: {
        primary: '#4ac7db',
        secondary: '#61d6aa',
        accent: '#ffffff',
        background: '#000000',
        highlight: '#b84fc9',
        text: '#ffffff',
      },
      params: { intensity: 1, motion: 0.5, glow: 0.5, bassReactivity: 0.5 },
      scenes: [],
      sectionMappings: [],
    }],
    activeReactPresetId: 'pix-grid-test',
    selectReactPreset: vi.fn(),
    selectReactEngine: vi.fn(),
    pixGridDecks: [],
    renamePixGridDeck: vi.fn(),
    updatePixGridDeck: vi.fn(),
    deletePixGridDeck: vi.fn(),
    createPixGridDeckPreset: vi.fn(),
    reactIntensity: 1,
    reactMotion: 0.5,
    reactGlow: 0.5,
    reactBassReactivity: 0.5,
    pixGridActionCuesByTrackId: {},
    manualTrackSectionsByTrackId: {},
    suppressedAutoSectionsByTrackId: {},
    showManagerShows: [{
      schemaVersion: 2,
      id: 'laser-show-1',
      name: 'Test PixGrid',
      linkedAudioTrackId: 'audio-db-1',
      tags: [],
      groupId: null,
      engineIds: ['pixGrid'],
      trackMap: {
        schemaVersion: 1,
        linkedAudioTrackId: 'audio-db-1',
        baseAnalysisVersion: 'analysis-v3',
        baseTimelineRevision: 'test-section-1',
        durationSec: 240,
        sections: [{
          id: 'section-1',
          label: 'Intro',
          type: 'intro',
          startSec: 0,
          endSec: 64,
          intensity: 0.35,
          source: 'auto',
          engineId: 'pixGrid',
        }],
        edited: false,
      },
    }] as ShowManagerShowRecord[],
    showManagerEditingShowId: 'laser-show-1' as string | null,
    loadShowManagerShowsFromCloud: vi.fn(async () => true),
    createShowManagerShow: vi.fn(async () => 'show-manager-created' as string | null),
    duplicateShowManagerShow: vi.fn(async () => 'show-manager-copy' as string | null),
    deleteShowManagerShow: vi.fn(async () => true),
    selectShowManagerShow: vi.fn(),
    ensureShowManagerAuthoringMirrors: vi.fn(),
    replaceShowManagerSectionEngine: vi.fn(() => true),
    resetShowManagerSession: vi.fn(),
    reconcileShowManagerTrackMapFromAnalysis: vi.fn(),
    updateShowManagerTrackMapSection: vi.fn(),
    updateShowManagerTrackMapBoundary: vi.fn(),
    canvasShowManagerShows: [],
    canvasShowManagerActiveShowId: null as string | null,
    canvasShowManagerEditingShowId: null as string | null,
    canvasShowManagerEditingSectionId: null as string | null,
    canvasShowManagerEditingElementId: null as string | null,
    canvasShowManagerUndoStack: [] as unknown[],
    canvasShowManagerRedoStack: [] as unknown[],
    canvasShowManagerHistoryTransaction: null as unknown,
    canvasMediaItems: [],
    canvasMediaTimingById: {} as Record<string, unknown>,
    createCanvasShowManagerShow: vi.fn(() => 'canvas-show-1' as string | null),
    selectCanvasShowManagerShow: vi.fn(),
    selectCanvasShowManagerSection: vi.fn(),
    selectCanvasShowManagerMediaElement: vi.fn(),
    renameCanvasShowManagerShow: vi.fn(() => true),
    updateCanvasShowManagerSectionDuration: vi.fn(),
    addCanvasShowManagerMediaElement: vi.fn(),
    updateCanvasShowManagerMediaElement: vi.fn(),
    removeCanvasShowManagerMediaElement: vi.fn(() => true),
    deleteCanvasShowManagerShow: vi.fn(() => true),
    undoCanvasShowManagerEdit: vi.fn(),
    redoCanvasShowManagerEdit: vi.fn(),
    beginCanvasShowManagerHistoryTransaction: vi.fn(),
    commitCanvasShowManagerHistoryTransaction: vi.fn(),
    cancelCanvasShowManagerHistoryTransaction: vi.fn(),
    saveCanvasShowManagerShow: vi.fn(async () => true),
    pixGridState: {
      matrixWidth: 160,
      matrixHeight: 90,
      selectedSceneId: 'scene-1',
      scenes: [{ id: 'scene-1', name: 'Intro', layerIds: ['layer-1'] }],
      layers: [{ id: 'layer-1', name: 'Neon Grid', visible: true }],
      groups: [],
    },
  },
}))

vi.mock('../../../context/AudioEngineContext', () => ({
  useSharedAudio: () => fixture.audio,
}))

vi.mock('../../../stores/reactStore', () => {
  const useReactStore = (selector: (state: typeof fixture.state) => unknown) => selector(fixture.state)
  Object.assign(useReactStore, {
    getState: () => fixture.state,
    setState: (update: Partial<typeof fixture.state> | ((state: typeof fixture.state) => Partial<typeof fixture.state>)) => {
      const patch = typeof update === 'function' ? update(fixture.state) : update
      Object.assign(fixture.state, patch)
    },
  })
  return { useReactStore }
})

vi.mock('../../../stores/mediaStore', () => ({
  useMediaStore: (selector: (state: typeof fixture.media) => unknown) => selector(fixture.media),
}))

vi.mock('../../../stores/audioStore', () => {
  const useAudioStore = (selector: (state: typeof fixture.audioLibrary) => unknown) => selector(fixture.audioLibrary)
  Object.assign(useAudioStore, { getState: () => fixture.audioLibrary })
  return { useAudioStore }
})

vi.mock('../../../audio/savedTrackLoader', () => ({
  SavedTrackLoadCancelledError: class SavedTrackLoadCancelledError extends Error {},
  loadSavedTrackIntoEngine: fixture.loadSavedTrackIntoEngine,
}))

vi.mock('../../../stores/lyricsStore', () => ({
  useLyricsStore: (selector: (state: { editorDirty: boolean; isSaving: boolean }) => unknown) => selector({
    editorDirty: false,
    isSaving: false,
  }),
}))

vi.mock('../../../features/lyrics/components/LyricRuntimePreviewIndicator', () => ({ LyricRuntimePreviewIndicator: () => null }))
vi.mock('../react/ReactView', () => ({
  ReactView: () => <div data-testid="react-workspace" />,
}))

vi.mock('../MediaUploadModal', () => ({
  MediaUploadModal: ({ onClose, onAudioUploaded }: { onClose: () => void; onAudioUploaded?: (tracks: typeof fixture.audioLibrary.savedTracks) => void }) => (
    <div role="dialog" aria-label="Mock audio upload">
      <button type="button" onClick={() => {
        onAudioUploaded?.(fixture.audioLibrary.savedTracks)
        onClose()
      }}>Complete Audio Upload</button>
      <button type="button" onClick={onClose}>Fail Audio Upload</button>
      <button type="button" onClick={onClose}>Cancel Audio Upload</button>
    </div>
  ),
}))

vi.mock('../media/MediaLibraryBrowser', () => ({
  MediaLibraryBrowser: ({ onSelect }: { onSelect?: (mediaId: string) => void }) => (
    <div data-testid="mock-media-library-browser">
      <input type="search" aria-label="Search media" />
      <button
        type="button"
        draggable
        onClick={() => onSelect?.('media-video-1')}
        onDragStart={event => event.dataTransfer.setData('vz/mediaId', 'media-video-1')}
      >Aurora Loop</button>
    </div>
  ),
}))

vi.mock('../react/pixGrid/PixGridSurface', () => ({
  PixGridSurface: ({
    trackIdentity,
    durationSec,
    audioTimeSec,
    trackSections,
    trackAnalysis,
  }: {
    trackIdentity?: string | null
    durationSec?: number
    audioTimeSec?: number
    trackSections?: readonly unknown[]
    trackAnalysis?: unknown
  }) => (
    <div
      data-testid="pix-grid-surface"
      data-track-identity={trackIdentity ?? ''}
      data-duration-sec={durationSec}
      data-audio-time-sec={audioTimeSec}
      data-track-section-count={trackSections?.length ?? 0}
      data-has-track-analysis={trackAnalysis ? 'true' : 'false'}
    >
      PixGrid preview
    </div>
  ),
}))

vi.mock('../react/pixGrid/PixGridDesignPanel', () => ({
  PixGridDesignPanel: ({ groupedSections }: { groupedSections?: boolean }) => (
    <div data-testid="pix-grid-design-panel" data-grouped={groupedSections ? 'true' : 'false'}>
      PixGrid design controls
    </div>
  ),
}))

vi.mock('../react/pixGrid/PixGridDeckCompilerRuntime', () => ({
  usePixGridDeckCompilerStore: (selector: (state: { statuses: {}; transitionStatuses: {} }) => unknown) => selector({
    statuses: {},
    transitionStatuses: {},
  }),
  getPixGridPreparedFrameSet: () => null,
}))

vi.mock('../react/pixGrid/PixGridDeckMediaService', () => ({
  ingestPixGridDeckSourceFiles: vi.fn(),
}))

vi.mock('../react/ReactCanvasEngineShell', () => ({
  CanvasEngineSurface: ({ previewSelectedElementId, showRuntimeStatus }: { previewSelectedElementId?: string | null; showRuntimeStatus?: boolean }) => (
    <canvas
      data-testid="canvas-runtime-preview-surface"
      data-selected-element-id={previewSelectedElementId ?? ''}
      data-runtime-status={showRuntimeStatus === false ? 'hidden' : 'visible'}
    />
  ),
}))

vi.mock('../react/ReactPresetThumbnail', () => ({
  ReactPresetThumbnail: () => <div data-testid="preset-thumbnail" />,
}))

vi.mock('../shared/VyzualzAudioDock', () => ({
  VyzualzAudioDock: ({
    expandable,
    unifiedTimeline,
    waveformAppearance,
  }: {
    expandable?: boolean
    unifiedTimeline?: boolean
    waveformAppearance?: string
  }) => (
    <div
      data-testid="show-manager-audio-dock"
      data-expandable={expandable ? 'true' : 'false'}
      data-unified-timeline={unifiedTimeline ? 'true' : 'false'}
      data-waveform-appearance={waveformAppearance}
      data-track-id={fixture.audio.currentTrackId ?? ''}
    >
      <span>{fixture.audio.currentTrack?.displayName}</span>
      <span>{fixture.audio.currentTrack?.artist}</span>
    </div>
  ),
}))

vi.mock('../shared/VyzualzHeaderActions', () => ({
  VyzualzHeaderActions: () => (
    <>
      <span className="vz-header-cpu" aria-label="App CPU usage" />
    </>
  ),
}))

import type { CanvasShowManagerShow } from './CanvasShowManagerDomain'
import { ApplicationWorkspaceFrame } from '../layout/ApplicationWorkspaceFrame'
import { VyzualzView } from '../VyzualzView'
import { ShowManagerView } from './ShowManagerView'

let container: HTMLDivElement | null = null
let root: ReturnType<typeof createRoot> | null = null

function setSharedShowToCanvasAuthoredSections(showId: string) {
  const shared = fixture.state.showManagerShows.find(show => show.id === showId)
  const canvasShows = fixture.state.canvasShowManagerShows as CanvasShowManagerShow[]
  const canvas = canvasShows.find(show => show.id === showId)
  if (!shared || !canvas) return
  let cursor = 0
  const sections = canvas.sections.map(section => {
    const startSec = typeof section.startSec === 'number' ? section.startSec : cursor
    const endSec = typeof section.endSec === 'number' ? section.endSec : startSec + section.durationSec
    cursor = endSec
    return {
      id: section.id,
      label: section.label,
      type: section.type,
      startSec,
      endSec,
      intensity: 0.5,
      source: 'user-created' as const,
      engineId: 'canvas' as const,
    }
  })
  shared.engineIds = ['canvas']
  shared.trackMap = {
    schemaVersion: 1,
    linkedAudioTrackId: shared.linkedAudioTrackId!,
    baseAnalysisVersion: 'analysis-v3',
    baseTimelineRevision: `canvas-authored-${showId}`,
    durationSec: Math.max(cursor, 1),
    sections,
    edited: false,
  }
}

afterEach(() => {
  fixture.state.selectReactPreset.mockClear()
  fixture.state.selectReactEngine.mockClear()
  fixture.state.createCanvasShowManagerShow.mockClear()
  fixture.state.selectCanvasShowManagerShow.mockClear()
  fixture.state.saveCanvasShowManagerShow.mockClear()
  fixture.state.addCanvasShowManagerMediaElement.mockReset()
  fixture.state.updateCanvasShowManagerMediaElement.mockReset()
  fixture.state.removeCanvasShowManagerMediaElement.mockReset()
  fixture.state.showManagerShows = [{
    schemaVersion: 2,
    id: 'laser-show-1',
    name: 'Test PixGrid',
    linkedAudioTrackId: 'audio-db-1',
    tags: [],
    groupId: null,
    engineIds: ['pixGrid'],
    trackMap: {
      schemaVersion: 1,
      linkedAudioTrackId: 'audio-db-1',
      baseAnalysisVersion: 'analysis-v3',
      baseTimelineRevision: 'test-section-1',
      durationSec: 240,
      sections: [{ id: 'section-1', label: 'Intro', type: 'intro', startSec: 0, endSec: 64, intensity: 0.35, source: 'auto', engineId: 'pixGrid' }],
      edited: false,
    },
  }] as typeof fixture.state.showManagerShows
  fixture.state.showManagerEditingShowId = 'laser-show-1'
  fixture.state.resetShowManagerSession.mockClear()
  fixture.state.loadShowManagerShowsFromCloud.mockClear()
  fixture.state.createShowManagerShow.mockClear()
  fixture.state.duplicateShowManagerShow.mockClear()
  fixture.state.deleteShowManagerShow.mockClear()
  fixture.state.selectShowManagerShow.mockClear()
  fixture.state.ensureShowManagerAuthoringMirrors.mockClear()
  fixture.state.replaceShowManagerSectionEngine.mockClear()
  fixture.state.reconcileShowManagerTrackMapFromAnalysis.mockClear()
  fixture.state.updateShowManagerTrackMapSection.mockClear()
  fixture.state.updateShowManagerTrackMapBoundary.mockClear()
  fixture.loadSavedTrackIntoEngine.mockReset()
  fixture.loadSavedTrackIntoEngine.mockResolvedValue({ input: {}, reusedRuntimeTrack: false })
  fixture.audioLibrary.loadSavedTracks.mockClear()
  fixture.audioLibrary.getSignedUrl.mockClear()
  fixture.media.loadCollections.mockClear()
  fixture.state.canvasShowManagerShows = []
  fixture.state.canvasShowManagerEditingShowId = null
  fixture.state.canvasShowManagerEditingSectionId = null
  fixture.state.canvasShowManagerEditingElementId = null
  fixture.audio.isPlaying = false
  fixture.audio.currentTrackId = 'audio-track-1'
  fixture.audio.currentAudioTrackId = 'audio-db-1'
  fixture.audio.currentTime = 42
  fixture.audio.currentAnalysisStatus = 'complete'
  fixture.audio.currentAnalysisError = null
  if (root) act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
})

describe('ShowManagerView production shell', () => {
  it('enters a true empty workspace even when persisted Shows and stale editing selections exist', async () => {
    fixture.state.showManagerEditingShowId = 'laser-show-1'
    fixture.state.canvasShowManagerEditingShowId = 'stale-canvas-show'
    fixture.state.resetShowManagerSession.mockImplementationOnce(() => {
      fixture.state.showManagerEditingShowId = null
      fixture.state.canvasShowManagerEditingShowId = null
      fixture.state.canvasShowManagerEditingSectionId = null
      fixture.state.canvasShowManagerEditingElementId = null
    })

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    expect(fixture.state.resetShowManagerSession).toHaveBeenCalled()
    expect(container.querySelector('[data-testid="show-manager-empty-library"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="show-manager-empty-visualizer"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="show-manager-empty-track-map"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="show-manager-empty-inspector"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="pix-grid-surface"]')).toBeNull()
    expect(container.querySelector('[data-testid="canvas-runtime-preview-surface"]')).toBeNull()
  })

  it('navigates through the real sidebar and creates an audio-bound Show through the production New Show action', async () => {
    fixture.state.showManagerEditingShowId = null
    fixture.state.createShowManagerShow.mockResolvedValueOnce('show-manager-created')

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<VyzualzView activeView="vyzualz" onNavigate={vi.fn()} initialAppView="react" />)
      await Promise.resolve()
      await Promise.resolve()
    })
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="Show Manager"]')?.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.querySelector('[data-testid="show-manager-empty-visualizer"]')).not.toBeNull()

    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="New Show"]')?.click()
      await Promise.resolve()
    })
    const dialog = container.querySelector<HTMLElement>('.sm-new-show-dialog')!
    const nameInput = dialog.querySelector<HTMLInputElement>('#show-manager-new-show-name')!
    const audioTrigger = dialog.querySelector<HTMLButtonElement>('#show-manager-new-show-audio')!
    const tagsInput = dialog.querySelector<HTMLInputElement>('#show-manager-new-show-tags')!
    const groupTrigger = dialog.querySelector<HTMLButtonElement>('#show-manager-new-show-group')!

    await act(async () => {
      const inputSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      inputSetter?.call(nameInput, '  Festival   Main  ')
      nameInput.dispatchEvent(new Event('input', { bubbles: true }))
      inputSetter?.call(tagsInput, 'Peak')
      tagsInput.dispatchEvent(new Event('input', { bubbles: true }))
      tagsInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await Promise.resolve()
    })

    await act(async () => {
      audioTrigger.click()
      await Promise.resolve()
    })
    const audioMenu = document.body.querySelector('.drm-dropdown__menu[role="listbox"]')
    const audioOption = [...(audioMenu?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
      .find(option => option.textContent?.includes('Selected Audio Track'))
    await act(async () => {
      audioOption?.click()
      await Promise.resolve()
    })

    await act(async () => {
      groupTrigger.click()
      await Promise.resolve()
    })
    const groupMenu = document.body.querySelector('.drm-dropdown__menu[role="listbox"]')
    const groupOption = [...(groupMenu?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
      .find(option => option.textContent?.includes('Festival'))
    await act(async () => {
      groupOption?.click()
      await Promise.resolve()
    })

    const createButton = dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(createButton.disabled).toBe(false)
    await act(async () => {
      createButton.click()
      await Promise.resolve()
    })

    expect(fixture.state.createShowManagerShow).toHaveBeenCalledWith({
      name: 'Festival Main',
      linkedAudioTrackId: 'audio-db-1',
      tags: ['Peak'],
      groupId: 'collection-1',
      initialEngineId: null,
    })
  })
  it('uses the shared dropdown in the left rail and enables the production Show Manager engines', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const engineTrigger = container.querySelector<HTMLButtonElement>('button[aria-label="Show Manager engine"]')
    expect(engineTrigger?.textContent).toContain('PixGrid')
    expect(engineTrigger?.closest('.sm-library')).not.toBeNull()
    expect(engineTrigger?.closest('.sm-topbar')).toBeNull()
    expect(container.querySelectorAll('select')).toHaveLength(0)

    await act(async () => {
      engineTrigger?.click()
      await Promise.resolve()
    })

    const engineMenu = document.body.querySelector('.drm-dropdown__menu[role="listbox"]')
    const options = [...(engineMenu?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
    expect(options).toHaveLength(5)
    expect(options.find(option => option.textContent?.includes('PixGrid'))?.getAttribute('aria-disabled')).toBeNull()
    expect(options.find(option => option.textContent?.includes('CANVAS'))?.getAttribute('aria-disabled')).toBeNull()
    expect(options.filter(option => !option.textContent?.includes('PixGrid')
      && !option.textContent?.includes('CANVAS'))
      .every(option => option.getAttribute('aria-disabled') === 'true')).toBe(true)
    expect(container.querySelector('[data-testid="pix-grid-surface"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="pix-grid-design-panel"]')?.getAttribute('data-grouped')).toBe('true')
    expect(container.querySelector('[aria-label="Show Manager track map preview"]')).not.toBeNull()
  })

  it('gives PixGrid the shared file actions and the section-strip styling', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const fileActions = container.querySelector<HTMLElement>('[aria-label="Show file actions"]')
    expect(fileActions?.querySelectorAll('button')).toHaveLength(3)
    expect(fileActions?.textContent?.trim()).toBe('')

    const trackMap = container.querySelector<HTMLElement>('[aria-label="Show Manager track map preview"]')
    const sectionRegion = trackMap?.querySelector<HTMLElement>('.sm-timeline-row--sections .rv-section-region')
    expect(sectionRegion).not.toBeNull()
    expect(sectionRegion?.style.getPropertyValue('--section-color')).toBe('#61d6aa')
    const trackMapButton = trackMap?.querySelector<HTMLButtonElement>('.sm-timeline-tabs .rv-lower-workspace-tabs .dv-underline-tab')
    expect(trackMapButton?.textContent?.trim()).toBe('Track Map')
    expect(trackMapButton?.classList.contains('is-active')).toBe(true)

    const trackMapRows = [...(trackMap?.querySelectorAll<HTMLElement>('.sm-timeline-grid > .sm-timeline-row') ?? [])]
    expect(trackMapRows.map(row => row.querySelector(':scope > strong')?.textContent)).toEqual([
      'Beats',
      'Section',
      'Time',
    ])
    expect(trackMapRows[0]?.querySelector('canvas.sm-track-map-beat-canvas')).not.toBeNull()
    expect(trackMapRows[trackMapRows.length - 1]?.classList.contains('sm-timeline-row--time')).toBe(true)

    await act(async () => {
      fileActions?.querySelector<HTMLButtonElement>('button[aria-label="Open Show"]')?.click()
      await Promise.resolve()
    })
    const browser = container.querySelector<HTMLElement>('.sm-show-browser[role="dialog"]')
    expect(browser?.textContent).toContain('Test PixGrid')
    expect(browser?.textContent).toContain('Selected Audio Track')
    expect(browser?.querySelector<HTMLButtonElement>('.sm-show-browser-footer .is-primary')?.disabled).toBe(true)
    await act(async () => {
      browser?.querySelector<HTMLButtonElement>('button[aria-label="Select Show Test PixGrid"]')?.click()
      await Promise.resolve()
    })
    await act(async () => {
      browser?.querySelector<HTMLButtonElement>('.sm-show-browser-footer .is-primary')?.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(fixture.state.selectReactEngine).toHaveBeenCalledWith('pixGrid')
    expect(fixture.state.selectShowManagerShow).toHaveBeenCalledWith('laser-show-1')

    expect(fileActions?.querySelector<HTMLButtonElement>('button[aria-label="Save + Make Active"]')?.disabled).toBe(true)

    await act(async () => {
      fileActions?.querySelector<HTMLButtonElement>('button[aria-label="New Show"]')?.click()
      await Promise.resolve()
    })
    expect(container.querySelector('[role="dialog"] h2')?.textContent).toBe('New Show')
    expect(container.querySelector('[role="dialog"]')?.textContent).not.toContain('Every Show requires a unique name')
  })

  it('uses one audio-bound New Show dialog for Canvas with required audio and optional metadata', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    const engineTrigger = container.querySelector<HTMLButtonElement>('button[aria-label="Show Manager engine"]')
    await act(async () => {
      engineTrigger?.click()
      await Promise.resolve()
    })
    const engineMenu = document.body.querySelector('.drm-dropdown__menu[role="listbox"]')
    const canvasOption = [...(engineMenu?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
      .find(option => option.textContent?.includes('CANVAS'))
    await act(async () => {
      canvasOption?.click()
      await Promise.resolve()
    })

    const newShowButton = container.querySelector<HTMLButtonElement>('button[aria-label="New Show"]')
    await act(async () => {
      newShowButton?.click()
      await Promise.resolve()
    })
    const dialog = container.querySelector<HTMLElement>('.sm-new-show-dialog[role="dialog"]')
    expect(dialog?.textContent).toContain('New Show')
    expect(dialog?.querySelector('input#show-manager-new-show-name')).not.toBeNull()
    expect(dialog?.querySelector('button#show-manager-new-show-audio')).not.toBeNull()
    expect(dialog?.querySelector('input#show-manager-new-show-tags')).not.toBeNull()
    expect(dialog?.querySelector('button#show-manager-new-show-group')).not.toBeNull()
    expect(dialog?.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true)
    expect(fixture.audioLibrary.loadSavedTracks).toHaveBeenCalled()
    expect(fixture.media.loadCollections).toHaveBeenCalled()
  })


  it('links a newly ingested canonical audio record before committing the Show', async () => {
    fixture.state.showManagerEditingShowId = null
    fixture.state.createShowManagerShow.mockResolvedValueOnce('show-manager-upload-created')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="New Show"]')?.click()
      await Promise.resolve()
    })
    const dialog = container.querySelector<HTMLElement>('.sm-new-show-dialog')!
    const nameInput = dialog.querySelector<HTMLInputElement>('#show-manager-new-show-name')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(nameInput, 'Uploaded Audio Show')
      nameInput.dispatchEvent(new Event('input', { bubbles: true }))
      await Promise.resolve()
    })
    await act(async () => {
      [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Upload New Audio')?.click()
      await Promise.resolve()
    })
    const uploadDialog = container.querySelector<HTMLElement>('[aria-label="Mock audio upload"]')!
    await act(async () => {
      [...uploadDialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Complete Audio Upload')?.click()
      await Promise.resolve()
    })

    const createButton = dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(createButton.disabled).toBe(false)
    await act(async () => {
      createButton.click()
      await Promise.resolve()
    })

    expect(fixture.state.createShowManagerShow).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Uploaded Audio Show',
      linkedAudioTrackId: 'audio-db-1',
    }))
  })

  it('does not commit a Show when the canonical audio-upload boundary fails or is cancelled', async () => {
    fixture.state.showManagerEditingShowId = null
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="New Show"]')?.click()
      await Promise.resolve()
    })
    const dialog = container.querySelector<HTMLElement>('.sm-new-show-dialog')!
    const nameInput = dialog.querySelector<HTMLInputElement>('#show-manager-new-show-name')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(nameInput, 'Upload Failure Show')
      nameInput.dispatchEvent(new Event('input', { bubbles: true }))
      await Promise.resolve()
    })
    await act(async () => {
      [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Upload New Audio')?.click()
      await Promise.resolve()
    })
    const uploadDialog = container.querySelector<HTMLElement>('[aria-label="Mock audio upload"]')!
    await act(async () => {
      [...uploadDialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Fail Audio Upload')?.click()
      await Promise.resolve()
    })

    expect(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true)
    expect(fixture.state.createShowManagerShow).not.toHaveBeenCalled()

    await act(async () => {
      [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Upload New Audio')?.click()
      await Promise.resolve()
    })
    const cancelledUploadDialog = container.querySelector<HTMLElement>('[aria-label="Mock audio upload"]')!
    await act(async () => {
      [...cancelledUploadDialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Cancel Audio Upload')?.click()
      await Promise.resolve()
    })

    expect(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true)
    expect(fixture.state.createShowManagerShow).not.toHaveBeenCalled()
  })


  it('opens Shows from an icon-only header action and directory-style browser', async () => {
    fixture.state.canvasShowManagerShows = [{
      schemaVersion: 3,
      id: 'canvas-show-library',
      name: 'Festival Visuals',
      sections: [{
        id: 'canvas-show-library:section:intro:1',
        type: 'intro',
        label: 'Intro',
        durationSec: 8,
      }],
      mediaElements: [],
    }] as typeof fixture.state.canvasShowManagerShows
    fixture.state.canvasShowManagerEditingShowId = 'canvas-show-library'
    fixture.state.showManagerShows = [{ schemaVersion: 2, trackMap: null, id: 'canvas-show-library', name: 'Festival Visuals', linkedAudioTrackId: 'audio-db-1', tags: ['Peak', 'Main'], groupId: 'collection-1', engineIds: ['canvas'] }] as typeof fixture.state.showManagerShows
    fixture.state.showManagerEditingShowId = 'canvas-show-library'

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    const engineTrigger = container.querySelector<HTMLButtonElement>('button[aria-label="Show Manager engine"]')
    await act(async () => {
      engineTrigger?.click()
      await Promise.resolve()
    })
    const canvasOption = [...document.body.querySelectorAll<HTMLElement>('.drm-dropdown__menu [role="option"]')]
      .find(option => option.textContent?.includes('CANVAS'))
    await act(async () => {
      canvasOption?.click()
      await Promise.resolve()
    })

    const fileActions = container.querySelector('[aria-label="Show file actions"]')
    expect(fileActions?.querySelectorAll('button')).toHaveLength(3)
    expect(fileActions?.textContent?.trim()).toBe('')

    await act(async () => {
      fileActions?.querySelector<HTMLButtonElement>('button[aria-label="Open Show"]')?.click()
      await Promise.resolve()
    })

    const browser = container.querySelector<HTMLElement>('.sm-show-browser[role="dialog"]')
    expect(browser?.textContent).toContain('All Shows')
    expect(browser?.textContent).toContain('Festival Visuals')
    expect(browser?.textContent).toContain('Selected Audio Track')
    expect(browser?.textContent).toContain('Peak, Main')
    expect(browser?.textContent).toContain('Festival')
    expect(browser?.querySelector('input[type="search"]')).not.toBeNull()
    expect(browser?.querySelector('[role="listbox"]')).not.toBeNull()
    expect(browser?.querySelector<HTMLButtonElement>('.sm-show-browser-footer .is-primary')?.disabled).toBe(true)

    await act(async () => {
      browser?.querySelector<HTMLButtonElement>('button[aria-label="Select Show Festival Visuals"]')?.click()
      await Promise.resolve()
    })
    await act(async () => {
      browser?.querySelector<HTMLButtonElement>('.sm-show-browser-footer .is-primary')?.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(fixture.loadSavedTrackIntoEngine).toHaveBeenCalledWith(
      fixture.audio,
      expect.objectContaining({ dbId: 'audio-db-1', storagePath: 'user/audio/selected-audio-track.wav' }),
      { getSignedUrl: fixture.audioLibrary.getSignedUrl },
      expect.objectContaining({
        shouldCommit: expect.any(Function),
        sourceMutationAuthority: 'showManagerLinkedTrack',
      }),
    )
    expect(fixture.state.selectReactEngine).toHaveBeenCalledWith('canvas')
    expect(fixture.state.selectShowManagerShow).toHaveBeenCalledWith('canvas-show-library')
    expect(fixture.state.selectCanvasShowManagerShow).toHaveBeenCalledWith('canvas-show-library')
    expect(container.querySelector('.sm-show-browser')).toBeNull()
  })

  it('blocks a Show open when its recorded linked-audio source is unavailable and leaves the Show session untouched', async () => {
    fixture.state.showManagerShows = [{
      schemaVersion: 2, trackMap: null,
      id: 'missing-audio-show',
      name: 'Missing Audio Show',
      linkedAudioTrackId: 'audio-db-1',
      tags: [],
      groupId: null,
      engineIds: ['pixGrid'],
    }] as typeof fixture.state.showManagerShows
    fixture.state.showManagerEditingShowId = null
    fixture.loadSavedTrackIntoEngine.mockRejectedValueOnce(new Error('Unable to create a signed playback URL for this track.'))

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="Open Show"]')?.click()
      await Promise.resolve()
    })
    const browser = container.querySelector<HTMLElement>('.sm-show-browser[role="dialog"]')!
    await act(async () => {
      browser.querySelector<HTMLButtonElement>('button[aria-label="Select Show Missing Audio Show"]')?.click()
      await Promise.resolve()
    })
    await act(async () => {
      browser.querySelector<HTMLButtonElement>('.sm-show-browser-footer .is-primary')?.click()
      await Promise.resolve()
      await Promise.resolve()
    })

    const alert = browser.querySelector<HTMLElement>('[role="alert"]')
    expect(alert?.textContent).toContain('user/audio/selected-audio-track.wav')
    expect(alert?.textContent).toContain('cannot be loaded')
    expect(fixture.state.selectShowManagerShow).not.toHaveBeenCalled()
    expect(fixture.state.selectReactEngine).not.toHaveBeenCalled()
    expect(container.querySelector('.sm-show-browser')).not.toBeNull()
  })

  it('keeps missing and legacy linked-audio Shows visible but refuses to bind arbitrary current audio', async () => {
    fixture.state.showManagerShows = [
      {
        schemaVersion: 2, trackMap: null,
        id: 'missing-library-show',
        name: 'Missing Library Record',
        linkedAudioTrackId: 'audio-db-gone',
        tags: [],
        groupId: null,
        engineIds: ['pixGrid'],
      },
      {
        schemaVersion: 2, trackMap: null,
        id: 'legacy-show',
        name: 'Legacy Unlinked',
        linkedAudioTrackId: null,
        tags: [],
        groupId: null,
        engineIds: ['pixGrid'],
      },
    ] as typeof fixture.state.showManagerShows
    fixture.state.showManagerEditingShowId = null

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="Open Show"]')?.click()
      await Promise.resolve()
    })
    const browser = container.querySelector<HTMLElement>('.sm-show-browser[role="dialog"]')!
    expect(browser.textContent).toContain('Missing Library Record')
    expect(browser.textContent).toContain('Legacy Unlinked')
    expect(browser.textContent).toContain('Unavailable · audio-db-gone')
    expect(browser.textContent).toContain('Legacy · audio link missing')

    await act(async () => {
      browser.querySelector<HTMLButtonElement>('button[aria-label="Select Show Missing Library Record"]')?.click()
      await Promise.resolve()
    })
    await act(async () => {
      browser.querySelector<HTMLButtonElement>('.sm-show-browser-footer .is-primary')?.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(browser.querySelector('[role="alert"]')?.textContent).toContain('audio-db-gone')
    expect(fixture.loadSavedTrackIntoEngine).not.toHaveBeenCalled()

    await act(async () => {
      browser.querySelector<HTMLButtonElement>('button[aria-label="Select Show Legacy Unlinked"]')?.click()
      await Promise.resolve()
    })
    await act(async () => {
      browser.querySelector<HTMLButtonElement>('.sm-show-browser-footer .is-primary')?.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(browser.querySelector('[role="alert"]')?.textContent).toContain('legacy Show with no linked audio track')
    expect(fixture.state.selectShowManagerShow).not.toHaveBeenCalled()
  })

  it('opens Copy in the reused New Show dialog with locked audio and only editable Show metadata', async () => {
    fixture.state.showManagerShows = [{
      schemaVersion: 2, trackMap: null,
      id: 'copy-source-show',
      name: 'Copy Source',
      linkedAudioTrackId: 'audio-db-1',
      tags: ['Peak'],
      groupId: 'collection-1',
      engineIds: ['pixGrid'],
    }] as typeof fixture.state.showManagerShows

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="Open Show"]')?.click()
      await Promise.resolve()
    })
    const browser = container.querySelector<HTMLElement>('.sm-show-browser[role="dialog"]')!
    await act(async () => {
      browser.querySelector<HTMLButtonElement>('button[aria-label="Copy Show Copy Source"]')?.click()
      await Promise.resolve()
    })

    expect(fixture.loadSavedTrackIntoEngine).not.toHaveBeenCalled()
    const dialog = container.querySelector<HTMLElement>('.sm-new-show-dialog[role="dialog"]')!
    expect(dialog.textContent).toContain('Copy Show')
    const nameInput = dialog.querySelector<HTMLInputElement>('#show-manager-new-show-name')!
    const audioTrigger = dialog.querySelector<HTMLButtonElement>('#show-manager-new-show-audio')!
    const tagsInput = dialog.querySelector<HTMLInputElement>('#show-manager-new-show-tags')!
    const groupTrigger = dialog.querySelector<HTMLButtonElement>('#show-manager-new-show-group')!
    expect(nameInput.value).toBe('Copy Source')
    expect(audioTrigger.textContent).toContain('Selected Audio Track')
    expect(audioTrigger.disabled).toBe(true)
    expect(dialog.textContent).toContain('Audio Track is locked to the source Show.')
    expect([...dialog.querySelectorAll('button')].some(button => button.textContent === 'Upload New Audio')).toBe(false)
    expect(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true)

    await act(async () => {
      const inputSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      inputSetter?.call(nameInput, 'Copy Source Alt')
      nameInput.dispatchEvent(new Event('input', { bubbles: true }))
      inputSetter?.call(tagsInput, 'Afterhours')
      tagsInput.dispatchEvent(new Event('input', { bubbles: true }))
      tagsInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await Promise.resolve()
    })
    expect(groupTrigger.disabled).toBe(false)
    await act(async () => {
      dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(fixture.state.duplicateShowManagerShow).toHaveBeenCalledWith('copy-source-show', {
      name: 'Copy Source Alt',
      tags: ['Peak', 'Afterhours'],
      groupId: 'collection-1',
    })
  })

  it('requires delete confirmation and the Copy/Delete row actions do not trigger Open', async () => {
    fixture.state.showManagerShows = [{
      schemaVersion: 2, trackMap: null,
      id: 'delete-show',
      name: 'Delete Candidate',
      linkedAudioTrackId: 'audio-db-1',
      tags: [],
      groupId: null,
      engineIds: ['pixGrid'],
    }] as typeof fixture.state.showManagerShows
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    await act(async () => {
      container?.querySelector<HTMLButtonElement>('button[aria-label="Open Show"]')?.click()
      await Promise.resolve()
    })
    const browser = container.querySelector<HTMLElement>('.sm-show-browser[role="dialog"]')!
    const deleteButton = browser.querySelector<HTMLButtonElement>('button[aria-label="Delete Show Delete Candidate"]')!
    expect(deleteButton.closest('.sm-show-browser-row-actions')).not.toBeNull()

    await act(async () => {
      deleteButton.click()
      await Promise.resolve()
    })
    const confirmDialog = container.querySelector<HTMLElement>('.dv-confirm-dialog[role="alertdialog"]')!
    expect(confirmDialog.textContent).toContain('Delete Candidate')
    expect(fixture.state.deleteShowManagerShow).not.toHaveBeenCalled()
    expect(fixture.loadSavedTrackIntoEngine).not.toHaveBeenCalled()

    const cancelButton = [...confirmDialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Cancel')!
    await act(async () => {
      cancelButton.click()
      await Promise.resolve()
    })
    expect(container.querySelector('.dv-confirm-dialog[role="alertdialog"]')).toBeNull()
    expect(fixture.state.deleteShowManagerShow).not.toHaveBeenCalled()

    await act(async () => {
      deleteButton.click()
      await Promise.resolve()
    })
    const reopenedDialog = container.querySelector<HTMLElement>('.dv-confirm-dialog[role="alertdialog"]')!
    const confirmDeleteButton = [...reopenedDialog.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === 'Delete')!
    await act(async () => {
      confirmDeleteButton.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(fixture.state.deleteShowManagerShow).toHaveBeenCalledWith('delete-show')
    expect(fixture.loadSavedTrackIntoEngine).not.toHaveBeenCalled()
    expect(fixture.state.selectShowManagerShow).not.toHaveBeenCalled()
  })

  it('mirrors the Canvas stage and Track Map layout without Canvas-only playhead controls', async () => {
    const sections = [
      ['intro', 'Intro'], ['verse', 'Verse'], ['build', 'Build'], ['preDrop', 'Pre-Drop'],
      ['drop', 'Drop'], ['breakdown', 'Breakdown'], ['outro', 'Outro'],
    ].map(([type, label], index) => ({
      id: `canvas-show-track-map:section:${type}:${index + 1}`,
      type,
      label,
      durationSec: 8,
    }))
    fixture.state.canvasShowManagerShows = [{
      schemaVersion: 3,
      id: 'canvas-show-track-map',
      name: 'Track Map Show',
      sections,
      mediaElements: [],
    }] as typeof fixture.state.canvasShowManagerShows
    fixture.state.canvasShowManagerEditingShowId = 'canvas-show-track-map'
    fixture.state.showManagerShows = [{ schemaVersion: 2, trackMap: null, id: 'canvas-show-track-map', name: 'Track Map Show', linkedAudioTrackId: 'audio-db-1', tags: [], groupId: null, engineIds: ['canvas'] }] as typeof fixture.state.showManagerShows
    fixture.state.showManagerEditingShowId = 'canvas-show-track-map'
    fixture.state.canvasShowManagerEditingSectionId = sections[0]!.id
    setSharedShowToCanvasAuthoredSections('canvas-show-track-map')

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    const engineTrigger = container.querySelector<HTMLButtonElement>('button[aria-label="Show Manager engine"]')
    await act(async () => {
      engineTrigger?.click()
      await Promise.resolve()
    })
    const canvasOption = [...document.body.querySelectorAll<HTMLElement>('.drm-dropdown__menu [role="option"]')]
      .find(option => option.textContent?.includes('CANVAS'))
    await act(async () => {
      canvasOption?.click()
      await Promise.resolve()
    })

    const timeline = container.querySelector<HTMLElement>('[aria-label="Show Manager Canvas media timeline"]')
    const sectionRegions = timeline?.querySelectorAll<HTMLElement>('.sm-timeline-row--sections .rv-section-region')
    expect(sectionRegions).toHaveLength(7)
    expect(sectionRegions?.[0]?.style.getPropertyValue('--section-color')).toBe('#61d6aa')
    expect(sectionRegions?.[4]?.style.getPropertyValue('--section-color')).toBe('#c0314a')
    expect(container.querySelector('.sm-canvas-section-grid--compact')).toBeNull()
    expect(timeline?.querySelector('.sm-canvas-section-map')?.parentElement).toBe(timeline)
    expect(timeline?.querySelector('input[aria-label="Canvas Show playhead"]')).toBeNull()
    expect(timeline?.querySelector('.sm-canvas-playhead-control')).toBeNull()

    expect(container.querySelector('.sm-canvas-stage > .sm-laser-stage-heading')).toBeNull()
    expect(container.querySelector('.sm-stage-status')).toBeNull()
    expect(container.querySelector('[aria-label="Show Manager stage scale"]')).toBeNull()
    expect(container.querySelector('[data-testid="canvas-runtime-preview-surface"]')?.getAttribute('data-runtime-status')).toBe('hidden')

    const library = container.querySelector<HTMLElement>('.sm-library')
    const topLevelGroups = [...(library?.querySelectorAll<HTMLElement>('.sm-library-section') ?? [])]
      .filter(section => section.parentElement === library)
    expect(topLevelGroups).toHaveLength(1)
    expect(topLevelGroups[0]?.querySelector('.sm-library-section-toggle strong')?.textContent).toBe('Components')
    expect(topLevelGroups[0]?.querySelector('[data-testid="canvas-show-manager-media-library"]')).not.toBeNull()
    expect(topLevelGroups[0]?.textContent).not.toContain('Canvas Shows')
  })

  it('uses the shared media drag contract to place a real element on an explicit Canvas layer target', async () => {
    const show = {
      schemaVersion: 3 as const,
      id: 'canvas-show-authoring',
      name: 'Authoring Show',
      sections: [
        ['intro', 'Intro'], ['verse', 'Verse'], ['build', 'Build'], ['preDrop', 'Pre-Drop'],
        ['drop', 'Drop'], ['breakdown', 'Breakdown'], ['outro', 'Outro'],
      ].map(([type, label], index) => ({
        id: `canvas-show-authoring:section:${type}:${index + 1}`,
        type,
        label,
        durationSec: 8,
      })),
      mediaElements: [] as Array<{
        id: string
        mediaId: string
        layer: number
        showStartSec: number
        showEndSec: number
        sourceInSec: number | null
        sourceOutSec: number | null
        display: { scale: number; x: number; y: number; brightness: number; opacity: number; rotation: number }
        transitions: {
          in: { type: 'hardCut' | 'fade' | 'slide' | 'zoom'; durationSec: number; direction: 'left' | 'right' | 'up' | 'down' }
          out: { type: 'hardCut' | 'fade' | 'slide' | 'zoom'; durationSec: number; direction: 'left' | 'right' | 'up' | 'down' }
        }
        fx: { blur: number; contrast: number; saturation: number; hue: number; glow: number }
      }>,
    }
    fixture.state.canvasShowManagerShows = [show] as typeof fixture.state.canvasShowManagerShows
    fixture.state.canvasShowManagerEditingShowId = show.id
    fixture.state.showManagerShows = [{ schemaVersion: 2, trackMap: null, id: show.id, name: show.name, linkedAudioTrackId: 'audio-db-1', tags: [], groupId: null, engineIds: ['canvas'] }] as typeof fixture.state.showManagerShows
    fixture.state.showManagerEditingShowId = show.id
    fixture.state.canvasShowManagerEditingSectionId = show.sections[0]!.id
    setSharedShowToCanvasAuthoredSections(show.id)
    fixture.state.addCanvasShowManagerMediaElement.mockImplementation((input: { mediaId: string; layer: number }) => {
      if (show.mediaElements.some(element => element.layer === input.layer)) {
        return { ok: false, code: 'overlap', message: `Layer ${input.layer + 1} already contains media in that Show cue range.` }
      }
      const element = {
        id: 'canvas-element-dropped',
        mediaId: input.mediaId,
        layer: input.layer,
        showStartSec: 0,
        showEndSec: 8,
        sourceInSec: 0,
        sourceOutSec: 8,
        display: { scale: 1, x: 0, y: 0, brightness: 1, opacity: 1, rotation: 0 },
        transitions: {
          in: { type: 'hardCut' as const, durationSec: 0.5, direction: 'left' as const },
          out: { type: 'hardCut' as const, durationSec: 0.5, direction: 'left' as const },
        },
        fx: { blur: 0, contrast: 1, saturation: 1, hue: 0, glow: 0 },
      }
      show.mediaElements.push(element)
      fixture.state.canvasShowManagerEditingElementId = element.id
      return { ok: true, show, element }
    })
    fixture.state.updateCanvasShowManagerMediaElement.mockImplementation((_showId: string, elementId: string, patch: Partial<(typeof show.mediaElements)[number]>) => {
      const element = show.mediaElements.find(candidate => candidate.id === elementId)!
      Object.assign(element, patch, {
        display: patch.display ? { ...element.display, ...patch.display } : element.display,
        transitions: patch.transitions ? {
          in: { ...element.transitions.in, ...patch.transitions.in },
          out: { ...element.transitions.out, ...patch.transitions.out },
        } : element.transitions,
        fx: patch.fx ? { ...element.fx, ...patch.fx } : element.fx,
      })
      return { ok: true, show, element }
    })

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const engineTrigger = container.querySelector<HTMLButtonElement>('button[aria-label="Show Manager engine"]')
    await act(async () => {
      engineTrigger?.click()
      await Promise.resolve()
    })
    const canvasOption = [...(document.body.querySelectorAll<HTMLElement>('.drm-dropdown__menu [role="option"]'))]
      .find(option => option.textContent?.includes('CANVAS'))
    await act(async () => {
      canvasOption?.click()
      await Promise.resolve()
    })

    const transfer = {
      types: [] as string[],
      values: new Map<string, string>(),
      effectAllowed: 'all',
      dropEffect: 'none',
      setData(type: string, value: string) { this.values.set(type, value); if (!this.types.includes(type)) this.types.push(type) },
      getData(type: string) { return this.values.get(type) ?? '' },
    }
    const dragStart = new Event('dragstart', { bubbles: true })
    Object.defineProperty(dragStart, 'dataTransfer', { value: transfer })
    container.querySelector<HTMLButtonElement>('[data-testid="mock-media-library-browser"] button')?.dispatchEvent(dragStart)

    const surface = container.querySelector<HTMLElement>('[data-testid="canvas-show-manager-authoring-surface"]')!
    const dragEnter = new Event('dragenter', { bubbles: true })
    Object.defineProperty(dragEnter, 'dataTransfer', { value: transfer })
    await act(async () => { surface.dispatchEvent(dragEnter) })

    const layerThree = container.querySelector<HTMLElement>('[data-testid="canvas-layer-drop-target-3"]')!
    expect(container.querySelectorAll('[data-testid^="canvas-layer-drop-target-"]')).toHaveLength(4)
    expect(container.querySelector('[aria-label="Search media"]')).not.toBeNull()
    const drop = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(drop, 'dataTransfer', { value: transfer })
    await act(async () => { layerThree.dispatchEvent(drop) })

    expect(fixture.state.addCanvasShowManagerMediaElement).toHaveBeenCalledWith({
      showId: show.id,
      sectionId: show.sections[0]!.id,
      mediaId: 'media-video-1',
      layer: 2,
      timedVideo: true,
      sourceDurationSec: 8,
    })
    expect(show.mediaElements[0]).toMatchObject({ layer: 2, showStartSec: 0, showEndSec: 8, sourceInSec: 0, sourceOutSec: 8 })

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })
    expect(container.querySelector('[data-testid="canvas-video-source-trim"]')).not.toBeNull()
    expect(container.querySelectorAll('.sm-canvas-media-clip')).toHaveLength(1)
    const elementInspector = container.querySelector<HTMLElement>('[data-testid="canvas-show-manager-element-inspector"]')!
    expect(elementInspector.querySelectorAll('[data-testid^="canvas-inspector-group-"]')).toHaveLength(3)
    expect([...elementInspector.querySelectorAll<HTMLElement>('.drc-header > span:first-child')].map(node => node.textContent))
      .toEqual(['Display', 'Transitions', 'FX'])
    expect(elementInspector.textContent).not.toContain('Media Element')
    expect(elementInspector.textContent).not.toContain('Fit Mode')

    const scale = elementInspector.querySelector<HTMLInputElement>('[data-testid="canvas-inspector-group-display"] input[type="range"]')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(scale, '1.5')
      scale.dispatchEvent(new Event('input', { bubbles: true }))
      scale.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(fixture.state.updateCanvasShowManagerMediaElement).toHaveBeenCalledWith(
      show.id,
      'canvas-element-dropped',
      { display: { scale: 1.5 } },
      8,
    )
    await act(async () => {
      container!.querySelector<HTMLElement>('.sm-canvas-authored-elements')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(fixture.state.selectCanvasShowManagerMediaElement).toHaveBeenCalledWith(null)

    const secondDrop = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(secondDrop, 'dataTransfer', { value: transfer })
    await act(async () => {
      container!.querySelector<HTMLElement>('[data-testid="canvas-layer-drop-target-3"]')?.dispatchEvent(secondDrop)
    })
    expect(show.mediaElements).toHaveLength(1)
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('already contains media')

    const startHandle = container.querySelector<HTMLButtonElement>('.sm-canvas-clip-handle.is-start')!
    await act(async () => {
      startHandle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    expect(fixture.state.updateCanvasShowManagerMediaElement).toHaveBeenCalledWith(
      show.id,
      'canvas-element-dropped',
      { showStartSec: 0.1 },
      8,
    )
  })

  it('mounts the shared Audio Dock and feeds the selected track into Show Manager rendering', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const workspace = container.querySelector<HTMLElement>('[aria-label="Show Manager workspace"]')
    const dock = container.querySelector<HTMLElement>('[data-testid="show-manager-audio-dock"]')
    const surface = container.querySelector<HTMLElement>('[data-testid="pix-grid-surface"]')

    expect(workspace?.classList.contains('rv-shell')).toBe(true)
    expect(dock?.parentElement).toBe(workspace)
    expect(dock?.getAttribute('data-expandable')).toBe('true')
    expect(dock?.getAttribute('data-unified-timeline')).toBe('true')
    expect(dock?.getAttribute('data-waveform-appearance')).toBe('deck')
    expect(dock?.getAttribute('data-track-id')).toBe('audio-track-1')
    expect(dock?.textContent).toContain('Selected Audio Track')
    expect(dock?.textContent).toContain('DVYDRM')

    expect(surface?.getAttribute('data-track-identity')).toBe('audio-track-1')
    expect(surface?.getAttribute('data-duration-sec')).toBe('240')
    expect(surface?.getAttribute('data-audio-time-sec')).toBe('42')
    expect(surface?.getAttribute('data-track-section-count')).toBe('1')
    expect(surface?.getAttribute('data-has-track-analysis')).toBe('true')
    expect(fixture.state.reconcileShowManagerTrackMapFromAnalysis).toHaveBeenCalledWith(expect.objectContaining({
      showId: 'laser-show-1',
      linkedAudioTrackId: 'audio-db-1',
      analysisVersion: 'analysis-v3',
      durationSec: 240,
      canonicalSections: [expect.objectContaining({ id: 'section-1', startSec: 0, endSec: 64, source: 'auto' })],
    }))
  })


  it('withholds unrelated global audio from Show Manager runtime while the linked track is being restored', async () => {
    fixture.audio.currentTrackId = 'runtime-unrelated'
    fixture.audio.currentAudioTrackId = 'audio-db-unrelated'
    fixture.audio.currentTime = 91
    fixture.audio.isPlaying = true

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
      await Promise.resolve()
    })

    const surface = container.querySelector<HTMLElement>('[data-testid="pix-grid-surface"]')
    expect(surface?.getAttribute('data-track-identity')).toBe('')
    expect(surface?.getAttribute('data-audio-time-sec')).toBe('0')
    expect(surface?.getAttribute('data-has-track-analysis')).toBe('false')
    expect(fixture.state.reconcileShowManagerTrackMapFromAnalysis).not.toHaveBeenCalled()
    expect(fixture.loadSavedTrackIntoEngine).toHaveBeenCalledWith(
      fixture.audio,
      expect.objectContaining({ dbId: 'audio-db-1' }),
      { getSignedUrl: fixture.audioLibrary.getSignedUrl },
      expect.objectContaining({ sourceMutationAuthority: 'showManagerLinkedTrack' }),
    )
  })

  it('shows linked-track analysis failure without fabricating Track Map sections', async () => {
    fixture.state.showManagerShows = [{
      ...fixture.state.showManagerShows[0]!,
      trackMap: null,
    }] as typeof fixture.state.showManagerShows
    fixture.audio.currentAnalysisStatus = 'failed'
    fixture.audio.currentAnalysisError = 'Music Intelligence failed for this track.'

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const trackMap = container.querySelector<HTMLElement>('[aria-label="Show Manager track map preview"]')
    expect(trackMap?.querySelectorAll('.rv-section-region')).toHaveLength(0)
    expect(trackMap?.textContent).toContain('Linked-track analysis is unavailable. Music Intelligence failed for this track.')
    expect(fixture.state.reconcileShowManagerTrackMapFromAnalysis).not.toHaveBeenCalled()
  })

  it('keeps stage tools and telemetry in the top bar without navigation actions', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    expect(container.querySelector('.sm-stage-header')).toBeNull()
    expect(container.querySelector('[aria-label="Show Manager stage tools"]')?.closest('.sm-topbar')).not.toBeNull()
    expect(container.querySelector('.sm-topbar > .vz-header-cpu')).not.toBeNull()
    expect(container.querySelector('.sm-topbar .vz-header-notifications')).toBeNull()
    expect(container.querySelector('.sm-topbar > .vz-header-avatar')).toBeNull()
  })

  it('moves the preset chooser into the inspector and expands or collapses library groups independently', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const presetTrigger = container.querySelector<HTMLButtonElement>('button[aria-label="Show Manager PixGrid scene"]')
    expect(presetTrigger?.textContent).toContain('Test PixGrid')
    expect(presetTrigger?.closest('.sm-inspector')).not.toBeNull()
    expect(presetTrigger?.closest('.sm-topbar')).toBeNull()

    const componentsToggle = [...container.querySelectorAll<HTMLButtonElement>('.sm-library-section-toggle')]
      .find(button => button.textContent?.includes('Components'))
    expect(componentsToggle?.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('.sm-library-row.is-active')).not.toBeNull()

    await act(async () => {
      componentsToggle?.click()
      await Promise.resolve()
    })

    expect(componentsToggle?.getAttribute('aria-expanded')).toBe('false')
    expect(container.querySelector('.sm-library-row.is-active')).toBeNull()

    await act(async () => {
      componentsToggle?.click()
      await Promise.resolve()
    })

    expect(componentsToggle?.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('.sm-library-row.is-active')).not.toBeNull()
  })

  it('places Create Deck in the PixGrid Preset inspector and enters Builder mode without replacing the shared shell', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const createButtons = [...container.querySelectorAll<HTMLButtonElement>('button')]
      .filter(button => button.textContent?.trim() === 'Create Deck')
    expect(createButtons).toHaveLength(1)
    expect(createButtons[0]?.closest('.sm-inspector')).not.toBeNull()
    expect(createButtons[0]?.closest('.sm-library')).toBeNull()
    expect(container.querySelector('[aria-label="Previous Deck image"]')).toBeNull()
    expect(container.querySelector('[aria-label="Next Deck image"]')).toBeNull()

    await act(async () => {
      createButtons[0]?.click()
      await Promise.resolve()
    })

    expect(container.querySelector('.vz-page-heading')).toBeNull()
    expect(container.querySelector('[aria-label="Show Manager Deck images"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="Show Manager Deck Builder inspector"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="pix-grid-surface"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="show-manager-audio-dock"]')?.textContent).toContain('Selected Audio Track')
    expect(container.querySelector('input[type="file"][accept="image/png,image/jpeg,image/svg+xml,image/webp"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="Previous Deck image"]')).toBeNull()
    expect(container.querySelector('[aria-label="Next Deck image"]')).toBeNull()

    const backButton = [...container.querySelectorAll<HTMLButtonElement>('button')]
      .find(button => button.textContent?.trim() === 'Back to Show Manager')
    await act(async () => {
      backButton?.click()
      await new Promise(resolve => window.setTimeout(resolve, 0))
    })
    const restoredCreateButton = [...container.querySelectorAll<HTMLButtonElement>('button')]
      .find(button => button.textContent?.trim() === 'Create Deck')
    expect(document.activeElement).toBe(restoredCreateButton)
  })

  it('preserves the standalone header fallback and one dock beneath the mounted workspace', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<ShowManagerView />)
      await Promise.resolve()
    })

    const shell = container.querySelector<HTMLElement>('.sm-root')
    expect(shell?.querySelectorAll(':scope > .sm-topbar')).toHaveLength(1)
    expect(shell?.querySelectorAll(':scope > .sm-workspace')).toHaveLength(1)
    expect(shell?.querySelectorAll(':scope > [data-testid="show-manager-audio-dock"]')).toHaveLength(1)
    expect(shell?.querySelectorAll('.sm-center > .sm-stage-frame')).toHaveLength(1)
    expect(shell?.querySelectorAll('.sm-center > .sm-timeline')).toHaveLength(1)
    expect(shell?.getAttribute('data-workspace-mode')).toBe('default')
  })

  it('portals the live Show Manager header into floating chrome without relocating the stage or dock', async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(
        <ApplicationWorkspaceFrame
          appView="showManager"
          onAppViewChange={() => undefined}
        >
          <ShowManagerView />
        </ApplicationWorkspaceFrame>,
      )
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(container.querySelectorAll('[data-app-header-slot="controls"] > .sm-topbar')).toHaveLength(1)
    expect(container.querySelectorAll('.sm-root > .sm-topbar')).toHaveLength(0)
    expect(container.querySelector('[aria-label="Show Manager stage tools"]')?.closest('.fw-app-header')).not.toBeNull()
    expect(container.querySelectorAll('.sm-root > .sm-workspace')).toHaveLength(1)
    expect(container.querySelectorAll('.sm-root > [data-testid="show-manager-audio-dock"]')).toHaveLength(1)
    expect(container.querySelector('.sm-center > .sm-stage-frame')).not.toBeNull()
    expect(container.querySelector('.sm-center > .sm-timeline')).not.toBeNull()
  })

})
