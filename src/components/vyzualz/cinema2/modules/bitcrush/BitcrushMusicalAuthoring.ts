import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { BC_RAILS, BC_ROWS, BC_PYLONS } from './BitcrushDomain'

const rows = Array.from({ length: BC_ROWS }, (_, i) => `row:${i}`)
const rails = Array.from({ length: BC_RAILS }, (_, i) => `rail:${i}`)
const pylons = Array.from({ length: BC_PYLONS }, (_, i) => `pylon:${i}`)

/**
 * Native arrangement override. The score addresses the idol's 19 raster rows, the four floor rails, the data pylons, the eyes, the jaw, the
 * core and the floor. Roles follow the contract: primary/low rows, secondary/percussion rails, accent/tonal eyes and pylons, an atmosphere
 * hum, an impact that gathers the whole idol, and a camera perspective bounded to a short dolly.
 */
export const BITCRUSH_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'bitcrush-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['raster-ascent', 'core-exposure'], groove: ['clockwork-grid', 'counter-code'], build: ['packet-cascade', 'raster-ascent'],
    chorus: ['counter-code', 'packet-cascade'], drop: ['jaw-snap', 'total-corruption'], contrast: ['core-exposure'],
    outro: ['respawn'], rest: ['core-exposure', 'respawn'],
  },
  camera: { id: 'bitcrush-camera', maxDolly: 0.45, maxOrbitDegrees: 3 },
  bindings: [
    { id: 'raster-motif', role: 'primary', targetKind: 'light', targetIds: rows, lanes: ['low', 'tonal'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.03, releaseSec: 0.3, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'rail-pulse', role: 'secondary', targetKind: 'light', targetIds: rails, lanes: ['percussion', 'low'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.24, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'signal-accents', role: 'accent', targetKind: 'light', targetIds: [...pylons, 'eyes'], lanes: ['tonal', 'percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.25, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'idol-impact', role: 'impact', targetKind: 'light', targetIds: [...rows, ...rails, 'jaw', 'core', 'eyes', 'floor'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'idol-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['floor', 'core'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['bitcrush-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
