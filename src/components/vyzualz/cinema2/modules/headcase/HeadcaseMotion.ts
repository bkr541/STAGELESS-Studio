const smooth = (a: number, b: number, value: number) => { const t = Math.max(0, Math.min(1, (value - a) / (b - a))); return t * t * (3 - 2 * t); };
/** One shared pressure cycle drives both the energy and the fragments. */
export function headcaseEnergyState(time: number) {
    const phase = ((time % 12) + 12) % 12;
    const blast = smooth(2.7, 3.3, phase) * (1 - smooth(6.2, 10.5, phase));
    const charge = smooth(0, 2.7, phase) * (1 - smooth(3.3, 5, phase));
    const recall = smooth(6, 8, phase) * (1 - smooth(10, 11.6, phase));
    return { phase, blast, charge, recall, intensity: 1.3 + charge * 3.2 + blast * 2 + recall * 2.6 };
}
/** The pressure wave opens the skull; inward energy draws every fragment home. */
export function headcaseFragmentPose(index: number, time: number, spread: number, motion: number) {
    const phase = time * .65 + index * .71;
    const energy = headcaseEnergyState(time);
    const expansion = motion * energy.blast;
    return {
        spread: spread * (1 - Math.min(1, motion)) + (.63 + energy.blast * (spread + .35 - .63)) * Math.min(1, motion) + Math.sin(phase) * .07 * expansion,
        rotation: [Math.sin(phase * .71) * .12 * expansion, Math.sin(phase * .53) * .18 * expansion, Math.cos(phase * .61) * .1 * expansion] as const,
    };
}
