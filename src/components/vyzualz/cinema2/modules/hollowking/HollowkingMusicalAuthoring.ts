import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

const BODY = ['eyes', 'veins', 'crown', 'embers']

/**
 * Native arrangement override. The score addresses the creature's own lights and limbs: low-end phrases run through the fissures, percussion
 * flexes the crown, tonal motifs return to the eyes, an impact lights the whole body, and the camera dollies.
 */
export const HOLLOWKING_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'hollowking-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['sentinel'], groove: ['claw', 'sentinel'], build: ['roar', 'uproot'], chorus: ['claw', 'roar'],
    drop: ['claw', 'lunge', 'frenzy'], contrast: ['uproot', 'frenzy'], outro: ['replant'], rest: ['sentinel'],
  },
  camera: { id: 'hollowking-camera', maxDolly: 0.8, maxOrbitDegrees: 4 },
  bindings: [
    { id: 'vein-motif', role: 'primary', targetKind: 'light', targetIds: ['veins', 'eyes'], lanes: ['low', 'tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.03, releaseSec: 0.35, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'crown-percussion', role: 'secondary', targetKind: 'light', targetIds: ['crown'], lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.015, releaseSec: 0.24, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'eye-accent', role: 'accent', targetKind: 'light', targetIds: ['eyes'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'clearing-impact', role: 'impact', targetKind: 'light', targetIds: BODY, lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'mist-breath', role: 'atmosphere', targetKind: 'light', targetIds: ['mist'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.35, attackSec: 0.4, releaseSec: 0.9, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['hollowking-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
