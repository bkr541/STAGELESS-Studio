import { useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { HeaderActionIcon } from '../../components/vyzualz/layout/HeaderActionIcon'
import { HeaderIconKey } from '../../components/vyzualz/layout/HeaderIconKey'
import { ConfirmDialog } from '../../components/vyzualz/react/controls/ConfirmDialog'
import { ReactPresetArtwork } from '../../components/vyzualz/react/ReactPresetCard'
import { SceneCardFace } from '../../components/vyzualz/presetManager/PresetLibraryCard'
import { notify } from '../../stores/notificationStore'
import { captureSceneThumbnail } from './captureSceneThumbnail'
import { useSceneThumbnail, useSceneThumbnailStore } from './sceneThumbnailStore'
import './sceneThumbnails.css'

export interface CapturableScene { id: string; name: string }

/**
 * The Scene Manager's header button that photographs the live preview, and the pop-up that asks whether the picture should
 * become that scene's card image. `preview` is the element holding the preview's canvas.
 */
export function SceneThumbnailCapture({ scene, preview, available }: {
  scene: CapturableScene | null
  preview: RefObject<HTMLElement | null>
  available: boolean
}) {
  // The scene is kept with its picture, so changing scenes meanwhile cannot file it under another one.
  const [captured, setCaptured] = useState<{ scene: CapturableScene; dataUrl: string } | null>(null)
  const [capturing, setCapturing] = useState(false)
  const [saving, setSaving] = useState(false)
  const replaced = useSceneThumbnail(captured?.scene.id ?? '')
  const fail = (title: string, message: string, subject: string) => notify('preset-manager', { tone: 'error', title, message, subject })

  const capture = async () => {
    if (!scene || capturing) return
    const canvas = preview.current?.querySelector<HTMLCanvasElement>('canvas:not([hidden])')
    if (!canvas) { fail('Nothing to capture', 'The preview is not showing yet. Try again once it appears.', scene.name); return }
    setCapturing(true)
    try { setCaptured({ scene, dataUrl: await captureSceneThumbnail(canvas) }) }
    catch (error) { fail('Capture failed', error instanceof Error ? error.message : String(error), scene.name) }
    finally { setCapturing(false) }
  }

  const store = async (work: () => Promise<boolean>, title: string) => {
    if (!captured) return
    setSaving(true)
    const done = await work()
    setSaving(false)
    if (!done) fail(title, 'This device could not store the change.', captured.scene.name)
    else setCaptured(null)
  }

  return <>
    <HeaderIconKey
      label="Capture thumbnail"
      title={available ? 'Capture the preview as this scene’s thumbnail' : 'This scene has no live preview to capture'}
      icon={<HeaderActionIcon action="capture" />}
      disabled={!available || !scene || capturing}
      onClick={() => { void capture() }}
    />
    {captured && createPortal(
      <ConfirmDialog
        title="Replace thumbnail?"
        message={`Use this capture as the thumbnail for ${captured.scene.name}?`}
        confirmLabel="Replace"
        confirmTone="primary"
        busyLabel="Saving…"
        busy={saving}
        danger={false}
        secondary={replaced ? { label: 'Restore original', onClick: () => { void store(() => useSceneThumbnailStore.getState().remove(captured.scene.id), 'Thumbnail not restored') } } : undefined}
        onCancel={() => setCaptured(null)}
        onConfirm={() => { void store(() => useSceneThumbnailStore.getState().save(captured.scene.id, captured.dataUrl), 'Thumbnail not replaced') }}
      >
        <div className="scene-capture">
          <figure>
            <img src={captured.dataUrl} alt={`Captured preview of ${captured.scene.name}`} />
            <figcaption>Captured</figcaption>
          </figure>
          <figure>
            {/* No scene id: this draws the new capture, not the image already saved for the scene. */}
            {/* Drawn as selected: the scene being captured is the one selected in the library. */}
            <div className="pmv-card is-active scene-capture-card">
              <div className="pmv-card-main">
                <SceneCardFace artwork={<ReactPresetArtwork id="" appearance="frame" className="pmv-thumbnail" backdrop={<img className="rv-preset-blueprint-image" src={captured.dataUrl} alt="" />} />} />
                <span className="pmv-card-copy"><strong>{captured.scene.name}</strong></span>
              </div>
            </div>
            <figcaption>On the scene card</figcaption>
          </figure>
        </div>
      </ConfirmDialog>,
      document.body,
    )}
  </>
}
