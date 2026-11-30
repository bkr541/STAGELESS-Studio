import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CINEMA2_REDLINE_PRESET_MANIFEST as manifest } from '../presets/Cinema2RedlinePreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { withCinema2AutoCoverage } from '../presets/Cinema2AutoCoverage'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import { CINEMA2_OVERDRIVE_MODULE_TYPE_ID } from '../modules/Cinema2OverdriveNativeModule'
import { RedlineScene } from '../modules/redline/RedlineScene'
import { DEFAULT_OVERDRIVE_LOOK, OVERDRIVE_PATTERNS, OVERDRIVE_POSES } from '../modules/overdrive/OverdriveScene'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const parameter = (key: string) => manifest.parameters!.find(p => p.id === `redline-${key}`)!
describe('REDLINE native speaker chamber', () => {
  it('compiles isolated saved controls and the shared performance contracts', () => {
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([])
    for (const value of [manifest, withCinema2AutoCoverage(manifest)]) {
      const result = compileCinema2NativePreset(value)
      expect(result.diagnostics).toEqual([]); expect(result.ok).toBe(true)
    }
    expect(manifest.render?.passes.map(p => p.kind)).toEqual(['scene', 'fullscreen', 'fullscreen', 'output'])
    expect(manifest.modules![0]!.typeId).toBe(CINEMA2_OVERDRIVE_MODULE_TYPE_ID)
    expect(manifest.modules![0]!.parameters).toMatchObject({ redline: true, orbital: false, text: 'REDLINE' })
    expect(parameter('pattern').options).toHaveLength(12)
    expect(parameter('trigger').options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS)
    expect(parameter('pattern-change')).toMatchObject({ defaultValue: false, metadata: { moodPolicy: 'patternChange' } })
    expect(parameter('bpm-sync')).toMatchObject({ designParentGroup: 'master-controls', type: 'boolean' })
    expect(manifest.parameters!.filter(p => p.type === 'color' && p.designParentGroup === 'palette')).toHaveLength(8)
    expect(JSON.stringify(manifest).replace('overdrive-native', '')).not.toContain('overdrive-')
  })
  it('constructs eight physical screens, speaker banks, finite programs and releases resources', () => {
    const root = new T.Scene(), scene = new RedlineScene({ THREE: T } as Cinema2ThreeLibrary, mergeGeometries, root)
    try {
      const screens: T.Object3D[] = []
      root.traverse(object => { if (object.name.startsWith('redline-display-')) screens.push(object) })
      expect(screens).toHaveLength(8)
      expect(root.getObjectByName('redline-hero-woofer')).toBeDefined()
      const look = { ...DEFAULT_OVERDRIVE_LOOK, phase: 1.7, bass: .8, kick: .7, high: .4 }
      const signatures = new Set<string>()
      for (const { value } of OVERDRIVE_PATTERNS) {
        scene.apply({ ...look, pattern: value, pose: OVERDRIVE_POSES[value] }, null, 'high', 16 / 9)
        root.updateMatrixWorld(true)
        const values: number[] = []
        root.traverse(object => { expect(object.matrixWorld.elements.every(Number.isFinite)).toBe(true); values.push(...object.rotation.toArray().slice(0, 3) as number[]); const mesh = object as T.Mesh; if (mesh.isMesh && !Array.isArray(mesh.material) && 'emissiveIntensity' in mesh.material) values.push(Number(mesh.material.emissiveIntensity)) })
        signatures.add(JSON.stringify(values))
      }
      expect(signatures.size).toBe(12)
      scene.apply({ ...look, motion: 0, speaker: 0 }, null, 'low', 9 / 16)
      expect(root.fog).not.toBeNull()
    } finally { scene.dispose() }
    expect(root.children).toHaveLength(0); expect(root.fog).toBeNull()
    scene.dispose()

  })
})
