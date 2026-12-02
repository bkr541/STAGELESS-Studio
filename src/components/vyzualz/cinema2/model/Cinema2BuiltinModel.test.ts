// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import { cinema2ThreeAssetRegistry, CINEMA2_STAGELESS_LOGO_ASSET_ID } from '../modules/three/Cinema2ThreeAssetManifest'
import { CINEMA2_BASS_SIGIL_PRESET_MANIFEST } from '../presets/Cinema2BassSigilPreset'
import { CINEMA2_CHAMBER_PRESET_MANIFEST } from '../presets/Cinema2ChamberPreset'
import { createCinema2UserModelPreset } from '../presets/Cinema2UserModelPresetFactory'
import { CINEMA2_SELECTABLE_USER_MODEL_PREVIEWS } from './Cinema2UserModelPreviewPatterns'

describe('bundled STAGELESS model', () => {
  it('ships a self-contained, centered solid with the two open links and PBR bevels', async () => {
    const url = cinema2ThreeAssetRegistry.resolveUrl(CINEMA2_STAGELESS_LOGO_ASSET_ID, 'low')!
    const bytes = readFileSync(`public${url}`)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('5d327895ce394f89f3895e064fda08f296d6cca77b14b6a55a9ab0202fbe9f68')
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
    expect(json.images).toBeUndefined()
    expect(json.buffers.every((buffer: { uri?: string }) => !buffer.uri)).toBe(true)
    const { scene } = await new GLTFLoader().parseAsync(buffer, '')
    const bounds = new THREE.Box3().setFromObject(scene), size = bounds.getSize(new THREE.Vector3())
    expect(bounds.getCenter(new THREE.Vector3()).length()).toBeLessThan(.001)
    expect(size.y).toBeCloseTo(2.036, 2)
    expect(size.z).toBeCloseTo(.216, 3)
    expect(scene.children.map(mesh => mesh.name)).toEqual(['stageless-link-1-face', 'stageless-link-1-edge', 'stageless-link-2-face', 'stageless-link-2-edge'])
    expect(json.materials.map((material: { name: string }) => material.name)).toEqual(['cyan-face', 'cyan-edge'])
    // The empty middle of the emblem must stay open, not become a rectangular plaque.
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 2), new THREE.Vector3(0, 0, -1))
    expect(ray.intersectObject(scene).length).toBe(0)
  })
  it('uses the bundled mark in the shared model presets, Chamber and Bass Sigil', () => {
    for (const manifest of [CINEMA2_CHAMBER_PRESET_MANIFEST, CINEMA2_BASS_SIGIL_PRESET_MANIFEST, ...CINEMA2_SELECTABLE_USER_MODEL_PREVIEWS.map(createCinema2UserModelPreset)]) {
      expect(manifest.modules!.find(module => module.config?.userModel)?.config?.userModel).toMatchObject({ defaultAsset: CINEMA2_STAGELESS_LOGO_ASSET_ID })
    }
  })
})
