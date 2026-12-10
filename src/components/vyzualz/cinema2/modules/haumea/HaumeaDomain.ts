import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest';
export const HAUMEA_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('haumea-native');
export const HAUMEA_ASSET_ID = 'cinema2-haumea';
export const HAUMEA_PALETTE = { background: [0, 0, 0, 1], key: [.94, .97, 1, 1], rim: [.72, .83, 1, 1], bounce: [1, .26, .09, 1], ring: [.96, .98, 1, 1], stars: [.72, .82, 1, 1] } as const;
export const HAUMEA_PATTERNS = [
    { value: 'axial-drift', label: 'Axial Drift' }, { value: 'ring-sweep', label: 'Ring Sweep' },
    { value: 'lunar-relay', label: 'Lunar Relay' }, { value: 'polar-turn', label: 'Polar Turn' },
    { value: 'tidal-build', label: 'Tidal Build' }, { value: 'solar-release', label: 'Solar Release' },
] as const;
export type HaumeaPattern = typeof HAUMEA_PATTERNS[number]['value'];
export interface HaumeaProgram {
    tilt: number;
    roll: number;
    sweep: number;
    focus: number;
    relay: number;
    solar: number;
    spread: number;
}
const programs: Record<HaumeaPattern, HaumeaProgram> = {
    'axial-drift': { tilt: .035, roll: .025, sweep: .2, focus: .15, relay: 0, solar: 0, spread: 1 },
    'ring-sweep': { tilt: .2, roll: .08, sweep: 1, focus: .8, relay: 0, solar: 0, spread: 1 },
    'lunar-relay': { tilt: .02, roll: .02, sweep: .15, focus: .2, relay: 1, solar: 0, spread: .95 },
    'polar-turn': { tilt: .42, roll: .38, sweep: .35, focus: .35, relay: 0, solar: 0, spread: .9 },
    'tidal-build': { tilt: .16, roll: -.12, sweep: 1.2, focus: 1, relay: .25, solar: 0, spread: .78 },
    'solar-release': { tilt: -.12, roll: .16, sweep: .5, focus: .1, relay: .25, solar: 1, spread: 1.2 },
};
export function haumeaWeights(pattern: HaumeaPattern, previous: HaumeaPattern, blend: number, from?: readonly number[]) { const t = Math.max(0, Math.min(1, blend)), k = t * t * (3 - 2 * t); return HAUMEA_PATTERNS.map(({ value }, i) => (1 - k) * (from?.[i] ?? (value === previous ? 1 : 0)) + (value === pattern ? k : 0)); }
export function haumeaProgram(weights: readonly number[]): HaumeaProgram { const out = { tilt: 0, roll: 0, sweep: 0, focus: 0, relay: 0, solar: 0, spread: 0 }; for (const [i, { value }] of HAUMEA_PATTERNS.entries())
    for (const key of Object.keys(out) as (keyof HaumeaProgram)[])
        out[key] += programs[value][key] * (weights[i] ?? 0); return out; }
