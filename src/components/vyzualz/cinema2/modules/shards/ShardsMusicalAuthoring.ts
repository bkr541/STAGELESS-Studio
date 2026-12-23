import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { SH_GROUPS } from './ShardsDomain'

const groups = Array.from({ length: SH_GROUPS }, (_, i) => `group:${i}`)

/**
 * Native arrangement override. The score addresses six sectors of the window around the impact point, the largest shards as the hero and
 * the crack lines: low-end phrases walk the sectors, percussion alternates them, an impact lights the whole pane, and the camera dollies.
 */
export const SHARDS_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'shards-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['ripple', 'gallery'], groove: ['orbit', 'gallery'], build: ['vortex', 'helix'], chorus: ['orbit', 'helix'],
    drop: ['burst', 'tunnel'], contrast: ['rain', 'ripple'], outro: ['rain', 'ripple'], rest: ['ripple'],
  },
  camera: { id: 'shards-camera', maxDolly: 0.6, maxOrbitDegrees: 4 },
  bindings: [
    { id: 'sector-motif', role: 'primary', targetKind: 'light', targetIds: groups, lanes: ['low', 'tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'sector-percussion', role: 'secondary', targetKind: 'light', targetIds: groups, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.22, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'hero-accent', role: 'accent', targetKind: 'light', targetIds: ['hero'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.25, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'pane-impact', role: 'impact', targetKind: 'light', targetIds: [...groups, 'hero', 'cracks'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'crack-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['cracks'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.3, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['shards-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
