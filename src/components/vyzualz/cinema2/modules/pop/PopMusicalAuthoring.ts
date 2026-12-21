import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { POP_MAX_WORDS } from './PopDomain'

const words = Array.from({ length: POP_MAX_WORDS }, (_, i) => `word:${i}`)

/** Native arrangement override: the score addresses the five words, the flying accents and the burst layers. */
export const POP_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'pop-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['solo'], groove: ['tennis', 'solo'], build: ['stack'], chorus: ['wall', 'orbit'], drop: ['rush', 'wall'],
    contrast: ['orbit', 'tennis'], outro: ['solo'], rest: ['solo'],
  },
  camera: { id: 'pop-camera', maxDolly: 0.5, maxOrbitDegrees: 3 },
  bindings: [
    { id: 'word-motif', role: 'primary', targetKind: 'light', targetIds: words, lanes: ['low', 'percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 0.24, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'word-answer', role: 'secondary', targetKind: 'light', targetIds: words, lanes: ['tonal'], supportedSequences: ['reverse', 'center_out', 'edges_in'], intensityMin: 0.2, intensityMax: 0.8, attackSec: 0.04, releaseSec: 0.35, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'accent-sparks', role: 'accent', targetKind: 'light', targetIds: ['accents'], lanes: ['percussion'], supportedSequences: ['all'], intensityMin: 0.2, intensityMax: 1, attackSec: 0.02, releaseSec: 0.2, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'page-impact', role: 'impact', targetKind: 'light', targetIds: [...words, 'accents', 'layers'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'layer-breath', role: 'atmosphere', targetKind: 'light', targetIds: ['layers'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['pop-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
