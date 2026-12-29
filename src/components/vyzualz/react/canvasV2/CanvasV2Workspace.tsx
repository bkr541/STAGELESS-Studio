import { useEffect, useMemo, useRef, useState } from 'react'
import { usePresetScopeFilter } from '../../../../features/presetCatalog/presetCatalogStore'
import { isUnifiedSvgMediaItem } from '../../../../lib/svgMediaEligibility'
import { useMediaStore, type UploadedMedia } from '../../../../stores/mediaStore'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { ContextActionMenu } from '../../context-menu/ContextActionMenu'
import { MediaAddToPoolPicker } from '../../media/MediaAddToMenu'
import { MediaLibraryBrowser, type MediaLibraryCardActionAnchor } from '../../media/MediaLibraryBrowser'
import { CANVAS_ENGINE_MEDIA_LIBRARY_CAPABILITIES } from '../../media/mediaLibraryCapabilities'
import { HeadlinerBackdropLoader, fitBackdrop, type HeadlinerBackdropMedia } from '../headliner/HeadlinerBackdrop'
import { resolvePresetDiscoveryMetadata } from '../presetDiscovery'
import { ReactPresetCard } from '../ReactPresetCard'
import { ReactAudioPanel } from '../ReactAudioPanel'
import { PanelSubtabs } from '../PanelSubtabs'
import { Collapsible, CtrlSection } from '../ReactControlRows'
import { NothingToSyncRow } from '../controls/MasterControlsGroup'
import { VisualPresetSearch } from '../controls/VisualPresetSearch'
import { useVisualPresetSearch } from '../controls/useVisualPresetSearch'
import { CanvasV2MediaWatch, type CanvasV2StageLoad } from './CanvasV2MediaWatch'
import { CANVAS_V2_SCENES, type CanvasV2SceneId } from './CanvasV2Scenes'
import { CANVAS_V2_MEDIA_BANK_CAPACITY, useCanvasV2Store, type CanvasV2MediaProblem } from './canvasV2Store'
import { MediaNoticeCard } from '../../media/MediaNoticeCard'
import type { MediaNotice } from '../../media/mediaNotices'
import { noticeName } from '../../shared/noticeCause'
import { mediaBankNotice, notAddedToPoolNotice } from '../reactNotices'

/**
 * Canvas V2 workspace shell.
 *
 * Canvas V2 is the engine that will replace the current CANVAS. This shell gives it the standard React
 * workspace (left Source and Layers, right Scenes, Design, React and Output, centre stage and timeline)
 * so the design, architecture, functionality and scenes can be built into it. It deliberately shares no
 * state or renderer with the current CANVAS engine, which is removed once Canvas V2 is complete.
 */
export const CANVAS_V2_ENGINE_ID = 'canvasV2'

/** The standard Design groups, in order; their icons come from the shared label-derived defaults. */
const CANVAS_V2_DESIGN_GROUPS = ['Master Controls', 'Design', 'Effects', 'Palette'] as const

/** The library item as something the loader can open, or null when it has no usable URL yet (it is signed on demand). */
function resolveSceneMedia(media: UploadedMedia | undefined): HeadlinerBackdropMedia | null {
  const url = (media?.proxyUrl ?? media?.url ?? '').trim()
  if (!media || !url) return null
  return { id: media.id, url, kind: media.type, revision: `${media.storagePath ?? media.id}:${media.urlExpiresAt ?? 0}` }
}

const STAGE_BACKGROUND = '#05080a'

/**
 * The stage. The CLEAN scene draws the first Media Bank item fitted inside the frame and does nothing else to it.
 * It loads media the same cross-origin-safe way the other engines do (the shared loader Headliner's backdrop uses),
 * so the canvas stays capturable for the Output tab.
 */
export function CanvasV2Surface({ onCanvasReady, onLiveFps }: {
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void
  onLiveFps?: (fps: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [stageLoad, setStageLoad] = useState<CanvasV2StageLoad | null>(null)
  const [stageAttempt, setStageAttempt] = useState(0)
  const loaderRef = useRef<HeadlinerBackdropLoader | null>(null)
  if (!loaderRef.current) loaderRef.current = new HeadlinerBackdropLoader((mediaId, opened) => setStageLoad({ mediaId, opened }))
  const loader = loaderRef.current
  const sceneId = useCanvasV2Store(state => state.activeSceneId)
  const mediaBankIds = useCanvasV2Store(state => state.mediaBankIds)
  const sourceId = mediaBankIds[0] ?? null
  const sourceProblem = useCanvasV2Store(state => sourceId ? state.mediaProblems[sourceId] : undefined)
  const source = useMediaStore(state => sourceId ? state.items.find(item => item.id === sourceId) : undefined)
  const ensureMediaSigned = useMediaStore(state => state.ensureMediaSigned)
  const [showingMedia, setShowingMedia] = useState(false)
  const sceneRef = useRef<CanvasV2SceneId>(sceneId)
  sceneRef.current = sceneId

  useEffect(() => { if (sourceId) void ensureMediaSigned([sourceId], 'visible') }, [ensureMediaSigned, sourceId])
  const media = useMemo(() => resolveSceneMedia(source), [source])
  // A retry drops what the loader holds first, so the same address is asked for again.
  useEffect(() => { if (stageAttempt) { setStageLoad(null); loader.setMedia(null) } }, [loader, stageAttempt])
  useEffect(() => { loader.setMedia(media) }, [loader, media, stageAttempt])
  useEffect(() => () => loader.dispose(), [loader])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    onLiveFps?.(0)
    onCanvasReady?.(canvas)
    let frameHandle = 0
    let showing = false
    const draw = () => {
      frameHandle = requestAnimationFrame(draw)
      if (!context) return
      context.fillStyle = STAGE_BACKGROUND
      context.fillRect(0, 0, canvas.width, canvas.height)
      // CLEAN is the only scene: the source as it is. Later scenes branch on sceneRef.current here.
      const frame = sceneRef.current === 'clean' ? loader.getFrame() : null
      if (frame) {
        const place = fitBackdrop(frame, canvas, 'contain')
        context.drawImage(frame.source, place.x, place.y, place.width, place.height)
      }
      if ((frame !== null) !== showing) { showing = frame !== null; setShowingMedia(showing) }
    }
    draw()
    return () => { cancelAnimationFrame(frameHandle); onCanvasReady?.(null) }
  }, [loader, onCanvasReady, onLiveFps])

  return (
    <section className="rv-canvas-v2-surface" aria-label="Canvas V2 workspace" data-canvas-v2-surface={showingMedia ? 'media' : 'empty'}>
      <canvas ref={canvasRef} className="rv-canvas-v2-output-canvas" width={1920} height={1080} data-canvas-v2-output-canvas="true" />
      {!showingMedia && (
        <div className="rv-canvas-v2-surface-placeholder">
          <span className="rv-canvas-v2-surface-icon" aria-hidden="true"><AppIcon kind="canvas" /></span>
          <strong>Canvas V2</strong>
          <span>{!sourceId ? 'Add media to the Media Bank.' : sourceProblem ? 'Media unavailable. See Notifications.' : 'Loading media…'}</span>
        </div>
      )}
      {mediaBankIds.map((mediaId, index) => (
        <CanvasV2MediaWatch
          key={mediaId}
          mediaId={mediaId}
          stage={index === 0 ? stageLoad : undefined}
          onRetryStage={() => setStageAttempt(attempt => attempt + 1)}
        />
      ))}
    </section>
  )
}

/** Tiles across the Media Bank: the same 4-column grid the Media Library below uses. */
const MEDIA_BANK_COLUMNS = CANVAS_V2_MEDIA_BANK_CAPACITY

function mediaKind(media: UploadedMedia): 'video' | 'svg' | 'image' {
  return media.type === 'video' ? 'video' : isUnifiedSvgMediaItem(media) ? 'svg' : 'image'
}

const BANK_PROBLEM_LABELS: Record<CanvasV2MediaProblem, string> = { missing: 'Not found', unreachable: 'Not loaded', file: 'File error', timeout: 'Timed out' }

/**
 * One Media Bank tile: the library's own tile look (picture with the name on its foot) and its hover trash button, which
 * only takes the item out of the bank. The media stays in the library.
 */
function MediaBankTile({ mediaId, media }: { mediaId: string; media: UploadedMedia | undefined }) {
  const problem = useCanvasV2Store(state => state.mediaProblems[mediaId])
  const removeFromMediaBank = useCanvasV2Store(state => state.removeFromMediaBank)
  const thumbnail = media ? media.localThumbnailObjectUrl ?? media.thumbnailUrl : null
  return (
    <div
      className={`vz-media-card vz-media-card--sheet vz-media-card--${media ? mediaKind(media) : 'image'}`}
      data-canvas-v2-media-bank-item={mediaId}
      title={problem ? `${BANK_PROBLEM_LABELS[problem]}. See Notifications.` : media ? [media.title ?? media.name, media.meta].filter(Boolean).join(' · ') : 'This media is not loaded yet'}
    >
      {problem ? (
        <div className="vz-media-signing-placeholder vz-media-signing-placeholder--error">{BANK_PROBLEM_LABELS[problem]}</div>
      ) : thumbnail ? (
        <img className="vz-media-sheet-picture" src={thumbnail} alt={media?.name ?? ''} />
      ) : (
        <div className="vz-media-signing-placeholder">{media ? 'Preview pending' : 'Loading…'}</div>
      )}
      <button
        type="button"
        className="vz-media-remove"
        onClick={() => removeFromMediaBank(mediaId)}
        title="Remove from Media Bank"
        aria-label={`Remove ${media ? media.title ?? media.name : 'this media'} from Media Bank`}
      >
        <AppIcon kind="delete" size={11} color="currentColor" />
      </button>
      {media && <span className="vz-media-sheet-name">{media.title ?? media.name}</span>}
    </div>
  )
}

/** Why an Add to Media Bank was refused, in words. */
/**
 * Left window, Source tab: the Media Bank (this engine's active media) above the standard Media Library.
 *
 * Clicking a library item opens the standard popover, with the same two actions the current CANVAS offers for
 * a collection: Add to Media Bank, and Add to Pool (the same picker and the same pools as the current CANVAS).
 * The Media Bank body reuses the library grid's tint, radius, 10px padding and 6px gap, so it is exactly one row of
 * library tiles tall at any rail width.
 */
export function CanvasV2SourcePanel() {
  const mediaBankIds = useCanvasV2Store(state => state.mediaBankIds)
  const addToMediaBank = useCanvasV2Store(state => state.addToMediaBank)
  const items = useMediaStore(state => state.items)
  const ensureMediaSigned = useMediaStore(state => state.ensureMediaSigned)
  const [actionMenu, setActionMenu] = useState<({ mediaId: string } & MediaLibraryCardActionAnchor) | null>(null)
  const [feedback, setFeedback] = useState<MediaNotice | null>(null)
  const byId = useMemo(() => new Map(items.map(item => [item.id, item])), [items])
  const actionMedia = actionMenu ? byId.get(actionMenu.mediaId) : undefined

  useEffect(() => {
    if (mediaBankIds.length > 0) void ensureMediaSigned(mediaBankIds, 'visible')
  }, [ensureMediaSigned, mediaBankIds])

  const openMediaActions = (mediaId: string, anchor: MediaLibraryCardActionAnchor) => {
    setFeedback(null)
    void ensureMediaSigned([mediaId], 'visible')
    setActionMenu({ mediaId, ...anchor })
  }

  return (
    <div className="rv-canvas-engine-panel" data-canvas-v2-panel="source">
      <div className="rv-canvas-library-shell rv-canvas-library-shell--compact">
        <Collapsible label="Media Bank" icon={<AppIcon kind="imageStack" size={15} color="currentColor" />} defaultOpen bodyClassName="vz-media-browser-collapsible-body">
          <div className="rv-canvas-v2-media-bank" role="group" aria-label="Media Bank" data-canvas-v2-media-bank>
            {Array.from({ length: MEDIA_BANK_COLUMNS }, (_, index) => {
              const mediaId = mediaBankIds[index]
              return mediaId
                ? <MediaBankTile key={mediaId} mediaId={mediaId} media={byId.get(mediaId)} />
                : <span className="rv-canvas-v2-media-bank-cell" key={`empty-${index}`} aria-hidden="true" />
            })}
          </div>
        </Collapsible>
        <MediaLibraryBrowser
          activeMediaId={null}
          onCardActionRequest={openMediaActions}
          context="canvas"
          title="Media Library"
          capabilities={CANVAS_ENGINE_MEDIA_LIBRARY_CAPABILITIES}
        />
        {feedback && (
          <MediaNoticeCard notice={feedback} onDismiss={() => setFeedback(null)} />
        )}
        {actionMenu && (
          <ContextActionMenu
            x={actionMenu.x}
            y={actionMenu.y}
            ariaLabel={`Canvas V2 actions for ${actionMedia?.name ?? actionMenu.mediaId}`}
            onClose={() => setActionMenu(null)}
            items={[
              {
                id: 'add-to-media-bank',
                label: 'Add to Media Bank',
                onSelect: () => {
                  const result = addToMediaBank(actionMenu.mediaId)
                  setFeedback(result.ok ? null : mediaBankNotice(result.reason, noticeName(actionMedia?.title ?? actionMedia?.name, 'Media', actionMenu.mediaId), CANVAS_V2_MEDIA_BANK_CAPACITY))
                },
              },
              {
                id: 'add-to-pool',
                label: 'Add to Pool',
                submenu: (
                  <MediaAddToPoolPicker
                    targetIds={[actionMenu.mediaId]}
                    onDone={message => {
                      setFeedback(message ? notAddedToPoolNotice(message) : null)
                      setActionMenu(null)
                    }}
                  />
                ),
              },
            ]}
          />
        )}
      </div>
    </div>
  )
}

/** Left window, Layers tab. */
export function CanvasV2LayersPanel() {
  return (
    <section className="rv-ctrl-group" aria-label="Canvas V2 layers" data-canvas-v2-panel="layers">
      <CtrlSection label="Layers" />
      <div className="rv-ctrl-info">No layers yet.</div>
    </section>
  )
}

/** Right window, Scenes tab: the standard search and scope row over Canvas V2's scenes. */
export function CanvasV2ScenesPanel() {
  const activeSceneId = useCanvasV2Store(state => state.activeSceneId)
  const selectScene = useCanvasV2Store(state => state.selectScene)
  const [scope, setScope] = useState<'system' | 'user'>('system')
  const inScope = usePresetScopeFilter(CANVAS_V2_ENGINE_ID, scope)
  const sources = useMemo(() => CANVAS_V2_SCENES.map(scene => ({ ...scene,
    ...resolvePresetDiscoveryMetadata(scene, 'source', scene.tags) })), [])
  const search = useVisualPresetSearch(CANVAS_V2_ENGINE_ID, sources, scope, setScope, inScope, CANVAS_V2_ENGINE_ID,
    id => { const scene = CANVAS_V2_SCENES.find(item => item.id === id); if (scene) selectScene(scene.id) })
  const needle = search.query.trim()
  const scenes = search.sortByName(CANVAS_V2_SCENES.filter(scene => search.matchingIds.has(scene.id)), scene => scene.id, scene => scene.name)
  return (
    <section className="rv-engine-panel-list" aria-label="Canvas V2 scenes" data-preset-scope={scope}>
      <VisualPresetSearch {...search.searchProps} ariaLabel="Search Canvas V2 scenes" />
      <div className="rv-preset-scroll">
        <div className="rv-preset-group-cards rv-preset-group-cards--poster" data-preset-grid data-preset-columns="2">
          {scenes.map(scene => (
            <ReactPresetCard
              key={scene.id}
              id={scene.id}
              engineId="canvasV2"
              title={search.recordsById.get(scene.id)?.name ?? scene.name}
              description={scene.description}
              // CLEAN uses the CLEAN PLAYBACK artwork already shipped for the current CANVAS.
              backdrop={<img className="rv-preset-blueprint-image" src={`${import.meta.env.BASE_URL}preset-artwork/canvas-clean-playback.webp`} alt="" loading="lazy" decoding="async" width={480} height={270} />}
              isActive={scene.id === activeSceneId}
              activateLabel={`Load ${search.recordsById.get(scene.id)?.name ?? scene.name}`}
              onActivate={() => selectScene(scene.id)}
              dataAttributes={{ 'data-canvas-v2-scene-id': scene.id }}
            />
          ))}
          {scenes.length === 0 && (
            <div className="rv-ctrl-info">
              {needle ? `No Canvas V2 scenes match \u201c${search.query}\u201d.` : scope === 'user' ? 'No user scenes yet.' : 'No Canvas V2 scenes yet.'}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** Right window, Design tab: the four standard groups, empty until Canvas V2 has controls. */
export function CanvasV2DesignPanel() {
  return (
    <div className="rv-workspace-panel" data-canvas-v2-panel="design">
      <div className="rv-workspace-panel-body">
        <div className="rv-inspector rv-inspector-scroll">
          <div className="rv-ctrl-group">
            {CANVAS_V2_DESIGN_GROUPS.map(label => (
              <Collapsible key={label} label={label}>
                {label === 'Master Controls' ? <NothingToSyncRow /> : <div className="rv-ctrl-info">No controls yet.</div>}
              </Collapsible>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

type CanvasV2ReactSurface = 'performance' | 'analysis'

/** Right window, React tab: PERFORMANCE (Canvas V2's own reactions, none yet) and ANALYSIS (the shared music analysis). */
export function CanvasV2ReactivityPanel() {
  const [surface, setSurface] = useState<CanvasV2ReactSurface>('performance')
  return (
    <div className="rv-workspace-panel" data-canvas-v2-panel="react">
      <PanelSubtabs
        value={surface}
        onChange={setSurface}
        ariaLabel="Canvas V2 reactivity surfaces"
        options={[
          { id: 'performance', label: 'PERFORMANCE' },
          { id: 'analysis', label: 'ANALYSIS' },
        ]}
      />
      <div className="rv-workspace-panel-body">
        <div className="rv-inspector rv-inspector-scroll">
          {surface === 'performance' ? (
            <div className="rv-ctrl-group" data-canvas-v2-placeholder-group="reactive-controls">
              <Collapsible label="Reactive Controls">
                <div className="rv-ctrl-info">No controls yet.</div>
              </Collapsible>
            </div>
          ) : <ReactAudioPanel />}
        </div>
      </div>
    </div>
  )
}
