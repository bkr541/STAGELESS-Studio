import type * as Three from 'three'
import { hollowkingClamp, hollowkingHash } from '../hollowking/HollowkingDomain'

type T = typeof Three

const SIZE = 256

/** Forking splits in the grain, running mostly along the root, where the sap shows through. Tiles both ways. */
export function rootmawCrackTexture(THREE: T): Three.DataTexture {
  const value = new Float32Array(SIZE * SIZE)
  const dot = (x: number, y: number, radius: number, strength: number) => {
    const reach = Math.ceil(radius + 1)
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const px = ((Math.round(x) + dx) % SIZE + SIZE) % SIZE, py = ((Math.round(y) + dy) % SIZE + SIZE) % SIZE
      const at = py * SIZE + px, glow = strength * hollowkingClamp(1 - (Math.hypot(dx, dy) - radius * 0.5) / Math.max(0.6, radius))
      if (glow > value[at]!) value[at] = glow
    }
  }
  let n = 0
  const walk = (x: number, y: number, heading: number, length: number, radius: number, depth: number) => {
    for (let i = 0; i < length; i++) {
      heading += (hollowkingHash(n++, 721) - 0.5) * 0.7
      // The grain pulls each split back along the root.
      heading += (Math.PI / 2 - heading) * 0.05
      x += Math.cos(heading); y += Math.sin(heading)
      const fade = 1 - i / length
      dot(x, y, radius * (0.35 + 0.65 * fade), 0.35 + 0.65 * fade)
      if (depth > 0 && hollowkingHash(n++, 722) < 0.035) walk(x, y, heading + (hollowkingHash(n++, 723) < 0.5 ? -0.9 : 0.9), length * 0.45, radius * 0.7, depth - 1)
    }
  }
  for (let i = 0; i < 9; i++) walk(hollowkingHash(i, 724) * SIZE, hollowkingHash(i, 725) * SIZE, Math.PI / 2 + (hollowkingHash(i, 726) - 0.5), 50 + hollowkingHash(i, 727) * 80, 1.5, 2)
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let i = 0; i < SIZE * SIZE; i++) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = Math.round(value[i]! * 255); data[i * 4 + 3] = 255 }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}
