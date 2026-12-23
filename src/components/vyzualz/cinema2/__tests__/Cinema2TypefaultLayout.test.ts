import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { TF_DEPTH, TF_FOV, TYPEFAULT_VIEW_KEYS, TYPEFAULT_VIEWS, typefaultNearestView, typefaultViewPose } from '../modules/typefault/TypefaultDomain'
import { typefaultGlyph, typefaultLetters, typefaultPointInRing, type Vec2 } from '../modules/typefault/TypefaultGlyphs'
import {
  typefaultInsideLetter, typefaultInsideSupport, typefaultLayout, typefaultPlace, typefaultPoint, typefaultRowSplit,
  type TypefaultAssembly, type Vec3,
} from '../modules/typefault/TypefaultLayout'

const WORDS = ['TYPEFAULT', 'PFLJ7VTY4r', 'A', 'OOOOOOOOOOOO', 'bass drop', 'QXZKWM&?', 'GOONZ', 'CAT']
/** The authored staging, and some of the deals that retyping produces. */
const DEALS = [0, 1, 58, 977, 4096, 9001]
const HALF = TF_DEPTH / 2

/** Points over a letter's whole skin, in the arrangement's frame. */
function skin(a: TypefaultAssembly): Vec3[] {
  const out: Vec3[] = []
  for (const ring of a.rings) for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i]!, [bx, by] = ring[(i + 1) % ring.length]!
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.2))
    for (let s = 0; s < steps; s++) for (const z of [-HALF, 0, HALF]) out.push(typefaultPlace(a, typefaultPoint(a, ax + (bx - ax) * s / steps, ay + (by - ay) * s / steps, z)))
  }
  return out
}
const distanceToOutline = (point: Vec2, a: TypefaultAssembly) => {
  if (a.rings.reduce((inside, ring) => typefaultPointInRing(point, ring) ? !inside : inside, false)) return 0
  return Math.min(...a.rings.flatMap(ring => ring.map(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length]!, dx = bx - ax, dy = by - ay
    const t = Math.max(0, Math.min(1, ((point[0] - ax) * dx + (point[1] - ay) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(point[0] - ax - dx * t, point[1] - ay - dy * t)
  })))
}
/** A frame-local contact point undone back to the rolled outline and depth. */
const unpitch = (a: TypefaultAssembly, [x, y, z]: Vec3) => {
  const up = y - a.base, back = z + HALF
  return { point: [x, up * Math.cos(a.pitch) - back * Math.sin(a.pitch)] as Vec2, depth: up * Math.sin(a.pitch) + back * Math.cos(a.pitch) }
}

describe('TYPEFAULT letter outlines', () => {
  it('has holes where letters have them, and skips what it cannot draw', () => {
    expect(typefaultGlyph('O')!.shapes).toHaveLength(1)
    expect(typefaultGlyph('O')!.shapes[0]!.holes).toHaveLength(1)
    expect(typefaultGlyph('B')!.shapes[0]!.holes).toHaveLength(2)
    expect(typefaultGlyph('H')!.height).toBeCloseTo(5, 1)
    expect(typefaultLetters('a b\u{1F600}c', 12).map(g => g.ch).join('')).toBe('abc')
    expect(typefaultLetters('ABCDEFGHIJKLMNOP', 12)).toHaveLength(12)
  })
})

describe.each(TYPEFAULT_VIEW_KEYS)('TYPEFAULT %s view rests every letter physically', view => {
  it.each(WORDS.flatMap(word => DEALS.map(deal => [word, deal] as const)))('%s deal %i', (word, deal) => {
    const { letters, scale } = typefaultLayout(view, word, 1, deal)
    expect(letters).toHaveLength(typefaultLetters(word, 12).length)
    expect(scale).toBeGreaterThan(0.35)
    const skins = letters.map(skin)
    letters.forEach((a, i) => {
      const label = `${view} ${word} deal ${deal} ${i}:${a.glyph.ch} (${a.lean})`
      // Stands on the floor or its plinth, and never below it.
      const low = Math.min(...skins[i]!.map(p => p[1]))
      expect(low, label).toBeGreaterThan(a.base - 0.02)
      expect(low, label).toBeLessThan(a.base + 0.05)
      // Touches what holds it: every contact is on the letter, and every one above the floor is on a support.
      expect(a.contacts.length, label).toBeGreaterThanOrEqual(2)
      for (const contact of a.contacts) {
        const { point, depth } = unpitch(a, contact)
        expect(distanceToOutline(point, a), label).toBeLessThan(0.08)
        expect(depth, label).toBeGreaterThan(-0.02)
        expect(depth, label).toBeLessThan(TF_DEPTH + 0.02)
      }
      for (const contact of a.contacts.slice(2)) {
        expect(a.supports.some(s => typefaultInsideSupport(s, contact, -0.04)), label).toBe(true)
      }
      // Something other than luck holds it up: a lean needs its support, and the weight is over (or into) what carries it.
      const xs = a.contacts.map(c => c[0])
      expect(a.com[0], label).toBeGreaterThanOrEqual(Math.min(...xs) - 0.05)
      expect(a.com[0], label).toBeLessThanOrEqual(Math.max(...xs) + 0.05)
      if (a.pitch > 0) {
        expect(typefaultPoint(a, a.com[0], a.com[1], 0)[2], label).toBeLessThan(-HALF)
        expect(a.supports.some(s => s.role === 'back'), label).toBe(true)
      }
      // Nothing runs through anything.
      letters.forEach((other, j) => {
        for (const support of other.supports) {
          const hits = skins[i]!.filter(p => {
            const c = Math.cos(other.yaw), s = Math.sin(other.yaw), dx = p[0] - other.x, dz = p[2] - other.z
            return typefaultInsideSupport(support, [dx * c - dz * s, p[1], dx * s + dz * c], 0.05)
          })
          expect(hits.length, `${label} into ${other.glyph.ch} ${support.role} ${support.kind}`).toBe(0)
        }
        if (i !== j) expect(skins[i]!.filter(p => typefaultInsideLetter(other, p, 0.05)).length, `${label} into letter ${other.glyph.ch}`).toBe(0)
      })
    })
  }, 30_000)
})

describe('TYPEFAULT framing', () => {
  it.each(TYPEFAULT_VIEW_KEYS)('%s keeps every letter inside a 16:9 frame', view => {
    const camera = new THREE.PerspectiveCamera(TF_FOV, 16 / 9, 0.5, 320)
    const { position, target } = typefaultViewPose(view)
    camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld()
    const turn = new THREE.Matrix4().makeRotationY(TYPEFAULT_VIEWS[view].azimuth * Math.PI / 180)
    for (const [word, deal] of [...WORDS, 'MMMMMMMMMMMM', 'HI'].flatMap(word => DEALS.map(deal => [word, deal] as const))) {
      camera.fov = TF_FOV; camera.updateProjectionMatrix()
      const { letters, scale } = typefaultLayout(view, word, 1, deal)
      let across = 0, up = 0
      for (const a of letters) for (const p of skin(a)) {
        const v = new THREE.Vector3(...p).multiplyScalar(scale).applyMatrix4(turn).project(camera)
        across = Math.max(across, Math.abs(v.x)); up = Math.max(up, Math.abs(v.y))
      }
      expect(across, `${word} ${deal} across`).toBeLessThan(0.95)
      expect(up, `${word} ${deal} up`).toBeLessThan(0.97)
      // A drop hop (1.5 up) is still in frame once the camera opens by its 5 degrees.
      camera.fov = TF_FOV + 5; camera.updateProjectionMatrix()
      for (const a of letters) for (const p of skin(a)) {
        const v = new THREE.Vector3(p[0], p[1] + 1.5, p[2]).multiplyScalar(scale).applyMatrix4(turn).project(camera)
        expect(Math.abs(v.y), `${word} ${deal} hop`).toBeLessThan(1)
      }
      camera.fov = TF_FOV; camera.updateProjectionMatrix()
    }
  }, 30_000)
})

describe('TYPEFAULT views', () => {
  it('stages the same word six different ways, each seen from its own angle', () => {
    const stagings = TYPEFAULT_VIEW_KEYS.map(view => typefaultLayout(view, 'TYPEFAULT').letters.map(a => [a.lean, a.x.toFixed(1), a.z.toFixed(1), a.yaw.toFixed(2)].join()).join('|'))
    expect(new Set(stagings).size).toBe(6)
    const supports = TYPEFAULT_VIEW_KEYS.map(view => typefaultLayout(view, 'TYPEFAULT').letters.flatMap(a => a.supports.map(s => `${s.kind}:${s.role}`)).join())
    expect(new Set(supports).size).toBe(6)
    for (const view of TYPEFAULT_VIEW_KEYS) expect(typefaultNearestView(typefaultViewPose(view).position)).toBe(view)
  })
  it('keeps a longer word readable as two rows, the first behind and above the second', () => {
    for (const view of TYPEFAULT_VIEW_KEYS) {
      const { letters } = typefaultLayout(view, 'TYPEFAULT')
      const rear = letters.slice(0, 4), front = letters.slice(4)
      expect(Math.min(...rear.map(a => a.base)), view).toBeGreaterThan(0)
      expect(front.every(a => a.base === 0), view).toBe(true)
      for (const row of [rear, front]) row.slice(1).forEach((a, i) => expect(a.x, view).toBeGreaterThan(row[i]!.x))
    }
    expect(typefaultRowSplit('BASS DROP', 8)).toBe(4)
    expect(typefaultRowSplit('DJ NIGHT', 7)).toBe(3)
    expect(typefaultRowSplit('HOUSE', 5)).toBe(2)
    expect(typefaultRowSplit('HI', 2)).toBe(0)
  })
  it('stacks every word of three letters or more, in every deal', () => {
    for (const view of TYPEFAULT_VIEW_KEYS) for (const deal of DEALS) for (const word of ['CAT', 'GOONZ', 'DVYDRM']) {
      const { letters } = typefaultLayout(view, word, 1, deal)
      // The back row stands well above the front one.
      const high = letters.filter(a => a.base > 1)
      expect(high.length, `${view} ${word} ${deal}`).toBeGreaterThan(0)
      expect(high.length, `${view} ${word} ${deal}`).toBeLessThan(letters.length)
      expect(Math.max(...high.map(a => a.z)), `${view} ${word} ${deal}`).toBeLessThan(Math.max(...letters.filter(a => a.base <= 1).map(a => a.z)))
    }
    expect(typefaultLayout('faultline', 'HI', 1, 58).letters.every(a => a.base === 0)).toBe(true)
  })
  it('deals the same word differently each time, with letters of different sizes', () => {
    const dealt = DEALS.map(deal => typefaultLayout('faultline', 'GOONZ', 1, deal).letters.map(a => [a.x.toFixed(1), a.base.toFixed(1), a.yaw.toFixed(2)].join()).join('|'))
    expect(new Set(dealt).size).toBe(DEALS.length)
    expect(new Set(typefaultLayout('faultline', 'OOOOOOOOOOOO').letters.map(a => a.glyph.height.toFixed(2))).size).toBeGreaterThan(2)
  })
  it('never tips a letter so far that it reads as another', () => {
    for (const view of TYPEFAULT_VIEW_KEYS) for (const word of WORDS) for (const a of typefaultLayout(view, word).letters) {
      expect(Math.abs(a.roll) * 180 / Math.PI, `${view} ${word} ${a.glyph.ch}`).toBeLessThanOrEqual(52.001)
    }
  })
  it('uses a variety of things to lean on', () => {
    const kinds = new Set(TYPEFAULT_VIEW_KEYS.flatMap(view => typefaultLayout(view, 'TYPEFAULT').letters.map(a => a.lean)))
    expect([...kinds].sort()).toEqual(['column', 'drum', 'slab', 'sphere', 'step', 'wall'])
  })
})
