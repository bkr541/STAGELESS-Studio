// Turns the supplied breaking-window model into the SHARDS runtime asset.
// node scripts/cinema2-assets/prepare-shards-window.mjs /path/to/breaking_glass_window.glb
//
// The 130 shards keep their shapes. The pane is mapped to 16 x 9 world units (the source is about 10:7), each shard is centred on its own
// face and keeps the first seconds of the file's own burst as a short clip. Shards are ordered outward from the impact point, so the shard
// index is also the ring order. Media coordinates and crack lines are not stored: the scene derives both from this geometry.
//
// Layout (kept small for the installer budget): one node `shards-window`, one mesh of two primitives, Meshopt-compressed and quantized.
//   primitive 0, triangles: every shard's vertices back to back, relative to its own centre, positions as int16 / POSITION_RANGE;
//   primitive 1, points:    the burst, BURST_TIMES.length keys per shard: POSITION = where the shard's centre is, _ROTATION = its turn.
// The node's extras list each shard's centre, share of the pane, outline box and vertex and index ranges.
import { writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { Document } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three'
import { readAsset, writeGlb } from './asset-tools/io.mjs'

const input = process.argv[2]
if (!input) throw Error('Pass the owner-supplied breaking_glass_window.glb. The source is only a regeneration input; the build uses the shipped model.')

const PANE_W = 16, PANE_H = 9, THICKNESS = 0.1
/** Source times sampled into the clip; the clip itself starts at 0. By 4 s the pieces are far out of frame. */
const BURST_TIMES = [0.45, 0.6, 0.8, 1, 1.3, 1.6, 2, 2.5, 3, 3.5, 4]

const { document, bytes } = await readAsset(input)
const root = document.getRoot()
const animation = root.listAnimations()[0]
const tracks = new Map()
for (const channel of animation.listChannels()) {
  const node = channel.getTargetNode(), sampler = channel.getSampler()
  if (!tracks.has(node)) tracks.set(node, {})
  tracks.get(node)[channel.getTargetPath()] = { times: sampler.getInput().getArray(), values: sampler.getOutput() }
}

function sample(track, time, fallback) {
  if (!track) return fallback
  const { times, values } = track
  let hi = times.findIndex(t => t >= time)
  if (hi < 0) hi = times.length - 1
  const lo = Math.max(0, hi - 1)
  const f = times[hi] > times[lo] ? Math.min(1, Math.max(0, (time - times[lo]) / (times[hi] - times[lo]))) : 0
  const a = values.getElement(lo, []), b = values.getElement(hi, [])
  return a.map((v, i) => v + (b[i] - v) * f)
}
function world(node, time) {
  const track = tracks.get(node) ?? {}
  const local = new Matrix4().compose(
    new Vector3(...sample(track.translation, time, node.getTranslation())),
    new Quaternion(...sample(track.rotation, time, node.getRotation())).normalize(),
    new Vector3(...sample(track.scale, time, node.getScale())),
  )
  const parent = node.getParentNode()
  return parent ? world(parent, time).multiply(local) : local
}

const sources = root.listNodes().filter(node => node.getMesh()).map(node => {
  const primitive = node.getMesh().listPrimitives()[0]
  const rest = world(node, 0)
  const position = primitive.getAttribute('POSITION'), normal = primitive.getAttribute('NORMAL')
  const normalMatrix = new Matrix3().getNormalMatrix(rest)
  const points = [], normals = []
  for (let i = 0; i < position.getCount(); i++) {
    points.push(new Vector3(...position.getElement(i, [])).applyMatrix4(rest))
    normals.push(new Vector3(...normal.getElement(i, [])).applyMatrix3(normalMatrix).normalize())
  }
  return { node, rest, points, normals, indices: Array.from(primitive.getIndices().getArray()) }
})

const min = new Vector3(Infinity, Infinity, Infinity), max = min.clone().negate()
for (const shard of sources) for (const point of shard.points) { min.min(point); max.max(point) }
const centre = min.clone().add(max).multiplyScalar(0.5)
const size = max.clone().sub(min)
const scale = new Vector3(PANE_W / size.x, PANE_H / size.y, THICKNESS / size.z)
/** A movement in source units, in pane units. Depth uses the width's scale so the burst keeps its shape. */
const motionScale = new Vector3(scale.x, scale.y, scale.x)
const toPane = point => point.clone().sub(centre).multiply(scale)

const shards = sources.map(source => {
  const points = source.points.map(toPane)
  // The front face: its area and centroid place the shard.
  let area = 0
  const centroid = new Vector3(), sourceCentroid = new Vector3()
  for (let k = 0; k < source.indices.length; k += 3) {
    const tri = [source.indices[k], source.indices[k + 1], source.indices[k + 2]]
    const [a, b, c] = tri.map(i => points[i])
    const cross = b.clone().sub(a).cross(c.clone().sub(a))
    const length = cross.length()
    if (!length || cross.z / length < 0.9 || Math.max(a.z, b.z, c.z) < THICKNESS * 0.2) continue
    const triangle = length / 2
    area += triangle
    centroid.addScaledVector(a.clone().add(b).add(c).multiplyScalar(1 / 3), triangle)
    for (const i of tri) sourceCentroid.addScaledVector(source.points[i], triangle / 3)
  }
  if (area > 0) {
    centroid.multiplyScalar(1 / area)
    sourceCentroid.multiplyScalar(1 / area)
  } else {
    // A speck with no front face: centre it on its own points.
    points.forEach((point, i) => { centroid.add(point); sourceCentroid.add(source.points[i]) })
    centroid.multiplyScalar(1 / points.length)
    sourceCentroid.multiplyScalar(1 / points.length)
  }
  centroid.z = 0
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const p of points) {
    box.x0 = Math.min(box.x0, p.x - centroid.x); box.x1 = Math.max(box.x1, p.x - centroid.x)
    box.y0 = Math.min(box.y0, p.y - centroid.y); box.y1 = Math.max(box.y1, p.y - centroid.y)
  }
  return { ...source, points, area, centroid, sourceCentroid, box }
})

// The impact is where the smallest pieces cluster.
const smallest = [...shards].sort((a, b) => a.area - b.area).slice(0, 24)
const median = axis => smallest.map(s => s.centroid[axis]).sort((a, b) => a - b)[12]
const impact = new Vector3(median('x'), median('y'), 0)
shards.sort((a, b) => a.centroid.distanceTo(impact) - b.centroid.distanceTo(impact))
const reach = Math.max(...shards.flatMap(s => s.points.map(p => Math.hypot(p.x - impact.x, p.y - impact.y))))

const POSITION_RANGE = 8
const out = new Document()
out.createExtension(KHRMeshQuantization).setRequired(true)
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
const buffer = out.createBuffer()
const material = out.createMaterial('shards-glass').setBaseColorFactor([0.8, 0.9, 1, 1]).setMetallicFactor(0).setRoughnessFactor(0.1)
const accessor = (type, array, normalized = false) => out.createAccessor().setBuffer(buffer).setType(type).setArray(array).setNormalized(normalized)
const round = v => Math.round(v * 1e4) / 1e4

const positions = [], normals = [], indices = [], burstPositions = [], burstRotations = [], records = []
const inverse = new Vector3(1 / scale.x, 1 / scale.y, 1 / scale.z)
let worstScale = 0
for (const shard of shards) {
  const { centroid, box } = shard
  const vertexStart = positions.length / 3, indexStart = indices.length
  shard.points.forEach((point, i) => {
    positions.push(...[point.x - centroid.x, point.y - centroid.y, point.z].map(v => Math.round(v / POSITION_RANGE * 32767)))
    const n = shard.normals[i].clone().multiply(inverse).normalize()
    normals.push(...[n.x, n.y, n.z].map(v => Math.round(v * 127)))
  })
  indices.push(...shard.indices.map(i => i + vertexStart))
  records.push([round(centroid.x), round(centroid.y), round(shard.area / (PANE_W * PANE_H)), round(box.x0), round(box.y0), round(box.x1), round(box.y1),
    vertexStart, shard.points.length, indexStart, shard.indices.length])

  const restInverse = shard.rest.clone().invert()
  let previous = new Quaternion()
  for (const time of BURST_TIMES) {
    // The first key is the whole pane: a few pieces have already started by the clip's first time.
    const delta = world(shard.node, time === BURST_TIMES[0] ? 0 : time).multiply(restInverse)
    const position = new Vector3(), rotation = new Quaternion(), stretch = new Vector3()
    delta.decompose(position, rotation, stretch)
    worstScale = Math.max(worstScale, Math.abs(stretch.x - 1), Math.abs(stretch.y - 1), Math.abs(stretch.z - 1))
    const moved = shard.sourceCentroid.clone().applyMatrix4(delta).sub(shard.sourceCentroid).multiply(motionScale)
    if (rotation.dot(previous) < 0) rotation.set(-rotation.x, -rotation.y, -rotation.z, -rotation.w)
    previous = rotation
    burstPositions.push(centroid.x + moved.x, centroid.y + moved.y, moved.z)
    burstRotations.push(...[rotation.x, rotation.y, rotation.z, rotation.w].map(v => Math.round(v * 32767)))
  }
}
if (positions.length / 3 > 65535) throw Error('The window has too many vertices for 16-bit indices.')

const mesh = out.createMesh('shards-window')
  .addPrimitive(out.createPrimitive().setMaterial(material)
    .setAttribute('POSITION', accessor('VEC3', Int16Array.from(positions), true))
    .setAttribute('NORMAL', accessor('VEC3', Int8Array.from(normals), true))
    .setIndices(accessor('SCALAR', Uint16Array.from(indices))))
  .addPrimitive(out.createPrimitive().setMode(0 /* points */).setMaterial(material)
    .setAttribute('POSITION', accessor('VEC3', Float32Array.from(burstPositions)))
    .setAttribute('_ROTATION', accessor('VEC4', Int16Array.from(burstRotations), true)))
const node = out.createNode('shards-window').setMesh(mesh).setExtras({
  shards: records, impact: [round(impact.x), round(impact.y)], reach: round(reach), positionRange: POSITION_RANGE,
  burstTimes: BURST_TIMES.map(t => round(t - BURST_TIMES[0])),
})
out.createScene('shards-window').addChild(node)

const runtime = await writeGlb(out), hash = b => createHash('sha256').update(b).digest('hex')
await mkdir('public/cinema2/models', { recursive: true })
await mkdir('assets/cinema2/cinema2-shards-window', { recursive: true })
await writeFile('public/cinema2/models/shards-window.glb', runtime)
const record = {
  sourceSha256: hash(bytes), runtimeSha256: hash(runtime), sourceBytes: bytes.length, runtimeBytes: runtime.length, shards: shards.length,
  triangles: indices.length / 3, pane: [PANE_W, PANE_H, THICKNESS],
  stretch: round(scale.x / scale.y), impact: [round(impact.x), round(impact.y)], burstSeconds: round(BURST_TIMES.at(-1) - BURST_TIMES[0]),
  source: 'breaking_glass_window.glb',
}
await writeFile('assets/cinema2/cinema2-shards-window/preparation.json', JSON.stringify(record, null, 2) + '\n')
await writeFile('assets/cinema2/cinema2-shards-window/asset.json', JSON.stringify({
  id: 'cinema2-shards-window', kind: 'model', compression: 'meshopt', license: 'CC-BY-4.0',
  origin: 'Owner-supplied breaking_glass_window.glb (Sketchfab). Prepared by scripts/cinema2-assets/prepare-shards-window.mjs: all 130 shard meshes kept, pane refitted to 16:9, shards merged into one quantized, compressed mesh, the 50 s animation trimmed to its first 3.55 s of movement and resampled.',
  attribution: 'Breaking Glass Window by cyberhirsch (https://sketchfab.com/cyberhirsch), https://sketchfab.com/3d-models/breaking-glass-window-cdeb461c6dca41e5ba636b21a640f66d, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modified by STAGELESS: refitted, retextured, animation trimmed and resampled, glass rebuilt in the SHARDS scene.',
  files: { high: 'public/cinema2/models/shards-window.glb' },
}, null, 2) + '\n')
console.log({ ...record, worstScale: round(worstScale) })
