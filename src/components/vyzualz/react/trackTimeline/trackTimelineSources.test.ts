import { describe, expect, it } from 'vitest'
import type { TrackTimelineEvent } from './trackTimelineModel'
import { cueTagName, layoutTags, momentLaneItems, packTiers } from './trackTimelineSources'
import { TTV, motifColor } from './trackTimelineStyle'

const moment = (type: string, time: number, label: string) => ({ type, time, label }) as TrackTimelineEvent

describe('Track Timeline source lanes', () => {
  it('merges moments on the same instant under the most significant one', () => {
    const items = momentLaneItems([
      moment('section_entry', 14, 'Build 1 entry'),
      moment('build_start', 14, 'Build start'),
      moment('section_entry', 0, 'Intro 1 entry'),
    ])
    expect(items.map(item => item.label)).toEqual(['Intro 1 entry', 'Build start +1'])
    expect(items[1]!.details).toEqual(['Build 1 entry', 'Build start'])
  })

  it('uses one tier until tags would touch, then two', () => {
    expect(layoutTags([{ x: 0, width: 40 }, { x: 100, width: 40 }], 500).tiers).toBe(1)
    const crowded = layoutTags([{ x: 0, width: 40 }, { x: 20, width: 40 }, { x: 30, width: 40 }], 500)
    expect(crowded.tiers).toBe(2)
    expect(crowded.placements.map(place => place.tier)).toEqual([0, 1, 0])
    expect(crowded.placements[2]!.width).toBeLessThan(470)
  })

  it('keeps a tag inside the lane at the right edge', () => {
    expect(layoutTags([{ x: 495, width: 40 }], 500).placements[0]).toEqual({ left: 458, width: 40, tier: 0 })
  })

  it('shortens Rekordbox hot cue names only', () => {
    expect(cueTagName('Hot Cue A')).toBe('A')
    expect(cueTagName('Drop here')).toBe('Drop here')
  })
})

describe('packed motif lanes', () => {
  it('stacks overlapping spans into three tiers and leaves the overflow without one', () => {
    const spans = [{ left: 0, right: 50 }, { left: 10, right: 60 }, { left: 20, right: 30 }, { left: 25, right: 40 }, { left: 35, right: 45 }]
    expect(packTiers(spans)).toEqual([0, 1, 2, null, 2])
  })

  it('gives a motif family one colour everywhere, and unmatched sounds the rest colour', () => {
    expect(motifColor('Q001')).toBe(motifColor('Q001'))
    expect(new Set(['B01', 'B02', 'B03', 'B04'].map(motifColor)).size).toBeGreaterThan(1)
    expect(motifColor(null)).toBe(TTV.rest)
  })
})
