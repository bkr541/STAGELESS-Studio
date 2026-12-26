import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { BLACKBLOOM_PETALS } from './BlackbloomDomain'

/** One target per petal, so a recurring motif comes back to the same petals. */
export const BLACKBLOOM_PETAL_TARGETS = Array.from({ length: BLACKBLOOM_PETALS }, (_, i) => `petal-${i}`)
const BODY = [...BLACKBLOOM_PETAL_TARGETS, 'sap', 'throat', 'spores']

/**
 * Native arrangement override. Percussion phrases walk the petals, low-end motifs run down the sap veins, tonal motifs return to the
 * throat, an impact lights the whole mouth, and the camera dollies.
 */
export const BLACKBLOOM_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'blackbloom-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['bud'], groove: ['bite', 'volley'], build: ['vortex'], chorus: ['bloom', 'saw'],
    drop: ['bite', 'saw', 'volley'], contrast: ['saw', 'vortex'], outro: ['wilt'], rest: ['bud'],
  },
  camera: { id: 'blackbloom-camera', maxDolly: 0.8, maxOrbitDegrees: 4 },
  bindings: [
    { id: 'petal-motif', role: 'primary', targetKind: 'light', targetIds: BLACKBLOOM_PETAL_TARGETS, lanes: ['percussion', 'low'], supportedSequences: ['forward', 'reverse', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.07, releaseSec: 0.2, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'sap-motif', role: 'secondary', targetKind: 'light', targetIds: ['sap'], lanes: ['low', 'tonal'], supportedSequences: ['forward'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.03, releaseSec: 0.35, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'throat-accent', role: 'accent', targetKind: 'light', targetIds: ['throat'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'bloom-impact', role: 'impact', targetKind: 'light', targetIds: BODY, lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.07, releaseSec: 1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'haze-breath', role: 'atmosphere', targetKind: 'light', targetIds: ['mist'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.35, attackSec: 0.4, releaseSec: 0.9, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['blackbloom-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
