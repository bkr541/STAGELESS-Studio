import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

const species = Array.from({ length: 4 }, (_, i) => `species:${i}`)
const voices = (s: number) => Array.from({ length: 4 }, (_, v) => `voice:${s}:${v}`)

/**
 * Native arrangement override. The score addresses the four species and their voices: tonal and low motifs walk the Melodic, Vocals and
 * Space voices, percussion walks the Highs voices, an impact takes the whole swarm, and the camera has a short bounded dolly.
 */
export const WING_IT_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'wing-it-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['free-flight', 'species-rings'], groove: ['murmuration', 'free-flight'], build: ['vortex', 'cascade'],
    chorus: ['bloom', 'mandala'], drop: ['migration', 'vortex'], contrast: ['species-rings', 'mandala'],
    outro: ['cascade', 'free-flight'], rest: ['free-flight'],
  },
  camera: { id: 'wing-it-camera', maxDolly: 0.5, maxOrbitDegrees: 3 },
  bindings: [
    { id: 'voice-motif', role: 'primary', targetKind: 'light', targetIds: [...voices(2), ...voices(1)], lanes: ['tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.32, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'low-pulse', role: 'secondary', targetKind: 'light', targetIds: voices(0), lanes: ['low'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 0.3, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'high-accents', role: 'accent', targetKind: 'light', targetIds: voices(3), lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.015, releaseSec: 0.22, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'swarm-impact', role: 'impact', targetKind: 'light', targetIds: ['swarm', ...species], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'night-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['species:1'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['wing-it-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
