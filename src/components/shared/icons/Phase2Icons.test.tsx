// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getReactEngineIconComponent } from '../../vyzualz/react/reactEngineIcons'
import { REACT_KNOWN_ENGINE_IDS } from '../../vyzualz/react/reactEngineCatalog'
import { TrackTimelineIcon } from '../../vyzualz/react/trackTimeline/TrackTimelineIcon'

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

describe('phase 2 production icon integration', () => {
  it('covers every current and compatibility engine with decorative approved artwork', async () => {
    await act(async () => root.render(<>{REACT_KNOWN_ENGINE_IDS.map(id => {
      const Icon = getReactEngineIconComponent(id)
      return <div key={id} data-engine={id}><Icon /></div>
    })}</>))
    const kinds = [...container.querySelectorAll('svg')].map(icon => icon.getAttribute('data-app-icon'))
    expect(kinds).toEqual(['shader', 'orbit', 'cinema', 'cinema', 'waveform', 'waveform', 'canvas', 'canvas', 'pixGrid', 'headliner'])
    expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(REACT_KNOWN_ENGINE_IDS.length)
  })

  it('retains the timeline wrapper while replacing the raw SVG asset with approved artwork', async () => {
    await act(async () => root.render(<TrackTimelineIcon />))
    expect(container.querySelector('.track-timeline-icon [data-app-icon="trackTimeline"]')).not.toBeNull()
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 32 32')
  })
})
