/** Authored motion for the artifact review phase; retains the source's exploded pose at Spread 1. */
export function headcaseFragmentPose(index: number, time: number, spread: number, motion: number) {
    const phase = time * .65 + index * .71;
    return {
        spread: spread + Math.sin(phase) * .12 * motion,
        rotation: [Math.sin(phase * .71) * .055 * motion, Math.sin(phase * .53) * .08 * motion, Math.cos(phase * .61) * .04 * motion] as const,
    };
}
