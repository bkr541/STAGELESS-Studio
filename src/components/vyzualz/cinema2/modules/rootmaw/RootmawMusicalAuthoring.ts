import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

/** One target per jaw and per thorn bank, so a recurring motif comes back to the same place. */
export const ROOTMAW_JAW_TARGETS = ['jaw-upper-right', 'jaw-upper-left', 'jaw-lower-right', 'jaw-lower-left'] as const
export const ROOTMAW_BANK_TARGETS = ['bank-0', 'bank-1', 'bank-2', 'bank-3'] as const
const BODY = [...ROOTMAW_JAW_TARGETS, 'sap', 'pit']

/**
 * Native arrangement override. Percussion phrases walk the four jaws, low-end motifs raise the thorn banks in turn, tonal motifs run
 * through the sap, an impact lights the whole mouth, and the camera dollies.
 */
export const ROOTMAW_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'rootmaw-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['hidden'], groove: ['bite', 'alternate'], build: ['teeth'], chorus: ['swallow', 'alternate'],
    drop: ['bite', 'alternate', 'stutter'], contrast: ['stutter', 'teeth'], outro: ['recovery'], rest: ['hidden'],
  },
  camera: { id: 'rootmaw-camera', maxDolly: 0.8, maxOrbitDegrees: 4 },
  bindings: [
    { id: 'jaw-motif', role: 'primary', targetKind: 'light', targetIds: ROOTMAW_JAW_TARGETS, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.065, releaseSec: 0.2, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'thorn-motif', role: 'secondary', targetKind: 'light', targetIds: ROOTMAW_BANK_TARGETS, lanes: ['low'], supportedSequences: ['forward', 'reverse', 'center_out'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.05, releaseSec: 0.5, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'sap-accent', role: 'accent', targetKind: 'light', targetIds: ['sap'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'maw-impact', role: 'impact', targetKind: 'light', targetIds: BODY, lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.065, releaseSec: 1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'haze-breath', role: 'atmosphere', targetKind: 'light', targetIds: ['mist'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.35, attackSec: 0.4, releaseSec: 0.9, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['rootmaw-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
