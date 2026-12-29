import { ConfirmDialog } from './react/controls/ConfirmDialog'
import { AppIcon } from '../shared/icons/AppIcon'

import { IconMorphCheckbox } from './react/controls/IconMorphToggle'
import { DreamVizTextInput } from './react/controls/DreamVizTextInput'
import { UnderlineDropdown } from './react/controls/UnderlineDropdown'
import { DrawerNotice } from './shared/DrawerNotice'
import { IconChipButton } from './react/controls/IconChipButton'
import { TagPill } from './react/controls/TagPill'
import { useState, useRef, useEffect, useCallback, useId } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { mediaMutationKey, useMediaStore, DEFAULT_UPLOAD_DRAFT } from '../../stores/mediaStore'
import type { MediaCollection, UploadDraft, UploadedMedia, UploadQueueItem, UploadWorkflowPhase } from '../../stores/mediaStore'
import {
  VISUAL_MEDIA_ROLES,
  MEDIA_ROLE_LABELS,
  ENERGY_LABELS,
  MUSICAL_KEYS,
  suggestMediaRole,
  roleImpliesAlpha,
  isAudioFile,
  isSvgFilename,
  getMediaFormatInfo,
  getCompatibleMediaRoles,
  getMediaMetadataFields,
} from '../../lib/mediaRoles'
import type { MediaRole, MediaEnergy } from '../../lib/mediaRoles'
import { findCollectionByName, formatTagTyping, normalizeCollectionName, normalizeTag } from '../../lib/mediaOrganization'
import { useAudioStore } from '../../stores/audioStore'
import type { SavedAudioTrack } from '../../stores/audioStore'
import { analyzeSvgCapabilities } from './react/renderers/svgCapabilityAnalysis'
import { Dropdown } from '../shared/Dropdown/Dropdown'
import { useReactStore } from '../../stores/reactStore'
import { notify, useNotificationPage } from '../../stores/notificationStore'
import { describeFontFile } from './react/renderers/fontGlyphUtils'
import { detectCanvasImageTransparency } from './react/canvasMediaTransparency'
import {
  ModelUploadPreview,
  UploadArt,
  UploadEmptyState,
  UploadFilePanel,
  UploadFileStrip,
  useFileUrls,
  type UploadArtSource,
  type UploadStripFile,
} from './MediaUploadParts'
import { useModelEditorStore } from '../../features/models/state/modelEditorStore'
import {
  FONT_PREVIEW_SAMPLE,
  FONT_UPLOAD_ACCEPT,
  explainFontSelection,
  fontPreviewFamily,
  formatFontBytes,
  isFontEntryUploadable,
  isFontUploadFile,
  type FontQueueEntry,
} from './mediaUploadFonts'
import {
  MODEL_UPLOAD_ACCEPT,
  formatModelBytes,
  explainModelSelection,
  isModelEntryUploadable,
  isModelUploadFile,
  isModelBatch,
  type ModelQueueEntry,
} from './mediaUploadModels'
import { noticeName, reportedDetails } from './shared/noticeCause'
import { editConflictNotice, editNotSavedNotice } from './media/mediaNotices'

// ── Local display metadata ────────────────────────────────────────────────────
// Separate from store queue — purely for thumbnail/dims display in modal file list

interface EntryDisplay {
  thumbnailUrl: string | null
  width?: number
  height?: number
  duration?: number
  isAudio?: boolean
  /** Whether a still image has see-through pixels; absent when that could not be checked. */
  hasAlpha?: boolean
  status: 'ready' | 'uploading' | 'done' | 'error'
  phase?: UploadWorkflowPhase
  errorMsg?: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function grabVideoThumb(url: string): Promise<string | null> {
  return new Promise(resolve => {
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true
    v.preload = 'metadata'; v.crossOrigin = 'anonymous'
    v.src = url; v.currentTime = 0.5
    const draw = () => {
      try {
        const c = document.createElement('canvas')
        c.width = 320; c.height = 180
        c.getContext('2d')?.drawImage(v, 0, 0, 320, 180)
        resolve(c.toDataURL('image/jpeg', 0.7))
      } catch { resolve(null) }
    }
    v.onseeked = draw; v.onerror = () => resolve(null)
    v.onloadeddata = () => { if (v.readyState >= 2) draw() }
  })
}

function getImageFacts(url: string): Promise<{ width: number; height: number; hasAlpha?: boolean } | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, hasAlpha: detectCanvasImageTransparency(img) ?? undefined })
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function getVideoFacts(url: string): Promise<{ duration: number; width?: number; height?: number }> {
  return new Promise(resolve => {
    const v = document.createElement('video')
    v.preload = 'metadata'; v.crossOrigin = 'anonymous'
    v.onloadedmetadata = () => resolve({ duration: v.duration || 0, width: v.videoWidth || undefined, height: v.videoHeight || undefined })
    v.onerror = () => resolve({ duration: 0 })
    v.src = url
  })
}

const isVideoFile = (file: File) => file.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(file.name)

/** What the dialog can find out about a queued media file to show beside it. */
async function readDisplayMeta(item: UploadQueueItem): Promise<EntryDisplay> {
  if (item.isAudio) {
    const audio = new Audio()
    const duration = await new Promise<number>(resolve => {
      audio.onloadedmetadata = () => resolve(audio.duration || 0)
      audio.onerror = () => resolve(0)
      audio.src = item.previewUrl
    })
    return { thumbnailUrl: null, isAudio: true, duration, status: 'ready' }
  }
  if (isVideoFile(item.file)) {
    const [thumbnailUrl, facts] = await Promise.all([grabVideoThumb(item.previewUrl), getVideoFacts(item.previewUrl)])
    return { thumbnailUrl, ...facts, status: 'ready' }
  }
  const facts = await getImageFacts(item.previewUrl)
  return { thumbnailUrl: item.previewUrl, width: facts?.width, height: facts?.height, hasAlpha: facts?.hasAlpha, status: 'ready' }
}

type UploadFileKind = 'image' | 'gif' | 'video' | 'svg' | 'audio' | 'font' | 'model'

const KIND_LABELS: Record<UploadFileKind, { chip: string; settings: string }> = {
  image: { chip: 'Image', settings: 'IMAGE SETTINGS' },
  gif: { chip: 'GIF', settings: 'GIF SETTINGS' },
  video: { chip: 'Video', settings: 'VIDEO SETTINGS' },
  svg: { chip: 'SVG', settings: 'SVG SETTINGS' },
  audio: { chip: 'Audio', settings: 'TRACK SETTINGS' },
  font: { chip: 'Font', settings: 'FONT SETTINGS' },
  model: { chip: '3D Model', settings: 'MODEL SETTINGS' },
}

function mediaKind(item: UploadQueueItem): UploadFileKind {
  if (item.isAudio) return 'audio'
  if (isVideoFile(item.file)) return 'video'
  if (item.file.type === 'image/gif' || /\.gif$/i.test(item.file.name)) return 'gif'
  if (item.file.type === 'image/svg+xml' || isSvgFilename(item.file.name)) return 'svg'
  return 'image'
}

const fileFormat = (name: string) => name.split('.').pop()?.toUpperCase() ?? '—'

function fmtSize(bytes: number): string {
  if (bytes < 1024)            return `${bytes} B`
  if (bytes < 1024 * 1024)     return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function fmtDur(s: number): string {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function getFilenameWithoutExt(name: string): string {
  return name.replace(/\.[^.]+$/, '')
}

const AUDIO_ACCEPT = [
  'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/aiff', 'audio/x-aiff',
  'audio/flac', 'audio/ogg', 'audio/mp4', 'audio/x-m4a',
  '.mp3', '.wav', '.aif', '.aiff', '.m4a', '.ogg', '.flac',
].join(',')

const ACCEPT = [
  'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml',
  'video/mp4', 'video/quicktime', 'video/webm',
  'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/aiff', 'audio/x-aiff',
  'audio/flac', 'audio/ogg', 'audio/mp4', 'audio/x-m4a',
  '.mp4', '.mov', '.webm', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg',
  '.mp3', '.wav', '.aif', '.aiff', '.m4a', '.ogg', '.flac',
].join(',')

const PHASE_LABELS: Partial<Record<UploadWorkflowPhase, string>> = {
  preparing: 'Preparing…',
  uploading_original: 'Uploading original…',
  preparing_derivative: 'Preparing derivative…',
  saving_record: 'Saving record…',
  applying_organization: 'Applying organization…',
  finalizing: 'Finalizing…',
  cleanup_pending: 'Cleanup pending',
  cancelled: 'Cancelled',
}

// ── Sub-components ────────────────────────────────────────────────────────────

function TagChips({ tags, onRemove }: { tags: string[]; onRemove: (t: string) => void }) {
  return (
    <>
      {tags.map(t => (
        <TagPill key={t} label={t} onRemove={() => onRemove(t)} removeLabel="Remove tag" />
      ))}
    </>
  )
}

function CollectionChips({ ids, collections, onRemove }: {
  ids: string[]; collections: MediaCollection[]; onRemove: (id: string) => void
}) {
  return (
    <>
      {ids.map(id => {
        const name = collections.find(c => c.id === id)?.name ?? id
        return (
          <TagPill key={id} label={name} onRemove={() => onRemove(id)} removeLabel="Remove collection" />
        )
      })}
    </>
  )
}

// ── Main modal ────────────────────────────────────────────────────────────────

interface MediaUploadModalProps {
  onClose: () => void
  editItem?: UploadedMedia
  audioOnly?: boolean
  onAudioUploaded?: (tracks: SavedAudioTrack[]) => void
  onVisualUploaded?: (items: UploadedMedia[]) => void
  /** Keep files preloaded by Media Manager drag-and-drop instead of clearing them on mount. */
  preserveQueuedFiles?: boolean
  /** Files dropped on the Media Library before the dialog opened (for example fonts, which the media queue does not take). */
  initialFiles?: File[]
}

export function MediaUploadModal({
  onClose, editItem, audioOnly = false, onAudioUploaded, onVisualUploaded, preserveQueuedFiles = false, initialFiles,
}: MediaUploadModalProps) {
  const isEdit = !!editItem
  const notificationPage = useNotificationPage()
  /** Success card in the page's Notifications drawer; a dialog opened outside any page has no drawer to post to. */
  const notifyUploaded = useCallback((title: string, message: string) => {
    if (notificationPage) notify(notificationPage, { tone: 'success', title, message })
  }, [notificationPage])

  const [uploadError, setUploadError] = useState<string | null>(null)

  const {
    uploadQueue,
    addFilesToUploadQueue,
    removeUploadQueueItem,
    clearUploadQueue,
    uploadDrafts,
    activeUploadDraftKey,
    analyzingAudioTempIds,
    setActiveUploadDraftKey,
    applyUploadDraftToAllQueued,
    setUploadDraftRole,
    setUploadDraftTitle,
    setUploadDraftDescription,
    setUploadDraftTags,
    setUploadDraftCollections,
    setUploadDraftMetadata,
    replaceUploadDraftMetadata,
    setUploadDraftAudioArtist,
    setUploadDraftAudioGenre,
    setUploadDraftAudioBpm,
    setUploadDraftAudioMusicalKey,
    resetUploadDraft,
    uploadQueuedMedia,
    saveMediaEdits,
    collections,
    createCollection,
    loadCollections,
    loadError,
    clearLoadError,
    items,
    mutationStates,
    retryMediaMutation,
    reapplyMediaMutation,
    clearMediaMutation,
  } = useMediaStore(useShallow(state => ({
    uploadQueue: state.uploadQueue,
    addFilesToUploadQueue: state.addFilesToUploadQueue,
    removeUploadQueueItem: state.removeUploadQueueItem,
    clearUploadQueue: state.clearUploadQueue,
    uploadDrafts: state.uploadDrafts,
    activeUploadDraftKey: state.activeUploadDraftKey,
    analyzingAudioTempIds: state.analyzingAudioTempIds,
    setActiveUploadDraftKey: state.setActiveUploadDraftKey,
    applyUploadDraftToAllQueued: state.applyUploadDraftToAllQueued,
    setUploadDraftRole: state.setUploadDraftRole,
    setUploadDraftTitle: state.setUploadDraftTitle,
    setUploadDraftDescription: state.setUploadDraftDescription,
    setUploadDraftTags: state.setUploadDraftTags,
    setUploadDraftCollections: state.setUploadDraftCollections,
    setUploadDraftMetadata: state.setUploadDraftMetadata,
    replaceUploadDraftMetadata: state.replaceUploadDraftMetadata,
    setUploadDraftAudioArtist: state.setUploadDraftAudioArtist,
    setUploadDraftAudioGenre: state.setUploadDraftAudioGenre,
    setUploadDraftAudioBpm: state.setUploadDraftAudioBpm,
    setUploadDraftAudioMusicalKey: state.setUploadDraftAudioMusicalKey,
    resetUploadDraft: state.resetUploadDraft,
    uploadQueuedMedia: state.uploadQueuedMedia,
    saveMediaEdits: state.saveMediaEdits,
    collections: state.collections,
    createCollection: state.createCollection,
    loadCollections: state.loadCollections,
    loadError: state.loadError,
    clearLoadError: state.clearLoadError,
    items: state.items,
    mutationStates: state.mutationStates,
    retryMediaMutation: state.retryMediaMutation,
    reapplyMediaMutation: state.reapplyMediaMutation,
    clearMediaMutation: state.clearMediaMutation,
  })))

  const inlineError = uploadError || (isEdit ? loadError : null)
  const uploadDraft = uploadDrafts[activeUploadDraftKey ?? ''] ?? DEFAULT_UPLOAD_DRAFT
  const activeQueueItem = uploadQueue.find(q => q.tempId === activeUploadDraftKey) ?? null

  const editMutation = editItem ? mutationStates[mediaMutationKey(editItem.id, 'edit')] : undefined
  const canonicalEditItem = editItem ? items.find(item => item.id === editItem.id) ?? editItem : undefined

  // Local display metadata keyed by tempId — only for thumbnail/dims in file list
  const [displayMeta, setDisplayMeta] = useState<Map<string, EntryDisplay>>(new Map())
  // Whether the currently-selected file's background BPM analysis is still running
  const analyzingAudio = activeUploadDraftKey !== null && analyzingAudioTempIds.has(activeUploadDraftKey)

  const [tagInput,  setTagInput]  = useState('')
  const [collInput, setCollInput] = useState('')
  const [dragOver,  setDragOver]  = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving,    setSaving]    = useState(false)
  const [bpmError,  setBpmError]  = useState('')
  const [progress, setProgress] = useState({ completed: 0, total: 0 })
  /** The media queue as it was when the upload began: finished files leave the store's queue but stay in the strip. */
  const [batch, setBatch] = useState<{ items: UploadQueueItem[]; drafts: Record<string, UploadDraft> } | null>(null)
  const [rasterSvgWarning, setRasterSvgWarning] = useState<{ file: File } | null>(null)

  // Fonts queued in this dialog. They are not media records, so they live here instead of the media store's upload queue.
  const [fontQueue, setFontQueue] = useState<FontQueueEntry[]>([])
  const [activeFontId, setActiveFontId] = useState<string | null>(null)
  const [fontPreviewText, setFontPreviewText] = useState('')
  const [fontPreviewReady, setFontPreviewReady] = useState<ReadonlySet<string>>(new Set())
  const registeredFacesRef = useRef(new Map<string, FontFace>())
  // 3D models (.glb) queued in this dialog. They are imported into the 3D Models library, not saved as media records.
  const [modelQueue, setModelQueue] = useState<ModelQueueEntry[]>([])
  const [activeModelId, setActiveModelId] = useState<string | null>(null)
  const modelInspectionsRef = useRef(new Map<string, AbortController>())
  const modelQueueRef = useRef<ModelQueueEntry[]>([])
  modelQueueRef.current = modelQueue
  const isFontQueue = !isEdit && fontQueue.length > 0
  const isModelQueue = !isEdit && modelQueue.length > 0
  const hasQueuedFiles = isFontQueue || isModelQueue || uploadQueue.length > 0
  const mediaQueue = batch?.items ?? uploadQueue
  // While uploading, looking at another file stays in the dialog: the store's selection must not land on a file it has already dropped.
  const [viewedId, setViewedId] = useState<string | null>(null)
  const shownKey = (batch ? viewedId : null) ?? activeUploadDraftKey
  const selectedMedia = mediaQueue.find(item => item.tempId === shownKey) ?? mediaQueue[0] ?? null
  const fileUrls = useFileUrls(isEdit ? [] : mediaQueue.filter(item => ['image', 'gif', 'svg'].includes(mediaKind(item))).map(item => item.file))
  const activeModel = modelQueue.find(entry => entry.id === activeModelId) ?? modelQueue[0] ?? null
  const activeFont = fontQueue.find(entry => entry.id === activeFontId) ?? fontQueue[0] ?? null

  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropRef = useRef<HTMLDivElement>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)

  useEffect(() => () => uploadAbortRef.current?.abort(), [])

  // Register each queued font as a temporary FontFace so the dialog can preview it, and drop the faces when entries leave the queue.
  useEffect(() => {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return
    const faces = registeredFacesRef.current
    const wanted = new Set(fontQueue.filter(entry => entry.details && !entry.fileError).map(entry => entry.id))
    for (const [id, face] of faces) {
      if (wanted.has(id)) continue
      document.fonts.delete(face)
      faces.delete(id)
      setFontPreviewReady(prev => { const next = new Set(prev); next.delete(id); return next })
    }
    for (const entry of fontQueue) {
      if (!wanted.has(entry.id) || faces.has(entry.id)) continue
      const placeholder = new FontFace(fontPreviewFamily(entry.id), 'local("sans-serif")')
      faces.set(entry.id, placeholder)
      void entry.file.arrayBuffer().then(async buffer => {
        const face = new FontFace(fontPreviewFamily(entry.id), buffer)
        await face.load()
        if (registeredFacesRef.current.get(entry.id) !== placeholder) return
        registeredFacesRef.current.set(entry.id, face)
        document.fonts.add(face)
        setFontPreviewReady(prev => new Set(prev).add(entry.id))
      }).catch(() => { registeredFacesRef.current.delete(entry.id) })
    }
  }, [fontQueue])
  useEffect(() => () => {
    for (const face of registeredFacesRef.current.values()) document.fonts?.delete(face)
    registeredFacesRef.current.clear()
  }, [])
  useEffect(() => () => {
    modelInspectionsRef.current.forEach(controller => controller.abort())
    modelInspectionsRef.current.clear()
    modelQueueRef.current.forEach(entry => { if (entry.thumbnailUrl) URL.revokeObjectURL(entry.thumbnailUrl) })
  }, [])

  useEffect(() => {
    clearLoadError()
    loadCollections()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Reset queue and draft on every fresh open so prior upload values don't
  // persist — but not when preserving already-queued files, since their
  // per-file drafts were already seeded (title/role/etc.) when they were queued.
  useEffect(() => {
    if (!isEdit && !preserveQueuedFiles) {
      clearUploadQueue()
      resetUploadDraft()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Files dropped on the manager are queued before this modal mounts. Hydrate
  // their display metadata without rebuilding or duplicating the upload queue.
  useEffect(() => {
    if (isEdit || !preserveQueuedFiles || uploadQueue.length === 0) return
    let cancelled = false
    void Promise.all(uploadQueue.map(async item => [item.tempId, await readDisplayMeta(item)] as const)).then(entries => {
      if (!cancelled) setDisplayMeta(new Map(entries))
    })
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-fill draft from editItem when in edit mode
  useEffect(() => {
    if (!editItem) return
    setUploadDraftRole(editItem.mediaRole)
    setUploadDraftTitle(editItem.title ?? '')
    setUploadDraftDescription(editItem.description ?? '')
    setUploadDraftTags([...editItem.tags])
    setUploadDraftCollections([...editItem.collectionIds])
    replaceUploadDraftMetadata(editItem.metadata)
    return () => { resetUploadDraft() }
  }, [editItem?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Close on Escape (unless busy)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading && !saving) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, uploading, saving])

  const handleRoleChange = (role: MediaRole) => {
    setUploadDraftRole(role)
    setUploadDraftMetadata({ hasAlpha: roleImpliesAlpha(role) })
  }

  const addFontFiles = useCallback(async (files: File[]) => {
    const entries: FontQueueEntry[] = files.map(file => ({
      id: `font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      details: null,
      fileError: null,
      name: '',
      description: '',
      tags: [],
      collectionIds: [],
      status: 'ready',
    }))
    setFontQueue(prev => [...prev, ...entries])
    setActiveFontId(current => current ?? entries[0]?.id ?? null)
    await Promise.all(entries.map(async entry => {
      try {
        const details = await describeFontFile(entry.file)
        setFontQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, details, name: item.name || details.name } : item)))
      } catch (error) {
        setFontQueue(prev => prev.map(item => (item.id === entry.id
          ? { ...item, fileError: error instanceof Error ? error.message : 'This font could not be read.', name: item.name || item.file.name.replace(/\.[^.]+$/, '') }
          : item)))
      }
    }))
  }, [])

  // Each GLB is fully checked (container, budgets, a real decode, a thumbnail) as soon as it is queued, so a bad file is reported before the upload.
  const addModelFiles = useCallback(async (files: File[]) => {
    const entries: ModelQueueEntry[] = files.filter(isModelUploadFile).map(file => ({
      id: `model-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      file, inspection: null, fileError: null, thumbnailUrl: null,
      name: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(), description: '', tags: [], collectionIds: [], status: 'ready' as const,
    }))
    setModelQueue(prev => [...prev, ...entries])
    setActiveModelId(current => current ?? entries[0]?.id ?? null)
    const { inspectModelFile } = await import('../../features/models/import/modelImport')
    // One at a time: each decode holds the model's textures in memory until it finishes.
    for (const entry of entries) {
      const controller = new AbortController()
      modelInspectionsRef.current.set(entry.id, controller)
      try {
        const inspection = await inspectModelFile(entry.file, controller.signal, files.filter(file => !isModelUploadFile(file)))
        if (controller.signal.aborted) continue
        const thumbnailUrl = inspection.thumbnail ? URL.createObjectURL(inspection.thumbnail) : null
        setModelQueue(prev => {
          if (!prev.some(item => item.id === entry.id)) { if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl); return prev }
          return prev.map(item => (item.id === entry.id ? { ...item, inspection, thumbnailUrl } : item))
        })
      } catch (error) {
        if (controller.signal.aborted) continue
        setModelQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, fileError: error instanceof Error ? error.message : 'This model could not be read.' } : item)))
      } finally { modelInspectionsRef.current.delete(entry.id) }
    }
  }, [])

  const addFiles = useCallback(async (files: File[]) => {
    const modelProblem = explainModelSelection({ files, mediaQueued: uploadQueue.length, fontsQueued: fontQueue.length, modelsQueued: modelQueue.length, audioOnly })
    if (modelProblem) { setUploadError(modelProblem); return }
    if (isModelBatch(files)) {
      setUploadError(null)
      await addModelFiles(files)
      return
    }
    const selectionProblem = explainFontSelection({ files, mediaQueued: uploadQueue.length, fontsQueued: fontQueue.length, audioOnly })
    if (selectionProblem) { setUploadError(selectionProblem); return }
    if (files.length > 0 && files.every(isFontUploadFile)) {
      setUploadError(null)
      await addFontFiles(files)
      return
    }
    const valid = audioOnly
      ? files.filter(file => isAudioFile(file))
      : files.filter(f =>
          f.type.startsWith('image/') || f.type.startsWith('video/') || f.type.startsWith('audio/') ||
          /\.(png|jpe?g|gif|webp|svg|mp4|mov|webm|mp3|wav|aiff?|m4a|ogg|flac)$/i.test(f.name)
        )
    if (!valid.length) {
      setUploadError('No supported files were selected.')
      return
    }
    const kinds = new Set(valid.map(file => isAudioFile(file) ? 'audio' : 'visual'))
    const queuedKind = uploadQueue[0] ? (uploadQueue[0].isAudio ? 'audio' : 'visual') : null
    if (kinds.size > 1 || (queuedKind && !kinds.has(queuedKind))) {
      setUploadError('Upload audio and visual files in separate batches so each receives the correct metadata.')
      return
    }

    setUploadError(null)

    // Screen SVG files for raster-only content before queuing
    const safeFiles: File[] = []
    for (const f of valid) {
      const isSvg = f.type === 'image/svg+xml' || isSvgFilename(f.name)
      if (isSvg) {
        try {
          const rawSvg = await f.text()
          const analysis = analyzeSvgCapabilities(rawSvg)
          if (analysis.isValidSvg && !analysis.hasVectorGeometry &&
              (analysis.hasEmbeddedRaster || analysis.hasExternalRaster)) {
            // Raster-only SVG: pause and show warning for this file
            setRasterSvgWarning({ file: f })
            // Queue the files already cleared as safe
            if (safeFiles.length > 0) {
              const prevLen2 = uploadQueue.length
              addFilesToUploadQueue(safeFiles)
              const newMeta2 = new Map<string, EntryDisplay>()
              await Promise.all(safeFiles.map(async (_, i) => {
                const item = useMediaStore.getState().uploadQueue[prevLen2 + i]
                if (item) newMeta2.set(item.tempId, await readDisplayMeta(item))
              }))
              setDisplayMeta(prev => {
                const next = new Map(prev)
                newMeta2.forEach((v, k) => next.set(k, v))
                return next
              })
            }
            return
          }
        } catch {
          // Can't read file — proceed with upload as-is
        }
      }
      safeFiles.push(f)
    }

    // No raster SVGs found — proceed with all valid files (safeFiles === valid at this point)
    const filesToQueue = safeFiles

    // Add to store queue first to get tempIds
    const prevLen = uploadQueue.length
    addFilesToUploadQueue(filesToQueue)

    // Build display metadata async
    const newMeta = new Map<string, EntryDisplay>()
    await Promise.all(filesToQueue.map(async (_, i) => {
      const item = useMediaStore.getState().uploadQueue[prevLen + i]
      if (item) newMeta.set(item.tempId, await readDisplayMeta(item))
    }))

    setDisplayMeta(prev => {
      const next = new Map(prev)
      newMeta.forEach((v, k) => next.set(k, v))
      return next
    })
  }, [audioOnly, uploadQueue.length, fontQueue.length, modelQueue.length, addFontFiles, addModelFiles, addFilesToUploadQueue]) // eslint-disable-line react-hooks/exhaustive-deps

  // Files handed in by the Media Library's drop zone go through the same checks and queues as files chosen inside the dialog.
  useEffect(() => {
    if (!isEdit && initialFiles && initialFiles.length > 0) void addFiles(initialFiles)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const removeEntry = (tempId: string) => {
    removeUploadQueueItem(tempId)
    setDisplayMeta(prev => {
      const next = new Map(prev)
      next.delete(tempId)
      return next
    })
  }

  const clearAll = () => {
    setUploadError(null)
    clearUploadQueue()
    setDisplayMeta(new Map())
    setFontQueue([])
    setActiveFontId(null)
    modelInspectionsRef.current.forEach(controller => controller.abort())
    modelInspectionsRef.current.clear()
    modelQueueRef.current.forEach(entry => { if (entry.thumbnailUrl) URL.revokeObjectURL(entry.thumbnailUrl) })
    setModelQueue([])
    setActiveModelId(null)
  }

  const removeFontEntry = (id: string) => {
    setFontQueue(prev => prev.filter(entry => entry.id !== id))
    setActiveFontId(current => (current === id ? null : current))
  }
  const removeModelEntry = (id: string) => {
    modelInspectionsRef.current.get(id)?.abort()
    const removed = modelQueue.find(entry => entry.id === id)
    if (removed?.thumbnailUrl) URL.revokeObjectURL(removed.thumbnailUrl)
    setModelQueue(prev => prev.filter(entry => entry.id !== id))
    setActiveModelId(current => (current === id ? null : current))
  }
  const patchActiveModel = (patch: Partial<ModelQueueEntry>) => {
    if (!activeModel) return
    setModelQueue(prev => prev.map(entry => (entry.id === activeModel.id ? { ...entry, ...patch } : entry)))
  }
  const patchActiveFont = (patch: Partial<FontQueueEntry>) => {
    if (!activeFont) return
    setFontQueue(prev => prev.map(entry => (entry.id === activeFont.id ? { ...entry, ...patch } : entry)))
  }

  // Tags
  // Tags and collections edit whichever item the form is showing: the active font when fonts are queued, otherwise the media draft.
  const currentTags: string[] = isModelQueue ? (activeModel?.tags ?? []) : isFontQueue ? (activeFont?.tags ?? []) : uploadDraft.tags
  const currentCollectionIds: string[] = isModelQueue ? (activeModel?.collectionIds ?? []) : isFontQueue ? (activeFont?.collectionIds ?? []) : uploadDraft.collectionIds
  const setCurrentTags = (tags: string[]) => { if (isModelQueue) patchActiveModel({ tags }); else if (isFontQueue) patchActiveFont({ tags }); else setUploadDraftTags(tags) }
  const setCurrentCollectionIds = (ids: string[]) => { if (isModelQueue) patchActiveModel({ collectionIds: ids }); else if (isFontQueue) patchActiveFont({ collectionIds: ids }); else setUploadDraftCollections(ids) }

  const addTag = (raw: string) => {
    const tag = normalizeTag(raw)
    if (tag && !currentTags.includes(tag)) setCurrentTags([...currentTags, tag])
    setTagInput('')
  }
  const removeTag = (t: string) => setCurrentTags(currentTags.filter(x => x !== t))

  const handleTagKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); if (tagInput.trim()) addTag(tagInput) }
    if (e.key === 'Backspace' && !tagInput && currentTags.length) {
      setCurrentTags(currentTags.slice(0, -1))
    }
  }

  // Collections
  const filteredColls = collections.filter(c =>
    c.name.toLowerCase().includes(collInput.toLowerCase()) && !currentCollectionIds.includes(c.id)
  )
  const addCollection = (id: string) => {
    setCurrentCollectionIds([...currentCollectionIds, id])
    setCollInput('')
  }
  const removeCollection = (id: string) =>
    setCurrentCollectionIds(currentCollectionIds.filter(x => x !== id))

  // "Create" is offered unless a collection with that exact name (ignoring case) already exists, selected or not.
  const collectionDropdownOptions = collInput.trim()
    ? [
        ...filteredColls.map(collection => ({ value: collection.id, label: collection.name })),
        ...(findCollectionByName(collections, collInput) ? [] : [{ value: '__create_collection__', label: `+ Create "${normalizeCollectionName(collInput)}"` }]),
      ]
    : []

  const handleCollectionDropdownChange = async (value: string) => {
    if (value !== '__create_collection__') {
      addCollection(value)
      return
    }
    const newId = await createCollection(normalizeCollectionName(collInput))
    if (newId) addCollection(newId)
  }

  // BPM validation
  const handleBpmChange = (v: string) => {
    setUploadDraftAudioBpm(v)
    if (v && (isNaN(parseFloat(v)) || parseFloat(v) <= 0)) {
      setBpmError('BPM must be a positive number')
    } else {
      setBpmError('')
    }
  }

  // Fonts go through the Font Library's own upload (storage + font_assets row), one at a time.
  const handleFontUpload = async () => {
    const pending = fontQueue.filter(isFontEntryUploadable)
    if (pending.length === 0) return
    setUploading(true)
    setUploadError(null)
    clearLoadError()
    setProgress({ completed: 0, total: pending.length })
    let completed = 0
    let failed = 0
    let firstUploadedName = ''
    for (const entry of pending) {
      setFontQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, status: 'uploading', uploadError: undefined } : item)))
      const id = await useReactStore.getState().uploadOscillatorFont(entry.file, {
        name: entry.name,
        description: entry.description,
        tags: entry.tags,
        collectionIds: entry.collectionIds,
      })
      if (id) {
        completed += 1
        if (!firstUploadedName) firstUploadedName = entry.name.trim() || entry.file.name
        setFontQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, status: 'done' } : item)))
      } else {
        failed += 1
        const reason = useReactStore.getState().fontUploadError ?? 'The font could not be uploaded.'
        setFontQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, status: 'error', uploadError: reason } : item)))
      }
      setProgress({ completed: completed + failed, total: pending.length })
    }
    setUploading(false)
    if (completed > 0) {
      notifyUploaded(
        completed === 1 ? 'Font uploaded' : 'Fonts uploaded',
        completed === 1 ? `"${firstUploadedName}" was added to your font library.` : `${completed} fonts were added to your font library.`,
      )
    }
    if (failed === 0) { onClose(); return }
    setUploadError(completed > 0
      ? `${completed} font${completed === 1 ? '' : 's'} uploaded. ${failed} failed and can be retried.`
      : (useReactStore.getState().fontUploadError ?? 'The font could not be uploaded.'))
  }

  // GLBs are stored as imported models (original bytes, thumbnail, measured stats), one at a time, each with its own result.
  const handleModelUpload = async () => {
    const pending = modelQueue.filter(isModelEntryUploadable)
    if (pending.length === 0) return
    const controller = new AbortController()
    uploadAbortRef.current = controller
    setUploading(true)
    setUploadError(null)
    clearLoadError()
    setProgress({ completed: 0, total: pending.length })
    const { importGlbModel } = await import('../../features/models/import/glbImport')
    let completed = 0
    let failed = 0
    let firstName = ''
    let lastReason = ''
    for (const entry of pending) {
      if (controller.signal.aborted) break
      setModelQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, status: 'uploading', uploadError: undefined } : item)))
      try {
        await importGlbModel(entry.inspection!, {
          name: entry.name, description: entry.description.trim() || null, tags: entry.tags, collectionIds: entry.collectionIds,
        }, { signal: controller.signal })
        completed += 1
        if (!firstName) firstName = entry.name.trim() || entry.file.name
        setModelQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, status: 'done' } : item)))
        // The 3D Models grid reloads when this changes, so the new model appears without a manual refresh.
        useModelEditorStore.setState(state => ({ libraryRevision: state.libraryRevision + 1 }))
      } catch (error) {
        failed += 1
        lastReason = error instanceof Error ? error.message : 'The model could not be imported.'
        setModelQueue(prev => prev.map(item => (item.id === entry.id ? { ...item, status: 'error', uploadError: lastReason } : item)))
      }
      setProgress({ completed: completed + failed, total: pending.length })
    }
    uploadAbortRef.current = null
    setUploading(false)
    if (completed > 0) {
      notifyUploaded(
        completed === 1 ? 'Model imported' : 'Models imported',
        completed === 1 ? `"${firstName}" was added to your Models.` : `${completed} models were added to your Models.`,
      )
    }
    if (failed === 0 && !controller.signal.aborted) { onClose(); return }
    setUploadError(completed > 0
      ? `${completed} model${completed === 1 ? '' : 's'} imported. ${failed} failed and can be retried.`
      : (lastReason || 'The model import was cancelled.'))
  }

  // Upload
  const handleUpload = async () => {
    if (isModelQueue) { await handleModelUpload(); return }
    if (isFontQueue) { await handleFontUpload(); return }
    if (!uploadQueue.length || bpmError) return
    const controller = new AbortController()
    uploadAbortRef.current = controller
    setUploading(true)
    setUploadError(null)
    clearLoadError()
    setProgress({ completed: 0, total: uploadQueue.length })
    setViewedId(null)
    setBatch({ items: uploadQueue, drafts: uploadDrafts })
    setDisplayMeta(prev => {
      const next = new Map(prev)
      next.forEach((value, key) => next.set(key, { ...value, status: 'ready', errorMsg: undefined }))
      return next
    })

    const visualOperations = new Set(uploadQueue.filter(item => !item.isAudio).map(item => item.operationId).filter(Boolean))
    const beforeIds = new Set(useAudioStore.getState().savedTracks.map(track => track.dbId))
    const queuedAudio = uploadQueue.every(q => q.isAudio)
    const queuedName = uploadQueue[0]?.file.name ?? ''
    try {
      const result = await uploadQueuedMedia({
        signal: controller.signal,
        onProgress: event => {
          setProgress({ completed: event.completed, total: event.total })
          setDisplayMeta(prev => {
            const next = new Map(prev)
            const current = next.get(event.tempId)
            if (current) next.set(event.tempId, { ...current, status: event.status, phase: event.phase, errorMsg: event.error })
            return next
          })
        },
      })
      const uploadedMedia = useMediaStore.getState().items.filter(item => item.uploadOperationId && visualOperations.has(item.uploadOperationId) && item.dbId && !item.uploading && !item.uploadError)
      if (uploadedMedia.length) onVisualUploaded?.(uploadedMedia)
      const uploadedTracks = useAudioStore.getState().savedTracks.filter(track => !beforeIds.has(track.dbId))
      if (uploadedTracks.length > 0) onAudioUploaded?.(uploadedTracks)

      if (result.succeeded > 0) {
        const noun = queuedAudio ? 'audio' : 'media'
        notifyUploaded(
          result.succeeded === 1 ? (queuedAudio ? 'Audio uploaded' : 'Media uploaded') : (queuedAudio ? 'Audio tracks uploaded' : 'Media items uploaded'),
          result.succeeded === 1 && result.total === 1
            ? `"${queuedName}" was uploaded to your ${noun} library.`
            : `${result.succeeded} ${queuedAudio ? 'audio track' : 'media item'}${result.succeeded === 1 ? ' was' : 's were'} uploaded to your ${noun} library.`,
        )
      }

      if (result.failures.length > 0) {
        setUploadError(result.succeeded > 0
          ? `${result.succeeded} file${result.succeeded === 1 ? '' : 's'} uploaded. ${result.failures.length} failed and can be retried.`
          : result.failures[0].error)
        return
      }

      onClose()
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'The upload workflow stopped unexpectedly. Retry the remaining queued files.')
    } finally {
      uploadAbortRef.current = null
      setUploading(false)
      setBatch(null)
    }
  }

  // Save edits (edit mode only)
  const handleSave = async () => {
    if (!editItem) return
    setSaving(true)
    clearLoadError()
    try {
      const saved = await saveMediaEdits(editItem.id, {
        role:          uploadDraft.role,
        title:         uploadDraft.title,
        description:   uploadDraft.description,
        tags:          uploadDraft.tags,
        collectionIds: uploadDraft.collectionIds,
        metadata:      uploadDraft.metadata,
      })
      if (saved) onClose()
    } finally {
      setSaving(false)
    }
  }

  const handleRetryEdit = async () => {
    if (!editItem) return
    setSaving(true)
    try {
      const saved = await retryMediaMutation(editItem.id, 'edit')
      if (saved) onClose()
    } finally {
      setSaving(false)
    }
  }

  const handleReapplyEdit = async () => {
    if (!editItem) return
    setSaving(true)
    try {
      const saved = await reapplyMediaMutation(editItem.id, 'edit')
      if (saved) onClose()
    } finally {
      setSaving(false)
    }
  }

  const handleUseServerVersion = () => {
    if (!editItem || !canonicalEditItem) return
    setUploadDraftRole(canonicalEditItem.mediaRole)
    setUploadDraftTitle(canonicalEditItem.title ?? '')
    setUploadDraftDescription(canonicalEditItem.description ?? '')
    setUploadDraftTags([...canonicalEditItem.tags])
    setUploadDraftCollections([...canonicalEditItem.collectionIds])
    replaceUploadDraftMetadata(canonicalEditItem.metadata)
    clearMediaMutation(editItem.id, 'edit')
  }

  // Drag-drop
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false)
    addFiles(Array.from(e.dataTransfer.files))
  }

  // Computed display info from the currently-selected queue item
  const activeMeta   = activeQueueItem ? displayMeta.get(activeQueueItem.tempId) : undefined
  const detectedRes  = activeMeta?.width && activeMeta?.height ? `${activeMeta.width} × ${activeMeta.height}` : undefined
  const detectedDur  = activeMeta?.duration !== undefined ? activeMeta.duration.toFixed(2) : undefined

  const busy      = uploading || saving || editMutation?.status === 'pending'
  const canUpload = isModelQueue
    ? !busy && modelQueue.some(isModelEntryUploadable)
    : isFontQueue
    ? !busy && fontQueue.some(isFontEntryUploadable)
    : uploadQueue.length > 0 && !busy && !bpmError
  const canSave   = !busy

  // ── Additional Info item renderer ──────────────────────────────────────
  const adItem = (label: React.ReactNode, content: React.ReactNode, spanTwo = false) => (
    <div className={spanTwo ? 'mum-addinfo-item mum-addinfo-item--span2' : 'mum-addinfo-item'}>
      <div className="mum-addinfo-label">{label}</div>
      {content}
    </div>
  )
  const durContent    = <DreamVizTextInput id="mum-duration" className="mum-addinfo-input" type="number" min="0" step="0.01" placeholder="—" value={detectedDur ?? (uploadDraft.metadata.duration ?? '')} readOnly={detectedDur !== undefined} onChange={e => { if (detectedDur === undefined) setUploadDraftMetadata({ duration: parseFloat(e.target.value) || undefined }) }} />
  const resContent    = <DreamVizTextInput id="mum-resolution" className="mum-addinfo-input" placeholder="—" value={detectedRes ?? (uploadDraft.metadata.width && uploadDraft.metadata.height ? `${uploadDraft.metadata.width} × ${uploadDraft.metadata.height}` : '')} readOnly />
  const fpsContent    = <DreamVizTextInput id="mum-fps" className="mum-addinfo-input" type="number" min="1" max="240" placeholder="e.g. 30" value={uploadDraft.metadata.fps ?? ''} onChange={e => setUploadDraftMetadata({ fps: parseFloat(e.target.value) || undefined })} />
  const bpmContent    = <DreamVizTextInput id="mum-bpm" className="mum-addinfo-input" type="number" min="20" max="300" placeholder="e.g. 128" value={uploadDraft.metadata.bpm ?? ''} onChange={e => setUploadDraftMetadata({ bpm: parseFloat(e.target.value) || undefined })} />
  const loopContent   = <label className="mum-toggle"><IconMorphCheckbox aria-label="Loopable" checked={uploadDraft.metadata.loopable ?? false} onChange={e => setUploadDraftMetadata({ loopable: e.target.checked })} /></label>
  const alphaContent  = <label className="mum-toggle"><IconMorphCheckbox aria-label="Has alpha" checked={uploadDraft.metadata.hasAlpha ?? false} onChange={e => setUploadDraftMetadata({ hasAlpha: e.target.checked })} /></label>
  const keyContent    = (
    <div className="mum-select-wrap--sm">
      <UnderlineDropdown
        triggerId="mum-key"
        value={uploadDraft.metadata.key ?? ''}
        onChange={value => setUploadDraftMetadata({ key: value || undefined })}
        options={[{ value: '', label: '—' }, ...MUSICAL_KEYS.map(k => ({ value: k, label: k }))]}
        ariaLabel="Key"
        menuLabel="Key"
        size="compact"
        showDescriptions={false}
      />
    </div>
  )
  const energyContent = (
    <div className="mum-select-wrap--sm">
      <UnderlineDropdown
        triggerId="mum-energy"
        value={uploadDraft.metadata.energy ?? ''}
        onChange={value => setUploadDraftMetadata({ energy: (value as MediaEnergy) || undefined })}
        options={[{ value: '', label: '—' }, ...(Object.keys(ENERGY_LABELS) as MediaEnergy[]).map(k => ({ value: k, label: ENERGY_LABELS[k] }))]}
        ariaLabel="Energy"
        menuLabel="Energy"
        size="compact"
        showDescriptions={false}
      />
    </div>
  )

  // Which Media Role options could ever actually apply to the file being
  // uploaded/edited — e.g. a PNG can never be "Background Video" and a JPEG
  // can never be "Transparent Element" (no alpha channel). Falls back to the
  // full list before any file is queued, since there's nothing yet to check
  // against.
  const roleFormat = editItem
    ? { ...getMediaFormatInfo(editItem.mimeType ?? '', editItem.name), isVideo: editItem.type === 'video' }
    : activeQueueItem
      ? getMediaFormatInfo(activeQueueItem.file.type, activeQueueItem.file.name)
      : null
  const compatibleRoles = roleFormat ? getCompatibleMediaRoles(roleFormat) : VISUAL_MEDIA_ROLES
  // Additional Info shows only the fields that can describe the file being edited (a PNG has no duration, FPS or tempo).
  const metadataFileSource = editItem
    ? { mimeType: editItem.mimeType ?? '', name: editItem.name }
    : activeQueueItem
      ? { mimeType: activeQueueItem.file.type, name: activeQueueItem.file.name }
      : uploadQueue[0]
        ? { mimeType: uploadQueue[0].file.type, name: uploadQueue[0].file.name }
        : null
  const metadataFields = metadataFileSource ? getMediaMetadataFields(metadataFileSource.mimeType, metadataFileSource.name) : null

  // ── Raster SVG warning handler ──────────────────────────────────────────────
  const handleRasterSvgContinue = useCallback(async () => {
    if (!rasterSvgWarning) return
    const { file } = rasterSvgWarning
    setRasterSvgWarning(null)
    const prevLen = uploadQueue.length
    addFilesToUploadQueue([file])
    const queue = useMediaStore.getState().uploadQueue
    const item  = queue[prevLen]
    if (item) {
      const meta = await readDisplayMeta(item)
      setDisplayMeta(prev => new Map(prev).set(item.tempId, meta))
    }
  }, [rasterSvgWarning, uploadQueue.length, addFilesToUploadQueue])

  const rasterDialog = rasterSvgWarning && (
    <ConfirmDialog
      title="SVG Contains Only a Raster Image"
      message={<><strong>{rasterSvgWarning.file.name}</strong> wraps an embedded raster image rather than vector paths. It can still be uploaded and rendered as Original Artwork, but cannot be used as a Reactive Path glyph.</>}
      confirmLabel="Continue Upload"
      danger={false}
      iconTone="neutral"
      confirmTone="primary"
      dismissible={false}
      onConfirm={handleRasterSvgContinue}
      onCancel={() => setRasterSvgWarning(null)}
    />
  )

  const tagsControl = (
    <>
      <DreamVizTextInput
        id="mum-tags-input"
        className="mum-chip-input"
        placeholder="Type to add tags…"
        value={tagInput}
        onChange={e => setTagInput(formatTagTyping(e.target.value))}
        onKeyDown={handleTagKey}
        onBlur={() => { if (tagInput.trim()) addTag(tagInput) }}
      />
    </>
  )
  const collectionsControl = (
    <Dropdown
      id="media-collections"
      searchable
      searchValue={collInput}
      onSearchChange={setCollInput}
      value={null}
      options={collectionDropdownOptions}
      onChange={value => { void handleCollectionDropdownChange(value) }}
      placeholder={isEdit ? 'Type to search or create…' : 'Add to a collection…'}
      ariaLabel="Collections"
      menuLabel="Collections"
      size="compact"
      maxMenuHeight={260}
      showDescriptions={false}
      className="mum-collections-dropdown dv-underline-dropdown"
    />
  )
  const tagChips = <TagChips tags={currentTags} onRemove={removeTag} />
  const collectionChips = <CollectionChips ids={currentCollectionIds} collections={collections} onRemove={removeCollection} />

  const dismiss = () => { if (!busy) onClose() }

  // ── Edit mode: the saved record's details, without the file side ───────────
  if (isEdit) {
    return (
      <div className="mum-backdrop" onClick={e => { if (e.target === e.currentTarget) dismiss() }}>
        <div className="mum-modal" role="dialog" aria-modal="true" aria-label="Media Upload">
          <div className="mum-header">
            <div>
              <div className="mum-title">
                <AppIcon kind="upload" className="mum-title-icon" />
                EDIT MEDIA
              </div>
            </div>
            <button className="mum-close" onClick={dismiss} aria-label="Close"><AppIcon kind="close" size={14} /></button>
          </div>

          <div className="mum-body">
            <div className="mum-right">
              <div className="mum-field">
                <label className="mum-field-label" htmlFor="mum-role">MEDIA ROLE<span className="mum-req">*</span></label>
                <UnderlineDropdown
                  triggerId="mum-role"
                  value={uploadDraft.role}
                  onChange={value => handleRoleChange(value as MediaRole)}
                  options={compatibleRoles.map(r => ({ value: r, label: MEDIA_ROLE_LABELS[r] }))}
                  ariaLabel="Media Role"
                  menuLabel="Media Role"
                  size="compact"
                  showDescriptions={false}
                />
              </div>
              <div className="mum-field">
                <label className="mum-field-label" htmlFor="mum-title">TITLE <span className="mum-opt">*</span></label>
                <DreamVizTextInput id="mum-title" className="mum-input" placeholder="e.g. Portal Loop Alpha" maxLength={160} value={uploadDraft.title} onChange={e => setUploadDraftTitle(e.target.value)} />
              </div>
              <div className="mum-field">
                <label className="mum-field-label" htmlFor="mum-description">DESCRIPTION <span className="mum-opt">*</span></label>
                <textarea id="mum-description" className="dv-text-input mum-textarea" rows={3} placeholder="Describe this media…" value={uploadDraft.description} onChange={e => setUploadDraftDescription(e.target.value)} />
              </div>
              <div className="mum-fields-row">
                <div className="mum-field">
                  <label className="mum-field-label" htmlFor="mum-tags-input">TAGS</label>
                  {tagsControl}
                  {currentTags.length > 0 && <div className="mum-chip-field">{tagChips}</div>}
                </div>
                <div className="mum-field">
                  <label className="mum-field-label">COLLECTIONS</label>
                  {collectionsControl}
                  {currentCollectionIds.length > 0 && <div className="mum-chip-field">{collectionChips}</div>}
                </div>
              </div>
              {metadataFields && (
                <div className="mum-field">
                  <label className="mum-field-label">ADDITIONAL INFO</label>
                  <div className="mum-addinfo-grid mum-addinfo-grid--edit">
                    {metadataFields.duration && adItem('DURATION (SEC)', durContent, true)}
                    {metadataFields.resolution && adItem('RESOLUTION', resContent, true)}
                    {metadataFields.fps && adItem(<>FPS <span className="mum-opt">*</span></>, fpsContent, true)}
                    {metadataFields.bpm && adItem(<>BPM <span className="mum-opt">*</span></>, bpmContent, true)}
                    {metadataFields.hasAlpha && adItem('HAS ALPHA', alphaContent)}
                    {metadataFields.key && adItem(<>KEY <span className="mum-opt">*</span></>, keyContent)}
                    {metadataFields.loopable && adItem('LOOPABLE', loopContent)}
                    {metadataFields.energy && adItem('ENERGY', energyContent)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {editMutation?.status === 'conflict' && (() => {
            const notice = editConflictNotice(noticeName(canonicalEditItem?.title || canonicalEditItem?.name, 'Media', editItem?.id), editMutation.message)
            return (
              <DrawerNotice className="mum-conflict-panel" tone={notice.tone} role="alert" title={notice.title} details={reportedDetails(notice.reported)}>
                <p>{notice.message}</p>
                <div className="mum-conflict-actions">
                  <IconChipButton labeled disabled={saving} onClick={handleUseServerVersion}>Use Server Version</IconChipButton>
                  <IconChipButton labeled tone="primary" disabled={saving} onClick={handleReapplyEdit}>{saving ? 'Reapplying…' : 'Reapply My Changes'}</IconChipButton>
                </div>
              </DrawerNotice>
            )
          })()}
          {editMutation?.status === 'failed' && (() => {
            const notice = editNotSavedNotice(noticeName(canonicalEditItem?.title || canonicalEditItem?.name, 'Media', editItem?.id), editMutation.message?.trim())
            return (
              <DrawerNotice className="mum-conflict-panel" tone={notice.tone} role="alert" title={notice.title} details={reportedDetails(notice.reported)}>
                <p>{notice.message}</p>
                <div className="mum-conflict-actions">
                  <IconChipButton labeled tone="primary" disabled={saving} onClick={handleRetryEdit}>{saving ? 'Retrying…' : 'Retry Save'}</IconChipButton>
                </div>
              </DrawerNotice>
            )
          })()}

          {inlineError && <p className="mum-inline-error" role="alert">{inlineError}</p>}

          <div className="mum-footer mum-footer--edit">
            <IconChipButton labeled onClick={dismiss}>Cancel</IconChipButton>
            <IconChipButton labeled tone="primary" disabled={!canSave} onClick={handleSave}>{saving ? 'Saving…' : 'Save Changes'}</IconChipButton>
          </div>
        </div>
      </div>
    )
  }

  // ── Upload mode ────────────────────────────────────────────────────────────
  // Whatever is queued, the dialog shows the same thing: the selected file on the left, the same fields on the right.
  const mediaDraft = batch ? batch.drafts[selectedMedia?.tempId ?? ''] ?? DEFAULT_UPLOAD_DRAFT : uploadDraft
  const selectedKind: UploadFileKind | null = isModelQueue ? 'model' : isFontQueue ? 'font' : selectedMedia ? mediaKind(selectedMedia) : null

  const mediaArt = (item: UploadQueueItem): UploadArtSource => {
    const kind = mediaKind(item)
    if (kind === 'audio') return { kind: 'audio', peaks: (batch?.drafts ?? uploadDrafts)[item.tempId]?.audioInfo?.peaks }
    if (kind === 'video') return { kind: 'video', url: displayMeta.get(item.tempId)?.thumbnailUrl ?? null }
    return { kind: 'image', url: fileUrls.get(item.file) ?? null }
  }
  const fontArt = (entry: FontQueueEntry): UploadArtSource => ({ kind: 'font', family: fontPreviewReady.has(entry.id) ? fontPreviewFamily(entry.id) : undefined })
  const modelArt = (entry: ModelQueueEntry): UploadArtSource => ({ kind: 'model', url: entry.thumbnailUrl })

  const stripFiles: UploadStripFile[] = isModelQueue
    ? modelQueue.map(entry => {
      const error = entry.fileError ?? entry.uploadError
      const checking = !error && entry.inspection === null && entry.status === 'ready'
      return {
        id: entry.id, name: entry.file.name, art: modelArt(entry),
        status: error ? 'error' : checking ? 'uploading' : uploading || entry.status === 'done' ? entry.status : undefined,
        statusLabel: error ?? (checking ? 'Checking…' : entry.status === 'done' ? 'Done' : undefined),
      }
    })
    : isFontQueue
    ? fontQueue.map(entry => {
      const error = entry.fileError ?? entry.uploadError
      return {
        id: entry.id, name: entry.file.name, art: fontArt(entry),
        status: error ? 'error' : uploading || entry.status === 'done' ? entry.status : undefined,
        statusLabel: error ?? (entry.status === 'done' ? 'Done' : undefined),
      }
    })
    : mediaQueue.map(item => {
      const meta = displayMeta.get(item.tempId)
      const status = meta?.status ?? 'ready'
      return {
        id: item.tempId, name: item.file.name, art: mediaArt(item),
        status: uploading || status === 'error' || status === 'done' ? status : undefined,
        statusLabel: status === 'error' ? meta?.errorMsg ?? 'Failed' : status === 'done' ? 'Done' : status === 'uploading' ? PHASE_LABELS[meta?.phase ?? 'preparing'] ?? 'Uploading…' : undefined,
      }
    })

  const selectedId = isModelQueue ? activeModel?.id : isFontQueue ? activeFont?.id : selectedMedia?.tempId
  const selectFile = (id: string) => {
    setTagInput('')
    if (isModelQueue) setActiveModelId(id)
    else if (isFontQueue) setActiveFontId(id)
    else if (batch) setViewedId(id)
    else setActiveUploadDraftKey(id)
  }
  const removeSelected = () => {
    if (!selectedId) return
    if (isModelQueue) removeModelEntry(selectedId)
    else if (isFontQueue) removeFontEntry(selectedId)
    else removeEntry(selectedId)
  }
  const applyToAll = () => {
    if (isModelQueue) { if (activeModel) setModelQueue(prev => prev.map(entry => ({ ...entry, tags: [...activeModel.tags], collectionIds: [...activeModel.collectionIds] }))) }
    else if (isFontQueue) { if (activeFont) setFontQueue(prev => prev.map(entry => ({ ...entry, tags: [...activeFont.tags], collectionIds: [...activeFont.collectionIds] }))) }
    else applyUploadDraftToAllQueued()
  }

  // What the file is.
  let fileName = ''
  let preview: React.ReactNode = null
  let facts: Array<readonly [string, string]> = []
  let problems: React.ReactNode = null
  if (isModelQueue && activeModel) {
    const stats = activeModel.inspection?.stats
    const error = activeModel.fileError ?? activeModel.uploadError
    fileName = activeModel.file.name
    preview = <ModelUploadPreview key={activeModel.id} name={activeModel.name || activeModel.file.name} thumbnailUrl={activeModel.thumbnailUrl} checking={!activeModel.fileError && !activeModel.inspection} />
    facts = [
      ['FORMAT', fileFormat(activeModel.file.name)],
      ['FILE SIZE', formatModelBytes(activeModel.file.size)],
      ['TRIANGLES', stats ? stats.triangles.toLocaleString('en-US') : '—'],
      ['VERTICES', stats ? stats.vertices.toLocaleString('en-US') : '—'],
      ['MESHES', stats ? String(stats.meshes) : '—'],
      ['MATERIALS', stats?.materialCount ? String(stats.materialCount) : '—'],
      ['TEXTURES', stats?.imported ? (stats.imported.imageCount ? `${stats.imported.imageCount} · up to ${stats.imported.maxImageSide} px` : 'None') : '—'],
      ['DIMENSIONS', stats ? stats.bounds.max.map((n, i) => (n - stats.bounds.min[i]!).toFixed(2)).join(' × ') : '—'],
      ['GPU ESTIMATE', stats?.imported?.gpuBytesEstimate ? formatModelBytes(stats.imported.gpuBytesEstimate) : '—'],
      ['QUALITY', stats ? (stats.triangles > 40000 || (stats.imported?.maxImageSide ?? 0) > 4096 ? 'Auto / Performance' : 'Auto') : '—'],
    ]
    // A file that was rejected has no measurements; the reason goes where they would have been.
    if (activeModel.fileError) facts = facts.slice(0, 2)
    problems = <>
      {error && <div className="mum-file-error" role="alert">{error}</div>}
      {activeModel.inspection?.warnings.map(warning => <div key={warning} className="mum-font-note">{warning}</div>)}
    </>
  } else if (isFontQueue && activeFont) {
    const details = activeFont.details
    const error = activeFont.fileError ?? activeFont.uploadError
    fileName = activeFont.file.name
    preview = <div className="mum-upload-preview"><UploadArt art={fontArt(activeFont)} /></div>
    facts = [
      ['FORMAT', details?.format ?? fileFormat(activeFont.file.name)],
      ['FILE SIZE', formatFontBytes(details?.fileSize ?? activeFont.file.size)],
      ['FAMILY', details?.fontFamilyName ?? '—'],
      ['STYLE', details?.styleName ?? '—'],
      ['GLYPHS', details ? details.glyphCount.toLocaleString('en-US') : '—'],
    ]
    problems = error && <div className="mum-file-error" role="alert">{error}</div>
  } else if (selectedMedia && selectedKind) {
    const meta = displayMeta.get(selectedMedia.tempId)
    const audio = mediaDraft.audioInfo
    const resolution = meta?.width && meta.height ? `${meta.width} × ${meta.height}` : '—'
    const duration = meta?.duration ? fmtDur(meta.duration) : '—'
    fileName = selectedMedia.file.name
    preview = <div className="mum-upload-preview"><UploadArt art={mediaArt(selectedMedia)} /></div>
    facts = [
      ['FORMAT', fileFormat(selectedMedia.file.name)],
      ['FILE SIZE', fmtSize(selectedMedia.file.size)],
      ...(selectedKind === 'image' || selectedKind === 'gif'
        ? [['RESOLUTION', resolution], ['ALPHA CHANNEL', meta?.hasAlpha === undefined ? '—' : meta.hasAlpha ? 'Yes' : 'No']] as const
        : selectedKind === 'video'
        ? [['RESOLUTION', resolution], ['DURATION', duration]] as const
        : selectedKind === 'audio'
        ? [['DURATION', duration], ['SAMPLE RATE', audio ? `${Number((audio.sampleRate / 1000).toFixed(1))} kHz` : '—'], ['CHANNELS', !audio ? '—' : audio.channels === 1 ? 'Mono' : audio.channels === 2 ? 'Stereo' : String(audio.channels)]] as const
        : []),
    ]
    problems = meta?.status === 'error' && meta.errorMsg ? <div className="mum-file-error" role="alert">{meta.errorMsg}</div> : null
  }

  // What the user says about it.
  const nameRequired = isModelQueue ? 'A model name is required.' : isFontQueue ? 'A font name is required.' : null
  const title = isModelQueue ? activeModel?.name ?? '' : isFontQueue ? activeFont?.name ?? '' : mediaDraft.title
  const setTitle = (value: string) => { if (isModelQueue) patchActiveModel({ name: value }); else if (isFontQueue) patchActiveFont({ name: value }); else setUploadDraftTitle(value) }
  const description = isModelQueue ? activeModel?.description ?? '' : isFontQueue ? activeFont?.description ?? '' : mediaDraft.description
  const setDescription = (value: string) => { if (isModelQueue) patchActiveModel({ description: value }); else if (isFontQueue) patchActiveFont({ description: value }); else setUploadDraftDescription(value) }
  const titleMissing = nameRequired !== null && !title.trim()
  const titlePlaceholder = isModelQueue ? 'e.g. Diamond logo'
    : isFontQueue ? activeFont?.details?.name ?? 'e.g. Headline Display'
    : selectedKind === 'audio' && selectedMedia ? getFilenameWithoutExt(selectedMedia.file.name)
    : 'e.g. Portal Loop Alpha'
  const titleLimit = isModelQueue ? 200 : selectedKind === 'audio' ? 120 : 160

  const fixedRole = selectedKind === 'model' ? { value: 'model', label: '3D Model' }
    : selectedKind === 'font' ? { value: 'font', label: 'Font' }
    : selectedKind === 'audio' ? { value: 'audio_track', label: MEDIA_ROLE_LABELS.audio_track }
    : null
  const roleOptions = fixedRole ? [fixedRole] : compatibleRoles.map(r => ({ value: r, label: MEDIA_ROLE_LABELS[r] }))

  const meta = mediaDraft.metadata
  const field = (label: React.ReactNode, content: React.ReactNode, htmlFor?: string) => (
    <div className="mum-field">
      <label className="mum-field-label" htmlFor={htmlFor}>{label}</label>
      {content}
    </div>
  )
  const toggle = (label: string, ariaLabel: string, checked: boolean, onChange: (checked: boolean) => void) => (
    <div className="mum-addinfo-item">
      <div className="mum-field-label">{label}</div>
      <label className="mum-toggle"><IconMorphCheckbox aria-label={ariaLabel} checked={checked} onChange={e => onChange(e.target.checked)} /></label>
    </div>
  )
  const choice = (label: string, triggerId: string, value: string, options: readonly string[] | ReadonlyArray<{ value: string; label: string }>, onChange: (value: string) => void) => field(label,
    <UnderlineDropdown
      triggerId={triggerId}
      value={value}
      onChange={onChange}
      options={[{ value: '', label: '—' }, ...options.map(option => typeof option === 'string' ? { value: option, label: option } : option)]}
      ariaLabel={label === 'KEY' ? 'Key' : 'Energy'}
      menuLabel={label === 'KEY' ? 'Key' : 'Energy'}
      size="compact"
      showDescriptions={false}
    />)
  const numberField = (label: string, id: string, value: number | undefined, key: 'bpm' | 'fps', min: number, max: number) => field(label,
    <DreamVizTextInput id={id} className="mum-input" type="number" min={min} max={max} placeholder="—" value={value ?? ''} onChange={e => setUploadDraftMetadata({ [key]: parseFloat(e.target.value) || undefined })} />, id)

  let settings: React.ReactNode = null
  if (selectedKind === 'svg') settings = <p className="mum-upload-none">SVG files need no extra settings.</p>
  else if (selectedKind === 'model') settings = <p className="mum-upload-none">3D models need no extra settings. Their measurements are listed beside the preview.</p>
  else if (selectedKind === 'font' && activeFont) {
    settings = <>
      {field('PREVIEW TEXT', <DreamVizTextInput id="mum-font-preview-text" className="mum-input" placeholder="Type your own preview text…" maxLength={120} value={fontPreviewText} onChange={e => setFontPreviewText(e.target.value)} />, 'mum-font-preview-text')}
      <div
        className="mum-font-preview"
        data-testid="mum-font-preview"
        style={fontPreviewReady.has(activeFont.id) ? { fontFamily: `"${fontPreviewFamily(activeFont.id)}", sans-serif` } : undefined}
        aria-live="polite"
      >
        {activeFont.fileError ? 'This file cannot be previewed.' : (fontPreviewText.trim() || FONT_PREVIEW_SAMPLE)}
      </div>
    </>
  } else if (selectedKind === 'audio') {
    settings = (
      <div className="mum-upload-grid mum-upload-metadata">
        {field('ARTIST', <DreamVizTextInput id="mum-track-artist" className="mum-input" placeholder="e.g. Artist Name" value={mediaDraft.audioArtist} onChange={e => setUploadDraftAudioArtist(e.target.value)} />, 'mum-track-artist')}
        {field('GENRE', <DreamVizTextInput id="mum-track-genre" className="mum-input" placeholder="e.g. Electronic" value={mediaDraft.audioGenre} onChange={e => setUploadDraftAudioGenre(e.target.value)} />, 'mum-track-genre')}
        {field('BPM', <>
          <DreamVizTextInput
            id="mum-track-bpm"
            className={`mum-input${bpmError ? ' mum-input--error' : ''}`}
            type="number" min="1" max="999" step="0.1"
            placeholder={analyzingAudio ? 'Detecting…' : '—'}
            value={mediaDraft.audioBpm}
            onChange={e => handleBpmChange(e.target.value)}
          />
          {bpmError && <div className="mum-field-error">{bpmError}</div>}
        </>, 'mum-track-bpm')}
        {choice('KEY', 'mum-track-key', mediaDraft.audioMusicalKey, MUSICAL_KEYS, setUploadDraftAudioMusicalKey)}
      </div>
    )
  } else if (metadataFields) {
    settings = (
      <div className="mum-upload-grid mum-upload-metadata">
        {metadataFields.bpm && numberField('BPM', 'mum-bpm', meta.bpm, 'bpm', 20, 300)}
        {metadataFields.key && choice('KEY', 'mum-key', meta.key ?? '', MUSICAL_KEYS, value => setUploadDraftMetadata({ key: value || undefined }))}
        {metadataFields.fps && numberField('FPS', 'mum-fps', meta.fps, 'fps', 1, 240)}
        {metadataFields.energy && choice('ENERGY', 'mum-energy', meta.energy ?? '', (Object.keys(ENERGY_LABELS) as MediaEnergy[]).map(k => ({ value: k, label: ENERGY_LABELS[k] })), value => setUploadDraftMetadata({ energy: (value as MediaEnergy) || undefined }))}
        {metadataFields.loopable && toggle('LOOPABLE', 'Loopable', meta.loopable ?? false, checked => setUploadDraftMetadata({ loopable: checked }))}
        {metadataFields.hasAlpha && toggle('HAS ALPHA', 'Has alpha', meta.hasAlpha ?? false, checked => setUploadDraftMetadata({ hasAlpha: checked }))}
      </div>
    )
  }

  const count = stripFiles.length
  const uploadable = isModelQueue ? modelQueue.filter(isModelEntryUploadable).length
    : isFontQueue ? fontQueue.filter(isFontEntryUploadable).length
    : uploadQueue.length

  return (
    <>
    {rasterDialog}

    <div className="mum-backdrop" onClick={e => { if (e.target === e.currentTarget) dismiss() }}>
      <div className="mum-modal mum-modal--upload" role="dialog" aria-modal="true" aria-label="Media Upload">

        <div className="mum-header">
          <div className="mum-upload-heading">
            <div className="mum-title">
              <AppIcon kind="upload" className="mum-title-icon" />
              MEDIA UPLOAD
            </div>
            {selectedKind && <span className="mum-upload-type">{KIND_LABELS[selectedKind].chip}</span>}
          </div>
          <button type="button" className="mum-close" onClick={dismiss} aria-label="Close"><AppIcon kind="close" size={14} /></button>
        </div>

        {/* Files can be dropped anywhere on the body, with or without files already queued. */}
        <div
          className={`mum-upload-body${dragOver && selectedKind ? ' mum-upload-body--over' : ''}`}
          onDragOver={e => { e.preventDefault(); if (!uploading) setDragOver(true) }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false) }}
          onDrop={e => { if (uploading) { e.preventDefault(); return } onDrop(e) }}
        >
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            accept={audioOnly ? AUDIO_ACCEPT : `${ACCEPT},${FONT_UPLOAD_ACCEPT},${MODEL_UPLOAD_ACCEPT}`}
            multiple
            style={{ display: 'none' }}
            onChange={e => { addFiles(Array.from(e.target.files ?? [])); e.target.value = '' }}
          />

          {!selectedKind ? (
            <UploadEmptyState audioOnly={audioOnly} dragOver={dragOver} onBrowse={() => fileInputRef.current?.click()} />
          ) : (
            <div className="mum-upload-loaded">
              <div className="mum-upload-main">
                <UploadFilePanel key={selectedId} fileName={fileName} preview={preview} facts={facts}>{problems}</UploadFilePanel>

                {/* The upload reads every draft when it starts, so the fields are locked until it ends. */}
                <div className="mum-right mum-upload-form" {...(uploading ? ({ inert: '' } as object) : {})}>
                  <div className="mum-upload-row mum-upload-row--identity">
                    {field('TITLE', <>
                      <DreamVizTextInput
                        id="mum-title"
                        className={`mum-input${titleMissing ? ' mum-input--error' : ''}`}
                        placeholder={titlePlaceholder}
                        maxLength={titleLimit}
                        value={title}
                        aria-invalid={titleMissing || undefined}
                        onChange={e => setTitle(e.target.value)}
                      />
                      {titleMissing && <div className="mum-field-error">{nameRequired}</div>}
                    </>, 'mum-title')}
                    {field(<>MEDIA ROLE<span className="mum-req">*</span></>,
                      <UnderlineDropdown
                        triggerId="mum-role"
                        value={fixedRole?.value ?? mediaDraft.role}
                        disabled={roleOptions.length === 1}
                        onChange={value => handleRoleChange(value as MediaRole)}
                        options={roleOptions}
                        ariaLabel="Media Role"
                        menuLabel="Media Role"
                        size="compact"
                        showDescriptions={false}
                      />, 'mum-role')}
                  </div>

                  {field('DESCRIPTION',
                    <textarea id="mum-description" className="dv-text-input mum-textarea" rows={2} maxLength={4000} placeholder="Describe this media…" value={description} onChange={e => setDescription(e.target.value)} />,
                    'mum-description')}

                  <div className="mum-upload-row">
                    {field('TAGS', <>{tagsControl}<div className="mum-upload-chips">{tagChips}</div></>, 'mum-tags-input')}
                    {field('COLLECTIONS', <>{collectionsControl}<div className="mum-upload-chips">{collectionChips}</div></>)}
                  </div>

                  <section className="mum-upload-settings" key={selectedKind} aria-label={KIND_LABELS[selectedKind].settings}>
                    <div className="mum-field-label mum-upload-section">
                      {KIND_LABELS[selectedKind].settings}
                      {selectedKind === 'audio' && <span className="mum-analyzing">{analyzingAudio ? ' — Analyzing…' : ' — BPM and key detected from the file'}</span>}
                    </div>
                    {settings}
                  </section>
                </div>
              </div>

              <UploadFileStrip
                files={stripFiles}
                selectedId={selectedId}
                uploading={uploading}
                onSelect={selectFile}
                onAdd={() => fileInputRef.current?.click()}
                onRemove={removeSelected}
                onClear={clearAll}
              />
            </div>
          )}
        </div>

        {inlineError && <p className="mum-inline-error" role="alert">{inlineError}</p>}

        <div className="mum-footer mum-upload-footer">
          <div className="mum-upload-footer-lead">
            {uploading && progress.total > 0 ? (
              <div className="mum-progress" aria-label={`Uploaded ${progress.completed} of ${progress.total} files`}>
                <div className="mum-progress-bar" style={{ width: `${Math.round((progress.completed / progress.total) * 100)}%` }} />
                <span>{progress.completed} / {progress.total}</span>
              </div>
            ) : count > 1 && <IconChipButton labeled onClick={applyToAll}>Apply tags &amp; collections to all</IconChipButton>}
          </div>
          <IconChipButton labeled
            onClick={() => {
              if (uploading) uploadAbortRef.current?.abort()
              else dismiss()
            }}
          >
            {uploading ? 'Cancel Upload' : 'Cancel'}
          </IconChipButton>
          <IconChipButton labeled tone="primary" disabled={!canUpload} onClick={handleUpload}>
            {uploading ? 'Uploading…' : count === 0 || uploadable === 0 ? 'Upload' : `Upload ${uploadable} file${uploadable === 1 ? '' : 's'}`}
          </IconChipButton>
        </div>

      </div>
    </div>
    </>
  )
}
