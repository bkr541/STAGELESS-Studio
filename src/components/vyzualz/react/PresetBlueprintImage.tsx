import { useState } from 'react'
import { useSceneThumbnail } from '../../../features/sceneThumbnails/sceneThumbnailStore'

/** Catalog artwork is shipped with the app, unless the user captured their own for the scene. Browsing must never start a renderer. */
export function PresetBlueprintImage({ presetId }: { presetId: string }) {
  const captured = useSceneThumbnail(presetId)
  return <PresetImage key={captured ?? presetId} presetId={presetId} captured={captured} />
}

function PresetImage({ presetId, captured }: { presetId: string; captured?: string }) {
  const [failed, setFailed] = useState(false)
  const src = captured ?? `${import.meta.env.BASE_URL}preset-artwork/${encodeURIComponent(presetId)}.webp`
  return (
    <img
      className="rv-preset-blueprint-image"
      src={src}
      alt=""
      loading={presetId.startsWith('drmvyz.cinema2.') ? 'eager' : 'lazy'}
      decoding="async"
      width={480}
      height={270}
      data-thumbnail-kind="blueprint"
      data-thumbnail-state={failed ? 'unavailable' : captured ? 'captured' : 'shipped'}
      hidden={failed}
      onError={() => setFailed(true)}
    />
  )
}
