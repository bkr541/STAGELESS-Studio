import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { RAWR_GROUPS } from './RawrDomain'

const groups = Array.from({ length: RAWR_GROUPS }, (_, i) => `group:${i}`)

/**
 * Native arrangement override. The score addresses six sectors of the clearing (light shafts and pollen), the T-Rex as the hero and the
 * ground mist: low-end phrases walk the sectors, percussion alternates them, an impact lights the whole clearing, and the camera dollies.
 */
export const RAWR_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'rawr-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['prowl', 'stare'], groove: ['prowl', 'sweep'], build: ['hunt', 'stare'], chorus: ['snaps', 'roar'],
    drop: ['charge', 'roar'], contrast: ['flank', 'sweep'], outro: ['prowl', 'flank'], rest: ['stare'],
  },
  camera: { id: 'rawr-camera', maxDolly: 0.6, maxOrbitDegrees: 4 },
  bindings: [
    { id: 'sector-motif', role: 'primary', targetKind: 'light', targetIds: groups, lanes: ['low', 'tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.35, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'sector-percussion', role: 'secondary', targetKind: 'light', targetIds: groups, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.24, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'hero-accent', role: 'accent', targetKind: 'light', targetIds: ['hero'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'clearing-impact', role: 'impact', targetKind: 'light', targetIds: [...groups, 'hero', 'mist'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'mist-breath', role: 'atmosphere', targetKind: 'light', targetIds: ['mist'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.35, attackSec: 0.4, releaseSec: 0.9, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['rawr-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
