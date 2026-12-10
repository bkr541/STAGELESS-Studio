import { IfritMeshBuilder, type IfritMesh } from './Cinema2IfritMechanicsGeometry'
import { IFRIT_ARMOR_HALF_WIDTH, IFRIT_ARMOR_HALF_DEPTH } from './Cinema2IfritGeometry'

/** Armor fragments carry their own housing and segmented light mesh. */
export const IFRIT_SHARD_BODY_HALF_WIDTH = IFRIT_ARMOR_HALF_WIDTH
export const IFRIT_SHARD_CONTOUR_OFFSET = .075
export function buildIfritShardMesh(): IfritMesh {
  const b = new IfritMeshBuilder()
  const y=IFRIT_ARMOR_HALF_WIDTH,z=IFRIT_ARMOR_HALF_DEPTH
  b.prism([[-.48,-y+.045],[-.43,-y],[.43,-y],[.48,-y+.045],[.48,y-.045],[.43,y],[-.43,y],[-.48,y-.045]],-z,z,0)
  b.box([0,-.105,z],[.43,.075,.035],0)
  for(const x of [-.29,0,.29]) {
    b.box([x,IFRIT_SHARD_CONTOUR_OFFSET,z],[.13,.063,.041],0)
    b.box([x,IFRIT_SHARD_CONTOUR_OFFSET,z+.038],[.108,.043,.014],1)
  }
  b.box([0,-.13,z+.04],[.12,.025,.014],3)
  return b.build()
}
