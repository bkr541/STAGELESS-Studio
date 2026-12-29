import { describe, expect, it } from 'vitest'
import { classifyContextualSections } from '../contextualSectionAnalysis'
import { nameSections } from '../sectionNaming'
import type { ReactSectionType } from '../../../components/vyzualz/react/ReactTypes'
import type { BarMusicalFeatures, StructuralRegion } from '../types'

type Level = Partial<{ bass: number; mids: number; highs: number; energy: number; spread: number }>
const FULL: Level = {}
const HELD: Level = { bass: 0.15, energy: 0.55 }
const CUT: Level = { bass: 0.05, highs: 0.15, energy: 0.2 }
const QUIET: Level = { bass: 0.3, mids: 0.3, highs: 0.3, energy: 0.3 }
const THINNER: Level = { highs: 0.3, mids: 0.5, energy: 0.65 }

/** Runs of bars, for example `[[QUIET, 8], [FULL, 8]]`. */
function bars(...runs: Array<[Level, number]>): BarMusicalFeatures[] {
  return runs.flatMap(([level, count]) => new Array<Level>(count).fill(level)).map((level, index) => ({
    barIndex: index,
    startSec: index * 2,
    endSec: (index + 1) * 2,
    source: 'bar_grid',
    gridSource: 'automatic',
    gridConfidence: 0.9,
    meanEnergy: level.energy ?? 0.9,
    peakEnergy: 0.95,
    energySlope: 0,
    dynamicRange: 0.2,
    bassAverage: level.bass ?? 0.8,
    midAverage: level.mids ?? 0.7,
    highAverage: level.highs ?? 0.7,
    spectralFlux: 0.5,
    spectralCentroid: 0.5,
    spectralComplexity: level.spread ?? 0.4,
    overallTransientDensity: 0.5,
    lowFrequencyOnsetDensity: 0.5,
    midFrequencyOnsetDensity: 0.4,
    highFrequencyOnsetDensity: 0.4,
    silenceRatio: 0,
    chromaSummary: [],
    harmonicChange: 0.1,
  }))
}

function named(input: BarMusicalFeatures[], introBars: number, cuts: number[]) {
  const baseTypes = input.map((_, index): ReactSectionType => index < introBars ? 'intro' : 'verse')
  return nameSections({ bars: input, baseTypes, cuts }).names
}

const run = (names: string[], start: number, end: number) => [...new Set(names.slice(start, end))]

describe('sequence section naming', () => {
  it('names a build-up, the cut before the Drop, and the Drop', () => {
    const names = named(bars([QUIET, 8], [HELD, 7], [CUT, 1], [FULL, 16]), 8, [8, 16])

    expect(run(names, 8, 15)).toEqual(['build'])
    expect(names[15]).toBe('preDrop')
    expect(run(names, 16, 32)).toEqual(['drop'])
  })

  it('finds the Drop after a build-up that stays loud until a one-bar pull-out', () => {
    const climbing: Level = { energy: 0.72 }
    const names = named(bars([QUIET, 8], [climbing, 4], [FULL, 3], [CUT, 1], [FULL, 16]), 8, [8, 16])

    expect(run(names, 8, 15)).toEqual(['build'])
    expect(names[15]).toBe('preDrop')
    expect(run(names, 16, 32)).toEqual(['drop'])
  })

  it('keeps a quiet stretch before the first full section a Verse when build-ups stay loud', () => {
    const quietVerse: Level = { energy: 0.55 }
    const climbing: Level = { energy: 0.72 }
    const names = named(bars([QUIET, 8], [quietVerse, 16], [climbing, 4], [FULL, 3], [CUT, 1], [FULL, 16]), 8, [8, 24])

    expect(run(names, 8, 24)).toEqual(['verse'])
    expect(run(names, 32, 48)).toEqual(['drop'])
  })

  it('never puts a Drop straight after the Intro', () => {
    const names = named(bars([CUT, 8], [FULL, 16]), 8, [8])

    expect(names).not.toContain('drop')
    expect(run(names, 8, 24)).toEqual(['verse'])
  })

  it('leaves a cut and return with no build-up as Verse', () => {
    const names = named(bars([QUIET, 8], [FULL, 7], [CUT, 1], [FULL, 8]), 8, [8, 16])

    expect(names).not.toContain('drop')
  })

  it('keeps a Drop going through a short cut and return', () => {
    const names = named(bars([QUIET, 8], [HELD, 8], [FULL, 7], [CUT, 1], [FULL, 8]), 8, [8, 16])

    expect(names[23]).toBe('preDrop')
    expect(run(names, 24, 32)).toEqual(['drop'])
  })

  it('ends a Drop when a part is taken away', () => {
    const names = named(bars([QUIET, 8], [HELD, 8], [FULL, 16], [THINNER, 8]), 8, [8, 16])

    expect(run(names, 16, 32)).toEqual(['drop'])
    expect(run(names, 32, 40)).toEqual(['verse'])
  })

  it('names the climb out of a quiet stretch Build, with no Drop after it', () => {
    const rising: Array<[Level, number]> = [0.3, 0.4, 0.5, 0.6].map(energy => [{ bass: 0.2, energy }, 2])
    const names = named(bars([QUIET, 8], [FULL, 8], [QUIET, 8], ...rising, [THINNER, 8]), 8, [8, 16, 24, 32])

    expect(run(names, 16, 24)).toEqual(['breakdown'])
    expect(run(names, 24, 32)).toEqual(['build'])
  })

  it('calls only the last stretch of a long climb the Build', () => {
    const rising: Array<[Level, number]> = [0.2, 0.3, 0.4, 0.5, 0.55].map(energy => [{ bass: 0.2, energy }, 4])
    const names = named(bars([QUIET, 8], [FULL, 8], ...rising, [THINNER, 8]), 8, [8, 16, 20, 24, 28, 32, 36])

    expect(run(names, 16, 28)).toEqual(['verse'])
    expect(run(names, 28, 36)).toEqual(['build'])
  })

  it('leaves a quiet stretch that stays flat as a Breakdown', () => {
    const names = named(bars([QUIET, 8], [FULL, 8], [QUIET, 16], [THINNER, 8]), 8, [8, 16, 24, 32])

    expect(run(names, 16, 32)).toEqual(['breakdown'])
  })

  it('names a short stripped stretch after a Drop Down', () => {
    const names = named(bars([QUIET, 8], [HELD, 8], [FULL, 16], [THINNER, 4], [QUIET, 8]), 8, [8, 16, 32, 36])

    expect(run(names, 32, 36)).toEqual(['down'])
  })

  it('publishes Down under its own name as a Verse, only when asked to name by sequence', () => {
    const barFeatures = bars([QUIET, 8], [HELD, 8], [FULL, 16], [THINNER, 4], [QUIET, 8])
    const cuts = [0, 8, 16, 32, 36, barFeatures.length]
    const regions = cuts.slice(0, -1).map((startBar, index): StructuralRegion => {
      const endBar = cuts[index + 1]!
      return {
        id: `region-${index}`,
        startSec: startBar * 2,
        endSec: endBar * 2,
        startBar,
        endBar,
        durationBars: endBar - startBar,
        boundaryConfidence: 0.82,
        internalCohesion: 0.82,
        gridConfidence: 0.9,
        relatedRegions: [],
        analysisSource: 'bar_self_similarity',
        diagnostics: { meanEnergy: 0, energySlope: 0, transientDensity: 0, harmonicChange: 0, repeatAffinity: 0, phrasePriorScore: 0 },
      }
    })
    const input = { regions, barFeatures, durationSec: barFeatures.length * 2 }

    const sequence = classifyContextualSections({ ...input, nameBySequence: true }).sections
    const down = sequence.find(section => section.label === 'Down 1')

    expect(down?.type).toBe('verse')
    expect(down?.startSec).toBe(64)
    expect(classifyContextualSections(input).sections.some(section => section.label.startsWith('Down'))).toBe(false)
  })
})
