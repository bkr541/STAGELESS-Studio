import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { FIVE_AM_ELEMENTS, FIVE_AM_TYPES, type FiveAmType } from './FiveAmDomain'

const ids = (type: FiveAmType) => FIVE_AM_ELEMENTS.filter(e => e.type === type).map(e => e.id)

/** Native arrangement override: the score addresses every lighting element by id, type by type, in nave order. */
export const FIVE_AM_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'five-am-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['breath'], groove: ['chase', 'split'], build: ['converge', 'starfield'],
    chorus: ['split', 'chase'], drop: ['flood', 'rehit'], contrast: ['rehit'],
    outro: ['breath'], rest: ['breath'],
  },
  camera: { id: 'five-am-camera', maxDolly: 0.5, maxOrbitDegrees: 2 },
  bindings: [
    { id: 'column-motif', role: 'primary', targetKind: 'light', targetIds: [...ids('column'), ...ids('leaner'), ...ids('aframe')], lanes: ['tonal', 'low'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'truss-rows', role: 'secondary', targetKind: 'light', targetIds: [...ids('truss'), ...ids('bundle'), ...ids('portal')], lanes: ['percussion', 'low'], supportedSequences: ['forward', 'reverse', 'alternating'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 0.22, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'pendant-breath', role: 'accent', targetKind: 'light', targetIds: ids('pendant'), lanes: ['low'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.04, releaseSec: 0.35, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'rig-impact', role: 'impact', targetKind: 'light', targetIds: FIVE_AM_TYPES.flatMap(ids), lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 1.2, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'floor-hum', role: 'atmosphere', targetKind: 'light', targetIds: [...ids('floor'), ...ids('door'), ...ids('edge')], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['five-am-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
