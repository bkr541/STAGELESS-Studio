import type * as Three from 'three'
import { SH_GROUPS, SH_PANE_H, SH_PANE_W, shardsHash } from './ShardsDomain'

/** One shard of the shipped window (see scripts/cinema2-assets/prepare-shards-window.mjs), relative to its own centre. */
export interface Shard {
  /** Ring order: 0 is at the impact point. */
  index: number
  x: number
  y: number
  /** Share of the pane's area. */
  area: number
  /** Outline bounds around the centre: x0, y0, x1, y1. */
  box: readonly [number, number, number, number]
  positions: Float32Array
  normals: Float32Array
  indices: Uint16Array
  /** Crack lines: the front face's open edges as x1, y1, x2, y2 runs, around the centre. */
  outline: Float32Array
  /** The file's own burst: centre and quaternion per key. */
  burstPositions: Float32Array
  burstRotations: Float32Array
  /** 0 at the impact point to 1 at the far edge. */
  distance: number
  /** 0 is the largest shard. */
  sizeRank: number
  group: number
  seed: number
}

export interface ShardsWindow {
  shards: Shard[]
  impact: readonly [number, number]
  reach: number
  burstTimes: readonly number[]
}

interface Extras {
  shards: number[][]
  impact: [number, number]
  reach: number
  positionRange: number
  burstTimes: number[]
}

/** Front-face edges used by one triangle only: the lines the pane cracks along. */
export function shardOutline(positions: Float32Array, indices: ArrayLike<number>): Float32Array {
  const edges = new Map<string, { count: number; a: number; b: number }>()
  const key = (i: number) => `${positions[i * 3]!.toFixed(3)},${positions[i * 3 + 1]!.toFixed(3)}`
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, c] = [indices[k]!, indices[k + 1]!, indices[k + 2]!]
    if (positions[a * 3 + 2]! < 0.02 || positions[b * 3 + 2]! < 0.02 || positions[c * 3 + 2]! < 0.02) continue
    for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
      const from = key(p), to = key(q)
      if (from === to) continue
      const id = from < to ? `${from}|${to}` : `${to}|${from}`
      const edge = edges.get(id)
      if (edge) edge.count++
      else edges.set(id, { count: 1, a: p, b: q })
    }
  }
  const out: number[] = []
  for (const { count, a, b } of edges.values()) if (count === 1) out.push(positions[a * 3]!, positions[a * 3 + 1]!, positions[b * 3]!, positions[b * 3 + 1]!)
  return Float32Array.from(out)
}

/** Splits the loaded model back into its shards. Throws when the asset is not the prepared window. */
export function readShardsWindow(model: Three.Object3D): ShardsWindow {
  let found: Three.Object3D | null = null
  model.traverse(child => { if (!found && (child.userData as Partial<Extras>).shards) found = child })
  const node = found as Three.Object3D | null
  const mesh = node?.children.find(child => (child as Three.Mesh).isMesh) as Three.Mesh | undefined
  const points = node?.children.find(child => (child as Three.Points).isPoints) as Three.Points | undefined
  if (!node || !mesh || !points) throw new Error('The SHARDS window model is missing its shard data.')
  const extras = node.userData as Extras
  const position = mesh.geometry.getAttribute('position'), normal = mesh.geometry.getAttribute('normal'), index = mesh.geometry.getIndex()!
  const burst = points.geometry.getAttribute('position'), turn = points.geometry.getAttribute('_rotation')
  const keys = extras.burstTimes.length
  const bySize = extras.shards.map((record, i) => ({ i, area: record[2]! })).sort((a, b) => b.area - a.area)
  const rank = new Map(bySize.map((entry, r) => [entry.i, r]))

  const shards = extras.shards.map((record, i): Shard => {
    const [x, y, area, x0, y0, x1, y1, vertexStart, vertexCount, indexStart, indexCount] = record as number[]
    const positions = new Float32Array(vertexCount! * 3), normals = new Float32Array(vertexCount! * 3)
    for (let v = 0; v < vertexCount!; v++) {
      const at = vertexStart! + v
      positions.set([position.getX(at) * extras.positionRange, position.getY(at) * extras.positionRange, position.getZ(at) * extras.positionRange], v * 3)
      normals.set([normal.getX(at), normal.getY(at), normal.getZ(at)], v * 3)
    }
    const indices = Uint16Array.from({ length: indexCount! }, (_, k) => index.getX(indexStart! + k) - vertexStart!)
    const burstPositions = new Float32Array(keys * 3), burstRotations = new Float32Array(keys * 4)
    for (let k = 0; k < keys; k++) {
      const at = i * keys + k
      burstPositions.set([burst.getX(at), burst.getY(at), burst.getZ(at)], k * 3)
      burstRotations.set([turn.getX(at), turn.getY(at), turn.getZ(at), turn.getW(at)], k * 4)
    }
    const angle = Math.atan2(y! - extras.impact[1], x! - extras.impact[0])
    return {
      index: i, x: x!, y: y!, area: area!, box: [x0!, y0!, x1!, y1!], positions, normals, indices, outline: shardOutline(positions, indices),
      burstPositions, burstRotations, distance: Math.min(1, Math.hypot(x! - extras.impact[0], y! - extras.impact[1]) / extras.reach), sizeRank: rank.get(i)!,
      group: Math.min(SH_GROUPS - 1, Math.floor(((angle + Math.PI) / (Math.PI * 2)) * SH_GROUPS)), seed: shardsHash(i + 1, 7),
    }
  })
  return { shards, impact: extras.impact, reach: extras.reach, burstTimes: extras.burstTimes }
}

/** A point of the pane (0 to 1 each way) behind a shard-local position. */
export function shardPaneUv(shard: Pick<Shard, 'x' | 'y'>, localX: number, localY: number): [number, number] {
  return [(shard.x + localX) / SH_PANE_W + 0.5, (shard.y + localY) / SH_PANE_H + 0.5]
}
