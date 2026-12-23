import { shardsHash, type ShardsPattern } from './ShardsDomain'
import type { Shard } from './ShardsGeometry'

/** Where a floating shard is: position, XYZ Euler turn and size. */
export interface ShardPose { x: number; y: number; z: number; rx: number; ry: number; rz: number; scale: number }
export const emptyShardPose = (): ShardPose => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 })

const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const wrap = (value: number, from: number, to: number) => from + ((((value - from) % (to - from)) + (to - from)) % (to - from))
/** The largest shards carry the pictures: they get the prominent places. */
export const SH_FEATURED = 28

const longest = (shard: Shard) => Math.max(0.2, shard.box[2] - shard.box[0], shard.box[3] - shard.box[1])
/** Size a featured shard to fill about `target` units across. */
const framed = (shard: Shard, target: number) => Math.max(0.6, Math.min(2.2, target / longest(shard)))
/** Slow free spin of the small pieces. */
function tumble(out: ShardPose, shard: Shard, time: number, amount: number) {
  out.rx = (shard.seed * 6.3 + time * (0.3 + shardsHash(shard.index, 3))) * amount
  out.ry = (shardsHash(shard.index, 5) * 6.3 + time * (0.2 + shard.seed * 0.6)) * amount
  out.rz = (shardsHash(shard.index, 9) * 6.3) * amount
}

/**
 * The pose of one shard in a formation. `time` is the formation's own clock (it runs with the music and holds on pause). The `burst`
 * formation is drawn from the file's animation by the scene, so it has no case here beyond a neutral pose.
 */
export function shardsFormation(out: ShardPose, pattern: Exclude<ShardsPattern, 'burst'>, shard: Shard, time: number): ShardPose {
  const r = shard.sizeRank, featured = r < SH_FEATURED, s = shard.seed
  out.rx = out.ry = out.rz = 0
  out.scale = 1
  switch (pattern) {
    case 'orbit': {
      const angle = featured ? (r / SH_FEATURED) * Math.PI * 2 * 2 + time * 0.22 : s * Math.PI * 2 + time * (0.3 + s * 0.3)
      const radius = featured ? (r % 2 ? 6.4 : 5) : 3 + shardsHash(shard.index, 11) * 5.5
      out.x = Math.sin(angle) * radius
      out.z = Math.cos(angle) * radius * 0.8 - 1
      out.y = featured ? (r % 2 ? -1.9 : 1.7) + Math.sin(angle * 2) * 0.3 : (shardsHash(shard.index, 13) - 0.5) * 8
      if (featured) { out.ry = angle; out.scale = framed(shard, 2.6) }
      else { tumble(out, shard, time, 1); out.scale = 0.7 }
      break
    }
    case 'tunnel': {
      const angle = shard.index * GOLDEN + time * 0.08
      const radius = 4.4 + (featured ? 0 : s * 1.6)
      out.x = Math.cos(angle) * radius * 1.35
      out.y = Math.sin(angle) * radius * 0.85
      out.z = wrap(-shardsHash(shard.index, 17) * 26 + time * 2.4, -20, 7)
      // Faces the axis of the tunnel, leaning toward the viewer so the picture reads.
      out.rx = Math.sin(angle) * 0.8
      out.ry = -Math.cos(angle) * 0.8
      out.rz = (s - 0.5) * 0.6
      out.scale = featured ? framed(shard, 2.4) : 0.8
      break
    }
    case 'gallery': {
      if (featured) {
        const column = r % 7, row = Math.floor(r / 7)
        out.x = (column - 3) * 2.45 + (row % 2 ? 0.5 : -0.3)
        out.y = (1.5 - row) * 2.15 + Math.sin(time * 0.9 + r) * 0.12
        out.z = (s - 0.5) * 1.4
        out.ry = Math.sin(time * 0.5 + r * 1.3) * 0.22
        out.rz = (s - 0.5) * 0.14
        out.scale = framed(shard, 2.1)
      } else {
        out.x = (shardsHash(shard.index, 19) - 0.5) * 22
        out.y = (shardsHash(shard.index, 23) - 0.5) * 12
        out.z = -4 - s * 5
        tumble(out, shard, time, 1)
      }
      break
    }
    case 'vortex': {
      const k = Math.sqrt(featured ? (r + 4) / (SH_FEATURED + 4) : shardsHash(shard.index, 29))
      const angle = shard.index * GOLDEN + time * (0.55 - k * 0.38)
      out.x = Math.cos(angle) * k * 8
      out.y = Math.sin(angle) * k * 5
      out.z = -5 * (1 - k) + (s - 0.5) * 1.2
      out.rz = angle - Math.PI / 2
      out.rx = 0.25 * Math.sin(angle)
      out.scale = featured ? framed(shard, 1.3 + k * 1.3) : 0.75
      if (!featured) out.ry = time + s * 6.3
      break
    }
    case 'ripple': {
      const phase = shard.distance * 9 - time * 2.2
      out.x = shard.x * 1.13
      out.y = shard.y * 1.13
      out.z = Math.sin(phase) * 1.1 * (1 - shard.distance * 0.4)
      out.rx = Math.cos(phase) * 0.22 * Math.sign(shard.y || 1)
      out.ry = -Math.cos(phase) * 0.22 * Math.sign(shard.x || 1)
      break
    }
    case 'helix': {
      const k = featured ? r / SH_FEATURED : shardsHash(shard.index, 31)
      const strand = (featured ? r : shard.index) % 2
      const angle = k * Math.PI * 4 + strand * Math.PI + time * 0.45
      out.x = Math.sin(angle) * (featured ? 3.8 : 4.6)
      out.z = Math.cos(angle) * (featured ? 3 : 3.8) - 1
      out.y = wrap(k * 11 + time * 0.25, -5.5, 5.5)
      if (featured) { out.ry = angle; out.scale = framed(shard, 2.2) }
      else { tumble(out, shard, time, 0.7); out.scale = 0.6 }
      break
    }
    case 'rain': {
      out.x = (shardsHash(shard.index, 37) - 0.5) * 18
      out.y = wrap(shardsHash(shard.index, 41) * 16 - time * (0.6 + s), -8, 8)
      out.z = featured ? -1.5 + s * 3.5 : -6 + s * 8
      out.rx = Math.sin(time * (0.4 + s) + s * 6.3) * 0.45
      out.ry = Math.sin(time * (0.3 + s * 0.7) + shard.index) * 0.7
      out.rz = (s - 0.5) * 0.9 + time * (s - 0.5) * 0.3
      out.scale = featured ? framed(shard, 2) : 0.85
      break
    }
  }
  return out
}
