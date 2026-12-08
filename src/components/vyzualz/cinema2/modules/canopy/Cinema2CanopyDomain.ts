/** CANOPY mechanical IRIS. Y up, chamber floor at zero, aperture centered on Z=-3. */
// Serialized IDs deliberately retain their old spelling; meanings and visible labels are IRIS native.
export const CANOPY_PATTERN_IDS = Object.freeze(['waterfall', 'crosswave', 'crown', 'splitWings', 'checkerLift', 'downpour'] as const)
export type CanopyPatternId = typeof CANOPY_PATTERN_IDS[number]
export const CANOPY_DEFAULT_PATTERN: CanopyPatternId = 'waterfall'
export const CANOPY_PATTERN_LABELS: Readonly<Record<CanopyPatternId, string>> = Object.freeze({
  waterfall: 'Aperture', crosswave: 'Radial Wave', crown: 'Opposing Force', splitWings: 'Quadrant', checkerLift: 'Compression', downpour: 'Shockwave',
})
export const CANOPY_PANEL_COUNT = 16
export const CANOPY_CENTER_Z = -3
export const CANOPY_MOUNT_Y = 8.8
export const CANOPY_PANEL_Y = 8.55
export const CANOPY_OUTER_RADIUS = 9.05
export const CANOPY_PANEL_LENGTH = 7.5
export const CANOPY_PANEL_THICKNESS = .13
export const CANOPY_INNER_WIDTH = .48
export const CANOPY_OUTER_WIDTH = 2.95
export const CANOPY_MIN_INCLINATION = .24
export const CANOPY_MAX_INCLINATION = .57
export interface CanopyStructure { readonly apertureSize: number; readonly panelInclination: number }
export const CANOPY_DEFAULT_STRUCTURE: Readonly<CanopyStructure> = Object.freeze({ apertureSize: 2, panelInclination: .43 })
export const CANOPY_STRUCTURE_LIMITS = Object.freeze({ apertureSize: { min: 1.9, max: 3.4 }, panelInclination: { min: .28, max: .51 } })
export const clampCanopy = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min))
export const clampCanopy01 = (v: number): number => clampCanopy(v, 0, 1)
export function clampCanopyStructure(input: Partial<CanopyStructure>): Readonly<CanopyStructure> {
  return Object.freeze({
    apertureSize: clampCanopy(input.apertureSize ?? 2, 1.9, 3.4),
    panelInclination: clampCanopy(input.panelInclination ?? .43, .28, .51),
  })
}
