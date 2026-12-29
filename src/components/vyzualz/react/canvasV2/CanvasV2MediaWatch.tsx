import { useEffect, useRef, useState } from 'react'
import { useMediaStore } from '../../../../stores/mediaStore'
import { MediaNoticeCard } from '../../media/MediaNoticeCard'
import { IconChipButton } from '../controls/IconChipButton'
import { noticeName } from '../../shared/noticeCause'
import { mediaBankLoadNotice } from '../reactNotices'
import { useCanvasV2Store, type CanvasV2MediaProblem } from './canvasV2Store'

/** How long a Media Bank item may take to load before it is reported. It still appears if it arrives later. */
export const CANVAS_V2_MEDIA_LOAD_TIMEOUT_MS = 30_000

/** What the stage's loader last said about the item it was given. */
export interface CanvasV2StageLoad { mediaId: string; opened: boolean }

/**
 * Sees one Media Bank item through to loaded, or says why not. It asks for the record when no library page has brought
 * it in, gets its address signed, and puts a card in Notifications when that fails or takes too long.
 * `stage` is passed only for the item the stage draws: it counts as loaded once the stage has opened it.
 */
export function CanvasV2MediaWatch({ mediaId, stage, onRetryStage }: {
  mediaId: string
  stage?: CanvasV2StageLoad | null
  onRetryStage: () => void
}) {
  const media = useMediaStore(state => state.items.find(item => item.id === mediaId))
  const loadMediaRecords = useMediaStore(state => state.loadMediaRecords)
  const ensureMediaSigned = useMediaStore(state => state.ensureMediaSigned)
  const retryMediaAsset = useMediaStore(state => state.retryMediaAsset)
  const markMediaAssetLoaded = useMediaStore(state => state.markMediaAssetLoaded)
  const removeFromMediaBank = useCanvasV2Store(state => state.removeFromMediaBank)
  const setMediaProblem = useCanvasV2Store(state => state.setMediaProblem)
  const [attempt, setAttempt] = useState(0)
  const [lookup, setLookup] = useState<{ missing: boolean; error: string | null } | null>(null)
  const [unopenable, setUnopenable] = useState(false)
  const [expired, setExpired] = useState(false)
  const hasRecord = Boolean(media)
  const onStage = stage !== undefined
  const stageResult = stage && stage.mediaId === mediaId ? stage : null

  useEffect(() => {
    setLookup(null)
    if (hasRecord) return
    let active = true
    void loadMediaRecords([mediaId]).then(result => {
      if (active) setLookup({ missing: result.missing.includes(mediaId), error: result.error })
    })
    return () => { active = false }
  }, [attempt, hasRecord, loadMediaRecords, mediaId])

  // Signing skips media with no record, so it is asked again once the record is here.
  useEffect(() => { if (hasRecord) void ensureMediaSigned([mediaId], 'visible') }, [attempt, ensureMediaSigned, hasRecord, mediaId])

  // An address the stage cannot open may only have expired: sign it once more before calling the file bad.
  const handled = useRef<CanvasV2StageLoad | null>(null)
  useEffect(() => {
    if (!stageResult || handled.current === stageResult) return
    handled.current = stageResult
    if (stageResult.opened) {
      setUnopenable(false)
      markMediaAssetLoaded(mediaId, 'original')
    } else {
      void retryMediaAsset(mediaId, 'original').then(signedAgain => { if (!signedAgain) setUnopenable(true) })
    }
  }, [markMediaAssetLoaded, mediaId, retryMediaAsset, stageResult])

  const loaded = onStage
    ? Boolean(stageResult?.opened)
    : Boolean(media && (media.url || media.thumbnailUrl || media.localThumbnailObjectUrl))

  useEffect(() => {
    setExpired(false)
    if (loaded) return
    const timer = window.setTimeout(() => setExpired(true), CANVAS_V2_MEDIA_LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [attempt, loaded, mediaId])

  let problem: CanvasV2MediaProblem | null = null
  if (!media && lookup?.missing) problem = 'missing'
  else if (!media && lookup?.error) problem = 'unreachable'
  else if (!(onStage && loaded) && (media?.originalSigningError || (onStage && unopenable))) problem = 'file'
  else if (!loaded && expired) problem = 'timeout'

  useEffect(() => { setMediaProblem(mediaId, problem) }, [mediaId, problem, setMediaProblem])
  useEffect(() => () => setMediaProblem(mediaId, null), [mediaId, setMediaProblem])

  if (!problem) return null

  const retry = () => {
    setUnopenable(false)
    setAttempt(value => value + 1)
    if (!media) return
    markMediaAssetLoaded(mediaId, 'original')
    if (onStage) onRetryStage()
    void retryMediaAsset(mediaId, 'original')
  }
  const name = noticeName(media?.title ?? media?.name, 'Media', mediaId)
  return (
    <MediaNoticeCard notice={mediaBankLoadNotice(problem, name, CANVAS_V2_MEDIA_LOAD_TIMEOUT_MS / 1000, problem === 'unreachable' ? lookup?.error : media?.originalSigningError)}>
      {problem !== 'missing' && <IconChipButton onClick={retry}>Retry</IconChipButton>}
      <IconChipButton onClick={() => removeFromMediaBank(mediaId)}>Remove from Media Bank</IconChipButton>
    </MediaNoticeCard>
  )
}
