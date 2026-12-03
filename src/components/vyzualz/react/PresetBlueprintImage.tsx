import { useState } from 'react'

/** Catalog artwork is shipped with the app. Browsing must never start a renderer. */
export function PresetBlueprintImage({ presetId }: { presetId: string }) {
  return <PresetImage key={presetId} presetId={presetId} />
}

function PresetImage({ presetId }: { presetId: string }) {
  const [failed, setFailed] = useState(false)
  const src = `${import.meta.env.BASE_URL}preset-artwork/${encodeURIComponent(presetId)}.webp`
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
      data-thumbnail-state={failed ? 'unavailable' : 'shipped'}
      hidden={failed}
      onError={() => setFailed(true)}
    />
  )
}
