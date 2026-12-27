import type { VzCueMarker } from '../../../../types/cue'
import type { TrackTimelineEvent } from './trackTimelineModel'
import { TTV } from './trackTimelineStyle'

/** The hot cue and moment lanes of Source comparison: what they hold and where their tags sit. */

export interface SourceLaneItem {
  start: number
  end: number
  label: string
  kind: 'cue' | 'moment'
  color: string
  details: string[]
}

export const MOMENT_COLORS: Record<string, string> = {
  section_entry: '#68b6a8',
  section_exit: '#759b95',
  build_start: '#c5a55e',
  fakeout_candidate: '#9e80c9',
  drop_impact: '#d96070',
  major_impact: '#c5a55e',
  breakdown_entry: '#629fbf',
  silence_or_stop: '#87939d',
}

/** Which of several moments on the same instant names the tag. */
const MOMENT_PRIORITY = ['drop_impact', 'major_impact', 'build_start']

/** One tag per instant: moments that share a time are named by the most significant one, with "+n" for the others. */
export function momentLaneItems(moments: readonly TrackTimelineEvent[]): SourceLaneItem[] {
  const byTime = new Map<string, TrackTimelineEvent[]>()
  for (const moment of moments) {
    const key = moment.time.toFixed(3)
    byTime.set(key, [...(byTime.get(key) ?? []), moment])
  }
  return [...byTime.values()].map(group => {
    const lead = MOMENT_PRIORITY.map(type => group.find(moment => moment.type === type)).find(Boolean) ?? group[0]!
    return {
      start: group[0]!.time,
      end: group[0]!.time,
      kind: 'moment' as const,
      label: group.length > 1 ? `${lead.label} +${group.length - 1}` : lead.label,
      color: MOMENT_COLORS[lead.type] ?? TTV.muted,
      details: group.map(moment => moment.label),
    }
  }).sort((a, b) => a.start - b.start)
}

/** "Hot Cue A" reads as "A" on a tag; any other cue keeps its own name. */
export function cueTagName(label: string): string {
  return label.replace(/^hot cue\s+/i, '')
}

export function cueLaneItems(cues: readonly VzCueMarker[]): SourceLaneItem[] {
  return cues.map(cue => ({
    start: cue.time,
    end: cue.time,
    kind: 'cue' as const,
    label: cue.label,
    color: cue.color ?? TTV.gold,
    details: [cue.source === 'rekordbox' ? 'Rekordbox cue point' : 'Cue point'],
  }))
}

export interface TagPlacement {
  left: number
  width: number
  tier: 0 | 1
}

/**
 * Places tags starting at their times, left to right. One tier when none would touch; otherwise two. A tag with no free
 * tier is cut short at the next tag's time.
 */
export function layoutTags(tags: readonly { x: number; width: number }[], totalWidth: number): { tiers: 1 | 2; placements: TagPlacement[] } {
  const leftFor = (x: number, width: number) => Math.max(0, Math.min(x, totalWidth - width - 2))
  let edge = -Infinity
  const tiers = tags.some(tag => {
    const left = leftFor(tag.x, tag.width)
    if (left < edge + 3) return true
    edge = left + tag.width
    return false
  }) ? 2 : 1

  const right = [-Infinity, -Infinity]
  const placements = tags.map((tag, index) => {
    let width = tag.width
    let left = leftFor(tag.x, width)
    let tier: 0 | 1
    if (right[0]! + 3 <= left) tier = 0
    else if (tiers === 2 && right[1]! + 3 <= left) tier = 1
    else {
      tier = tiers === 2 && right[1]! < right[0]! ? 1 : 0
      width = Math.min(width, Math.max(12, (tags[index + 1]?.x ?? totalWidth) - tag.x - 2))
      left = Math.max(0, Math.min(tag.x, totalWidth - width - 1))
    }
    right[tier] = Math.max(right[tier]!, left + width)
    return { left, width, tier }
  })
  return { tiers, placements }
}

/**
 * Stacks overlapping spans into a few tiers. Spans arrive in start order as pixel edges; one that finds every tier
 * still occupied gets `null`, and the lane draws it as a thin strip instead of covering its neighbours.
 */
export function packTiers(spans: readonly { left: number; right: number }[], tierCount = 3): (number | null)[] {
  const ends = Array<number>(tierCount).fill(-Infinity)
  return spans.map(({ left, right }) => {
    const tier = ends.findIndex(end => end <= left)
    if (tier < 0) return null
    ends[tier] = right
    return tier
  })
}
