import type { NoticeCardTone, NoticeDetailGroup } from '../controls/NoticeCard'
import type { MediaUploadCleanupState } from '../../../../stores/mediaStore'
import { reportedGroups } from '../../shared/noticeCause'
import { describeUploadCleanup } from '../../media/MediaStatusBar'
import {
  EDIT_UNSUPPORTED_TITLE, LIBRARY_REFRESHING, SIGNED_OUT, STORAGE_NOT_SET_UP, audioProblemNotice, changeNotSavedNotice, changesNotSavedNotice,
  cutoutFailedNotice, deleteRefusedNotice, deletingNotice, downloadFailedNotice, editConflictNotice, editFailedNotice, editNotSavedNotice,
  fontWarningNotice, fontsNotLoadedNotice, groupNotLoadedNotice, imageFailedNotice, itemNotDeletedNotice, libraryNotLoadedNotice,
  libraryProblemNotice, noSourceNotice, notCopiedNotice, notFullyDeletedNotice, previewStoppedNotice, reorderNotSavedNotice, videoFailedNotice,
  type MediaNotice,
} from '../../media/mediaNotices'
import {
  cleanupRefusedNotice, cutoutPreviewStaleNotice, downloadNotStartedNotice, materialNotice, modelEffectNotice, modelFailedNotice,
  modelLibraryNotice, modelLookupNotice, modelNotLoadedNotice, modelNotSavedNotice, modelTagsNotice, modelWarningNotice,
  sceneModelNotShownNotice, surfaceNotAppliedNotice, viewportNotice,
} from '../../media/modelNotices'
import {
  settingRejectedNotice, actionRejectedNotice, cinemaMediaNotice, cinemaPoolNotice, savedMediaNotice, cinemaStageNotice, ultraQualityNotice, unlinkedEffectsNotice, sourceNoDataNotice, viewNotSavedNotice, cameraNotice, notAddedNotice, imageNotPastedNotice, notAddedToPoolNotice, layerActionNotice, canvasMediaLoadNotice, canvasSceneNotice, particlesImageNotice, showMediaNotice, shiftgridLoadingNotice, shiftgridSkippedNotice, shiftgridStillImageNotice, shiftgridNoImageNotice, shiftgridFailedNotice, mediaBankNotice, shaderNotSavedNotice, shaderCodeNotice, shaderInputNotice, laserSimplerNotice, svgNotDrawnNotice, pixGridMediaNotice, pixGridStoppedNotice, pixGridSimplerNotice, rekordboxNotice, rekordboxLayoutNotice,
} from '../reactNotices'
import {
  pictureNotReadyNotice, providerNotice, castRequestNotice, castSessionNotice, webCastNotice, videoRecordingUnavailableNotice, choppyRecordingNotice, recordingErrorNotice, emptyRecordingNotice, recordingNotSavedNotice, recordingWrongFormatNotice, fracturesNotRecordableNotice, nothingToCaptureNotice, screenshotNotice,
} from '../output/outputNotices'
import { headlinerCameraErrorMessage } from '../headliner/HeadlinerCameraRuntime'
import { describeSceneDetailsProblem } from '../../../../features/presetOrganization/presetOrganizationNotice'

/**
 * Every notice card the app can put in a page's Notifications drawer, one entry per distinct rendering.
 * Source of truth for Layout Lab → Notice Cards. Each entry names the file and line that produces it and the condition
 * that shows it. Text is copied from the source; where the source inserts a runtime value (an error message, a file name,
 * a count) the entry sets `sample` and shows a representative value in its place.
 */

export type NoticeGroupId = 'media' | 'react' | 'show' | 'perf' | 'scenes' | 'admin' | 'lyric' | 'shared' | 'timeline'

/** How the card reaches the drawer. */
export type NoticeOrigin =
  /** `DrawerNotice`: listed for as long as its condition holds, then removed. */
  | 'registered'
  /** `notify()` / `PostedNotice`: a one-off message that stays until dismissed (the drawer adds the dismiss chip). */
  | 'event'
  /** A fixed card handed straight to the drawer (Track Timeline window). */
  | 'fixed'

export interface NoticeEntry {
  group: NoticeGroupId
  origin: NoticeOrigin
  /** Where the card is produced, e.g. `media/MediaStatusBar.tsx:84`. */
  source: string
  /** The condition that shows it. */
  when: string
  tone: NoticeCardTone
  title: string
  body: string
  /** A representative production object name or saved ID, shown in the detail message. */
  subject?: string
  /** Extra paragraphs under `body`. */
  more?: string[]
  /** Chips in the body, after the text. A leading `*` makes the chip primary. */
  chips?: string[]
  /** A chip to the right of the text (`action` prop). */
  action?: string
  /** The chip's own icon where the source passes one instead of letting the label choose it. */
  actionIcon?: 'sync'
  /** `onDismiss` chip label. Events always have one. */
  dismiss?: string
  /** `onOpen` chip label. */
  open?: string
  details?: NoticeDetailGroup[]
  /** The text contains a runtime value; a representative value is shown. */
  sample?: boolean
  /** How the source lays the body out: bare text (default), every line a `<p>`, every line a `<div>`, or the source's own button wrapper. */
  layout?: 'paragraphs' | 'rows' | 'conflict' | 'importActions' | 'actionRow' | 'overrideFlag'
  /** The source puts the chip straight after the text, with no `{' '}` between them. */
  tight?: boolean
}

interface Opts { subject?: string; layout?: NoticeEntry['layout']; tight?: boolean; more?: string[]; chips?: string[]; action?: string; actionIcon?: 'sync'; dismiss?: string | true; open?: string; details?: NoticeDetailGroup[]; sample?: boolean }

function make(group: NoticeGroupId, origin: NoticeOrigin, source: string, when: string, tone: NoticeCardTone, title: string, body: string, o: Opts = {}): NoticeEntry {
  const { dismiss, ...rest } = o
  return { group, origin, source, when, tone, title, body, ...rest, ...(origin === 'event' ? { dismiss: typeof dismiss === 'string' ? dismiss : 'Dismiss' } : dismiss ? { dismiss: dismiss === true ? 'Dismiss' : dismiss } : {}) }
}
const R = (g: NoticeGroupId, source: string, when: string, tone: NoticeCardTone, title: string, body: string, o?: Opts) => make(g, 'registered', source, when, tone, title, body, o)
const E = (g: NoticeGroupId, source: string, when: string, tone: NoticeCardTone, title: string, body: string, o?: Opts) => make(g, 'event', source, when, tone, title, body, o)
const F = (g: NoticeGroupId, source: string, when: string, tone: NoticeCardTone, title: string, body: string, o?: Opts) => make(g, 'fixed', source, when, tone, title, body, o)

const SAMPLE_ERROR = 'The request failed with status 500.'
const SAVE_ERROR = 'The changes could not be saved.'
const BACKDROP = '“Spectrum backdrop.mp4”'
const TORUS = '“Torus”'
const withReported = (details: NoticeDetailGroup[] | undefined, reported: string | null | undefined) =>
  details ? [...details, ...(reportedGroups(reported) ?? [])] : reportedGroups(reported)
const MR = (group: NoticeGroupId, source: string, when: string, notice: MediaNotice, o: Opts = {}) =>
  R(group, source, when, notice.tone, notice.title, notice.message, { ...o, details: withReported(o.details, notice.reported), sample: true })
const EM = (group: NoticeGroupId, source: string, when: string, notice: MediaNotice) => E(group, source, when, notice.tone, notice.title, notice.message, { details: reportedGroups(notice.reported), sample: true })
const M = (source: string, when: string, notice: MediaNotice, o: Opts = {}) =>
  R('media', source, when, notice.tone, notice.title, notice.message, { ...o, details: reportedGroups(notice.reported), sample: true })
const cleanup = (patch: Partial<MediaUploadCleanupState>): MediaUploadCleanupState => ({
  jobId: 'job', operationId: 'operation', status: 'pending', message: null, storagePaths: [], completedPaths: [], updatedAt: 0,
  displayName: 'Spectrum backdrop.mp4', createdAt: Date.UTC(2026, 11, 1, 12), ...patch,
})
const copyProblem = notCopiedNotice(BACKDROP, 'Document is not focused.')

export const NOTICE_GROUPS: { id: NoticeGroupId; label: string; page: string }[] = [
  { id: 'media', label: 'Media Library and Media Manager', page: 'Media Manager bell, and any page that opens the Media Library' },
  { id: 'react', label: 'React view', page: 'React bell' },
  { id: 'show', label: 'Show Manager', page: 'Show Manager bell' },
  { id: 'perf', label: 'Performance Manager', page: 'Performance Manager bell' },
  { id: 'scenes', label: 'Scene Manager', page: 'Scene Manager bell' },
  { id: 'lyric', label: 'Lyric Manager and Track Manager', page: 'Lyric Manager bell' },
  { id: 'admin', label: 'Admin', page: 'Admin bell' },
  { id: 'shared', label: 'Audio dock, Settings, dialogs and every page', page: 'The bell of whichever page is open' },
  { id: 'timeline', label: 'Track Timeline window', page: 'Track Timeline bell' },
]

const cinemaDetails: NoticeDetailGroup[] = [
  { heading: '“Spectrum backdrop.mp4”', rows: [
    { label: 'Slot', value: 'Backdrop' }, { label: 'Media', value: 'Spectrum backdrop.mp4' }, { label: 'Type', value: 'video' },
    { label: 'Media ID', value: '3f9c2e1a-7b64-4d0e-a2f1-0c5d8e9b1a47' },
    { label: 'Showing', value: 'Nothing: the media did not load' }, { label: 'Error', value: 'The media file could not be decoded.' },
  ] },
  { heading: 'Scene', rows: [{ label: 'Preset ID', value: 'spectrum' }] },
]

// The Scene Manager's own wording, so the study cannot drift from it.
const sceneLoadProblem = describeSceneDetailsProblem({ action: 'load', reason: 'column preset_organization.display_name does not exist' })
const sceneSaveProblem = describeSceneDetailsProblem({ action: 'save', reason: 'TypeError: Failed to fetch' })
const SCENE = 'ACCELERATOR'

export const NOTICE_CATALOG: NoticeEntry[] = [
  // ── Media Library and Media Manager ───────────────────────────────────────────────
  M('MediaUploadModal.tsx:1570', 'Editing media and the save hit a newer version (conflict)', editConflictNotice(BACKDROP, 'This item was changed somewhere else.'), { chips: ['Use Server Version', '*Reapply My Changes'], layout: 'conflict' }),
  M('MediaUploadModal.tsx:1582', 'Editing media and the save failed (no message recorded)', editNotSavedNotice(BACKDROP), { chips: ['*Retry Save'], layout: 'conflict' }),
  M('MediaUploadModal.tsx:1582', 'Editing media and the save failed (message recorded)', editNotSavedNotice(BACKDROP, 'Network error — check connection'), { chips: ['*Retry Save'], layout: 'conflict' }),
  M('MediaCutoutEditor.tsx:315', 'Select & Remove failed to load', cutoutFailedNotice(BACKDROP, 'The image could not be loaded for editing.')),
  R('media', 'MediaEditPanel.tsx:55', 'The media type cannot be edited', 'warning', EDIT_UNSUPPORTED_TITLE, 'Animated GIFs cannot be edited here because saving would remove the animation.', { subject: "Media “Spectrum loop.gif”", sample: true }),
  M('MediaEditPanel.tsx:229', 'Saving an edit failed', editFailedNotice(BACKDROP, 'Storage permission denied — check RLS policies')),
  M('MediaEditPanel.tsx:229', 'Removing the background failed', editFailedNotice(BACKDROP, 'The image background could not be removed.', true)),
  M('MediaLibraryBrowser.tsx:1365', 'A visual library group failed to load', groupNotLoadedNotice('Images', 'Network error — check connection'), { chips: ['Retry'] }),
  M('MediaLibraryBrowser.tsx:1443', 'Fonts failed to load and none are cached', fontsNotLoadedNotice('Sign in to load fonts'), { chips: ['Retry'] }),
  M('MediaLibraryBrowser.tsx:1807', 'The library failed to load and nothing is listed', libraryNotLoadedNotice(SAMPLE_ERROR), { chips: ['Retry'] }),
  M('MediaLibraryBrowser.tsx:1890', 'A download failed', downloadFailedNotice(BACKDROP, 'Failed to fetch'), { dismiss: true }),
  M('MediaManagerInspector.tsx:416', 'Saving media failed', changesNotSavedNotice('Media', BACKDROP, 'Network error — check connection')),
  M('MediaManagerInspector.tsx:416', 'Deleting media from the inspector failed', itemNotDeletedNotice(BACKDROP, 'Permission denied — check RLS policies')),
  M('MediaManagerInspector.tsx:485', 'Saving a track failed', changesNotSavedNotice('Track', '“Night Drive”', 'Title is required.')),
  M('MediaManagerInspector.tsx:609', 'Saving a font failed', changesNotSavedNotice('Font', '“Orbitron Bold”', SAVE_ERROR)),
  M('MediaManagerInspector.tsx:611', 'A font has a parse warning', fontWarningNotice('“Orbitron Bold”', 'The font file has a malformed name table.')),
  M('MediaManagerStage.tsx:218, MediaPreviewModal.tsx:128', 'The preview is still fetching the file', noSourceNotice(BACKDROP, true)),
  M('MediaManagerStage.tsx:218, MediaPreviewModal.tsx:128', 'The preview has no file and no error', noSourceNotice(BACKDROP, false)),
  M('MediaManagerStage.tsx:218, MediaPreviewModal.tsx:128', 'The file could not be fetched from storage', noSourceNotice(BACKDROP, false, 'Network error — check connection')),
  M('MediaManagerStage.tsx:220, MediaPreviewModal.tsx:130', 'A video failed, link refreshing', videoFailedNotice(BACKDROP, true)),
  M('MediaManagerStage.tsx:220, MediaPreviewModal.tsx:130', 'A video failed to load', videoFailedNotice(BACKDROP, false), { chips: ['Retry'] }),
  M('MediaManagerStage.tsx:238, MediaPreviewModal.tsx:156', 'An image failed, link refreshing', imageFailedNotice(BACKDROP, true)),
  M('MediaManagerStage.tsx:238', 'The transparent (background-removed) preview failed', imageFailedNotice(BACKDROP, false, true)),
  M('MediaManagerStage.tsx:238, MediaPreviewModal.tsx:156', 'An image failed to load', imageFailedNotice(BACKDROP, false), { chips: ['Retry'] }),
  M('MediaManagerStage.tsx:292', 'The live edit preview faulted', previewStoppedNotice(BACKDROP, 'Editing renders through the GPU (WebGL2), which this window cannot provide, so the preview and crop tools are unavailable.')),
  M('MediaStatusBar.tsx:85', 'The library is reloading', LIBRARY_REFRESHING),
  M('MediaStatusBar.tsx:87', 'Cloud storage is not configured', STORAGE_NOT_SET_UP),
  M('MediaStatusBar.tsx:90', 'A media update hit a conflict', changeNotSavedNotice('Media edit', BACKDROP, true, 'This item was changed somewhere else.'), { chips: ['Reapply'], dismiss: true }),
  M('MediaStatusBar.tsx:90', 'A media update failed', changeNotSavedNotice('Media edit', BACKDROP, false, 'Network error — check connection'), { chips: ['Retry'], dismiss: true }),
  M('MediaStatusBar.tsx:110', 'A collection reorder hit a conflict', reorderNotSavedNotice(true, 'The collection was changed somewhere else.'), { subject: "Collection “Opening set”", chips: ['Retry'], dismiss: true }),
  M('MediaStatusBar.tsx:110', 'A collection reorder failed', reorderNotSavedNotice(false, SAVE_ERROR), { subject: "Collection “Opening set”", chips: ['Retry'], dismiss: true }),
  M('MediaStatusBar.tsx:120', 'An interrupted upload is waiting for cleanup', describeUploadCleanup(cleanup({})), { chips: ['Retry cleanup'] }),
  M('MediaStatusBar.tsx:120', 'Cleanup is retrying', describeUploadCleanup(cleanup({ retrying: true })), { chips: ['Retrying…'] }),
  M('MediaStatusBar.tsx:120', 'Cleanup failed', describeUploadCleanup(cleanup({ status: 'failed', message: 'Network error — check connection' })), { chips: ['Retry cleanup'] }),
  M('MediaStatusBar.tsx:134', 'Media deletion is in progress', deletingNotice(BACKDROP, 2, 5)),
  M('MediaStatusBar.tsx:134', 'Media deletion cleanup failed', notFullyDeletedNotice(BACKDROP, 'Network error — check connection'), { chips: ['Retry'] }),
  M('MediaStatusBar.tsx:140', 'A delete failed', deleteRefusedNotice('Media “Spectrum backdrop.mp4”: The deletion could not finish.', false), { dismiss: true }),
  M('MediaStatusBar.tsx:140', 'STAGELESS refused a delete', deleteRefusedNotice('Media “Spectrum backdrop.mp4”: This media is referenced by 1 Canvas Show (Opening set). Remove those Show elements before deleting the shared media.', true), { dismiss: true }),
  M('MediaStatusBar.tsx:142', 'The audio library failed', audioProblemNotice('Track update failed: Permission denied — check RLS policies'), { dismiss: true }),
  M('MediaStatusBar.tsx:144', 'A media library change failed', libraryProblemNotice('Collection creation failed: Network error — check connection', false), { dismiss: true }),
  M('MediaStatusBar.tsx:144', 'The media library failed to load', libraryProblemNotice(SAMPLE_ERROR, true), { dismiss: true }),
  M('MediaStatusBar.tsx:144', 'A preview image was not created', libraryProblemNotice('Thumbnail failed: Network error — check connection', false), { dismiss: true }),
  M('MediaStatusBar.tsx:146', 'Signed out', SIGNED_OUT),
  E('media', 'MediaManagerView.tsx:136', 'Copying to the clipboard failed', 'warning', copyProblem.title, copyProblem.message, { details: reportedGroups(copyProblem.reported), sample: true }),
  MR('media', 'ModelEditorInspector.tsx:95', 'The built-in model editor failed', modelNotLoadedNotice(TORUS, SAMPLE_ERROR)),
  MR('media', 'ModelEditorInspector.tsx:131', 'A texture or material failed', surfaceNotAppliedNotice(TORUS, 'The Brushed Metal texture could not be loaded.')),
  MR('media', 'ModelEditorInspector.tsx:166', 'Built-in model tags failed to load', modelTagsNotice(TORUS, 'Failed to fetch', true), { chips: ['Retry tags and collections'] }),
  MR('media', 'ModelEditorInspector.tsx:166', 'Built-in model tags failed to save', modelTagsNotice(TORUS, 'Failed to fetch', false)),
  MR('media', 'ModelEditorInspector.tsx:197', 'The foreground preview failed', cutoutPreviewStaleNotice(TORUS)),
  MR('media', 'ModelEditorInspector.tsx:344', 'Removing every element was refused', cleanupRefusedNotice('Keep at least one solid element in the model.')),
  MR('media', 'ModelEditorInspector.tsx:345', 'Saving a model failed', modelFailedNotice('Failed to fetch', { deleting: false, saving: true, generating: false, loading: false }), { subject: "Model “Torus”", chips: ['Retry Save'] }),
  MR('media', 'ModelEditorInspector.tsx:345', 'Generating a model failed, with recovery advice', modelFailedNotice('Model tracing exceeded the 30-second budget.', { deleting: false, saving: false, generating: true, loading: false }), { subject: "Model “Torus”", more: ['Tracing could not finish. Draft quality and increased smoothing may reduce the workload.'], chips: ['Retry generation'] }),
  MR('media', 'ModelEditorInspector.tsx:345', 'A model geometry update failed', modelFailedNotice('Contour validation exceeded its time budget.', { deleting: false, saving: false, generating: true, loading: false }), { subject: "Model “Torus”", chips: ['Retry geometry update'] }),
  MR('media', 'ModelEditorInspector.tsx:345', 'The model source failed to load', modelFailedNotice('The original image is unavailable. Reload the media library.', { deleting: false, saving: false, generating: false, loading: true }), { subject: "Model “Torus”", chips: ['Retry source'] }),
  MR('media', 'ModelEditorInspector.tsx:357', 'A bevel warning', modelWarningNotice('Bevel was reduced to protect thin silhouette details. Width may be very small on intricate logos.'), { subject: "Model “Torus”" }),
  MR('media', 'ModelEditorInspector.tsx:357', 'A model source warning', modelWarningNotice('Tracing resolution was reduced to the selected quality budget; the source snapshot is preserved.'), { subject: "Model “Torus”" }),
  MR('media', 'ModelEditorStage.tsx:239', 'The 3D viewport could not start', viewportNotice('WebGL is unavailable. Enable hardware acceleration or retry the viewport.'), { chips: ['Retry viewport'] }),
  MR('media', 'ModelEditorStage.tsx:239', 'The 3D viewport stopped', viewportNotice('The graphics context was lost. Waiting for recovery…'), { chips: ['Retry viewport'] }),
  MR('media', 'ModelEditorStage.tsx:240', 'A GLB download failed', downloadNotStartedNotice(TORUS, 'The request failed with status 500.')),
  MR('media', 'ModelLibraryCards.tsx:109', 'The model library failed to load', modelLibraryNotice('load', SAMPLE_ERROR), { chips: ['Retry models'] }),
  MR('media', 'ModelLibraryCards.tsx:109', 'A model favorite failed', modelLibraryNotice('favorite', 'Failed to fetch'), { chips: ['Retry models'] }),
  MR('media', 'ModelMaterialSelect.tsx:40', 'Applying a material failed', materialNotice('apply', TORUS, 'Could not apply this material.')),
  MR('media', 'ModelMaterialSelect.tsx:40', 'Removing a material file failed', materialNotice('remove', TORUS, 'Could not remove the local material file.')),
  MR('media', 'ModelSurfaceStage.tsx:71', 'A surface preview failed to load', viewportNotice('Brushed Metal could not be loaded.'), { chips: ['Retry viewport'] }),
  E('media', 'MediaUploadModal.tsx:212', 'Fonts finished uploading (one)', 'success', 'Font uploaded', '"Orbitron Bold" was added to your font library.', { sample: true }),
  E('media', 'MediaUploadModal.tsx:212', 'Fonts finished uploading (several)', 'success', 'Fonts uploaded', '3 fonts were added to your font library.', { sample: true }),
  E('media', 'MediaUploadModal.tsx:212', 'Models finished importing (one)', 'success', 'Model imported', '"Torus" was added to your Models.', { sample: true }),
  E('media', 'MediaUploadModal.tsx:212', 'Models finished importing (several)', 'success', 'Models imported', '3 models were added to your Models.', { sample: true }),
  E('media', 'MediaUploadModal.tsx:212', 'One media item uploaded', 'success', 'Media uploaded', '"backdrop.mp4" was uploaded to your media library.', { sample: true }),
  E('media', 'MediaUploadModal.tsx:212', 'Several media items uploaded', 'success', 'Media items uploaded', '3 media items were uploaded to your media library.', { sample: true }),
  E('media', 'MediaUploadModal.tsx:212', 'One audio track uploaded', 'success', 'Audio uploaded', '"Night Drive.mp3" was uploaded to your audio library.', { sample: true }),
  E('media', 'MediaUploadModal.tsx:212', 'Several audio tracks uploaded', 'success', 'Audio tracks uploaded', '3 audio tracks were uploaded to your audio library.', { sample: true }),
  E('media', 'MediaLibraryBrowser.tsx:1187', 'One media item deleted', 'success', 'Media deleted', 'The media item was deleted from your media library.'),
  E('media', 'MediaLibraryBrowser.tsx:1187', 'Several media items deleted', 'success', 'Media items deleted', '3 media items were deleted from your media library.', { sample: true }),
  E('media', 'MediaLibraryBrowser.tsx:1193', 'A bulk delete finished only in part', 'error', 'Media delete incomplete', '2 of 5 media items were deleted. Try deleting the rest again.', { subject: "Media “Spectrum backdrop.mp4”, Media “Particles.png”", sample: true }),
  E('media', 'MediaLibraryBrowser.tsx:1035', 'An audio track was deleted', 'success', 'Track deleted', '"Night Drive" was deleted from your audio library.', { sample: true }),
  E('media', 'MediaLibraryBrowser.tsx:1212', 'A collection was deleted', 'success', 'Collection deleted', '"Favourites" was deleted. Its media remains in your library.', { sample: true }),
  E('media', 'MediaLibraryBrowser.tsx:1449, MediaAddToMenu.tsx:155, CollectionEditorModal.tsx:45', 'A collection was created', 'success', 'Collection created', '"Favourites" was added to your collections.', { sample: true }),
  E('media', 'CollectionEditorModal.tsx:45', 'A collection was renamed or edited', 'success', 'Collection updated', '"Favourites" was updated.', { sample: true }),
  E('media', 'MediaLibraryBrowser.tsx:1582, MediaAddToMenu.tsx:174', 'A media pool was created', 'success', 'Pool created', '"Opening set" was added to your media pools.', { sample: true }),
  E('media', 'MediaLibraryBrowser.tsx:1866', 'A media pool was deleted', 'success', 'Pool deleted', '"Opening set" was deleted. Its media remains in your library.', { sample: true }),
  E('media', 'MediaAddToMenu.tsx:144', 'Media added to a collection', 'success', 'Added to collection', '2 media items were added to "Favourites".', { sample: true }),
  E('media', 'MediaAddToMenu.tsx:144', 'Media already in the collection (one)', 'info', 'Already in collection', 'That media item is already in "Favourites".', { sample: true }),
  E('media', 'MediaAddToMenu.tsx:144', 'Media already in the collection (several)', 'info', 'Already in collection', 'Those 3 media items are already in "Favourites".', { sample: true }),
  E('media', 'MediaAddToMenu.tsx:144', 'Only some media were added to the collection', 'error', 'Add to collection incomplete', '1 media item of 3 was added to "Favourites". Try adding the rest again.', { subject: "Requested media “Spectrum backdrop.mp4”, Requested media “Particles.png”, Requested media “Logo.png”", sample: true }),
  E('media', 'MediaAddToMenu.tsx:163, :176', 'Media added to a pool', 'success', 'Added to pool', '2 media items were added to "Opening set".', { sample: true }),
  E('media', 'MediaAddToMenu.tsx:163', 'Media already in the pool (one)', 'info', 'Already in pool', 'That media item is already in "Opening set".', { sample: true }),
  E('media', 'MediaAddToMenu.tsx:163', 'Media already in the pool (several)', 'info', 'Already in pool', 'Those 3 media items are already in "Opening set".', { sample: true }),
  E('media', 'MediaAddToMenu.tsx:163', 'Only some media were added to the pool', 'error', 'Add to pool incomplete', '1 media item of 3 was added to "Opening set". Try adding the rest again.', { subject: "Requested media “Spectrum backdrop.mp4”, Requested media “Particles.png”, Requested media “Logo.png”", sample: true }),
  E('media', 'MediaManagerInspector.tsx:295', 'Media saved', 'success', 'Media saved', 'Changes to "Spectrum backdrop" were saved.', { subject: "Media “Spectrum backdrop.mp4”", sample: true }),
  E('media', 'MediaManagerInspector.tsx:303', 'Media deleted from the inspector', 'success', 'Media deleted', '"Spectrum backdrop" was deleted from your media library.', { subject: "Media “Spectrum backdrop.mp4”", sample: true }),
  E('media', 'MediaManagerInspector.tsx:312', 'Edits saved', 'success', 'Media saved', 'Your edits to "Spectrum backdrop" were saved.', { subject: "Media “Spectrum backdrop.mp4”", sample: true }),
  E('media', 'MediaManagerInspector.tsx:335', 'An edited copy was saved', 'success', 'Copy saved', 'Your edited copy "Spectrum backdrop copy" was added to your media library.', { subject: "Media “Spectrum backdrop.mp4”", sample: true }),
  E('media', 'MediaManagerInspector.tsx:459', 'A track was saved', 'success', 'Track saved', 'Changes to "Night Drive" were saved.', { subject: "Media “Spectrum backdrop.mp4”", sample: true }),
  E('media', 'MediaManagerInspector.tsx:532', 'A font was saved', 'success', 'Font saved', 'Changes to "Orbitron Bold" were saved.', { subject: "Media “Spectrum backdrop.mp4”", sample: true }),

  // ── React view ────────────────────────────────────────────────────────────────────
  MR('react', 'Cinema2Stage.tsx:338', 'One media file did not load', cinemaStageNotice('running', 'Cinema is still running while “Spectrum backdrop.mp4” failed to load or is unavailable.'), { details: cinemaDetails }),
  MR('react', 'Cinema2Stage.tsx:338', 'Several media files did not load', cinemaStageNotice('running', 'Cinema is still running while 2 media sources failed to load or are unavailable: “Spectrum backdrop.mp4”, “Particles”.'), { details: cinemaDetails }),
  MR('react', 'Cinema2Stage.tsx:338', 'Cinema could not start: no hardware acceleration', cinemaStageNotice('unavailable', 'Cinema Stage setup failed: WebGL2 is unavailable.')),
  MR('react', 'Cinema2Stage.tsx:338', 'Cinema could not start for another reason', cinemaStageNotice('unavailable', 'Cinema Stage setup failed: The scene could not be compiled.')),
  MR('react', 'Cinema2Stage.tsx:338', 'Cinema stopped while running', cinemaStageNotice('unavailable', 'Cinema stopped after an unrecoverable frame failure: The GPU device was lost.')),
  MR('react', 'Cinema2Stage.tsx:338', 'Cinema lost its graphics', cinemaStageNotice('context-lost', 'WebGL2 context lost. Cinema will resume when the context is restored.')),
  MR('react', 'Cinema2Stage.tsx:338', 'The picture could not be resized', cinemaStageNotice('running', 'Cinema kept the previous output size because render targets could not be resized safely.')),
  MR('react', 'Cinema2Stage.tsx:338', 'Graphics memory is full', cinemaStageNotice('running', 'Cinema is running with a constrained render path because the GPU resource budget was reached.')),
  MR('react', 'Cinema2Stage.tsx:338', '3D models use more graphics memory than planned', cinemaStageNotice('running', '3D asset modules hero-model: Cinema is running above its GPU memory budget because of loaded 3D assets.')),
  MR('react', 'Cinema2Stage.tsx:338', 'A visual layer failed', cinemaStageNotice('running', 'Module hero-model: Cinema is still running after isolating a failed visual module.')),
  MR('react', 'Cinema2Stage.tsx:338', 'A visual layer is missing a file', cinemaStageNotice('running', 'Module hero-model · models/torus.glb: Cinema is still running while a visual module skips an asset it could not load.')),
  MR('react', 'Cinema2Stage.tsx:338', 'A texture did not load', cinemaStageNotice('running', 'Texture brushed-metal: Cinema is still running while an effect skips a texture it could not load.')),
  MR('react', 'Cinema2Stage.tsx:338', 'An effect failed', cinemaStageNotice('running', 'Effect bloom: Cinema is still running with a failed effect safely bypassed.')),
  MR('react', 'Cinema2Stage.tsx:338', 'A drawing step failed', cinemaStageNotice('running', 'bloom-pass: Cinema is still running with a failed render pass isolated safely.')),
  MR('react', 'Cinema2ModelRuntimeNotices.tsx:36', 'A 3D model effect is limited', modelEffectNotice('CINEMA2_USER_MODEL_VOXEL_SHELL', 'This model has open or non-manifold edges.'), { subject: "Model “Torus”" }),
  MR('react', 'Cinema2ModelRuntimeNotices.tsx:36', 'A 3D model could not be shown', sceneModelNotShownNotice('Model “Torus” (v1): The selected model or pinned version is unavailable or deleted.')),
  MR('react', 'Cinema2ModelSelector.tsx:102', 'The model list failed to load', modelLookupNotice('models', 'Failed to fetch'), { chips: ['Retry models'] }),
  MR('react', 'Cinema2ModelSelector.tsx:102', 'Choosing a model failed', modelLookupNotice('choose', 'This model is unavailable to the current account.'), { chips: ['Retry models'] }),
  MR('react', 'CinematicWorldsControls.tsx:507', 'Ultra quality is requested but unsupported', ultraQualityNotice()),
  MR('react', 'CinematicWorldsControls.tsx:570', 'Some audio links have no data', unlinkedEffectsNotice(1, 3, 'Stem analysis unavailable.'), { subject: 'Scene “Nebula” · Track “Night Drive”' }),
  MR('react', 'CinematicWorldsControls.tsx:594', 'One audio link has no data', sourceNoDataNotice('Beat', 'BPM or beat grid unavailable.'), { subject: 'Scene “Nebula” · Track “Night Drive”' }),
  MR('react', 'LaserDmxRendererDiagnosticsPanel.tsx:35', 'LaserDMX is using its simpler renderer', laserSimplerNotice('WebGL2 is unavailable; Canvas2D compatibility rendering is active.', 0, false)),
  MR('react', 'LaserDmxRendererDiagnosticsPanel.tsx:35', 'LaserDMX lost its graphics and can retry', laserSimplerNotice('The WebGL context was lost repeatedly; Canvas2D is locked for this renderer session.', 2, true), { chips: ['Retry WebGL'] }),
  R('react', 'LaserDmxShowDirectorInspector.tsx:770, :996', 'A scanner conversion is ready to review (diagram omitted here)', 'warning', 'Scanner conversion preview', 'Looks like a ring scanner · 82% confidence', { subject: "Fixture “Front laser”", more: ['14 visible · 3 blanked segments'], chips: ['Apply Conversion'], sample: true, layout: 'paragraphs', tight: true }),
  R('react', 'LaserDmxShowDirectorInspector.tsx:770, :996', 'The scanner conversion is ambiguous', 'warning', 'Scanner conversion preview', 'Looks like a ring scanner · 48% confidence', { subject: "Fixture “Front laser”", more: ['14 visible · 3 blanked segments', 'Review required: conversion is ambiguous.'], chips: ['Apply Conversion'], sample: true, layout: 'paragraphs', tight: true }),
  R('react', 'LaserDmxShowDirectorInspector.tsx:976', 'Scanner diagnostics were found', 'warning', 'Scanner diagnostics', 'WARNING: Point 4 overlaps point 5.', { more: ['ERROR: Point 9 is outside the scan range.'], sample: true, layout: 'rows' }),
  R('react', 'LaserDmxShowDirectorInspector.tsx:1057', 'A trigger has timing requirements', 'warning', 'Timing requirements', 'Beat triggers need a track with a beat grid.', { subject: "Fixture “Front laser”", sample: true, layout: 'rows' }),
  R('react', 'ReactCanvasEngineShell.tsx:248', 'CANVAS media is locked while Auto Select runs', 'warning', 'Media Lock', 'Auto Select can change scenes, but this source stays selected.', { subject: "Media “Spectrum backdrop.mp4”", sample: true, chips: ['Clear'], layout: 'overrideFlag' }),
  MR('react', 'ReactCanvasEngineShell.tsx:665', 'A file cannot be added as a layer', notAddedNotice(BACKDROP, 'Only SVG files and transparent PNG images can be added as layers.'), { dismiss: true }),
  MR('react', 'ReactCanvasEngineShell.tsx:665', 'An image could not be pasted', imageNotPastedNotice(new Error('Clipboard does not contain an image. Copy a logo or screenshot first.')), { dismiss: true }),
  MR('react', 'ReactCanvasEngineShell.tsx:665', 'Adding to a pool failed', notAddedToPoolNotice('That CANVAS Media Pool is no longer available.'), { dismiss: true }),
  MR('react', 'ReactCanvasEngineShell.tsx:3193', 'The active CANVAS media failed to load', canvasMediaLoadNotice(BACKDROP, 'This CANVAS video cannot play in the browser. Try an H.264 MP4 or WebM file.')),
  MR('react', 'ReactCanvasEngineShell.tsx', 'A CANVAS scene is getting ready', canvasSceneNotice('Inflate', 'Preparing source volume; showing the current original.')),
  MR('react', 'ReactCanvasEngineShell.tsx', 'A CANVAS scene uses a simpler drawing mode', canvasSceneNotice('Inflate', 'WebGL2 is unavailable. Fractures is using the Canvas2D compatibility renderer.')),
  MR('react', 'ReactCanvasEngineShell.tsx', 'A CANVAS scene does less with this media', canvasSceneNotice('Inflate', 'RIFT supports still images and SVG. Video and live sources show the background and light only.')),
  MR('react', 'ReactCanvasEngineShell.tsx', 'A CANVAS scene found nothing to work with', canvasSceneNotice('Inflate', 'The selected mask is empty. Showing the original source.')),
  MR('react', 'ReactCanvasEngineShell.tsx', 'A CANVAS scene could not draw', canvasSceneNotice('Inflate', 'Volume worker unavailable. Showing the original source.')),
  R('react', 'ReactCanvasEngineShell.tsx:4063', 'Pool automation is on with no active pool', 'warning', 'No active Media Pool', 'Activate a Media Pool to start automatic CANVAS rotation.'),
  R('react', 'ReactCanvasEngineShell.tsx:4066', 'Auto performance is on and the pool is empty', 'warning', 'Performance pool is empty', 'Select media in the left SOURCE panel to build the performance pool.', { subject: "Media pool “Opening set”", sample: true }),
  MR('react', 'ReactCanvasEngineShell.tsx:4237', 'A layer action failed', layerActionNotice('Layer layer-2', 'moved', 'That CANVAS layer is no longer available.')),
  MR('react', 'ReactCanvasEngineShell.tsx:5350', 'Particles are on with no active media', particlesImageNotice()),
  MR('react', 'CanvasOrchestrationStage.tsx:1001', 'One show item did not load', showMediaNotice([BACKDROP], 'The image could not be decoded.')),
  MR('react', 'CanvasOrchestrationStage.tsx:1001', 'Several show items did not load', showMediaNotice([BACKDROP, '“Particles.png”', '“Logo.svg”'], 'The image could not be decoded.')),
  MR('react', 'ReactPersistenceStatus.tsx:31', 'Saving React view changes failed', viewNotSavedNotice('Storage quota exceeded.'), { chips: ['Retry save'] }),
  MR('react', 'ReactPersistenceStatus.tsx:31', 'Saving React view changes failed (no reason)', viewNotSavedNotice(null), { chips: ['Retry save'] }),
  MR('react', 'ReactRecordingPanel.tsx:34', 'No video encoder is available (desktop app)', videoRecordingUnavailableNotice(true)),
  MR('react', 'ReactRecordingPanel.tsx:34', 'No video encoder is available (browser)', videoRecordingUnavailableNotice(false)),
  MR('react', 'ReactRecordingPanel.tsx:37, RecordingPanel.tsx:78', 'Recording below 75% of the target frame rate', choppyRecordingNotice(24)),
  MR('react', 'RecordingErrorCard.tsx:6 (ReactRecordingPanel.tsx, RecordingPanel.tsx)', 'The recording could not start', recordingErrorNotice('Could not create recorder: NotSupportedError'), { subject: 'Recording “stageless-performance-1796936400000.mp4”' }),
  MR('react', 'RecordingErrorCard.tsx:6 (ReactRecordingPanel.tsx, RecordingPanel.tsx)', 'The recording stopped on an error', recordingErrorNotice('Recording error: The encoder stopped unexpectedly.'), { subject: 'Recording “stageless-performance-1796936400000.mp4”' }),
  MR('react', 'HeadlinerWorkspace.tsx:298', 'Camera: connection lost', cameraNotice('The camera connection was lost. STAGELESS is waiting to reconnect.', null), { subject: 'Camera “FaceTime HD Camera”', chips: ['Try again'] }),
  MR('react', 'HeadlinerWorkspace.tsx:298', 'Camera: none found', cameraNotice(headlinerCameraErrorMessage('no-camera'), 'no-camera'), { subject: 'Camera Default front camera', chips: ['Try again'] }),
  MR('react', 'HeadlinerWorkspace.tsx:298', 'Camera: selected camera missing', cameraNotice(headlinerCameraErrorMessage('no-camera', { specificDevice: true }), 'no-camera'), { subject: 'Camera “FaceTime HD Camera”', chips: ['Try again'] }),
  MR('react', 'HeadlinerWorkspace.tsx:298', 'Camera: busy', cameraNotice(headlinerCameraErrorMessage('camera-busy'), 'camera-busy'), { subject: 'Camera “FaceTime HD Camera”', chips: ['Try again'] }),
  MR('react', 'HeadlinerWorkspace.tsx:298', 'Camera: no video', cameraNotice(headlinerCameraErrorMessage('no-video'), 'no-video'), { subject: 'Camera “FaceTime HD Camera”', chips: ['Try again'] }),
  MR('react', 'HeadlinerWorkspace.tsx:298', 'Camera: capture error', cameraNotice(headlinerCameraErrorMessage('capture-error'), 'capture-error'), { subject: 'Camera “FaceTime HD Camera”', chips: ['Try again'] }),
  MR('react', 'OutputCastControl.tsx:957', 'The engine has not made its output canvas yet', pictureNotReadyNotice()),
  MR('react', 'OutputCastControl.tsx:959', 'A wireless display type is not available', providerNotice('Google Cast', 'unavailable', 'Google Cast cannot open the browser sender companion in this build.')),
  MR('react', 'OutputCastControl.tsx:959', 'Receivers need local-network permission', providerNotice('STAGELESS Receivers', 'permission-required', 'STAGELESS Receivers needs local-network permission: EACCES')),
  MR('react', 'OutputCastControl.tsx:959', 'Device discovery is starting', providerNotice('STAGELESS Receivers', 'unavailable', 'Receiver discovery is starting')),
  MR('react', 'OutputCastControl.tsx:1386', 'A web cast error while the popover is closed', webCastNotice('Cast session cast-session-42: The cast connection was refused.', false)),
  MR('react', 'OutputCastControl.tsx:1387', 'Looking for devices failed', castRequestNotice('discover', '', 'Could not discover output devices')),
  MR('react', 'OutputCastControl.tsx:1387', 'Casting could not start', castRequestNotice('start', '“Projector”', 'The output receiver did not answer in time')),
  MR('react', 'OutputCastControl.tsx:1389', 'An output session failed', castSessionNotice('“Projector”', true, 'The output session ended unexpectedly.', false)),
  MR('react', 'OutputCastControl.tsx:1389', 'A display session has a problem', castSessionNotice('“Projector”', false, 'The output session dropped some frames.', true)),
  MR('react', 'ReactWorkspacePanels.tsx:192', 'LaserDMX Fractures capture is deferred', fracturesNotRecordableNotice()),
  MR('react', 'ReactWorkspacePanels.tsx:196', 'There is no capture surface', nothingToCaptureNotice()),
  R('react', 'PixGridReactivityWorkspace.tsx:828', 'PixGrid configuration is valid', 'success', 'VALID', 'All routes and groups are structurally valid.', { sample: true }),
  R('react', 'PixGridReactivityWorkspace.tsx:828', 'PixGrid configuration needs changes', 'warning', 'ACTION REQUIRED', '2 issues must be resolved before this configuration can run.', { sample: true }),
  R('react', 'PixGridReactivityWorkspace.tsx:835', 'PixGrid configuration has no issues', 'success', 'Configuration valid', 'Smart groups, routes, fallbacks, performance program, and migration metadata are structurally valid.'),
  R('react', 'PixGridSurface.tsx:1715', 'PixGrid media is being prepared', 'info', 'PixGrid media', 'Preparing 3 images…', { sample: true }),
  MR('react', 'PixGridSurface.tsx:1716', 'PixGrid media could not be used', pixGridMediaNotice('PixGrid accepts still images and SVGs, not video.'), { subject: 'Media “Spectrum backdrop.mp4”' }),
  MR('react', 'PixGridSurface.tsx:1716', 'PixGrid media preparation failed', pixGridMediaNotice('The image could not be decoded.', 'The image could not be decoded.'), { subject: 'Media “Particles.png”' }),
  MR('react', 'PixGridSurface.tsx:1725', 'The PixGrid preview stopped', pixGridStoppedNotice('The renderer stopped unexpectedly.'), { chips: ['Restart PixGrid'] }),
  MR('react', 'PixGridSurface.tsx:1733', 'PixGrid is on its simpler renderer', pixGridSimplerNotice('WebGL2 could not be started.'), { chips: ['Retry GPU'] }),
  MR('react', 'CanvasShiftgridLayer.tsx:261', 'Shiftgrid is loading pool images', shiftgridLoadingNotice()),
  MR('react', 'CanvasShiftgridLayer.tsx:262', 'Shiftgrid skipped images', shiftgridSkippedNotice(['“sunset.png”', '“crowd.jpg”'])),
  MR('react', 'CanvasShiftgridLayer.tsx:263', 'Shiftgrid has only videos', shiftgridStillImageNotice()),
  MR('react', 'CanvasShiftgridLayer.tsx:263', 'Shiftgrid has no image', shiftgridNoImageNotice()),
  MR('react', 'CanvasShiftgridLayer.tsx:263', 'Shiftgrid could not start', shiftgridFailedNotice('None of the selected pool images could be decoded.')),
  MR('react', 'ShaderParameterPanel.tsx:63', 'A shader failed to compile', shaderCodeNotice('“Pulse Rings”', 'ERROR: 0:14: ‘u_time’ : undeclared identifier')),
  MR('react', 'ShaderTextureInputControl.tsx:124', 'A shader input is not set up (nothing in the app sets this yet)', shaderInputNotice('Backdrop', 'Texture input is required.')),
  MR('react', 'RekordboxDecksPanel.tsx:92', 'Connecting to Rekordbox', rekordboxNotice('starting', null)),
  MR('react', 'RekordboxDecksPanel.tsx:92', 'Rekordbox is not running', rekordboxNotice('not-running', 'Rekordbox is not running.')),
  MR('react', 'RekordboxDecksPanel.tsx:92', 'STAGELESS Link lacks permission', rekordboxNotice('permission-missing', 'Waiting for permission. Allow STAGELESS in System Settings → Privacy & Security → Accessibility; it connects as soon as you do.')),
  MR('react', 'RekordboxDecksPanel.tsx:99', 'Rekordbox is using an untested layout', rekordboxLayoutNotice()),
  MR('react', 'XyScopeSurface.tsx:230', 'A Sound Drawing SVG could not be drawn', svgNotDrawnNotice('“Logo.svg”', 'This SVG has no drawable vector paths.')),
  EM('react', 'Cinema2InspectorPanel.tsx:139, Cinema2TextInputPanel.tsx:54', 'A Cinema setting was rejected', settingRejectedNotice('Intensity', 'The value was rejected.')),
  EM('react', 'Cinema2SourceTypePanel.tsx:34', 'A Cinema source type change was rejected', settingRejectedNotice('The source', 'The value was rejected.')),
  E('react', 'Cinema2SourceTypePanel.tsx:34', 'A Cinema source type change was rejected', 'warning', 'Setting not applied', 'The source was not changed: the value was rejected.', { sample: true }),
  E('react', 'Cinema2InspectorPanel.tsx:155', 'A Cinema action is not available', 'warning', 'Action unavailable', 'Randomize is not available for the current scene.', { sample: true }),
  EM('react', 'Cinema2InspectorPanel.tsx:157', 'A Cinema action was rejected', actionRejectedNotice('Randomize', 'The action was rejected.')),
  EM('react', 'Cinema2MediaSourcePanel.tsx:105', 'The chosen media is gone from the library', cinemaMediaNotice(BACKDROP, 'Backdrop', true, 'It is no longer in your library.')),
  EM('react', 'Cinema2MediaSourcePanel.tsx:119', 'The chosen media failed to load', cinemaMediaNotice(BACKDROP, 'Backdrop', false, 'The file is damaged or in a format STAGELESS does not support.', 'The media file could not be decoded.')),
  EM('react', 'Cinema2MediaSourcePanel.tsx:170', 'A Cinema pool action reported a problem', cinemaPoolNotice(BACKDROP, 'That CANVAS Media Pool is no longer available.')),
  EM('react', 'Cinema2ModelSourcePanel.tsx:132', 'A model has no saved version', modelNotSavedNotice('“Torus”', false)),
  EM('react', 'Cinema2ModelSourcePanel.tsx:132', 'A model picked while it is being deleted', modelNotSavedNotice('“Torus”', true)),
  EM('react', 'Cinema2Stage.tsx:275', 'Saved Cinema media could not be restored', savedMediaNotice([BACKDROP], 'The file is no longer in your library.')),
  E('react', 'HeadlinerTrackerNotices.ts:23', 'Face tracking did not start', 'warning', 'Face tracking unavailable', 'Face tracking could not start. Face-reactive effects will fall back to a simpler look.'),
  E('react', 'HeadlinerTrackerNotices.ts:23', 'Face tracking stopped', 'warning', 'Face tracking stopped', 'Face tracking hit an error while running. Face-reactive effects will fall back to a simpler look.'),
  E('react', 'HeadlinerTrackerNotices.ts:23', 'Body tracking did not start', 'warning', 'Body tracking unavailable', 'Body tracking could not start. Skeleton and pose-reactive effects will fall back to a simpler look.'),
  E('react', 'HeadlinerTrackerNotices.ts:23', 'Body tracking stopped', 'warning', 'Body tracking stopped', 'Body tracking hit an error while running. Skeleton and pose-reactive effects will fall back to a simpler look.'),
  E('react', 'HeadlinerTrackerNotices.ts:23', 'Person cut-out did not start', 'warning', 'Person cut-out unavailable', 'Person cut-out could not start. Silhouette, isolation and fill effects will fall back to a simpler look.'),
  E('react', 'HeadlinerTrackerNotices.ts:23', 'Person cut-out stopped (reason recorded)', 'warning', 'Person cut-out stopped', 'Person cut-out hit an error while running. Silhouette, isolation and fill effects will fall back to a simpler look.', { details: reportedGroups('The model file could not be fetched.'), sample: true }),
  E('react', 'OutputCastControl.tsx:483', 'Casting is falling behind', 'warning', 'Casting is falling behind', "Output “Projector”: The network to the Cast device is slower than the video. The picture on the TV may lag; casting stops if it falls too far behind."),
  E('react', 'reactEngineFailureNotice.ts:14', 'An engine could not start', 'error', 'CANVAS could not start', 'The preview could not be set up. Select the engine or scene again to restart it.', { details: reportedGroups('WebGL2 is unavailable.'), sample: true }),
  E('react', 'reactEngineFailureNotice.ts:14', 'An engine stopped rendering', 'error', 'CANVAS stopped rendering', 'The preview hit an error and was stopped. Select the engine or scene again to restart it.', { details: reportedGroups('Out of memory.'), sample: true }),
  EM('react', 'ShaderInspectorPanel.tsx:69, :79', 'A shader could not be saved', shaderNotSavedNotice('“Pulse Rings”', 'Scene ID "pulse-rings" already exists')),
  E('react', 'ShaderInspectorPanel.tsx:72', 'A shader was saved', 'success', 'Shader saved', 'Changes to "Pulse Rings" were saved.', { sample: true }),
  E('react', 'ShaderInspectorPanel.tsx:76', 'A shader was added', 'success', 'Shader saved', '"Pulse Rings" was added to your shader scenes.', { sample: true }),
  E('react', 'useRecorder.ts:187', 'Recording stopped', 'warning', 'Recording stopped', 'The recording stopped because the source canvas was removed.', { subject: "Recording “stageless-performance-1796936400000.mp4”", sample: true }),
  E('react', 'useRecorder.ts:194', 'Recording saved', 'success', 'Recording saved', 'Saved to /Users/dj/Movies/STAGELESS/recording.mp4', { sample: true }),
  E('react', 'useRecorder.ts:195', 'Recording kept after a failed save', 'warning', 'Recording kept', 'What was recorded is in /Users/dj/Movies/STAGELESS/recording.mp4', { sample: true }),
  EM('react', 'useRecorder.ts:196', 'Recording produced no data', emptyRecordingNotice()),
  EM('react', 'useRecorder.ts:198', 'Recording could not be saved', recordingNotSavedNotice('The destination folder is not writable.', true)),
  EM('react', 'useRecorder.ts:208', 'The encoder returned the wrong format', recordingWrongFormatNotice('Encoder returned video/webm instead of video/mp4. No mislabeled file was saved.')),
  E('react', 'useRecorder.ts:262', 'Export with no captured audio', 'warning', 'Nothing to export', 'No audio has been captured yet. Play a track or use Live Input first.'),
  E('react', 'useRecorder.ts:267', 'Export with an empty audio buffer', 'warning', 'Nothing to export', 'The audio buffer is empty. Play some audio first, then export again.'),
  E('react', 'useRecorder.ts:278', 'Export with no visual output', 'warning', 'Nothing to export', 'There is no visual output to export yet. Start an engine, then export again.'),
  EM('react', 'useRecorder.ts:284', 'A screenshot failed', screenshotNotice('Error: PNG encoding failed')),
  E('react', 'rendererRecovery.ts:103', 'Safe start after a graphics stall (light scene opened)', 'warning', 'Recovered from a graphics stall', 'STAGELESS restarted its display because the display crashed. It opened Light Scene at reduced quality; quality returns to normal in about 5 minutes. Your previous scene is still in the Scene Manager.', { sample: true }),
  E('react', 'rendererRecovery.ts:103', 'Safe start after a graphics stall (no light scene)', 'warning', 'Recovered from a graphics stall', 'STAGELESS restarted its display because the display crashed. It will run at reduced quality for about 5 minutes.', { sample: true }),
  E('react', 'selfHealing.ts:19', 'Self-healing started', 'warning', 'Self-healing started: Audio', 'Audio stalled. STAGELESS is fixing it automatically.', { sample: true }),
  E('react', 'selfHealing.ts:28', 'Self-healing finished', 'success', 'Self-healing complete: Audio', 'Audio is working again.', { sample: true }),
  E('react', 'selfHealing.ts:37', 'Self-healing could not fix it', 'error', 'Audio needs attention', 'Audio stalled. Automatic repair did not work.', { sample: true }),
  E('react', 'presetAvailabilityNotice.ts:12', 'A scene has been switched off (with a note)', 'warning', 'Scene unavailable', 'Spectrum has been switched off for now: under maintenance.', { sample: true }),
  E('react', 'presetAvailabilityNotice.ts:12', 'A scene has been switched off (no note)', 'warning', 'Scene unavailable', 'Spectrum has been switched off for now.', { sample: true }),
  E('react', 'presetAvailabilityNotice.ts:12', 'A scene has been retired', 'warning', 'Scene unavailable', 'Spectrum has been retired and is no longer available.', { sample: true }),
  E('react', 'presetAvailabilityNotice.ts:12', 'A scene is not released yet', 'warning', 'Scene unavailable', 'Spectrum is not available yet.', { sample: true }),
  E('react', 'reactStore.ts:1434', 'The LaserDMX beam limit was reached', 'warning', 'Beam limit reached', 'A LaserDMX Beam Matrix holds at most 16 beams. Delete a beam before adding another.', { sample: true }),

  // ── Show Manager ──────────────────────────────────────────────────────────────────
  R('show', 'ShowManagerView.tsx:2432', 'CANVAS authoring failed', 'error', 'Canvas authoring failed', 'The CANVAS section could not be created.', { subject: "Show “Friday Set”", sample: true }),
  R('show', 'ShowManagerView.tsx:2600', 'PixGrid document passes validation', 'success', 'PixGrid document · OK', 'No blocking PixGrid issues detected.', { more: ['Scene controls are connected to the existing PixGrid state.'], layout: 'paragraphs' }),
  R('show', 'ShowManagerView.tsx:2621', 'The Show Track Map comes from linked audio', 'info', 'Show Track Map · linked audio', 'Section order and count come from this Show’s linked-track analysis. Edit labels, types, or shared boundaries below; the underlying audio analysis is not modified.'),
  R('show', 'ShowManagerView.tsx:2670', 'A LaserDMX section owns fixtures (one)', 'success', 'Section fixture ownership · READY', '1 fixture owned by this section. Select a fixture on the grid to edit its Part 1 controls.'),
  R('show', 'ShowManagerView.tsx:2670', 'A LaserDMX section owns fixtures (several)', 'success', 'Section fixture ownership · READY', '4 fixtures owned by this section. Select a fixture on the grid to edit its Part 1 controls.'),
  R('show', 'ShowManagerView.tsx:3034', 'The CANVAS Show Track Map has a status', 'info', 'Show Track Map', 'Select a track section to edit its CANVAS scene.', { sample: true }),
  R('show', 'PixGridDeckBuilder.tsx:159', 'A Deck upload failed', 'error', 'Deck upload failed', "Image “cover.png”: The image is larger than 20 MB.", { subject: "Deck “Opening set”", sample: true }),
  R('show', 'PixGridDeckBuilder.tsx:160', 'A Deck upload produced a warning', 'warning', 'Deck upload warning', "cover.png: One image was resized to fit the grid.", { sample: true }),
  R('show', 'PixGridDeckBuilder.tsx:329', 'A Deck name is not valid', 'error', 'Deck name', 'Enter a name for this Deck.', { sample: true }),
  R('show', 'PixGridDeckBuilder.tsx:560', 'A Deck did not compile', 'error', 'Deck compiler error', 'The Deck needs at least two images.', { subject: "Deck “Opening set”", sample: true }),
  R('show', 'PixGridDeckBuilder.tsx:577', 'A Deck was exported', 'success', 'Exported', 'The Deck was exported to your scenes.', { sample: true }),
  R('show', 'PixGridDeckBuilder.tsx:578', 'A Deck export failed', 'error', 'Export failed', 'The Deck could not be exported.', { subject: "Deck “Opening set”", sample: true }),
  E('show', 'PixGridDeckPopover.tsx:172', 'A Deck name is not valid (popover)', 'error', 'Deck name', 'Enter a name for this Deck.', { sample: true }),
  E('show', 'PixGridDeckPopover.tsx:191', 'A Deck upload failed (popover)', 'error', 'Deck upload failed', "Image “cover.png”: The image is larger than 20 MB.", { subject: "Deck “Opening set”", sample: true }),
  E('show', 'PixGridDeckPopover.tsx:192', 'A Deck upload warning (popover)', 'warning', 'Deck upload warning', "cover.png: One image was resized to fit the grid.", { sample: true }),
  E('show', 'PixGridDeckPopover.tsx:422', 'A Deck did not compile (popover)', 'error', 'Deck compiler error', 'The Deck needs at least two images.', { subject: "Deck “Opening set”", sample: true }),
  E('show', 'PixGridDeckPopover.tsx:428', 'A Deck was exported (popover)', 'success', 'Exported', 'The Deck was exported to your scenes.', { sample: true }),
  E('show', 'PixGridDeckPopover.tsx:429', 'A Deck export failed (popover)', 'error', 'Export failed', 'The Deck could not be exported.', { subject: "Deck “Opening set”", sample: true }),
  E('show', 'ShowManagerView.tsx:295, :1581', 'A Show was deleted', 'success', 'Show Deleted', '"Friday set" was deleted. Linked media and audio remain in the library.', { sample: true }),
  E('show', 'ShowManagerView.tsx:1271', 'A Deck was deleted', 'success', 'Deck Deleted', 'The Deck and its generated Scene were deleted.'),

  // ── Performance Manager ───────────────────────────────────────────────────────────
  R('perf', 'PerformanceManagerView.tsx:79', 'A pad link is being chosen', 'info', 'Link pad Q', 'Choose a scene below. Clicking elsewhere will ask to cancel the link.', { sample: true }),
  E('perf', 'usePerformanceManagerPads.tsx:34', 'A pad link awaits confirmation', 'info', 'Pad link awaiting confirmation', 'Review linking Spectrum to performance pad Q.', { sample: true }),
  E('perf', 'usePerformanceManagerPads.tsx:37', 'A pad link was cancelled', 'info', 'Pad link canceled', 'Spectrum was not linked. Existing assignments were kept.', { sample: true }),
  E('perf', 'usePerformanceManagerPads.tsx:48', 'A scene could not be linked (drag)', 'error', 'Scene could not be linked', "Scene “Spectrum” · Pad Q: The scene or pad is no longer available. Drag the scene again."),
  E('perf', 'usePerformanceManagerPads.tsx:54', 'A scene was linked to a pad', 'success', 'Scene linked to pad', 'Spectrum is now linked to performance pad Q throughout the application.', { sample: true }),
  E('perf', 'usePerformanceManagerPads.tsx:55', 'A scene could not be linked (unavailable)', 'error', 'Scene could not be linked', "Scene “Spectrum” · Pad Q: This scene is no longer available. Choose another scene."),
  E('perf', 'usePerformanceManagerPads.tsx:59', 'All pad links were cleared', 'success', 'All pad links cleared', 'All performance pad assignments were cleared throughout the application.'),
  E('perf', 'usePerformanceManagerPads.tsx:65', 'A pad was deleted', 'success', 'Performance pad deleted', 'Pad Q was removed. Add restores the next missing slot; Reset restores the default set.', { sample: true }),
  E('perf', 'usePerformanceManagerPads.tsx:70', 'Pads were reset', 'success', 'Performance pads reset', 'The default performance pad layout and assignments were restored.'),
  E('perf', 'usePerformanceManagerPads.tsx:86', 'A pad was added', 'success', 'Performance pad added', 'Empty pad Q is ready for a scene.', { sample: true }),
  E('perf', 'usePerformanceManagerPads.tsx:87', 'Add pressed without a scene and pad', 'info', 'Choose a scene and pad', 'Select a scene and a pad, then press Add, or drag a scene directly onto a pad.'),
  E('perf', 'usePerformanceManagerPads.tsx:94, usePerformancePadActions.tsx:78', 'A pad link was cleared', 'success', 'Pad link cleared', 'Performance pad Q is now empty.', { sample: true }),
  E('perf', 'usePerformanceManagerPads.tsx:116', 'A drop was not a scene', 'error', 'Scene could not be dropped', 'Choose a scene from this window and drop it onto a performance pad.'),
  E('perf', 'usePerformancePadActions.tsx:60', 'A scene was linked from the pad menu', 'success', 'Scene linked to pad', 'Spectrum is now assigned to the selected performance pad.', { sample: true }),
  E('perf', 'usePerformancePadActions.tsx:60', 'A scene could not be linked from the pad menu', 'error', 'Scene could not be linked', "Scene “Spectrum” · Pad Q: The scene or pad is no longer available."),
  E('perf', 'usePerformancePadActions.tsx:83', 'Random had no other scene to pick', 'error', 'No other scenes available', 'Add another scene before choosing Random.'),

  // ── Lyric Manager and Track Manager ───────────────────────────────────────────────
  R('lyric', 'LyricManagerView.tsx:2264', 'The Track Manager has a status message', 'info', 'Track Manager status', 'Loaded 12 tracks from your library.', { sample: true }),
  R('lyric', 'LyricManagerView.tsx:2264', 'The Track Manager has an error', 'error', 'Track Manager error', 'The track list could not be loaded.', { subject: "Track “Night Drive”", dismiss: 'Dismiss Track Manager error', sample: true }),
  R('lyric', 'LyricTrackBrowser.tsx:285', 'The track browser failed while showing versions', 'error', 'Track browser error', 'The lyric versions could not be loaded.', { subject: "Track “Night Drive”", chips: ['Retry'], sample: true }),
  R('lyric', 'AiLyricExtractor.tsx:932', 'The vocal reference track has an offset', 'warning', 'Vocal source offset', 'Source begins with an offset. Provider timestamps will be shifted once into the full-mix timeline.', { subject: "Full mix “Night Drive” · Vocal source “Night Drive vocals.wav”", sample: true }),
  R('lyric', 'AiLyricExtractor.tsx:937', 'The vocal reference is incompatible', 'error', 'Source incompatible', 'The vocal source is much shorter than the full mix.', { subject: "Full mix “Night Drive” · Vocal source “Night Drive vocals.wav”", sample: true }),
  R('lyric', 'AiLyricExtractor.tsx:937', 'The vocal reference differs significantly', 'warning', 'Source compatibility warning', 'The vocal source length differs from the full mix by 6.2 seconds.', { subject: "Full mix “Night Drive” · Vocal source “Night Drive vocals.wav”", sample: true }),
  R('lyric', 'AiLyricExtractor.tsx:937', 'The vocal reference is compatible', 'info', 'Source compatibility', 'The vocal source length matches the full mix.', { subject: "Full mix “Night Drive” · Vocal source “Night Drive vocals.wav”", sample: true }),
  R('lyric', 'AiLyricExtractor.tsx:1034', 'An extraction has stalled', 'warning', 'Extraction paused', 'This extraction has not changed for a while. Background polling is paused to avoid unnecessary traffic.', { subject: "Track “Night Drive”", sample: true, chips: ['Refresh status'], layout: 'importActions' }),
  R('lyric', 'AiLyricExtractor.tsx:1055', 'An extraction warning', 'warning', 'Extraction warning', 'The provider returned fewer words than expected.', { subject: "Track “Night Drive”", sample: true }),
  R('lyric', 'AiLyricExtractor.tsx:1056', 'An extraction failed', 'error', 'Extraction failed', 'The provider could not process this audio file.', { subject: "Track “Night Drive”", sample: true }),
  R('lyric', 'AiLyricExtractor.tsx:1080', 'The provider flagged review warnings', 'warning', 'Provider review warnings', 'Review warning: low confidence on some words', { subject: "Track “Night Drive”", more: ['Review warning: overlapping lines'], sample: true, layout: 'rows' }),
  R('lyric', 'JsonLyricImporter.tsx:185', 'A JSON import is ready', 'success', 'Import ready', 'Valid lyric JSON · 24 cues detected', { subject: "JSON file “Night Drive.lyrics.json”", sample: true }),
  R('lyric', 'JsonLyricImporter.tsx:185', 'A JSON import needs review', 'warning', 'Import needs review', 'Valid with warnings · 24 cues detected', { subject: "JSON file “Night Drive.lyrics.json”", sample: true }),
  R('lyric', 'JsonLyricImporter.tsx:185', 'A JSON import failed', 'error', 'Import failed', 'Parse error — 2 issues', { subject: "JSON file “Night Drive.lyrics.json”", sample: true }),
  R('lyric', 'JsonLyricImporter.tsx:254, ErrorNoticeCards (DrawerNotice.tsx:14)', 'Each import error becomes its own card', 'error', 'Cue 3 starts after it ends.', 'Fix the start and end times so the cue ends after it starts, then parse again.', { sample: true }),
  R('lyric', 'JsonLyricImporter.tsx:256', 'A JSON import has warnings', 'warning', 'Import warnings', 'Cue 4 has no text.', { more: ['Cue 9 overlaps cue 8.'], sample: true, layout: 'rows' }),
  R('lyric', 'LyricPreviewPanel.tsx:140 (ErrorNoticeCards)', 'A lyric document has validation errors', 'error', 'Cue 5 has no text.', 'Enter text for the cue or delete it.', { sample: true }),
  R('lyric', 'LyricPreviewPanel.tsx:144', 'A lyric document has validation warnings', 'warning', 'Validation warning', 'Cue 6 overlaps cue 7. Move one of the cues so they no longer overlap.', { sample: true }),
  R('lyric', 'LyricCueInspector.tsx:141', 'The selected cue has warnings', 'warning', 'Cue warnings', 'Cue 6 overlaps cue 7.', { more: ['Cue 6 has low confidence.'], sample: true, layout: 'rows' }),
  E('lyric', 'LyricManagerView.tsx:1002', 'Lyrics were saved', 'success', 'Lyrics saved', '“Night Drive” was saved.', { sample: true }),
  E('lyric', 'LyricManagerView.tsx:1002', 'Lyrics were saved (no title)', 'success', 'Lyrics saved', 'Your lyrics were saved.'),
  E('lyric', 'LyricManagerView.tsx:1008', 'Lyrics could not be saved', 'error', 'Lyrics not saved', 'The lyrics could not be saved. Your edits are still here; try saving again.', { subject: "Lyrics “Night Drive”", sample: true }),
  E('lyric', 'LyricManagerView.tsx:1014', 'Saving lyrics hit a conflict', 'warning', 'Save conflict', 'This lyric version was changed elsewhere. Reload the latest version or save your edits as a new version.', { subject: "Lyric version “Night Drive”", sample: true }),
  E('lyric', 'LyricManagerView.tsx:1456', 'A track and its lyrics were deleted', 'success', 'Track deleted', '"Night Drive" and all of its lyric versions were deleted.', { sample: true }),
  E('lyric', 'lyricNotices.ts:50', 'A cue edit worked', 'success', 'Cue edited', 'Cue 4 split into cues 4 and 5', { sample: true }),
  E('lyric', 'lyricNotices.ts:50', 'A cue edit was refused', 'warning', 'Cue edit not applied', 'Cue 4 was not split: move the playhead inside the cue', { sample: true }),

  // ── Admin ─────────────────────────────────────────────────────────────────────────
  R('admin', 'MessagesTab.tsx:152', 'An announcement was not saved', 'warning', 'Not saved', 'The announcement needs a title.', { sample: true }),
  R('admin', 'MessagesTab.tsx:220', 'Announcements failed to load', 'warning', 'Announcements could not be loaded', SAMPLE_ERROR, { chips: ['Try again'], sample: true, tight: true }),
  R('admin', 'PresetsTab.tsx:181', 'The catalog failed to load', 'warning', 'The catalog could not be loaded', SAMPLE_ERROR, { chips: ['Try again'], sample: true, tight: true }),
  R('admin', 'TraitPane.tsx:229', 'The traits table is missing', 'warning', 'Traits are not available yet', 'The traits table does not exist. If the traits migration (0074) has not been applied to this database, apply it first.', { sample: true }),
  R('admin', 'UsersTab.tsx:89', 'Invites failed to load', 'warning', 'Invites could not be loaded', SAMPLE_ERROR, { chips: ['Try again'], sample: true, tight: true }),
  R('admin', 'UsersTab.tsx:89', 'An invite change was not saved', 'warning', 'Not saved', 'The invite could not be revoked.', { sample: true }),
  R('admin', 'UsersTab.tsx:259', 'A user was deleted', 'success', 'User deleted', 'jordan@example.com was deleted.', { dismiss: true, sample: true }),
  R('admin', 'UsersTab.tsx:260', 'Users failed to load', 'warning', 'Users could not be loaded', SAMPLE_ERROR, { chips: ['Try again'], sample: true, tight: true }),
  E('admin', 'PackPane.tsx:66, PresetCatalogPane.tsx:108, TraitPane.tsx:63, :178, :194', 'An admin change was saved', 'success', 'Saved', 'Pack "Launch Pack" saved.', { sample: true }),
  E('admin', 'PackPane.tsx:66, TraitPane.tsx:63', 'An admin change was not saved', 'warning', 'Not saved', 'Saving the pack failed. That did not work.', { sample: true }),
  E('admin', 'PackPane.tsx:197', 'Pack artwork was not saved', 'warning', 'Artwork not saved', 'Artwork for pack "Launch Pack" was not saved. That did not work.', { sample: true }),
  E('admin', 'PackPane.tsx:248', 'A pack was not created', 'warning', 'Not created', 'Pack "Launch Pack" was not created. That did not work.', { sample: true }),
  E('admin', 'PresetCatalogPane.tsx:107', 'A catalog change was not saved', 'warning', 'Not saved', 'The scene could not be updated.', { sample: true }),
  E('admin', 'TraitPane.tsx:180', 'A trait was not deleted', 'warning', 'Not deleted', 'Trait "Dark" was not deleted. That did not work.', { sample: true }),
  E('admin', 'TraitPane.tsx:195', 'A trait was not created', 'warning', 'Not created', 'Trait "Dark" was not created. That did not work.', { sample: true }),

  // ── Audio dock, Settings, dialogs and every page ──────────────────────────────────
  R('shared', 'RekordboxSyncPrompt.tsx:27', 'A Rekordbox library sync is running', 'info', 'Syncing your Rekordbox library', 'Uploading tracks · 120 / 480', { subject: "Rekordbox library “USB-DJ”", sample: true }),
  R('shared', 'RekordboxSyncPrompt.tsx:27', 'A Rekordbox library sync is finishing', 'info', 'Syncing your Rekordbox library', 'Finishing', { subject: "Rekordbox library “USB-DJ”", sample: true }),
  R('shared', 'RekordboxSyncPrompt.tsx:36', 'A Rekordbox library sync failed', 'error', 'Rekordbox sync failed', 'The Rekordbox export could not be read.', { subject: "Rekordbox library “USB-DJ”", sample: true }),
  R('shared', 'RekordboxSyncPrompt.tsx:38', 'A newer Rekordbox export was found', 'info', 'USB-DJ has a newer Rekordbox export', 'Sync to bring new and changed tracks and playlists into your STAGELESS library.', { subject: "Rekordbox library “USB-DJ”", action: '*Sync now', actionIcon: 'sync', dismiss: 'Not now', sample: true }),
  R('shared', 'VyzualzAudioDock.tsx:1586', 'Audio source locked by the Show Manager', 'error', 'Show Manager audio locked', 'Audio source changes are locked while a Show is open.', { dismiss: true, sample: true }),
  R('shared', 'VyzualzAudioDock.tsx:1598', 'Live Input is selected', 'info', 'Live Input selected', 'Choose Track Input to restore track playback and Show Manager controls.'),
  R('shared', 'VyzualzAudioDock.tsx:1608', 'A track could not be played', 'error', 'Track could not be played', "Track “Night Drive”: The audio file could not be decoded.", { dismiss: true, sample: true }),
  R('shared', 'VyzualzAudioDock.tsx:1620', 'Live Input could not start', 'error', 'Live Input unavailable', 'Microphone access was denied.', { subject: "Audio input “MacBook Pro Microphone”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:546', 'No dropped file was audio', 'warning', 'No audio files added', '"notes.txt" is not a supported audio file. Choose MP3, WAV, AIFF, M4A, OGG or FLAC.', { sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:546', 'Several dropped files were not audio', 'warning', 'No audio files added', 'Those 3 files are not a supported audio file. Choose MP3, WAV, AIFF, M4A, OGG or FLAC.', { subject: "File “notes.txt”, File “cover.png”, File “set.pdf”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:546', 'Some dropped files were skipped (one)', 'warning', 'Some files were skipped', '1 file was not a supported audio type and was not added.', { subject: "File “notes.txt”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:546', 'Some dropped files were skipped (several)', 'warning', 'Some files were skipped', '2 files were not a supported audio type and were not added.', { subject: "File “notes.txt”, File “cover.png”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:597, :695', 'Rekordbox metadata matched loaded tracks', 'success', 'Rekordbox metadata applied', 'Matched 3/3 loaded tracks to Rekordbox metadata.', { subject: "Track “Night Drive”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:597, :695', 'No Rekordbox match for loaded tracks', 'info', 'No Rekordbox match', 'No loaded tracks matched Rekordbox metadata.', { sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:664', 'No readable Rekordbox metadata', 'warning', 'No Rekordbox metadata found', 'Audio ready · No readable Rekordbox metadata was found.', { subject: "Audio file “Night Drive.mp3”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:714', 'Rekordbox metadata scan failed', 'warning', 'Rekordbox metadata unavailable', 'Audio ready · Rekordbox metadata unavailable: The USB drive was removed.', { subject: "Audio file “Night Drive.mp3”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:744', 'A Rekordbox XML file was imported', 'success', 'Rekordbox XML imported', 'Rekordbox XML ready: 480 tracks, 12 playlists. Matched the current track.', { sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:747', 'A Rekordbox XML import failed', 'error', 'Rekordbox XML import failed', 'The XML file is not a Rekordbox export.', { subject: "XML file “rekordbox.xml”", sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:759', 'A USB scan was cancelled', 'info', 'USB scan canceled', 'USB scan canceled. No files were loaded or replaced.'),
  E('shared', 'VyzualzAudioDock.tsx:785', 'A USB scan finished', 'success', 'Rekordbox USB scanned', 'USB USB-DJ: 480 tracks, 12 playlists.', { sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:785', 'A USB scan finished with a warning', 'warning', 'Rekordbox USB scanned', 'USB USB-DJ: 480 tracks, 12 playlists. 3 tracks had no file path.', { sample: true }),
  E('shared', 'VyzualzAudioDock.tsx:794', 'A USB scan failed', 'error', 'Rekordbox USB scan failed', 'The USB drive could not be read.', { subject: "Rekordbox USB scan 1796936400000", sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:78', 'A Rekordbox import finished', 'success', 'USB-DJ imported', '480 tracks and 12 playlists were added to your STAGELESS library.', { sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:80', 'A Rekordbox import finished with warnings (several)', 'warning', '3 import warnings', 'Track 12 has no file · Track 40 has no title · Track 51 has no BPM', { sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:80', 'A Rekordbox import finished with one warning', 'warning', '1 import warning', 'Track 12 has no file', { sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:84', 'A Rekordbox import failed during a step', 'error', 'Import failed while uploading tracks', 'The connection was lost. Nothing on your USB was changed.', { subject: "Rekordbox library “USB-DJ”", sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:84', 'A Rekordbox import failed', 'error', 'Import failed', 'Something went wrong. Nothing on your USB was changed.', { subject: "Rekordbox library “USB-DJ”", sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:86', 'A Rekordbox import was cancelled', 'info', 'Import cancelled', 'Tracks already uploaded stay in your library. Run the import again to continue; unchanged tracks are skipped.'),
  E('shared', 'DjSoftwareSettingsPanel.tsx:119', 'A Rekordbox library was deleted', 'success', 'Library deleted', 'USB-DJ was removed from your STAGELESS library.', { sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:120', 'A Rekordbox library was not deleted', 'error', 'Library not deleted', 'Something went wrong.', { subject: "Rekordbox library “USB-DJ”", sample: true }),
  E('shared', 'DjSoftwareSettingsPanel.tsx:323', 'Rekordbox import needs the desktop app', 'warning', 'Desktop app required', 'Importing a Rekordbox library requires the STAGELESS desktop app.'),
  E('shared', 'DjSoftwareSettingsPanel.tsx:327', 'The Rekordbox library cannot be read', 'error', 'Rekordbox library unavailable', 'The Rekordbox library could not be read.', { sample: true }),
  E('shared', 'BetaSupportPanel.tsx:71', 'A beta report was sent', 'success', 'Report sent', 'Thank you. The team will look at it.'),
  E('shared', 'BrandKitAssetsEditor.tsx:140', 'The Brand Kit media picker cannot load', 'error', 'Media library unavailable', SAMPLE_ERROR, { sample: true }),
  E('shared', 'BrandKitSettingsPanel.tsx:82', 'Brand palette analysis failed', 'error', 'Palette analysis failed', 'Your manual palette remains available and unchanged.', { subject: "Logo “STAGELESS logo.png”", sample: true }),
  E('shared', 'BrandKitSettingsPanel.tsx:126', 'Brand palette analysis warned', 'warning', 'Palette analysis warning', 'The logo has very few distinct colours.', { subject: "Logo “STAGELESS logo.png”", sample: true }),
  E('shared', 'BrandKitSettingsPanel.tsx:629', 'Brand palette was updated', 'success', 'Palette analysis updated', 'The extracted palette was updated from your logo.', { subject: "Logo “STAGELESS logo.png”", sample: true }),
  E('shared', 'ConfirmDialog.tsx:116', 'A confirm dialog failed (no title given)', 'error', 'Action failed', 'The action could not be completed.', { sample: true }),
  E('shared', 'ConfirmDialog.tsx:116, MediaManagerView.tsx:349', 'A confirm dialog failed (title given)', 'error', 'Deletion incomplete', 'The model file could not be removed from storage.', { subject: "Model “Torus”", sample: true }),
  E('shared', 'ConfirmDialog.tsx:116, UnsavedModelChangesDialog.tsx:13', 'The unsaved-changes dialog could not export a GLB', 'error', 'GLB download failed', 'The GLB file could not be created.', { subject: "Model “Torus”", sample: true }),
  E('shared', 'ConfirmDialog.tsx:116, UnsavedModelChangesDialog.tsx:13', 'The unsaved-changes dialog could not save', 'error', 'Save failed', SAVE_ERROR, { subject: "Model “Torus”", sample: true }),

  // ── Track Timeline window ─────────────────────────────────────────────────────────
  F('timeline', 'TrackTimelineVisualizer.tsx:852', 'Arrangement analysis reported an error', 'warning', 'Arrangement intelligence', 'The arrangement model could not be loaded.', { subject: "Track “Night Drive”", sample: true }),
  F('timeline', 'TrackTimelineVisualizer.tsx:853', 'Motif analysis reported an error', 'error', 'Motif analysis', 'The motif model could not be loaded.', { subject: "Track “Night Drive”", sample: true }),
  F('timeline', 'TrackTimelineVisualizer.tsx:854', 'Motif analysis reported a warning', 'warning', 'Motif analysis', 'Motifs were skipped because the analysis is incomplete.', { subject: "Track “Night Drive”", sample: true }),
  F('timeline', 'TrackTimelineVisualizer.tsx:855', 'The timeline export failed', 'error', 'Timeline export failed', 'The ZIP could not be created.', { subject: "Track “Night Drive” · Timeline ZIP export", sample: true }),
  F('timeline', 'TrackTimelineVisualizer.tsx:857', 'Analysis is complete', 'success', 'Analysis Status', 'Analysis complete. Beat grid, downbeats and sections are available.', { subject: "Track “Night Drive”", sample: true }),
  F('timeline', 'TrackTimelineVisualizer.tsx:857', 'Analysis has a warning', 'warning', 'Analysis Status', 'Analysis finished with warnings. Downbeats are not available for this track.', { subject: "Track “Night Drive”", sample: true }),
  F('timeline', 'TrackTimelineVisualizer.tsx:865', 'Each distinct analysis warning gets its own card', 'warning', 'Analysis warning', 'The track is shorter than 30 seconds, so section detection may be unreliable.', { subject: "Track “Night Drive”", sample: true }),
  // ── Scene Manager ─────────────────────────────────────────────────────────────────
  R('scenes', 'PresetManagerView.tsx:155', 'Saved scene details could not be loaded', 'error', sceneLoadProblem.title, sceneLoadProblem.message, { subject: SCENE, details: sceneLoadProblem.details, sample: true }),
  R('scenes', 'PresetManagerView.tsx:155', 'A change to a scene’s details could not be saved', 'error', sceneSaveProblem.title, sceneSaveProblem.message, { subject: SCENE, details: sceneSaveProblem.details, sample: true }),
  E('scenes', 'SceneThumbnailCapture.tsx:34', 'Capture pressed before the preview appears', 'error', 'Nothing to capture', 'The preview is not showing yet. Try again once it appears.', { subject: SCENE }),
  E('scenes', 'SceneThumbnailCapture.tsx:37', 'The preview could not be captured', 'error', 'Capture failed', 'The preview could not be read.', { subject: SCENE, sample: true }),
  E('scenes', 'SceneThumbnailCapture.tsx:46', 'A new thumbnail could not be stored', 'error', 'Thumbnail not replaced', 'This device could not store the change.', { subject: SCENE }),
  E('scenes', 'SceneThumbnailCapture.tsx:46', 'The original thumbnail could not be restored', 'error', 'Thumbnail not restored', 'This device could not store the change.', { subject: SCENE }),
  // ── Cinema note effects and Canvas V2 ─────────────────────────────────────────────
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'The notes analysis found no clear notes', 'info', 'Note effects', 'No clear notes were found in this track, so there are no note effects. The rest of the scene works as normal.'),
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'Notes are being found', 'info', 'Note effects', 'STAGELESS is finding the notes in this track. The note effects start when it finishes.'),
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'Finding the notes failed', 'info', 'Note effects', 'STAGELESS could not find the notes in this track. To try again, open the Track Timeline and press the retry button under Melodic Intelligence.'),
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'The loaded file cannot be analyzed', 'info', 'Note effects', 'STAGELESS cannot read the notes in this file. It may be longer than 20 minutes, very large, or a kind of file STAGELESS cannot read.'),
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'No music file is loaded', 'info', 'Note effects', 'This scene can move and light up with the notes in your music. Load a music file to turn this on. It does not work with Live Input or demo audio.'),
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'Queued and allowed to run during playback', 'info', 'Note effects', 'STAGELESS will find the notes in this track once it finishes other work on it and you are not casting or recording.'),
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'Waiting to find the notes', 'info', 'Note effects', 'STAGELESS has not found the notes in this track yet. It does this while the music is paused and you are not casting or recording.'),
  R('react', 'Cinema2MelodicRuntimeNotice.tsx:25', 'Waiting, with the choice to analyze while playing', 'info', 'Note effects', 'STAGELESS has not found the notes in this track yet. It does this while the music is paused and you are not casting or recording. To let it work while the music plays, press the button on the right. This uses more of your computer\'s power.', { open: 'Analyze while playing' }),
  MR('react', 'CanvasV2Workspace.tsx:184', 'Added to the Media Bank when it is already there', mediaBankNotice('duplicate', '“Night Loop”', 4), { dismiss: true }),
  MR('react', 'CanvasV2Workspace.tsx:184', 'Added to a full Media Bank', mediaBankNotice('full', '“Night Loop”', 4), { dismiss: true }),
  MR('react', 'CanvasV2Workspace.tsx:184', 'Adding to a pool failed', notAddedToPoolNotice('That CANVAS Media Pool is no longer available.'), { dismiss: true }),
  // ── Admin icons ───────────────────────────────────────────────────────────────────
  R('admin', 'IconsTab.tsx:79', 'The icon export failed', 'error', 'Icons were not exported', 'The icons could not be exported.', { sample: true }),
]
