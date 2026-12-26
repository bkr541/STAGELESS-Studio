import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

/** One target per claw side and per thorn lane, so a recurring motif comes back to the same place. */
export const THORNWAKE_CLAW_TARGETS = ['claw-right', 'claw-left'] as const
export const THORNWAKE_LANE_TARGETS = ['lane-0', 'lane-1', 'lane-2', 'lane-3', 'lane-4'] as const
const BODY = [...THORNWAKE_CLAW_TARGETS, 'seed', 'sap']

/**
 * Native arrangement override. Percussion phrases trade between the two claws, low-end motifs run thorns down the lanes, tonal motifs
 * travel the sap, an impact lights seed and claws together, and the camera dollies.
 */
export const THORNWAKE_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'thornwake-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['dormancy'], groove: ['claws', 'heartbeat'], build: ['heartbeat', 'convergence'], chorus: ['rupture', 'claws'],
    drop: ['claws', 'volley'], contrast: ['volley', 'convergence'], outro: ['constrict'], rest: ['dormancy'],
  },
  camera: { id: 'thornwake-camera', maxDolly: 0.8, maxOrbitDegrees: 4 },
  bindings: [
    { id: 'claw-motif', role: 'primary', targetKind: 'light', targetIds: THORNWAKE_CLAW_TARGETS, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.08, releaseSec: 0.2, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'thorn-motif', role: 'secondary', targetKind: 'light', targetIds: THORNWAKE_LANE_TARGETS, lanes: ['low'], supportedSequences: ['forward', 'reverse', 'center_out'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.045, releaseSec: 0.16, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'sap-accent', role: 'accent', targetKind: 'light', targetIds: ['sap'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'rupture-impact', role: 'impact', targetKind: 'light', targetIds: BODY, lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.08, releaseSec: 1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'haze-breath', role: 'atmosphere', targetKind: 'light', targetIds: ['mist'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.35, attackSec: 0.4, releaseSec: 0.9, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['thornwake-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
