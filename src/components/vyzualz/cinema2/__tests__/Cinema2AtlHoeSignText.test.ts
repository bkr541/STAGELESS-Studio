import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import {
  buildCinema2AtlHoeSignGeometry, Cinema2AtlHoeSignText, normalizeCinema2AtlHoeSignLine,
} from '../modules/atlHoe/Cinema2AtlHoeSignText'
import { createCinema2SourceInputModel } from '../parameters/Cinema2InspectorModel'
import { CINEMA2_ATL_HOE_PRESET_MANIFEST } from '../presets/Cinema2AtlHoePreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?'\"-+=:*/#&$()"

/** Bounds of the sign letters baked into a shipped model, read from its accessor. */
function shippedBounds(file: string) {
  const bytes = readFileSync(file), json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'))
  const node = json.nodes.find((entry: { name?: string }) => entry.name === 'signLetters')
  return json.accessors[json.meshes[node.mesh].primitives[0].attributes.POSITION] as { min: number[]; max: number[] }
}
const bounds = (geometry: THREE.BufferGeometry) => { geometry.computeBoundingBox(); return geometry.boundingBox! }
const parameters = (values: Record<string, string>) => ({ parameters: { get: (key: string) => values[key] } }) as never

describe('ATL HOE sign text', () => {
  it('places the shipped wording exactly where the shipped model has it', () => {
    const built = bounds(buildCinema2AtlHoeSignGeometry(THREE, ['WAFFLE', 'HOUSE'])), shipped = shippedBounds('public/cinema2/models/atl-hoe.glb')
    built.min.toArray().forEach((value, axis) => expect(value).toBeCloseTo(shipped.min[axis]!, 2))
    built.max.toArray().forEach((value, axis) => expect(value).toBeCloseTo(shipped.max[axis]!, 2))
  })

  it('has a letter for every supported character and blanks the rest', () => {
    for (const character of ALPHABET) {
      const geometry = buildCinema2AtlHoeSignGeometry(THREE, [character])
      expect(geometry.getAttribute('position')?.count, character).toBeGreaterThan(0)
      expect(Array.from(geometry.getAttribute('position').array).every(Number.isFinite), character).toBe(true)
    }
    expect(normalizeCinema2AtlHoeSignLine(THREE, 'café 😀 long', 6)).toBe('CAFE')
    expect(normalizeCinema2AtlHoeSignLine(THREE, 'peachtree', 6)).toBe('PEACHT')
    expect(normalizeCinema2AtlHoeSignLine(THREE, 'peachtree', 5)).toBe('PEACH')
    expect(buildCinema2AtlHoeSignGeometry(THREE, ['', '']).getAttribute('position').count).toBe(0)
  })

  it('swaps only the sign letters, restores the shipped ones and never disposes them', () => {
    const shipped = new THREE.BoxGeometry(), spy = vi.spyOn(shipped, 'dispose')
    const mesh = new THREE.Mesh(shipped), root = new THREE.Group(); mesh.name = 'signLetters'; root.add(mesh)
    const sign = new Cinema2AtlHoeSignText({ THREE })
    sign.attach(root)
    sign.update(parameters({ signLine1: 'WAFFLE', signLine2: 'HOUSE' })); sign.beforeDraw()
    expect(mesh.geometry).toBe(shipped)
    sign.update(parameters({ signLine1: 'atl', signLine2: 'hoe' })); sign.beforeDraw()
    const typed = mesh.geometry, typedSpy = vi.spyOn(typed, 'dispose')
    expect(typed).not.toBe(shipped); expect(sign.inspect().signText).toEqual(['ATL', 'HOE'])
    sign.update(parameters({ signLine1: 'WAFFLE', signLine2: 'HOUSE' })); sign.beforeDraw()
    expect(mesh.geometry).toBe(shipped); expect(typedSpy).toHaveBeenCalledOnce()
    sign.dispose(); expect(spy).not.toHaveBeenCalled()
  })

  it('offers two Source tab lines limited to six and five characters', () => {
    const compiled = compileCinema2NativePreset(CINEMA2_ATL_HOE_PRESET_MANIFEST)
    if (!compiled.ok) throw new Error('ATL HOE did not compile')
    const controls = createCinema2SourceInputModel(compiled.plan, { persistentValues: {}, runtimeOnlyValues: {} } as never)
    expect(controls.map(control => [control.definition.label, control.role, control.definition.metadata?.maxLength])).toEqual([['Line 1', 'text', 6], ['Line 2', 'text', 5]])
  })
})
