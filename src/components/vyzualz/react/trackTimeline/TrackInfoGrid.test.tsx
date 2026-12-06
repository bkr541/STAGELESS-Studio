// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act, createRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { createRoot } from 'react-dom/client'
import { TrackInfoGrid } from './TrackInfoGrid'
import type { TrackTimelineModel } from './trackTimelineModel'

const model = {
  meta: { filename: 'file.mp3', bpm: 127.6, timeSignature: 4, dominantKey: 'A minor', sampleRate: 44100 },
  durationSec: 225,
  beats: new Array(480).fill(null),
  sections: new Array(20).fill(null),
} as unknown as TrackTimelineModel

let container: HTMLElement | null = null
let root: ReturnType<typeof createRoot> | null = null
const draw = async (element: React.ReactElement) => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => root!.render(element))
  return Object.fromEntries(Array.from(container.querySelectorAll('.ttv-track-info-row')).map(row => [row.children[0]!.textContent, row.children[1]!.textContent]))
}
afterEach(async () => { await act(async () => root?.unmount()); container?.remove(); container = null; root = null })

describe('TrackInfoGrid', () => {
  it('lists the ten Track rows from the model', async () => {
    const rows = await draw(<TrackInfoGrid model={model} trackTitle="  My Track " artistName="Artist" positionRef={createRef<HTMLSpanElement>()} />)
    expect(rows).toEqual({
      'Track Title': 'My Track',
      'Artist Name': 'Artist',
      Length: '03:45.000',
      BPM: '128',
      'Time Signature': '4/4',
      Key: 'A minor',
      Beats: '480',
      Sections: '20',
      'Sample Rate': '44,100 Hz',
      Position: '00:00.000 / 03:45.000',
    })
  })

  it('falls back to the file name and dashes when the track has no title, artist, tempo, key or sample rate', async () => {
    const bare = { ...model, meta: { filename: 'file.mp3', bpm: null, timeSignature: null, dominantKey: '', sampleRate: null } } as unknown as TrackTimelineModel
    const rows = await draw(<TrackInfoGrid model={bare} positionRef={createRef<HTMLSpanElement>()} />)
    expect(rows).toMatchObject({ 'Track Title': 'file.mp3', 'Artist Name': '—', BPM: '—', 'Time Signature': '—', Key: '—', 'Sample Rate': '—' })
  })
})
