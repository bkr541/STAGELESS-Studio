import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

/** Native arrangement override: the score addresses the X's bars, the wall LEDs and the three rear lights. */
export const DEADLOCK_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'deadlock-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['standoff'], groove: ['crossfire', 'rotor'], build: ['charge'],
    chorus: ['breakout', 'crossfire'], drop: ['lock', 'breakout'], contrast: ['scissor'],
    outro: ['standoff'], rest: ['standoff'],
  },
  camera: { id: 'deadlock-camera', maxDolly: 0.45, maxOrbitDegrees: 2 },
  bindings: [
    { id: 'bar-motif', role: 'primary', targetKind: 'light', targetIds: ['bars'], lanes: ['tonal', 'low'], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 0.25, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'wall-answer', role: 'secondary', targetKind: 'light', targetIds: ['wall-leds', 'left-light', 'right-light'], lanes: ['percussion'], supportedSequences: ['alternating', 'opposing'], intensityMin: 0.25, intensityMax: 1, attackSec: 0.02, releaseSec: 0.2, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'core-breath', role: 'accent', targetKind: 'light', targetIds: ['core-light'], lanes: ['low'], supportedSequences: ['all'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.04, releaseSec: 0.35, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'chamber-impact', role: 'impact', targetKind: 'light', targetIds: ['bars', 'wall-leds', 'core-light', 'left-light', 'right-light'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 1.2, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['deadlock-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
