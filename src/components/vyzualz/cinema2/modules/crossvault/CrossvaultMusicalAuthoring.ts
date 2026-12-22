import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types'
import { CV_FACES, CV_GATES, CV_ZONES } from './CrossvaultGeometry'

const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}:${i}`)
const zones = ids('zone', CV_ZONES), faces = ids('face', CV_FACES), pistons = ids('piston', CV_FACES), gates = ids('gate', CV_GATES)

/** Native arrangement override: the score addresses each depth zone of the tunnel, each wall face, the eight struts, the gates, the core and the dock. */
export const CROSSVAULT_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
  version: 1,
  autoPerformanceParameterId: 'crossvault-auto-performance',
  defaultPatternHoldBars: 4,
  beatsPerBar: 4,
  safeFallback: 'existing-runtime',
  preferredParentPatternsByRole: {
    intro: ['docked'], groove: ['crossfire', 'relay'], build: ['compression', 'counterphase'],
    chorus: ['breakout', 'relay'], drop: ['breakout'], contrast: ['service', 'throat'],
    outro: ['docked'], rest: ['docked', 'service'],
  },
  camera: { id: 'crossvault-camera', maxDolly: 0.4, maxOrbitDegrees: 2.5 },
  bindings: [
    { id: 'depth-run', role: 'primary', targetKind: 'light', targetIds: zones, lanes: ['tonal', 'low'], supportedSequences: ['forward', 'reverse', 'center_out', 'edges_in'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.04, releaseSec: 0.35, blend: 'max', priority: 40, allowRestSuppression: true },
    { id: 'wall-faces', role: 'secondary', targetKind: 'light', targetIds: faces, lanes: ['low', 'percussion'], supportedSequences: ['alternating', 'opposing', 'forward'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.015, releaseSec: 0.22, blend: 'max', priority: 30, allowRestSuppression: true },
    { id: 'strut-glow', role: 'accent', targetKind: 'light', targetIds: pistons, lanes: ['percussion'], supportedSequences: ['forward', 'alternating', 'opposing'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.03, releaseSec: 0.25, blend: 'max', priority: 20, allowRestSuppression: true },
    { id: 'gate-sweep', role: 'accent', targetKind: 'light', targetIds: gates, lanes: ['tonal'], supportedSequences: ['forward', 'reverse'], intensityMin: 0.25, intensityMax: 0.9, attackSec: 0.05, releaseSec: 0.4, blend: 'max', priority: 15, allowRestSuppression: true },
    { id: 'vault-impact', role: 'impact', targetKind: 'light', targetIds: [...zones, ...faces, ...pistons, ...gates, 'core', 'dock'], lanes: [], supportedSequences: ['all'], intensityMin: 0.3, intensityMax: 1, attackSec: 0.02, releaseSec: 1.1, blend: 'max', priority: 80, allowRestSuppression: true },
    { id: 'core-hum', role: 'atmosphere', targetKind: 'light', targetIds: ['core', 'dock'], lanes: [], supportedSequences: ['all'], intensityMin: 0.05, intensityMax: 0.25, attackSec: 0.3, releaseSec: 0.8, blend: 'max', priority: 5, allowRestSuppression: false },
    { id: 'camera-perspective', role: 'camera', targetKind: 'camera', targetIds: ['crossvault-camera'], lanes: [], supportedSequences: ['all'], intensityMin: 0, intensityMax: 1, attackSec: 0.2, releaseSec: 0.4, blend: 'replace', priority: 50, allowRestSuppression: true },
  ],
}
