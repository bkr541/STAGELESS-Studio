import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { TG_PILLARS } from './ThunderGodDomain'

const pillars = Array.from({ length: TG_PILLARS }, (_, i) => `pillar:${i}`)
const arcs = Array.from({ length: TG_PILLARS }, (_, i) => `arc:${i}`)
/** Eight equal sectors of the altar ring. */
const sectors = Array.from({ length: 8 }, (_, i) => `ring:${i}`)

/** Native arrangement override: the score addresses each monolith, the bolt to it, the ring sectors and the sky. */
export const THUNDER_GOD_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'thunder-god-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['pillar-circuit'], groove: ['stormheart', 'counter-strike'], build: ['ascending-charge'],
    chorus: ['thunder-crown', 'stormheart'], drop: ['hammerfall', 'thunder-crown'], contrast: ['counter-strike'],
    outro: ['pillar-circuit'], rest: ['pillar-circuit'],
  },
  camera: { id: 'thunder-god-camera', maxDolly: 0.4, maxOrbitDegrees: 2.5 },
  bindings: [
    { id: 'lightning-motif', role: 'primary', targetKind: 'light', targetIds: arcs, lanes: ['low', 'percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.35, intensityMax: 1, attackSec: 0.015, releaseSec: 0.2, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'monolith-answer', role: 'secondary', targetKind: 'light', targetIds: pillars, lanes: ['tonal', 'low'], supportedSequences: ['reverse', 'center_out', 'edges_in'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.055, releaseSec: 0.4, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'altar-accents', role: 'accent', targetKind: 'light', targetIds: sectors, lanes: ['percussion'], supportedSequences: ['forward', 'opposing'], intensityMin: 0.2, intensityMax: 0.85, attackSec: 0.02, releaseSec: 0.18, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'thunder-impact', role: 'impact', targetKind: 'light', targetIds: [...arcs, ...pillars, ...sectors, 'sky', 'hammer'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.2, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'distant-storm', role: 'atmosphere', targetKind: 'light', targetIds: ['sky'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['thunder-god-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
