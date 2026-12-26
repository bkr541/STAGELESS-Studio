import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

/** One target per vine group and per thorn lane, so a recurring motif comes back to the same place. */
export const BRIARSTORM_GROUP_TARGETS = ['front-left', 'front-right', 'middle-left', 'middle-right', 'rear-left', 'rear-right'] as const
export const BRIARSTORM_LANE_TARGETS = ['lane-0', 'lane-1', 'lane-2', 'lane-3', 'lane-4'] as const
const BODY = [...BRIARSTORM_GROUP_TARGETS, 'sap']

/**
 * Native arrangement override. Percussion phrases walk the vine groups, low-end motifs run thorns up the lanes, tonal motifs travel the
 * sap, an impact lights the whole tangle, and the camera dollies.
 */
export const BRIARSTORM_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'briarstorm-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['dormant'], groove: ['cross', 'volley'], build: ['uprising', 'volley'], chorus: ['closure', 'lash'],
    drop: ['cross', 'lash'], contrast: ['volley', 'uprising'], outro: ['drift'], rest: ['dormant'],
  },
  camera: { id: 'briarstorm-camera', maxDolly: 0.8, maxOrbitDegrees: 4 },
  bindings: [
    { id: 'vine-motif', role: 'primary', targetKind: 'light', targetIds: BRIARSTORM_GROUP_TARGETS, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.08, releaseSec: 0.22, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'thorn-motif', role: 'secondary', targetKind: 'light', targetIds: BRIARSTORM_LANE_TARGETS, lanes: ['low'], supportedSequences: ['forward', 'reverse', 'center_out'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.05, releaseSec: 0.3, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'sap-accent', role: 'accent', targetKind: 'light', targetIds: ['sap'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'storm-impact', role: 'impact', targetKind: 'light', targetIds: BODY, lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.08, releaseSec: 1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'haze-breath', role: 'atmosphere', targetKind: 'light', targetIds: ['mist'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.35, attackSec: 0.4, releaseSec: 0.9, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['briarstorm-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
