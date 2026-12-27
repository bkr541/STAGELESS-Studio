import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

const lanes = Array.from({ length: 6 }, (_, i) => `lane:${i}`)
const portals = Array.from({ length: 12 }, (_, i) => `portal:${i}`)

/**
 * Native arrangement override. The score addresses the six pitch rails (and the note objects riding them), the twelve portal ribs, the
 * floor strips and the terminal aperture: tonal and low lines light rails, percussion walks the ribs, an impact takes the whole chamber.
 */
export const ACCELERATOR_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'accelerator-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['throughput'], groove: ['throughput', 'split-bank'], build: ['convergence', 'sequential-ignition'],
    chorus: ['sequential-ignition', 'split-bank'], drop: ['reverse-surge', 'sequential-ignition'], contrast: ['split-bank', 'aperture-lock'],
    outro: ['throughput', 'aperture-lock'], rest: ['aperture-lock'],
  },
  camera: { id: 'accelerator-camera', maxDolly: 0.5, maxOrbitDegrees: 3 },
  bindings: [
    { id: 'rail-motif', role: 'primary', targetKind: 'light', targetIds: lanes, lanes: ['low', 'tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'rib-pulse', role: 'secondary', targetKind: 'light', targetIds: portals, lanes: ['percussion', 'low'], supportedSequences: ['forward', 'reverse', 'alternating'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.24, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'strip-accents', role: 'accent', targetKind: 'light', targetIds: ['strips', 'aperture'], lanes: ['tonal', 'percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.25, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'chamber-impact', role: 'impact', targetKind: 'light', targetIds: [...lanes, ...portals, 'strips', 'aperture'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'chamber-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['strips', 'aperture'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['accelerator-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
