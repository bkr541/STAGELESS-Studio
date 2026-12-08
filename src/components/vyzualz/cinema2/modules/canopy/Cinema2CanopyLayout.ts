import { CANOPY_CENTER_Z, CANOPY_DEFAULT_STRUCTURE, CANOPY_INNER_WIDTH, CANOPY_MAX_INCLINATION, CANOPY_MIN_INCLINATION, CANOPY_MOUNT_Y, CANOPY_OUTER_RADIUS, CANOPY_OUTER_WIDTH, CANOPY_PANEL_COUNT, CANOPY_PANEL_LENGTH, CANOPY_PANEL_THICKNESS, CANOPY_PANEL_Y, clampCanopy, type CanopyStructure } from './Cinema2CanopyDomain'

export interface CanopyFixture { readonly index: number; readonly angle: number; readonly bank: 0 | 1 }
export interface CanopyLayout { readonly structure: Readonly<CanopyStructure>; readonly fixtures: readonly CanopyFixture[] }
/** center xyz/kind, size xyz/emission, accent/bank/yaw/inclination. */
export const CANOPY_INSTANCE_FLOATS = 12
export const CANOPY_BOXES_PER_PANEL = 14
export const CANOPY_MAX_BOX_INSTANCES = CANOPY_PANEL_COUNT * CANOPY_BOXES_PER_PANEL
export const CANOPY_MAX_INSTANCES = CANOPY_MAX_BOX_INSTANCES + CANOPY_PANEL_COUNT
export const CANOPY_KIND = Object.freeze({ body: 0, frame: 1, diffuser: 3, architecture: 4, screen: 6, floor: 7 })
export function buildCanopyLayout(structure: Readonly<CanopyStructure> = CANOPY_DEFAULT_STRUCTURE): Readonly<CanopyLayout> {
  return Object.freeze({ structure, fixtures: Object.freeze(Array.from({ length: CANOPY_PANEL_COUNT }, (_, index) => Object.freeze({ index, angle: index * Math.PI / 8, bank: (index % 4 === 0 ? 1 : 0) as 0 | 1 }))) })
}
export function canopyInstanceCounts(layout: Readonly<CanopyLayout>) {
  return { boxes: layout.fixtures.length * CANOPY_BOXES_PER_PANEL, diffusers: layout.fixtures.length, total: layout.fixtures.length * (CANOPY_BOXES_PER_PANEL + 1) }
}
export interface CanopyPanelState { readonly inclination: Float32Array; readonly emission: Float32Array; readonly accent: Float32Array }
export function createCanopyPanelState(count = CANOPY_PANEL_COUNT): CanopyPanelState {
  return { inclination: new Float32Array(count).fill(.43), emission: new Float32Array(count), accent: new Float32Array(count) }
}
/** Coupled carriage: dr/dInclination = -2 L sin(i); inner tip dr/di = -L sin(i), dy/di = -L cos(i).
 * Thus contraction ALWAYS converges and descends. The panel remains rigid, and the support joins the fixed ring. */
export function canopyPanelPose(structure: Readonly<CanopyStructure>, inclination: number) {
  const pitch = clampCanopy(inclination, CANOPY_MIN_INCLINATION, CANOPY_MAX_INCLINATION)
  const reference = CANOPY_DEFAULT_STRUCTURE.panelInclination
  const pivotRadius = structure.apertureSize + CANOPY_PANEL_LENGTH * Math.cos(reference) + 2 * CANOPY_PANEL_LENGTH * (Math.cos(pitch) - Math.cos(reference))
  return { pitch, pivotRadius, innerRadius: pivotRadius - CANOPY_PANEL_LENGTH * Math.cos(pitch), innerY: CANOPY_PANEL_Y - CANOPY_PANEL_LENGTH * Math.sin(pitch) }
}
export function packCanopyInstances(layout: Readonly<CanopyLayout>, state: Readonly<CanopyPanelState>, out: Float32Array): void {
  let cursor = 0
  const write = (kind: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, emission: number, accent: number, bank: number, yaw: number, pitch: number) => {
    out.set([x, y, z, kind, sx, sy, sz, emission, accent, bank, yaw, pitch], cursor)
    cursor += CANOPY_INSTANCE_FLOATS
  }
  for (const f of layout.fixtures) {
    const { pitch, pivotRadius } = canopyPanelPose(layout.structure, state.inclination[f.index]!)
    const c = Math.cos(pitch), s = Math.sin(pitch), ca = Math.cos(f.angle), sa = Math.sin(f.angle)
    const emission = Math.max(0, state.emission[f.index]!), accent = state.accent[f.index]!
    // Panel-local z=0 at outer pivot; inner end is -L. All attached parts use this one rigid transform.
    const part = (x: number, y: number, z: number, sx: number, sy: number, sz: number, kind: number, bank = f.bank, extraYaw = 0) => {
      const radial = pivotRadius + c * z - s * y
      write(kind, sa * radial + ca * x, CANOPY_PANEL_Y + s * z + c * y, CANOPY_CENTER_Z + ca * radial - sa * x, sx, sy, sz, emission, accent, bank, f.angle + extraYaw, pitch)
    }
    // Two longitudinal frame beams follow the tapered edges; orientation is supplied as a local slope in shader for these beams.
    const taper = (CANOPY_OUTER_WIDTH - CANOPY_INNER_WIDTH) / (2 * CANOPY_PANEL_LENGTH)
    // Edge rails are tapered body strips, avoiding a yaw/pitch approximation at their compound angle.
    part(0, 0, -CANOPY_PANEL_LENGTH / 2, 1.025, .21, CANOPY_PANEL_LENGTH + .07, CANOPY_KIND.body)
    part(0, -.12, -.03, CANOPY_OUTER_WIDTH, .15, .16, CANOPY_KIND.frame)
    part(0, -.12, -CANOPY_PANEL_LENGTH + .04, CANOPY_INNER_WIDTH + .07, .15, .14, CANOPY_KIND.frame)
    for (const t of [.19, .40, .61, .82]) {
      const z = -CANOPY_PANEL_LENGTH * (1 - t), width = CANOPY_INNER_WIDTH + (CANOPY_OUTER_WIDTH - CANOPY_INNER_WIDTH) * t
      part(0, -.115, z, width, .085, .19, CANOPY_KIND.frame)
      part(0, -.165, z, width - .08, .055, .085, CANOPY_KIND.diffuser)
    }
    // Hinge and carriage remain visible above the outer framing.
    part(0, .04, .07, CANOPY_OUTER_WIDTH * .7, .28, .29, CANOPY_KIND.frame)
    const armLength = Math.hypot(pivotRadius - CANOPY_OUTER_RADIUS, CANOPY_PANEL_Y - CANOPY_MOUNT_Y)
    const armPitch = Math.atan2(CANOPY_PANEL_Y - CANOPY_MOUNT_Y, pivotRadius - CANOPY_OUTER_RADIUS)
    const radius = (pivotRadius + CANOPY_OUTER_RADIUS) / 2
    write(CANOPY_KIND.frame, sa * radius, (CANOPY_PANEL_Y + CANOPY_MOUNT_Y) / 2, CANOPY_CENTER_Z + ca * radius, .3, .22, armLength + .12, 0, 0, 0, f.angle, armPitch)
    // A satin recess strip follows the amber channel's edge (local taper is evaluated in the shader).
    part(0, -.14, -CANOPY_PANEL_LENGTH / 2, taper, .07, CANOPY_PANEL_LENGTH, 8, 1)
  }
  cursor = CANOPY_MAX_BOX_INSTANCES * CANOPY_INSTANCE_FLOATS
  for (const f of layout.fixtures) {
    const { pitch, pivotRadius } = canopyPanelPose(layout.structure, state.inclination[f.index]!)
    write(CANOPY_KIND.body, Math.sin(f.angle) * (pivotRadius - Math.cos(pitch) * CANOPY_PANEL_LENGTH / 2), CANOPY_PANEL_Y - Math.sin(pitch) * CANOPY_PANEL_LENGTH / 2 - .08 * Math.cos(pitch),
      CANOPY_CENTER_Z + Math.cos(f.angle) * (pivotRadius - Math.cos(pitch) * CANOPY_PANEL_LENGTH / 2), 1, CANOPY_PANEL_THICKNESS, CANOPY_PANEL_LENGTH, state.emission[f.index]!, state.accent[f.index]!, f.bank, f.angle, pitch)
  }
}
