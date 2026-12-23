import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'

const lanes = Array.from({ length: 9 }, (_, i) => `lane:${i}`)
const edges = Array.from({ length: 6 }, (_, i) => `edge:${i}`)
const suits = Array.from({ length: 4 }, (_, i) => `suit:${i}`)

/**
 * Native arrangement override. The score addresses nine card columns across the frame, the six neon edge families, the four suits, the hero
 * ace and the void behind the deck: low-end columns lead, percussion walks the edge colors, tonal lines light suits, an impact takes the
 * whole deck, and the camera has a short bounded dolly.
 */
export const CARDSTORM_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'cardstorm-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['void-drift', 'royal-fan'], groove: ['cyclone', 'flip-wave'], build: ['double-helix', 'cyclone'],
    chorus: ['flip-wave', 'card-rain'], drop: ['warp-rush', 'cyclone'], contrast: ['dealer-wall', 'royal-fan'],
    outro: ['card-rain', 'void-drift'], rest: ['void-drift'],
  },
  camera: { id: 'cardstorm-camera', maxDolly: 0.5, maxOrbitDegrees: 3 },
  bindings: [
    { id: 'column-motif', role: 'primary', targetKind: 'light', targetIds: lanes, lanes: ['low', 'tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'edge-pulse', role: 'secondary', targetKind: 'light', targetIds: edges, lanes: ['percussion', 'low'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.24, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'suit-accents', role: 'accent', targetKind: 'light', targetIds: suits, lanes: ['tonal', 'percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.25, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'deck-impact', role: 'impact', targetKind: 'light', targetIds: [...lanes, ...edges, 'hero', 'void'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'void-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['void', 'hero'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['cardstorm-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
