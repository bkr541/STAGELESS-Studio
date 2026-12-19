import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { AS_PANELS } from './AfterstreetDomain'

/** Street-depth zones of each facade, near to far. */
export const AFTERSTREET_ZONES = 6
const panels = Array.from({ length: AS_PANELS }, (_, i) => `panel:${i}`)
const facades = ['left', 'right'].flatMap(side => Array.from({ length: AFTERSTREET_ZONES }, (_, i) => `${side}:${i}`))
const road = ['road:left', 'road:right']

/** Native arrangement override: the score addresses the overhead panels, facade zones, road edges and the shutter. */
export const AFTERSTREET_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'afterstreet-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['cross-town'], groove: ['street-pulse', 'call-response'], build: ['floor-climb'],
    chorus: ['takeover', 'street-pulse'], drop: ['takeover'], contrast: ['checker', 'call-response'],
    outro: ['cross-town'], rest: ['cross-town'],
  },
  camera: { id: 'afterstreet-camera', maxDolly: 0.45, maxOrbitDegrees: 2.5 },
  bindings: [
    { id: 'panel-motif', role: 'primary', targetKind: 'light', targetIds: panels, lanes: ['low', 'percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.35, intensityMax: 1, attackSec: 0.02, releaseSec: 0.22, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'facade-answer', role: 'secondary', targetKind: 'light', targetIds: facades, lanes: ['tonal', 'low'], supportedSequences: ['reverse', 'center_out', 'edges_in'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.05, releaseSec: 0.4, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'road-accents', role: 'accent', targetKind: 'light', targetIds: road, lanes: ['percussion'], supportedSequences: ['forward', 'opposing'], intensityMin: 0.2, intensityMax: 0.85, attackSec: 0.02, releaseSec: 0.18, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'block-impact', role: 'impact', targetKind: 'light', targetIds: [...panels, ...facades, ...road, 'shutter'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.2, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'far-shutter', role: 'atmosphere', targetKind: 'light', targetIds: ['shutter'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.2, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['afterstreet-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
