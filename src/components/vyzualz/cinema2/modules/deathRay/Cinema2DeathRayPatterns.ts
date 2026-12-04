export const DEATH_RAY_PATTERN_IDS = ['sentinel', 'surveillance', 'crossfire', 'overclock', 'lockdown', 'inversion', 'annihilation', 'singularity'] as const;
export type DeathRayPattern = typeof DEATH_RAY_PATTERN_IDS[number];
export const DEATH_RAY_PATTERNS = DEATH_RAY_PATTERN_IDS.map(value => ({ value, label: value.toUpperCase() }));
export const DEATH_RAY_FORMATIONS = ['sentinel', 'duality', 'trinity', 'orbital', 'legion', 'convergence'] as const;
export type DeathRayFormation = typeof DEATH_RAY_FORMATIONS[number];
export const DEATH_RAY_LASERS = ['focus', 'sweep', 'cross', 'fan', 'pulse', 'radial'] as const;
export type DeathRayLaser = typeof DEATH_RAY_LASERS[number];
export interface DeathRayProgram {
    formation: DeathRayFormation;
    laser: DeathRayLaser;
    speed: number;
    tilt: number;
    optical: number;
    compression: number;
    lock: number;
}
const smooth = (v: number) => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); };
/** Phrase-authored programs, not an energy classifier. They run with the shared beat clock in silence/idle too. */
export function deathRayProgram(pattern: DeathRayPattern, beat: number): DeathRayProgram {
    const phrase = ((beat % 32) + 32) % 32, wave = Math.sin(beat * Math.PI / 8);
    switch (pattern) {
        case 'surveillance': return { formation: 'duality', laser: 'sweep', speed: .22, tilt: .18, optical: .45, compression: 0, lock: 0 };
        case 'crossfire': return { formation: 'trinity', laser: 'cross', speed: .48, tilt: -.14, optical: .8, compression: 0, lock: 0 };
        case 'overclock': return { formation: 'orbital', laser: 'fan', speed: .55 + .8 * smooth(phrase / 24), tilt: .25, optical: .85, compression: .12 * wave, lock: 0 };
        case 'lockdown': return { formation: 'trinity', laser: 'focus', speed: .65, tilt: 0, optical: .65, compression: .1, lock: 1 - smooth((((beat % 4) + 4) % 4 - 2.7) / .8) };
        case 'inversion': return { formation: 'orbital', laser: 'sweep', speed: .65 * Math.cos(beat * Math.PI / 16), tilt: .65 * wave, optical: .6, compression: .15 * wave, lock: 0 };
        case 'annihilation': return { formation: 'legion', laser: phrase % 8 < 4 ? 'radial' : 'cross', speed: 1.15, tilt: .25 * wave, optical: phrase % 8 < 6 ? 1 : .25, compression: .12 * wave, lock: phrase % 8 > 6 ? .65 : 0 };
        case 'singularity': {
            const charge = smooth(phrase / 22), release = smooth((phrase - 24) / 6);
            return { formation: 'convergence', laser: 'focus', speed: .55 * (1 - charge) + release, tilt: 0, optical: .2 + .8 * charge, compression: .62 * charge * (1 - release), lock: charge * (1 - release) };
        }
        default: return { formation: 'sentinel', laser: 'pulse', speed: .09, tilt: .04, optical: .42, compression: 0, lock: 0 };
    }
}
export interface DeathRayPose {
    position: [
        number,
        number,
        number
    ];
    rotation: [
        number,
        number,
        number
    ];
    scale: number;
}
export function deathRayFormation(formation: DeathRayFormation, index: number, beat: number, radius: number, maxCount: number, compression: number): DeathRayPose {
    const count = { sentinel: 1, duality: 2, trinity: 3, orbital: 4, legion: 6, convergence: 5 }[formation];
    const active = index < Math.min(count, maxCount), a = beat * .13 + index * Math.PI * 2 / Math.min(count, maxCount);
    if (!active)
        return { position: [Math.sin(index * 2.4) * 7, Math.cos(index * 2.4) * 5, -46 - index * 2], rotation: [0, 0, 0], scale: .1 };
    const r = radius * (1 - compression);
    switch (formation) {
        case 'duality': return { position: [(index ? 1 : -1) * r * .64, .18 * Math.sin(beat * .25 + index), index ? -.7 : 0], rotation: [.03, (index ? -1 : 1) * .32, (index ? 1 : -1) * .05], scale: .85 };
        case 'trinity': return { position: index === 0 ? [0, -.1, .5] : [(index === 1 ? -1 : 1) * r, .65, -2.5], rotation: [0, index === 0 ? .08 : (index === 1 ? .3 : -.3), 0], scale: index === 0 ? 1 : .7 };
        case 'orbital': return { position: [r * Math.cos(a), .9 * Math.sin(a * 1.2), r * .65 * Math.sin(a) - 1], rotation: [.13 * Math.sin(a), -.42 * Math.cos(a), .12 * Math.sin(a)], scale: .68 };
        case 'legion': return { position: [(index % 3 - 1) * r * 1.05, index < 3 ? .95 : -1.25, index < 3 ? -2.5 : -.1], rotation: [.05 * (index < 3 ? 1 : -1), (1 - index % 3) * .24, 0], scale: index % 3 === 1 ? .76 : .63 };
        case 'convergence': return { position: [r * Math.cos(a), r * .65 * Math.sin(a), -1.2 - .8 * Math.sin(a)], rotation: [.15 * Math.sin(a), -.5 * Math.cos(a), 0], scale: .65 };
        default: return { position: [0, .10 * Math.sin(beat * .2), 0], rotation: [.04 * Math.sin(beat * .17), .2 * Math.sin(beat * .12), .025 * Math.cos(beat * .11)], scale: 1.25 };
    }
}
/** Directions in head-local space; both eyes stay anchored when the target changes. */
export function deathRayLaserTarget(mode: DeathRayLaser, eye: number, index: number, beat: number, spread: number): [
    number,
    number,
    number
] {
    const sign = eye === 0 ? -1 : 1, phase = beat * .6 + index * .7;
    switch (mode) {
        case 'sweep': return [Math.sin(phase) * spread, Math.sin(phase * .43) * spread * .35, 12];
        case 'cross': return [-sign * spread * .8 + Math.sin(phase * .3), Math.cos(phase * .4) * 1.5, 12];
        case 'fan': return [Math.sin(phase * 3 + eye * .1) * spread, sign * .8 + Math.sin(phase) * .5, 12];
        case 'radial': {
            const a = phase + eye * Math.PI + index;
            return [Math.cos(a) * spread, Math.sin(a) * spread, 10];
        }
        case 'pulse': return [sign * 4, -.8 + .4 * Math.sin(phase), 10];
        default: return [0, 0, 9];
    }
}
