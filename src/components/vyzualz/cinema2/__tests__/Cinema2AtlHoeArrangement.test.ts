import { describe, expect, it } from 'vitest'
import {
  arrangeCinema2AtlHoeFrame,
  cinema2AtlHoeShapeTarget,
  Cinema2AtlHoeSignalFollower,
  readCinema2AtlHoePhrasePosition,
  readCinema2AtlHoeSongRole,
  type Cinema2AtlHoeSongRole,
} from '../modules/atlHoe/Cinema2AtlHoeArrangement'
import {
  CINEMA2_ATL_HOE_PATTERN_IDS,
  evaluateCinema2AtlHoePattern,
  type Cinema2AtlHoePatternId,
  type Cinema2AtlHoePatternSignals,
} from '../modules/atlHoe/Cinema2AtlHoePatternEngine'

const SIGNALS: Cinema2AtlHoePatternSignals = Object.freeze({
  energy: 0.6, sub: 0.5, bass: 0.6, mid: 0.5, high: 0.4, flux: 0.3, vocal: 0.2, significance: 0.4, momentum: 0.4, impact: 0.2, variation: 0.2,
  kick: 0.4, snare: 0.2, transient: 0.2, beat: 0.3, downbeat: 0.2, bar: 0.2, phrase: 0.1, section: 0.1, sectionPolicy: 0.8,
  sectionProgress: 0.5, sectionIntensity: 0.6, sectionConfidence: 0.9, buildProgress: 0.5, buildConfidence: 0.9, buildIntensity: 0.6, build: 0.3, drop: 0,
})
const role = (label: string, buildProgress = 0) => readCinema2AtlHoeSongRole({ label, sectionProgress: 0.5, buildProgress, buildConfidence: 0.9 })
const arranged = (songRole: Cinema2AtlHoeSongRole, beats = 6, pattern: Cinema2AtlHoePatternId = 'city-pulse') => arrangeCinema2AtlHoeFrame(
  evaluateCinema2AtlHoePattern({ pattern, beats, stage: 'active', signals: SIGNALS }),
  cinema2AtlHoeShapeTarget(songRole, 0.5, 0.8), songRole, SIGNALS,
)
const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0)

describe('ATL HOE song-structure choreography', () => {
  it('keeps intro, outro, breakdown, build and pre-drop apart', () => {
    expect(['Intro', 'Outro', 'Breakdown', 'Verse', 'Chorus', 'Pre-Drop', 'Build'].map(label => role(label)))
      .toEqual(['intro', 'outro', 'breakdown', 'verse', 'drop', 'predrop', 'build'])
    expect(role('Build', 0.97)).toBe('predrop')
  })

  it('counts an eight-bar phrase that ends on a fill', () => {
    expect([0, 16, 24, 30, 32].map(beats => readCinema2AtlHoePhrasePosition(beats)).map(at => [at.phrase, at.movement]))
      .toEqual([[0, 'statement'], [0, 'answer'], [0, 'lift'], [0, 'fill'], [1, 'statement']])
    expect(readCinema2AtlHoePhrasePosition(30).fill).toBeGreaterThan(0.9)
    expect(readCinema2AtlHoePhrasePosition(26).fill).toBe(0)
  })

  it('hushes before the drop and opens up on it, in every program, without dimming the sign away', () => {
    for (const pattern of CINEMA2_ATL_HOE_PATTERN_IDS) {
      const hush = arranged('predrop', 6, pattern)
      const drop = arranged('drop', 6, pattern)
      expect(total(drop.roleGains), pattern).toBeGreaterThan(total(hush.roleGains))
      expect(total(drop.routeWidths), pattern).toBeGreaterThan(total(hush.routeWidths))
      expect(hush.roleGains[0], `${pattern} sign`).toBeGreaterThanOrEqual(0.9 * evaluateCinema2AtlHoePattern({ pattern, beats: 6, stage: 'active', signals: SIGNALS }).roleGains[0])
    }
  })

  it('turns the chases around on the next phrase and keeps traffic running one way', () => {
    const second = evaluateCinema2AtlHoePattern({ pattern: 'city-pulse', beats: 39, stage: 'active', signals: SIGNALS })
    const turned = arranged('groove', 39, 'city-pulse')
    expect(turned.routeFronts[1]).toBeCloseTo(1 - second.routeFronts[1])
    expect(turned.city.roadFront).toBe(second.city.roadFront)
  })

  it('snaps up on a hit and releases slowly', () => {
    const follower = new Cinema2AtlHoeSignalFollower()
    follower.update({ ...SIGNALS, bass: 0 }, 1 / 60)
    const up = follower.update({ ...SIGNALS, bass: 1 }, 0.05).bass
    const down = follower.update({ ...SIGNALS, bass: 0 }, 0.05).bass
    expect(up).toBeGreaterThan(0.7)
    expect(down).toBeGreaterThan(up * 0.7)
  })
})
