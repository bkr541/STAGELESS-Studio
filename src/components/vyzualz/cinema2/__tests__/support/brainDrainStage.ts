/** The Brain Drain scene built from its two shipped models, without textures or a renderer, so its geometry can be posed and measured. */
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { CINEMA2_BRAIN_DRAIN_PRESET_MANIFEST as manifest } from '../../presets/Cinema2BrainDrainPreset'
import { BRAIN_DRAIN_PALETTE } from '../../modules/brainDrain/BrainDrainDomain'
import { BrainDrainScene } from '../../modules/brainDrain/BrainDrainScene'
import type { BrainDrainPerformance } from '../../modules/brainDrain/BrainDrainPerformance'

async function load(path: string) {
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const document = await io.readBinary(new Uint8Array(readFileSync(path)))
  for (const texture of document.getRoot().listTextures()) texture.dispose()
  for (const extension of document.getRoot().listExtensionsUsed()) if (extension.extensionName === 'EXT_meshopt_compression') extension.dispose()
  const bytes = await io.writeBinary(document)
  return (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, '')).scene
}

export interface BrainDrainStageDrive { weights: readonly number[]; phase: number; response?: Record<string, number>; values?: Record<string, number>; safety?: number; ambient?: number }

export async function brainDrainStage() {
  const root = new THREE.Group()
  const scene = new BrainDrainScene({ THREE } as never, root, await load('public/cinema2/models/brain-drain-android.glb'), await load('public/cinema2/models/brain-drain-chamber.glb'))
  const defaults = new Map(manifest.parameters!.map(p => [String(p.id).replace('brain-drain-', ''), p.defaultValue]))
  let ambient = 0
  return {
    root, scene,
    /** Poses the scene as one frame would. Successive calls move from the pose before, as playback does. */
    apply(drive: BrainDrainStageDrive) {
      ambient = drive.ambient ?? ambient + .1
      scene.apply({
        weights: drive.weights, phase: drive.phase, response: drive.response ?? {}, safety: drive.safety ?? 1, ambient,
        n: (key: string, fallback: number) => drive.values?.[key] ?? (typeof defaults.get(key) === 'number' ? defaults.get(key) as number : fallback),
        on: () => true,
        color: (key: keyof typeof BRAIN_DRAIN_PALETTE) => BRAIN_DRAIN_PALETTE[key],
      } as unknown as BrainDrainPerformance, 'high')
      root.updateMatrixWorld(true)
    },
    /** World positions of the android's posed surface, every `stride`th vertex. */
    androidPoints(stride = 9) {
      const points: THREE.Vector3[] = []
      root.getObjectByName('brain-drain-android')!.traverse(object => {
        const mesh = object as THREE.SkinnedMesh
        if (!mesh.isSkinnedMesh) return
        mesh.skeleton.update()
        const count = mesh.geometry.getAttribute('position').count
        for (let i = 0; i < count; i += stride) points.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld))
      })
      return points
    },
  }
}
