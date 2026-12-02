// Rebuild the bundled, texture-free STAGELESS model from its cleaned brand silhouette.
// node scripts/cinema2-assets/generate-stageless-logo.mjs [output.glb]
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildExtrusion, contoursOfAdaptive, nestedShapes, pathData, splitMesh } from './cinema2-svg-relief-kit.mjs'
import { writeGlb } from './cinema2-tube-kit.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const svg = readFileSync(resolve(root, 'public/cinema2/models/stageless-logo.svg'), 'utf8')
const contours = ['link-1', 'link-2'].map(id => contoursOfAdaptive(pathData(svg, id), .4))
const points = contours.flat(2)
const min = [0, 1].map(axis => Math.min(...points.map(p => p[axis])))
const max = [0, 1].map(axis => Math.max(...points.map(p => p[axis])))
const scale = 2 / Math.max(max[0] - min[0], max[1] - min[1])
const toWorld = contour => contour.map(([x, y]) => [(x - (min[0] + max[0]) / 2) * scale, ((min[1] + max[1]) / 2 - y) * scale])
const meshes = contours.flatMap((contour, i) => {
  const body = buildExtrusion(nestedShapes(contour, toWorld), { depth: .18, bevel: .018, bevelSegments: 4, offset: 0, creaseAngle: Math.PI / 3 })
  return splitMesh(body, normal => Math.abs(normal.z) > .99999).map((mesh, j) => {
    // Caps are planar: keep bevel averaging out of the long cap triangles.
    if (!j) for (let vertex = 0; vertex < mesh.positions.length / 3; vertex++) {
      mesh.normals.set([0, 0, Math.sign(mesh.positions[vertex * 3 + 2])], vertex * 3)
    }
    return {
      ...mesh, name: `stageless-link-${i + 1}-${j ? 'edge' : 'face'}`, part: j ? 'cyan-edge' : 'cyan-face',
      phases: new Float32Array(mesh.positions.length / 3),
    }
  })
})
const result = writeGlb(resolve(process.argv[2] ?? resolve(root, 'public/cinema2/models/stageless-logo.glb')), meshes, {
  'cyan-face': { baseColorFactor: [0, .57, .72, 1], metallicFactor: .5, roughnessFactor: .26 },
  'cyan-edge': { baseColorFactor: [0, .18, .25, 1], metallicFactor: .75, roughnessFactor: .22 },
}, 'STAGELESS scripts/cinema2-assets/generate-stageless-logo.mjs', 'STAGELESS')
console.log(`STAGELESS: ${result.triangles} triangles, ${result.byteLength} bytes`)
