import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { VF_RIBS, VF_ROWS } from './VectorFoundryDomain'

const ribs = (side: 'l' | 'r') => Array.from({ length: VF_RIBS }, (_, i) => `rib-${side}:${i}`)
const rows = Array.from({ length: VF_ROWS }, (_, i) => `row:${i}`)

/** Native arrangement override: the score addresses the two induction banks rib by rib, the four cell rows and the terminus. */
export const VECTOR_FOUNDRY_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'vector-foundry-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['compression-tunnel'], groove: ['forward-induction', 'oscillating-field'], build: ['compression-tunnel'],
    chorus: ['crossfire', 'forward-induction'], drop: ['hyperspace-release', 'crossfire'], contrast: ['reverse-thrust'],
    outro: ['reverse-thrust'], rest: ['compression-tunnel'],
  },
  camera: { id: 'vector-foundry-camera', maxDolly: 0.3, maxOrbitDegrees: 1.2 },
  bindings: [
    { id: 'left-bank-motif', role: 'primary', targetKind: 'light', targetIds: ribs('l'), lanes: ['low', 'percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 0.95, attackSec: 0.03, releaseSec: 0.24, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'right-bank-answer', role: 'secondary', targetKind: 'light', targetIds: ribs('r'), lanes: ['tonal', 'low'], supportedSequences: ['reverse', 'center_out', 'edges_in'], intensityMin: 0.2, intensityMax: 0.85, attackSec: 0.055, releaseSec: 0.38, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'row-accents', role: 'accent', targetKind: 'light', targetIds: rows, lanes: ['percussion'], supportedSequences: ['forward', 'opposing'], intensityMin: 0.15, intensityMax: 0.6, attackSec: 0.02, releaseSec: 0.18, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'foundry-impact', role: 'impact', targetKind: 'light', targetIds: [...ribs('l'), ...ribs('r'), 'terminus'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.17, releaseSec: 1.23, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'terminus-depth', role: 'atmosphere', targetKind: 'light', targetIds: ['terminus'], lanes: [], supportedSequences: ['all'], intensityMin: 0.08, intensityMax: 0.3, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['vector-foundry-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
