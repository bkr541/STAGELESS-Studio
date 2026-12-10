import { CANOPY_CENTER_Z, CANOPY_DEFAULT_STRUCTURE, CANOPY_PANEL_COUNT, type CanopyStructure } from './Cinema2CanopyDomain'

export interface CanopyFixture { readonly index: number; readonly angle: number; readonly bank: 0 | 1 }
export interface CanopyLayout { readonly structure: Readonly<CanopyStructure>; readonly fixtures: readonly CanopyFixture[] }
export type VaultPoint = readonly [number, number, number]
export const CANOPY_INSTANCE_FLOATS = 12
export const VAULT_RAIL_SEGMENTS = 12
export const VAULT_WALL_SECTORS = 24
export const VAULT_WALL_SEGMENTS = 4
export const VAULT_MOUNT_RADIUS = 9.35
export const VAULT_MOUNT_Y = 9.15
export const VAULT_WALL_RADIUS = 11.6
export const VAULT_DOME_BASE = 8.7
export const VAULT_DOME_RISE = 7.8
/** The wall media surface runs the full height of the cladding, from just above the floor trim to just under the dome eaves. */
export const VAULT_MEDIA_MIN_Y = .45
export const VAULT_MEDIA_MAX_Y = 8.55
// Two rails x twelve segments x two parts, four crossbars x two parts, one center crossbar housing, and six inner collar segments.
export const CANOPY_BOXES_PER_PANEL = 63
export const VAULT_WALL_BOXES = VAULT_WALL_SECTORS * 2 * VAULT_WALL_SEGMENTS * 2
export const CANOPY_MAX_BOX_INSTANCES = CANOPY_PANEL_COUNT * CANOPY_BOXES_PER_PANEL + VAULT_WALL_BOXES
export const CANOPY_MAX_INSTANCES = CANOPY_MAX_BOX_INSTANCES + CANOPY_PANEL_COUNT
export const CANOPY_KIND = Object.freeze({ body: 0, frame: 1, diffuser: 3, architecture: 4, screen: 6, floor: 7, roof: 9, wallDiffuser: 10 })
export const vaultRadial = (a: number, r: number, y: number): VaultPoint => [Math.sin(a)*r,y,CANOPY_CENTER_Z+Math.cos(a)*r]
export function vaultDome(a: number, t: number, inset = 0): VaultPoint {
  return vaultRadial(a, (VAULT_WALL_RADIUS-inset)*Math.cos(t), VAULT_DOME_BASE+VAULT_DOME_RISE*Math.sin(t))
}
export function buildCanopyLayout(structure: Readonly<CanopyStructure> = CANOPY_DEFAULT_STRUCTURE): Readonly<CanopyLayout> {
  return Object.freeze({ structure, fixtures: Object.freeze(Array.from({ length: CANOPY_PANEL_COUNT }, (_, index) => Object.freeze({ index, angle: index * Math.PI / 8, bank: (index % 4 === 0 ? 1 : 0) as 0 | 1 }))) })
}
export function canopyInstanceCounts(layout: Readonly<CanopyLayout>) {
  const boxes = layout.fixtures.length * CANOPY_BOXES_PER_PANEL + VAULT_WALL_BOXES
  return { boxes, diffusers: layout.fixtures.length, total: boxes + layout.fixtures.length }
}
export interface CanopyPanelState {
  readonly inclination: Float32Array; readonly emission: Float32Array; readonly accent: Float32Array
  /** Wall-to-aperture light front, 0 at the floor and 1 at the inner collar. */
  readonly front: Float32Array; readonly contrast: Float32Array; readonly wallEmission: Float32Array
}
export function createCanopyPanelState(count = CANOPY_PANEL_COUNT): CanopyPanelState {
  return { inclination: new Float32Array(count).fill(.43), emission: new Float32Array(count), accent: new Float32Array(count), front: new Float32Array(count).fill(.5), contrast: new Float32Array(count), wallEmission: new Float32Array(count) }
}
/** Authored geometry only. No audio signal enters the geometry calculation. */
export function canopyPanelPose(structure: Readonly<CanopyStructure>, _inclination: number = structure.panelInclination) {
  return { pitch: structure.panelInclination, pivotRadius: VAULT_MOUNT_RADIUS, innerRadius: structure.apertureSize, innerY: VAULT_MOUNT_Y - 4.15 * structure.panelInclination / .43 }
}
export function vaultRailPoint(structure: Readonly<CanopyStructure>, angle: number, t: number, side: number): VaultPoint {
  const pose = canopyPanelPose(structure)
  const r = pose.pivotRadius + (pose.innerRadius-pose.pivotRadius)*t
  const y = VAULT_MOUNT_Y - (VAULT_MOUNT_Y-pose.innerY)*Math.sin(t*Math.PI/2)
  const width = 1.22*(1-t)+.33*t
  const p = vaultRadial(angle,r,y)
  return [p[0]+Math.cos(angle)*side*width,p[1],p[2]-Math.sin(angle)*side*width]
}
const WALL_PROFILE = [[.85,.55,0],[.85,2.1,.08],[.76,3.75,.28],[.52,5.4,.65],[.12,7,1.3]] as const
export function vaultWallPoint(angle: number, side: number, index: number, inset = 0): VaultPoint {
  const [x,y,d] = WALL_PROFILE[index]!
  const p = vaultRadial(angle,VAULT_WALL_RADIUS-.38-d-inset,y)
  return [p[0]+Math.cos(angle)*side*x,y,p[2]-Math.sin(angle)*side*x]
}
/** Cube local +Z points from A to B, with the existing shader's yaw/pitch convention. */
export function vaultBar(a: VaultPoint,b: VaultPoint,w: number,h: number,kind: number,emission=0,accent=0,bank=0): number[] {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  return [(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,kind,w,h,Math.hypot(dx,dy,dz)+.015,emission,accent,bank,Math.atan2(dx,dz),Math.atan2(dy,Math.hypot(dx,dz))]
}
const lower = (p: VaultPoint, d: number): VaultPoint => [p[0],p[1]-d,p[2]]
/** Smooth traveling light front; all transforms remain byte-identical during musical playback. */
export function vaultChannelLevel(level: number, front: number, contrast: number, position: number): number {
  return level * (1-contrast + contrast*(.22+.78*Math.exp(-Math.pow((position-front)/.23,2))))
}
export function packCanopyInstances(layout: Readonly<CanopyLayout>, state: Readonly<CanopyPanelState>, out: Float32Array): void {
  let cursor = 0
  const write = (record: number[]) => { out.set(record,cursor); cursor+=CANOPY_INSTANCE_FLOATS }
  for (const f of layout.fixtures) {
    const p = (t: number, side: number) => vaultRailPoint(layout.structure,f.angle,t,side)
    const level = (t: number) => vaultChannelLevel(state.emission[f.index]!,state.front[f.index]!,state.contrast[f.index]!,.46+.54*t)
    for (const side of [-1,1]) for(let j=0;j<VAULT_RAIL_SEGMENTS;j++) {
      const a=p(j/VAULT_RAIL_SEGMENTS,side), b=p((j+1)/VAULT_RAIL_SEGMENTS,side)
      write(vaultBar(a,b,.17,.27,CANOPY_KIND.frame))
      write(vaultBar(lower(a,.156),lower(b,.156),.064,.062,CANOPY_KIND.diffuser,level((j+.5)/VAULT_RAIL_SEGMENTS)*(side===-1?.85:1),state.accent[f.index]!,side===-1?1:f.bank))
    }
    const pose=canopyPanelPose(layout.structure)
    for(let j=0;j<6;j++) {
      const a=f.angle+(j-3)*Math.PI/48,b=a+Math.PI/48
      write(vaultBar(vaultRadial(a,pose.innerRadius,pose.innerY),vaultRadial(b,pose.innerRadius,pose.innerY),.22,.25,CANOPY_KIND.frame))
    }
    for(let j=0;j<5;j++) {
      const t=.1+j*.2,a=p(t,-1),b=p(t,1)
      write(vaultBar(a,b,.17,.18,CANOPY_KIND.frame))
      const record=vaultBar(lower(a,.11),lower(b,.11),.058,.06,CANOPY_KIND.diffuser,level(t)*(j===2?1.15:.72),state.accent[f.index]!,j%2?f.bank:1)
      if(j===2) out.set(record,(CANOPY_MAX_BOX_INSTANCES+f.index)*CANOPY_INSTANCE_FLOATS)
      else write(record)
    }
  }
  for(let i=0;i<VAULT_WALL_SECTORS;i++) {
    const angle=(i+.5)*Math.PI*2/VAULT_WALL_SECTORS
    const f=Math.round(angle/(Math.PI/8))%CANOPY_PANEL_COUNT
    for(const side of [-1,1]) for(let j=0;j<VAULT_WALL_SEGMENTS;j++) {
      const a=vaultWallPoint(angle,side,j),b=vaultWallPoint(angle,side,j+1)
      write(vaultBar(a,b,.25,.26,CANOPY_KIND.frame))
      write(vaultBar(vaultWallPoint(angle,side,j,.18),vaultWallPoint(angle,side,j+1,.18),.07,.07,CANOPY_KIND.wallDiffuser,vaultChannelLevel(state.wallEmission[f]!,state.front[f]!,state.contrast[f]!, (j+.5)/VAULT_WALL_SEGMENTS*.46)*(j===2?1.12:.84),state.accent[f]!,i%4===0?1:0))
    }
  }
}
