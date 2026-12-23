import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

const letters = Array.from({ length: 12 }, (_, i) => `letter:${i}`)

/**
 * Native arrangement override. The score addresses the twelve letter places, the first letter as the hero, and the amber fault under the
 * stones: low-end phrases walk the letters, percussion alternates them, an impact lights the whole word, and the camera has a short dolly.
 */
export const TYPEFAULT_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'typefault-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['faultline', 'spell'], groove: ['relay', 'counter'], build: ['spell', 'surge'], chorus: ['counter', 'spectrum'],
    drop: ['ignition', 'shatter'], contrast: ['surge', 'relay'], outro: ['faultline', 'spell'], rest: ['faultline'],
  },
  camera: { id: 'typefault-camera', maxDolly: 0.5, maxOrbitDegrees: 3 },
  bindings: [
    { id: 'letter-motif', role: 'primary', targetKind: 'light', targetIds: letters, lanes: ['low', 'tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'letter-percussion', role: 'secondary', targetKind: 'light', targetIds: letters, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.22, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'hero-accent', role: 'accent', targetKind: 'light', targetIds: ['hero'], lanes: ['tonal', 'percussion'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.25, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'word-impact', role: 'impact', targetKind: 'light', targetIds: [...letters, 'hero', 'fault'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'fault-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['fault'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.3, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['typefault-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
