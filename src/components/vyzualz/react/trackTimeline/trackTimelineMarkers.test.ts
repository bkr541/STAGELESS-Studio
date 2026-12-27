import { describe, expect, it } from 'vitest'
import { resolveSectionColor } from '../../../../features/appearance/sectionColors'
import { drawTimelineMarkers, eventSectionColor, markerFamily } from './trackTimelineMarkers'
import type { TrackTimelineEvent, TrackTimelineSection } from './trackTimelineModel'

const context = () => new Proxy({ measureText: (text: string) => ({ width: text.length * 6 }) } as Record<string, unknown>, {
  get: (target, key: string) => key in target ? target[key] : () => {},
  set: (target, key: string, value) => { target[key] = value; return true },
}) as unknown as CanvasRenderingContext2D

const event = (type: string, time: number, label: string): TrackTimelineEvent => ({ id: `${type}:${time}`, type, time, label, duration: 0, confidence: null, category: '' })

const draw = (eventType: string, events: TrackTimelineEvent[]) => drawTimelineMarkers(context(), {
  width: 1000, height: 36, events, eventType, viewport: { startSec: 0, endSec: 100 }, durationSec: 100, sections: [], family: 'sans-serif',
})

describe('Timeline markers', () => {
  it('sorts event types into their marker shapes', () => {
    expect(['track_start', 'beat', 'bar_start', '16_bar_block_start', 'phrase_boundary', 'section_end', 'top_bar', 'drop_impact', 'selected_boundary'].map(markerFamily))
      .toEqual(['bounds', 'tick', 'block', 'block', 'phrase', 'section', 'measure', 'badge', 'badge'])
  })

  it('runs a bar block from its own start to the next one, including a block that began before the view', () => {
    const hits = drawTimelineMarkers(context(), {
      width: 1000, height: 32, eventType: '4_bar_block_start', durationSec: 100, sections: [], family: 'sans-serif',
      viewport: { startSec: 10, endSec: 30 },
      events: [event('4_bar_block_start', 0, '4-bar block 1 start'), event('4_bar_block_start', 20, '4-bar block 2 start')],
    })
    expect(hits.map(hit => [hit.x1, hit.x2])).toEqual([[0, 500], [500, 1000]])
  })

  it('shrinks markers that would touch into pins that keep their own times', () => {
    const [first, second, apart] = draw('local_peak', [event('local_peak', 10, 'a'), event('local_peak', 10.5, 'b'), event('local_peak', 50, 'c')])
    expect(first!.x2 - first!.x1).toBeLessThan(10)
    expect(second!.x1).toBeGreaterThan(first!.x1)
    expect(apart!.x2 - apart!.x1).toBeGreaterThanOrEqual(21)
  })

  it('colours a section marker with the colour chosen for that section', () => {
    const sections: TrackTimelineSection[] = [{ id: 'a', label: 'Build 2', type: 'build', start: 8, end: 16, intensity: .5, confidence: null }]
    expect(eventSectionColor(event('section_start', 8, 'Build 2 starts'), sections)).toBe(resolveSectionColor(sections[0]!))
  })
})
