import type { MusicalChoreographyAuthoring } from '../../choreography/musical/types';
/** Named physical addresses interpreted by the existing arrangement/motif score compiler. */
export const DEATH_RAY_MUSICAL_AUTHORING: MusicalChoreographyAuthoring = {
    version: 1,
    autoPerformanceParameterId: 'death-ray-auto-performance',
    defaultPatternHoldBars: 4,
    beatsPerBar: 4,
    safeFallback: 'existing-runtime',
    preferredParentPatternsByRole: {
        intro: ['sentinel'], groove: ['surveillance', 'crossfire'], build: ['singularity'],
        chorus: ['overclock', 'inversion'], drop: ['annihilation', 'crossfire'],
        contrast: ['sentinel', 'lockdown'], outro: ['surveillance'], rest: ['sentinel'],
    },
    camera: { id: 'death-ray-camera', maxDolly: .3, maxOrbitDegrees: 3 },
    bindings: [
        { id: 'optical-motif', role: 'primary', targetKind: 'light', targetIds: Array.from({ length: 12 }, (_, i) => `eye:${i}`), lanes: ['low', 'percussion'], supportedSequences: ['alternating', 'opposing', 'center_out'], intensityMin: .2, intensityMax: .9, attackSec: .015, releaseSec: .22, blend: 'max', priority: 40, allowRestSuppression: true },
        { id: 'mechanical-answer', role: 'secondary', targetKind: 'node', targetIds: Array.from({ length: 5 }, (_, i) => `layer:${i}`), lanes: ['tonal', 'low'], supportedSequences: ['reverse', 'forward', 'edges_in'], intensityMin: .15, intensityMax: .7, attackSec: .12, releaseSec: .45, blend: 'max', priority: 30, allowRestSuppression: true },
        { id: 'optical-impact', role: 'impact', targetKind: 'light', targetIds: Array.from({ length: 12 }, (_, i) => `eye:${i}`), lanes: [], supportedSequences: ['all'], intensityMin: .3, intensityMax: 1, attackSec: .015, releaseSec: .4, blend: 'max', priority: 80, allowRestSuppression: true },
        { id: 'chamber-depth', role: 'atmosphere', targetKind: 'node', targetIds: ['layer:4'], lanes: [], supportedSequences: ['all'], intensityMin: .08, intensityMax: .3, attackSec: .3, releaseSec: .7, blend: 'max', priority: 5, allowRestSuppression: false },
    ],
};
