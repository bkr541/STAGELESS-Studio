import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCanvasShowManagerShow } from '../components/vyzualz/showManager/CanvasShowManagerDomain'
import { createShowManagerShow } from '../components/vyzualz/showManager/ShowManagerDomain'
import type { ReactTrackSection } from '../components/vyzualz/react/ReactTypes'
import { adaptMIAnalysis } from '../features/trackIntelligence/trackMapAdapter'
import type { TrackIntelligenceAnalysis } from '../features/musicIntelligence/types'
import { mergeReactStoreState, reactPersistStorage, reactStorePartialize, useReactStore } from './reactStore'
import { useReactPersistenceStatusStore } from './reactPersistenceStatusStore'

const canonicalSections: ReactTrackSection[] = [
  { id: 'analysis-intro', label: 'Intro', type: 'intro', startSec: 0, endSec: 12, intensity: 0.4, source: 'auto' },
  { id: 'analysis-build', label: 'Build', type: 'build', startSec: 12, endSec: 24, intensity: 0.75, source: 'auto' },
  { id: 'analysis-drop', label: 'Drop', type: 'drop', startSec: 24, endSec: 48, intensity: 1, source: 'auto' },
]

function reconcile(showId: string) {
  useReactStore.getState().reconcileShowManagerTrackMapFromAnalysis({
    showId,
    linkedAudioTrackId: 'audio-db-shared',
    analysisVersion: 'analysis-v3',
    durationSec: 48,
    canonicalSections,
  })
}

describe('Show Manager linked-track Track Map integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(reactPersistStorage, 'setItem').mockResolvedValue()
    useReactPersistenceStatusStore.getState().reset()
    useReactStore.setState({
      showManagerShows: [],
      showManagerEditingShowId: null,
      canvasShowManagerShows: [],
      canvasShowManagerActiveShowId: null,
      canvasShowManagerEditingShowId: null,
      canvasShowManagerEditingSectionId: null,
      canvasShowManagerEditingElementId: null,
      canvasShowManagerUndoStack: [],
      canvasShowManagerRedoStack: [],
      canvasShowManagerHistoryTransaction: null,
    })
  })

  it('waits for canonical analysis instead of persisting generated section placeholders', async () => {
    const showId = await useReactStore.getState().createShowManagerShow({
      name: 'Analysis Pending',
      linkedAudioTrackId: 'audio-db-shared',
      initialEngineId: 'canvas',
    })
    expect(showId).toBeTruthy()

    let state = useReactStore.getState()
    expect(state.showManagerShows.find(show => show.id === showId)?.trackMap).toBeNull()
    expect(state.canvasShowManagerShows.find(show => show.id === showId)?.sections).toEqual([])

    reconcile(showId!)
    state = useReactStore.getState()
    expect(state.showManagerShows.find(show => show.id === showId)?.trackMap?.sections.map(section => section.endSec)).toEqual([12, 24, 48])
    expect(state.canvasShowManagerShows.find(show => show.id === showId)?.sections.map(section => section.durationSec)).toEqual([12, 12, 24])
  })


  it('feeds real Music Intelligence section output through the production adapter into the Show-owned Track Map', async () => {
    const showId = await useReactStore.getState().createShowManagerShow({
      name: 'Adapter Integration',
      linkedAudioTrackId: 'audio-db-shared',
      initialEngineId: 'canvas',
    })
    expect(showId).toBeTruthy()

    const analysis = {
      analysisVersion: 'analysis-adapter-v1',
      durationMs: 48_000,
      sections: [
        { id: 'mi-intro', label: 'Intro', type: 'intro', startSec: 0, endSec: 15, intensity: 0.35, confidence: 0.9 },
        { id: 'mi-drop', label: 'Drop', type: 'drop', startSec: 15, endSec: 48, intensity: 1, confidence: 0.96 },
      ],
    } as TrackIntelligenceAnalysis
    const adapted = adaptMIAnalysis(analysis)
    useReactStore.getState().reconcileShowManagerTrackMapFromAnalysis({
      showId: showId!,
      linkedAudioTrackId: 'audio-db-shared',
      analysisVersion: analysis.analysisVersion,
      durationSec: analysis.durationMs / 1000,
      canonicalSections: adapted,
    })

    const state = useReactStore.getState()
    const map = state.showManagerShows.find(show => show.id === showId)!.trackMap!
    expect(map.baseAnalysisVersion).toBe('analysis-adapter-v1')
    expect(map.sections.map(section => [section.id, section.startSec, section.endSec, section.source])).toEqual([
      ['mi-intro', 0, 15, 'auto'],
      ['mi-drop', 15, 48, 'auto'],
    ])
    expect(state.canvasShowManagerShows.find(show => show.id === showId)?.sections.map(section => [section.id, section.startSec, section.endSec])).toEqual([
      ['mi-intro', 0, 15],
      ['mi-drop', 15, 48],
    ])
  })

  it('keeps two Shows on the same track independent, preserves Copy authoring, and never mutates canonical analysis', async () => {
    const canonicalBefore = JSON.stringify(canonicalSections)
    const showA = await useReactStore.getState().createShowManagerShow({
      name: 'Show A',
      linkedAudioTrackId: 'audio-db-shared',
      initialEngineId: 'pixGrid',
    })
    const showB = await useReactStore.getState().createShowManagerShow({
      name: 'Show B',
      linkedAudioTrackId: 'audio-db-shared',
      initialEngineId: 'canvas',
    })
    expect(showA).toBeTruthy()
    expect(showB).toBeTruthy()

    reconcile(showA!)
    reconcile(showB!)
    useReactStore.getState().updateShowManagerTrackMapBoundary(showA!, 'analysis-build', 'start', 14, 'analysis-intro', 14)

    let state = useReactStore.getState()
    const mapA = state.showManagerShows.find(show => show.id === showA)!.trackMap!
    const mapB = state.showManagerShows.find(show => show.id === showB)!.trackMap!
    expect(mapA.sections[0]!.endSec).toBe(14)
    expect(mapA.sections[1]!.startSec).toBe(14)
    expect(mapA.edited).toBe(true)
    expect(mapB.sections[0]!.endSec).toBe(12)
    expect(mapB.edited).toBe(false)
    expect(state.canvasShowManagerShows.find(show => show.id === showB)?.sections.map(section => section.durationSec)).toEqual([12, 12, 24])
    expect(JSON.stringify(canonicalSections)).toBe(canonicalBefore)

    useReactStore.getState().reconcileShowManagerTrackMapFromAnalysis({
      showId: showA!,
      linkedAudioTrackId: 'audio-db-shared',
      analysisVersion: 'analysis-v4',
      durationSec: 48,
      canonicalSections: canonicalSections.map(section => section.id === 'analysis-intro'
        ? { ...section, endSec: 10 }
        : section.id === 'analysis-build'
          ? { ...section, startSec: 10 }
          : section),
    })
    state = useReactStore.getState()
    expect(state.showManagerShows.find(show => show.id === showA)?.trackMap?.sections[0]!.endSec).toBe(14)
    expect(state.showManagerShows.find(show => show.id === showA)?.trackMap?.baseAnalysisVersion).toBe('analysis-v3')

    const copyId = await useReactStore.getState().duplicateShowManagerShow(showA!, { name: 'Show A Copy' })
    expect(copyId).toBeTruthy()
    state = useReactStore.getState()
    expect(state.showManagerShows.find(show => show.id === copyId)?.trackMap?.sections.map(section => [section.startSec, section.endSec]))
      .toEqual(mapA.sections.map(section => [section.startSec, section.endSec]))

    useReactStore.getState().updateShowManagerTrackMapSection(copyId!, 'analysis-build', { label: 'Copy Build' })
    state = useReactStore.getState()
    expect(state.showManagerShows.find(show => show.id === copyId)?.trackMap?.sections[1]!.label).toBe('Copy Build')
    expect(state.showManagerShows.find(show => show.id === showA)?.trackMap?.sections[1]!.label).toBe('Build')

    const persisted = reactStorePartialize(state) as Record<string, unknown>
    const reloaded = mergeReactStoreState(persisted, state)
    expect(reloaded.showManagerShows.find(show => show.id === showA)?.trackMap?.sections[0]!.endSec).toBe(14)
    expect(reloaded.showManagerShows.find(show => show.id === showB)?.trackMap?.sections[0]!.endSec).toBe(12)
  })

  it('does not overwrite ambiguous legacy-authored timing when canonical analysis arrives', () => {
    const shared = createShowManagerShow({
      name: 'Legacy Authored',
      linkedAudioTrackId: 'audio-db-shared',
      initialEngineId: 'canvas',
    })!
    const canvas = createCanvasShowManagerShow(shared.name, shared.id)
    const authored = { ...canvas, sections: canvas.sections.map((section, index) => index === 0 ? { ...section, durationSec: 1.5 } : section) }
    useReactStore.setState({ showManagerShows: [shared], canvasShowManagerShows: [authored] })

    reconcile(shared.id)
    const map = useReactStore.getState().showManagerShows[0]!.trackMap!
    expect(map.edited).toBe(true)
    expect(map.sections[0]!.endSec).toBe(1.5)
    expect(map.sections[1]!.startSec).toBe(1.5)
  })

  it('clears the current section before changing its authoring engine and leaves neighboring sections intact', () => {
    const sharedShow = createShowManagerShow({
      name: 'Engine Replacement',
      linkedAudioTrackId: 'audio-db-shared',
      initialEngineId: null,
    })!
    const showId = sharedShow.id
    useReactStore.setState({ showManagerShows: [sharedShow], showManagerEditingShowId: showId })
    useReactStore.getState().ensureShowManagerAuthoringMirrors(showId)
    reconcile(showId)

    for (const [sectionId, mediaId] of [['analysis-intro', 'intro-media'], ['analysis-build', 'build-media']]) {
      expect(useReactStore.getState().replaceShowManagerSectionEngine(showId, sectionId!, 'canvas')).toBe(true)
      expect(useReactStore.getState().addCanvasShowManagerMediaElement({
        showId, sectionId: sectionId!, mediaId: mediaId!, layer: 0, timedVideo: false,
      }).ok).toBe(true)
    }

    expect(useReactStore.getState().replaceShowManagerSectionEngine(showId, 'analysis-intro', 'pixGrid')).toBe(true)

    const state = useReactStore.getState()
    const shared = state.showManagerShows.find(show => show.id === showId)!
    const canvas = state.canvasShowManagerShows.find(show => show.id === showId)!
    expect(shared.trackMap?.sections.find(section => section.id === 'analysis-intro')?.engineId).toBe('pixGrid')
    expect(shared.trackMap?.sections.find(section => section.id === 'analysis-build')?.engineId).toBe('canvas')
    expect(shared.engineIds).toEqual(['pixGrid', 'canvas'])
    expect(canvas.mediaElements.map(element => element.mediaId)).toEqual(['build-media'])
  })

  it('blocks legacy engine timing mutation APIs while an audio-bound Show is waiting for analysis', async () => {
    const canvasId = await useReactStore.getState().createShowManagerShow({
      name: 'Pending Canvas',
      linkedAudioTrackId: 'audio-db-shared',
      initialEngineId: 'canvas',
    })
    expect(canvasId).toBeTruthy()
    expect(useReactStore.getState().updateCanvasShowManagerSectionDuration(canvasId!, 'made-up', 9)).toBeNull()
    const state = useReactStore.getState()
    expect(state.canvasShowManagerShows.find(show => show.id === canvasId)?.sections).toEqual([])
  })
})
