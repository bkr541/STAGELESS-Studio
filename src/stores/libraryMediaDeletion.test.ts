// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { useReactStore } from './reactStore'
import { libraryMediaDeletionGuard } from './libraryMediaDeletion'
import { useCanvasV2Store } from '../components/vyzualz/react/canvasV2/canvasV2Store'
import { useBrandKitStore } from '../features/personalization/brandKitStore'
import { createCanvasShowManagerShow, createCanvasShowManagerMediaElement } from '../components/vyzualz/showManager/CanvasShowManagerDomain'
import { addPixGridMediaLayer } from '../components/vyzualz/react/pixGrid/PixGridAuthoring'
import { findPixGridDecksDeletedWithMedia } from '../components/vyzualz/react/pixGrid/PixGridDeckMediaDeletion'

const GONE = 'db-gone'
const KEPT = 'db-kept'
const initial = useReactStore.getState()

const remove = () => {
  const result = libraryMediaDeletionGuard({ id: GONE, dbId: 'gone' } as never)
  if (!result.allowed) throw new Error('deletion refused')
  result.commit?.()
}

describe('deleting library media removes it from everywhere it was placed', () => {
  beforeEach(() => { useReactStore.setState(initial, true) })

  it('clears CANVAS layers, pools, roles, locks and the active source, keeping other media', () => {
    useReactStore.getState().addCanvasAuthoredLayer(GONE)
    useReactStore.getState().addCanvasAuthoredLayer(KEPT)
    const pool = useReactStore.getState().createCanvasMediaPool('Drop')
    if (!pool.ok) throw new Error('pool not created')
    const poolId = useReactStore.getState().canvasOrchestrationSettings.mediaPools[0]!.id
    useReactStore.getState().addCanvasMediaToPool(poolId, GONE)
    useReactStore.getState().addCanvasMediaToPool(poolId, KEPT)
    useReactStore.getState().setCanvasMediaRoles(GONE, ['background'])
    useReactStore.setState({ activeCanvasMediaId: GONE, selectedCanvasMediaId: GONE })

    remove()

    const state = useReactStore.getState()
    const orchestration = state.canvasOrchestrationSettings
    expect(orchestration.authoredLayers.map(layer => layer.mediaId)).toEqual([KEPT])
    expect(orchestration.mediaPools[0]!.mediaIds).toEqual([KEPT])
    expect(orchestration.mediaRolesById[GONE]).toBeUndefined()
    expect(state.activeCanvasMediaId).toBeNull()
    expect(state.selectedCanvasMediaId).toBeNull()
    expect(JSON.stringify([orchestration, state.canvasEngineSettings])).not.toContain(GONE)
  })

  it('clears Canvas Show elements, including the ones undo would restore', () => {
    let show = createCanvasShowManagerShow('Set')
    for (const [mediaId, layer] of [[GONE, 0], [KEPT, 1]] as const) {
      const added = createCanvasShowManagerMediaElement(show, { mediaId, layer, showStartSec: 0, showEndSec: 8, timedVideo: false })
      if (!added.ok) throw new Error(added.message)
      show = added.show
    }
    const snapshot = { showManagerShows: [], canvasShowManagerShows: [show], canvasShowManagerActiveShowId: null, canvasShowManagerEditingShowId: null, canvasShowManagerEditingSectionId: null, canvasShowManagerEditingElementId: null }
    useReactStore.setState({ canvasShowManagerShows: [show], canvasShowManagerUndoStack: [snapshot], canvasShowManagerRedoStack: [] })

    remove()

    const state = useReactStore.getState()
    expect(state.canvasShowManagerShows[0]!.mediaElements.map(element => element.mediaId)).toEqual([KEPT])
    expect(state.canvasShowManagerUndoStack[0]!.canvasShowManagerShows[0]!.mediaElements.map(element => element.mediaId)).toEqual([KEPT])
  })

  it('clears PixGrid media layers and the single-media engine settings', () => {
    const before = useReactStore.getState()
    const pixGridState = addPixGridMediaLayer(before.pixGridState, GONE)
    useReactStore.setState({
      pixGridState,
      xyScopeSettings: { ...before.xyScopeSettings, svgMediaId: GONE },
      headlinerSettings: { ...before.headlinerSettings, backdropMediaId: GONE },
      canvasPresetSettings: { ...before.canvasPresetSettings, shiftgrid: { ...before.canvasPresetSettings.shiftgrid, primaryTargetMediaId: GONE } },
    })

    remove()

    const state = useReactStore.getState()
    expect(state.pixGridState.layers).toHaveLength(pixGridState.layers.length - 1)
    expect(JSON.stringify(state.pixGridState)).not.toContain(GONE)
    expect(state.xyScopeSettings.svgMediaId).toBeNull()
    expect(state.headlinerSettings.backdropMediaId).toBeNull()
    expect(state.canvasPresetSettings.shiftgrid.primaryTargetMediaId).toBeNull()
  })

  it('clears the Canvas V2 Media Bank and Brand Kit links', () => {
    useCanvasV2Store.setState({ mediaBankIds: [GONE, KEPT] })
    const asset = (id: string, mediaItemId: string) => ({ id, brandKitId: 'kit', mediaItemId })
    useBrandKitStore.setState({ activeKit: null, activeAssets: [asset('1', 'gone'), asset('2', 'kept')] as never, assetsByKitId: { kit: [asset('1', 'gone')] } as never })

    remove()

    expect(useCanvasV2Store.getState().mediaBankIds).toEqual([KEPT])
    expect(useBrandKitStore.getState().activeAssets.map(item => item.mediaItemId)).toEqual(['kept'])
    expect(useBrandKitStore.getState().assetsByKitId.kit).toEqual([])
  })

  it('leaves saved data untouched when the deleted media was never used', () => {
    const before = useReactStore.getState()
    useReactStore.getState().removeLibraryMediaReferences('db-unused')
    const after = useReactStore.getState()
    for (const key of ['canvasOrchestrationSettings', 'canvasEngineSettings', 'canvasShowManagerShows', 'pixGridState', 'reactPresets', 'xyScopeSettings', 'headlinerSettings'] as const) {
      expect(after[key]).toBe(before[key])
    }
  })

  it('names the Decks that cannot survive losing the media', () => {
    const deck = (id: string, mediaIds: string[]) => ({ id, name: id, items: mediaIds.map(mediaId => ({ mediaId })) })
    const decks = [deck('two', [GONE, KEPT]), deck('three', [GONE, KEPT, 'db-other']), deck('unused', [KEPT, 'db-other'])] as never
    expect(findPixGridDecksDeletedWithMedia(decks, [GONE]).map(item => item.id)).toEqual(['two'])
    expect(findPixGridDecksDeletedWithMedia(decks, [GONE, 'db-other']).map(item => item.id)).toEqual(['two', 'three', 'unused'])
  })
})
