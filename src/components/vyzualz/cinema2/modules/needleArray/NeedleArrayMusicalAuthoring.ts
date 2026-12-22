import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { NA_ARCS, NA_BANKS, NA_LEGS } from './NeedleArrayDomain'

const banks = Array.from({ length: NA_BANKS }, (_, i) => `bank:${i}`)
const arcs = Array.from({ length: NA_ARCS }, (_, i) => `arc:${i}`)
const legs = Array.from({ length: NA_LEGS }, (_, i) => `leg:${i}`)

/** Native arrangement override: the score addresses each tower bank, the arcs to the collector fins, the eight legs, the core, fins and floor. */
export const NEEDLE_ARRAY_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'needle-array-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['ripple'], groove: ['bend', 'recoil'], build: ['convergence', 'overcharge'],
    chorus: ['overcharge', 'shockwave'], drop: ['pounce', 'shockwave'], contrast: ['recoil'],
    outro: ['ripple'], rest: ['bend'],
  },
  camera: { id: 'needle-array-camera', maxDolly: 0.4, maxOrbitDegrees: 2.5 },
  bindings: [
    { id: 'tower-motif', role: 'primary', targetKind: 'light', targetIds: banks, lanes: ['tonal', 'low'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.04, releaseSec: 0.35, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'energy-arcs', role: 'secondary', targetKind: 'light', targetIds: arcs, lanes: ['low', 'percussion'], supportedSequences: ['alternating', 'opposing', 'forward'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.22, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'leg-steps', role: 'accent', targetKind: 'light', targetIds: legs, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.25, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'array-impact', role: 'impact', targetKind: 'light', targetIds: [...banks, ...arcs, ...legs, 'core', 'fins', 'floor'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'floor-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['floor', 'core'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['needle-array-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
