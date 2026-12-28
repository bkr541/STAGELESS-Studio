// Builds WING IT's runtime butterflies from the four NOCTILUCA source models.
// Input (ignored, see docs/cinema2-wing-it.md): .asset-sources/wingit/NOCTILUCA_{Space,Vocals,Melodic,Highs}.glb
// Output: one small GLB with one merged, simplified mesh per species. Each vertex keeps its wing hinge (part) and its job (role);
// wing vertices stay in hinge space so the scene's shader can flap them.
import { readFile, writeFile } from 'node:fs/promises'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptSimplifier } from 'meshoptimizer'

const SOURCE = '.asset-sources/wingit'
const OUTPUT = 'src/components/vyzualz/cinema2/modules/wingIt/noctiluca.glb'
export const SPECIES = ['Space', 'Vocals', 'Melodic', 'Highs']
const PARTS = { L_FORE: 1, L_HIND: 2, R_FORE: 3, R_HIND: 4 }
// role: 0 body, 1 membrane, 2 frame and ribs, 3 main light, 4 soft light. keep: share of triangles kept.
const MATERIALS = {
  body: [0, 0.3], abdomen_ridges: [0, 0.06], antennae_legs: [0, 0.25], eyes: [0, 0.2], antenna_tips: [3, 0.2],
  membrane: [1, 0.07], frame: [2, 0.3], inset_frame: [2, 0.12], structural_ribs: [2, 0.07], gold_seats: [2, 0.4],
  continuous_perimeter_light: [3, 0.3], vocal_crest: [3, 0.3], vocal_filaments: [3, 0.2], melodic_sweep_0: [3, 0.3], melodic_sweep_1: [3, 0.3],
  crystal_hot_tips: [3, 0.6], star_studs: [4, 0.15], vocal_return: [4, 0.12], vocal_echo: [4, 0.12], phrase_repeat_0: [4, 0.12], phrase_repeat_1: [4, 0.12],
  melodic_sweep_2: [4, 0.15], phrase_repeat_2: [4, 0.12], faceted_crystals: [3, 0.6],
}

await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const output = new Document()
const buffer = output.createBuffer()
const scene = output.createScene('noctiluca')

for (const species of SPECIES) {
  const document = await io.readBinary(new Uint8Array(await readFile(`${SOURCE}/NOCTILUCA_${species}.glb`)))
  const position = [], normal = [], color = [], info = [], index = []
  for (const node of document.getRoot().listNodes()) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const parent = node.getParentNode()?.getName() ?? ''
    const part = PARTS[parent.split('/')[1]] ?? 0
    for (const primitive of mesh.listPrimitives()) {
      const material = primitive.getMaterial()
      const name = material.getName().split('/')[1]
      const rule = MATERIALS[name]
      if (!rule) throw new Error(`Unknown material ${material.getName()}`)
      const [role, keep] = rule
      const glow = Math.max(...material.getEmissiveFactor()) * (material.getExtension('KHR_materials_emissive_strength')?.getEmissiveStrength() ?? 1)
      const base = material.getBaseColorFactor()
      // Weld identical corners so the simplifier can collapse across triangles.
      // The sources carry no normals; they are computed from the simplified surface below.
      const sourcePosition = primitive.getAttribute('POSITION')
      const sourceIndex = primitive.getIndices()?.getArray() ?? Uint32Array.from({ length: sourcePosition.getCount() }, (_, i) => i)
      const seen = new Map(), welded = []
      const remap = Uint32Array.from(sourceIndex, i => {
        const p = sourcePosition.getElement(i, [])
        const key = p.map(v => v.toFixed(4)).join()
        let at = seen.get(key)
        if (at === undefined) { at = welded.length / 3; seen.set(key, at); welded.push(...p) }
        return at
      })
      const vertices = Float32Array.from(welded)
      const target = Math.max(12, Math.floor(remap.length * keep / 3) * 3)
      const [simplified] = MeshoptSimplifier.simplify(remap, vertices, 3, Math.min(target, remap.length), 0.03)
      const used = new Map()
      for (const i of simplified) {
        let at = used.get(i)
        if (at === undefined) {
          at = position.length / 3
          used.set(i, at)
          position.push(...welded.slice(i * 3, i * 3 + 3))
          color.push(...[base[0], base[1], base[2]].map(v => Math.round(Math.sqrt(v) * 255)), 255)
          info.push(part, role, Math.min(255, Math.round(glow * 64)), 0)
        }
        index.push(at)
      }
    }
  }
  // Area-weighted normals per vertex.
  normal.length = position.length
  normal.fill(0)
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3]
    const u = [0, 1, 2].map(k => position[b + k] - position[a + k]), v = [0, 1, 2].map(k => position[c + k] - position[a + k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const at of [a, b, c]) for (let k = 0; k < 3; k++) normal[at + k] += n[k]
  }
  for (let at = 0; at < normal.length; at += 3) {
    const length = Math.hypot(normal[at], normal[at + 1], normal[at + 2]) || 1
    for (let k = 0; k < 3; k++) normal[at + k] /= length
  }
  if (position.length / 3 > 65535) throw new Error(`${species} has too many vertices`)
  const accessor = (type, array, normalized = false) => output.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer)
  const primitive = output.createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', Float32Array.from(position)))
    .setAttribute('NORMAL', accessor('VEC3', Float32Array.from(normal)))
    // Square-root encoded so the dark membrane colours keep their precision.
    .setAttribute('_TONE', accessor('VEC4', Uint8Array.from(color), true))
    .setAttribute('_INFO', accessor('VEC4', Uint8Array.from(info)))
    .setIndices(accessor('SCALAR', Uint16Array.from(index)))
  scene.addChild(output.createNode(species).setMesh(output.createMesh(species).addPrimitive(primitive)))
  console.log(species, 'triangles', index.length / 3, 'vertices', position.length / 3)
}
await writeFile(OUTPUT, await io.writeBinary(output))
console.log('wrote', OUTPUT, (await readFile(OUTPUT)).length, 'bytes')
