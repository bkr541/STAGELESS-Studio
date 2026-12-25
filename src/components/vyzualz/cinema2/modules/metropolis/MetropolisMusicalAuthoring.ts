import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

/** Native arrangement override: the score addresses the LED strips, the towers' neon spill and the screens. */
export const METROPOLIS_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'metropolis-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['skyline'], groove: ['relay', 'grid'], build: ['ascend'],
    chorus: ['sweep', 'ascend'], drop: ['overload'], contrast: ['spire'],
    outro: ['skyline'], rest: ['skyline'],
  },
  camera: { id: 'metropolis-camera', maxDolly: 0.9, maxOrbitDegrees: 2.5 },
  bindings: [
    { id: 'led-motif', role: 'primary', targetKind: 'light', targetIds: ['leds'], lanes: ['tonal', 'low'], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 0.25, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'tower-answer', role: 'secondary', targetKind: 'light', targetIds: ['towers'], lanes: ['percussion'], supportedSequences: ['alternating', 'opposing'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.02, releaseSec: 0.2, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'screen-voice', role: 'accent', targetKind: 'light', targetIds: ['screens'], lanes: ['tonal'], supportedSequences: ['all'], intensityMin: 0.4, intensityMax: 1, attackSec: 0.04, releaseSec: 0.35, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'city-impact', role: 'impact', targetKind: 'light', targetIds: ['leds', 'towers', 'screens'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 1.2, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['metropolis-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
