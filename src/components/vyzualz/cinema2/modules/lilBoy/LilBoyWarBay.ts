import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { LilBoyPerformance } from './LilBoyPerformance'

export interface LilBoyWarBayMaterials { shell: Three.Material; armor: Three.Material; frame: Three.Material; accent: Three.Material }

/** Wall apothem and ceiling height. The camera is bounded to ±14, so it always stays inside. */
export const LIL_BOY_BAY_APOTHEM = 17
export const LIL_BOY_BAY_CEILING = 11
const FLOOR = -3.12
const TAU = Math.PI * 2
const SIDE = Math.tan(Math.PI / 8)
const ALL = [0, 1, 2, 3, 4, 5, 6, 7], DOORS = [0, 2, 4, 6], VENTS = [1, 3, 5, 7]

type Lamp = 'column' | 'ledge' | 'door' | 'vent' | 'gantry' | 'ring-0' | 'ring-1' | 'ring-2'
interface LampSet { mesh: Three.InstancedMesh; kind: Lamp; faces: readonly number[] }

/**
 * The octagonal war bay around LIL BOY: armored walls with blast doors and vent stacks, corner columns, a gantry ceiling and a floor
 * that carries its plating and guide rings all the way to the walls. Parts are authored once in a sector frame (x across the face,
 * y up, z out from the centre) and instanced round the eight faces. Red channels follow the shared musical response.
 */
export class LilBoyWarBay {
  private readonly group: Three.Group
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly instances: Three.InstancedMesh[] = []
  private readonly lampMaterial: Three.MeshBasicMaterial
  private readonly lamps: LampSet[] = []
  private readonly washes: Three.PointLight[] = []
  private readonly tint: Three.Color
  private readonly white: Three.Color
  private readonly color: Three.Color

  constructor(private readonly lib: Cinema2ThreeLibrary, parent: Three.Object3D, materials: LilBoyWarBayMaterials) {
    const T = lib.THREE, A = LIL_BOY_BAY_APOTHEM, H = LIL_BOY_BAY_CEILING
    this.tint = new T.Color(); this.white = new T.Color(); this.color = new T.Color()
    this.group = new T.Group(); this.group.name = 'lil-boy-war-bay'; parent.add(this.group)
    this.lampMaterial = new T.MeshBasicMaterial({ toneMapped: false })
    const { shell, armor, frame, accent } = materials

    const geo = <G extends Three.BufferGeometry>(g: G) => { this.geometries.add(g); return g }
    const box = (w: number, h: number, d: number) => geo(new T.BoxGeometry(w, h, d))
    const octagon = (apothem: number) => Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI / 8 + i * Math.PI / 4, r = apothem / Math.cos(Math.PI / 8)
      return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r)
    })
    const chamfer = (shape: Three.Shape, depth: number, bevel: number) => geo(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -depth / 2))
    const slab = (w: number, h: number, depth: number, cut: number) => {
      const x = w / 2, y = h / 2
      return chamfer(new T.Shape([[-x + cut, -y], [x - cut, -y], [x, -y + cut], [x, y - cut], [x - cut, y], [-x + cut, y], [-x, y - cut], [-x, -y + cut]].map(([px, py]) => new T.Vector2(px, py))), depth, .04)
    }
    const annulus = (outer: number, inner: number, depth: number, bevel: number) => {
      const shape = new T.Shape(octagon(outer)); shape.holes.push(new T.Path(octagon(inner).reverse()))
      return chamfer(shape, depth, bevel)
    }
    /** One instance per listed face; `angle` offsets the whole set, e.g. to the corners. */
    const around = (geometry: Three.BufferGeometry, material: Three.Material, name: string, x: number, y: number, z: number, faces: readonly number[] = ALL, angle = 0) => {
      const mesh = new T.InstancedMesh(geometry, material, faces.length)
      mesh.name = `lil-boy-bay-${name}`; mesh.receiveShadow = material !== this.lampMaterial; mesh.frustumCulled = false
      const matrix = new T.Matrix4(), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0), at = new T.Vector3(), one = new T.Vector3(1, 1, 1)
      faces.forEach((face, i) => {
        turn.setFromAxisAngle(up, face * Math.PI / 4 + angle)
        mesh.setMatrixAt(i, matrix.compose(at.set(x, y, z).applyQuaternion(turn), turn, one))
      })
      this.instances.push(mesh); this.group.add(mesh)
      return mesh
    }
    const lamp = (kind: Lamp, geometry: Three.BufferGeometry, x: number, y: number, z: number, faces: readonly number[] = ALL, angle = 0) => {
      const mesh = around(geometry, this.lampMaterial, `lamp-${kind}`, x, y, z, faces, angle)
      faces.forEach((_, i) => mesh.setColorAt(i, this.color.setRGB(0, 0, 0)))
      this.lamps.push({ mesh, kind, faces })
    }
    const solid = (geometry: Three.BufferGeometry, material: Three.Material, name: string, x: number, y: number, z: number) => {
      const mesh = new T.Mesh(geometry, material); mesh.name = `lil-boy-bay-${name}`; mesh.position.set(x, y, z); mesh.receiveShadow = true; this.group.add(mesh)
    }

    // ── Shell: sealed wall plates, deck and ceiling ────────────────────────
    const height = H - FLOOR, mid = FLOOR + height / 2
    around(box(2 * (A + .5) * SIDE, height + .6, .4), shell, 'wall', 0, mid, A + .3)
    const lid = chamfer(new T.Shape(octagon(A + .6)), .2, 0); lid.rotateX(Math.PI / 2)
    solid(lid, shell, 'deck', 0, FLOOR - .1, 0)
    solid(lid, shell, 'ceiling', 0, H + .1, 0)

    // ── Walls: armor courses, ledges and corner columns ────────────────────
    const columns = [-5.3, -2.65, 0, 2.65, 5.3]
    const lower = slab(2.4, 2.9, .24, .28), middle = slab(2.4, 3.5, .24, .34), upper = slab(2.4, 3.6, .2, .34)
    for (const x of columns) {
      const beside = Math.abs(x) > 3 ? ALL : VENTS
      around(lower, armor, 'armor', x, -1.35, A - .05, beside)
      around(middle, armor, 'armor', x, 2.7, A - .05, beside)
      around(upper, armor, 'armor', x, 7.3, A)
    }
    const width = 2 * A * SIDE
    around(box(width - .2, .55, .8), frame, 'plinth', 0, FLOOR + .27, A - .4)
    around(box(width - .4, .34, .55), frame, 'ledge', 0, .45, A - .27)
    around(box(width - .4, .36, .6), frame, 'ledge', 0, 4.98, A - .3)
    around(box(width - .4, .8, .9), frame, 'cornice', 0, 9.7, A - .45)
    lamp('ledge', box(width - 2.4, .08, .05), 0, 4.72, A - .6)
    lamp('ledge', box(width - 2.4, .06, .05), 0, .2, A - .57)
    const corner = A / Math.cos(Math.PI / 8)
    around(box(1.5, height, 1.7), frame, 'column', 0, mid, corner - .75, ALL, Math.PI / 8)
    around(box(.9, height, .3), armor, 'column-face', 0, mid, corner - 1.7, ALL, Math.PI / 8)
    lamp('column', box(.16, 11.2, .05), 0, 3.2, corner - 1.88, ALL, Math.PI / 8)

    // ── Blast doors on the even faces, vent stacks on the odd ones ─────────
    around(annulus(3.2, 2.6, .55, .1), frame, 'door-frame', 0, 1.6, A - .35, DOORS)
    around(annulus(3.34, 3.22, .2, .02), accent, 'door-trim', 0, 1.6, A - .55, DOORS)
    around(chamfer(new T.Shape(octagon(2.6)), .16, .06), armor, 'door', 0, 1.6, A - .1, DOORS)
    around(box(.14, 4.9, .08), shell, 'door-seam', 0, 1.6, A - .26, DOORS)
    for (const x of [-1.2, 1.2]) around(box(1.2, .22, .1), frame, 'door-lock', x, 1.6, A - .26, DOORS)
    lamp('door', annulus(2.48, 2.36, .06, 0), 0, 1.6, A - .46, DOORS)
    for (let i = 0; i < 7; i++) {
      const y = -1.9 + i * .9
      around(box(5.6, .26, .42), frame, 'vent', 0, y, A - .24, VENTS)
      if (i % 2 === 0) lamp('vent', box(4.6, .07, .05), 0, y + .42, A - .24, VENTS)
    }
    const pipe = geo(new T.CylinderGeometry(.2, .2, 12.4, 10))
    for (const x of [-4.1, -3.55, 3.55, 4.1]) around(pipe, frame, 'conduit', x, 3.3, A - .42, VENTS)

    // ── Ceiling: gantry ring, struts, work lights and a sealed hatch ───────
    const gantry = 13
    around(box(2 * gantry * SIDE + .4, .7, .5), frame, 'gantry', 0, 8.6, gantry)
    around(box(.45, .5, A - gantry), frame, 'gantry-strut', 0, 9.1, (A + gantry) / 2)
    around(box(.16, 2.2, .16), frame, 'gantry-hanger', 3.6, 9.9, gantry)
    around(box(.16, 2.2, .16), frame, 'gantry-hanger', -3.6, 9.9, gantry)
    lamp('gantry', box(5.2, .12, .34), 0, 8.19, gantry)
    around(box(.5, .4, A), frame, 'ceiling-rib', 0, H - .2, A / 2, ALL, Math.PI / 8)
    const hatch = annulus(5.4, 4.6, .4, .08); hatch.rotateX(Math.PI / 2)
    solid(hatch, frame, 'hatch', 0, H - .25, 0)
    lamp('door', box(3.4, .06, .12), 0, H - .48, 4.4)

    // ── Floor: plating and guide rings out to the walls ────────────────────
    const plate = (near: number, far: number, side: -1 | 1) => {
      const gap = .07, outline = [[side * gap, near], [side * (near * SIDE - gap), near], [side * (far * SIDE - gap), far], [side * gap, far]]
      const g = chamfer(new T.Shape((side > 0 ? outline : outline.reverse()).map(([x, z]) => new T.Vector2(x, z))), .05, .03)
      g.rotateX(Math.PI / 2); return g
    }
    for (const [near, far] of [[6.7, 9.5], [10.1, 12.9], [13.5, 16.2]] as const) for (const side of [-1, 1] as const) around(plate(near, far, side), armor, 'floor-plate', 0, FLOOR + .02, 0)
    around(box(.09, .03, A - 6.7), accent, 'floor-stripe', 0, FLOOR + .06, (A + 6.7) / 2, ALL, Math.PI / 8)
    for (const x of [-.5, .5]) around(box(.05, .025, 9), accent, 'floor-lane', x, FLOOR + .08, 11.4, DOORS)
    for (let i = 0; i < 6; i++) around(box(.6, .03, .18), accent, 'floor-chevron', 0, FLOOR + .09, 8 + i * 1.35, VENTS)
    ;[9.8, 13.2, 16.45].forEach((apothem, i) => {
      // One thin bar per face makes an octagonal ring whose flats line up with the walls.
      lamp(`ring-${i}` as Lamp, box(2 * apothem * SIDE - .5, .03, .09), 0, FLOOR + .08, apothem)
    })

    // Cool work light on the walls; the range keeps it off the character.
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, light = new T.PointLight(0xb9c8ee, 0, 13, 2)
      light.position.set(Math.sin(a) * 12.6, 4.6, Math.cos(a) * 12.6); this.group.add(light); this.washes.push(light)
    }
  }

  apply(performance: LilBoyPerformance) {
    const color = performance.color('glow'); this.tint.setRGB(color[0]!, color[1]!, color[2]!, this.lib.THREE.SRGBColorSpace)
    const silver = performance.color('flame'); this.white.setRGB(silver[0]!, silver[1]!, silver[2]!, this.lib.THREE.SRGBColorSpace)
    const r = performance.response, master = performance.n('intensity', .85), panels = performance.n('panel-lights', .7) * master
    const cue = performance.program, phase = performance.phase
    const kick = r.kick ?? 0, snare = r.snare ?? 0, drop = r.drop ?? 0, downbeat = r.downbeat ?? 0
    /** 1 on the beat `offset`, falling away, on the shared phase so pause holds it. */
    const pulse = (period: number, offset: number) => Math.exp(-(((phase - offset) % period + period) % period) * 3)
    for (const set of this.lamps) {
      set.faces.forEach((face, i) => {
        // A bar-long sweep round the bay; banked patterns run it the other way.
        const sweep = Math.pow(.5 + .5 * Math.cos(TAU * (phase / 4 - (cue.bank < 0 ? -face : face) / 8)), 6)
        let level = 0
        switch (set.kind) {
          case 'column': level = .3 + .8 * sweep + .9 * kick + .4 * (r.bass ?? 0) + 1.2 * drop; break
          case 'ledge': level = .28 + 1.1 * snare + .35 * (r.mid ?? 0) + .5 * drop; break
          case 'door': level = .4 + .9 * downbeat + .7 * pulse(8, face) + 1.1 * drop; break
          case 'vent': level = .22 + .7 * (r.high ?? 0) + .45 * (r.energy ?? 0) + .5 * sweep; break
          case 'gantry': level = .55 + .25 * (r.energy ?? 0); break
          default: { const ring = Number(set.kind.slice(-1)); level = .18 + .9 * pulse(2, ring * .25) + .6 * kick + .6 * drop }
        }
        if (set.kind === 'gantry') set.mesh.setColorAt(i, this.color.copy(this.white).multiplyScalar(level * 1.6 * master))
        else set.mesh.setColorAt(i, this.color.copy(this.tint).multiplyScalar(level * cue.emission * panels * 2.6))
      })
      if (set.mesh.instanceColor) set.mesh.instanceColor.needsUpdate = true
    }
    for (const light of this.washes) light.intensity = master * (34 + 14 * (r.energy ?? 0))
  }

  dispose() {
    this.group.removeFromParent()
    this.instances.forEach(mesh => mesh.dispose())
    this.geometries.forEach(geometry => geometry.dispose())
    this.lampMaterial.dispose()
  }
}
