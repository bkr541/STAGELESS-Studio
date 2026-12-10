import type * as ThreeNamespace from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'

export type MarqueeFlashCenter = readonly [number, number, number]

/** One depth-tested additive billboard batch and a fixed pool of unshadowed scene-local spill lights. */
export class Cinema2MarqueeFlashOptics {
  private readonly mesh: ThreeNamespace.Mesh<ThreeNamespace.BufferGeometry, ThreeNamespace.ShaderMaterial>
  private readonly strength: ThreeNamespace.BufferAttribute
  private readonly lights: ThreeNamespace.PointLight[] = []
  private readonly order: number[]
  private readonly scores: Float32Array
  private readonly nudge: ThreeNamespace.Vector3

  constructor(THREE: typeof ThreeNamespace, root: ThreeNamespace.Object3D, private readonly centers: readonly MarqueeFlashCenter[]) {
    this.nudge = new THREE.Vector3()
    this.order = centers.map((_, i) => i)
    this.scores = new Float32Array(centers.length)
    const positions = new Float32Array(centers.length * 12)
    const corners = new Float32Array(centers.length * 8)
    const indices: number[] = []
    const quad = [-1, -1, 1, -1, 1, 1, -1, 1]
    for (const [i, center] of centers.entries()) {
      for (let j = 0; j < 4; j++) positions.set(center, i * 12 + j * 3)
      corners.set(quad, i * 8)
      const k = i * 4; indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('aCorner', new THREE.BufferAttribute(corners, 2))
    this.strength = new THREE.BufferAttribute(new Float32Array(centers.length * 4), 1).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('aStrength', this.strength)
    geometry.setIndex(indices)
    const material = new THREE.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `
        attribute vec2 aCorner; attribute float aStrength;
        varying vec2 vCorner; varying float vStrength;
        void main() {
          vCorner=aCorner; vStrength=aStrength;
          if(aStrength<.002) { gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
          vec4 center=modelViewMatrix*vec4(position,1.0);
          // Project a physical optical radius; near photographers dominate the periphery.
          float radius=mix(.65,2.45,sqrt(clamp(aStrength,0.0,1.0)));
          radius=min(radius,max(.12,-center.z*.32));
          center.xyz *= .97; // move just forward of the modeled camera lens
          center.xy += aCorner*radius;
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader: `
        varying vec2 vCorner; varying float vStrength;
        void main() {
          float r=length(vCorner);
          if(vStrength<.002 || r>1.0) discard;
          float edge=1.0-smoothstep(.68,1.0,r);
          float core=exp(-r*r*130.0)*5.4;
          float inner=exp(-r*r*24.0)*1.75;
          float outer=exp(-r*r*5.0)*.55;
          float horizontal=exp(-abs(vCorner.y)*120.0-abs(vCorner.x)*5.5)*.45;
          float vertical=exp(-abs(vCorner.x)*135.0-abs(vCorner.y)*8.0)*.18;
          vec3 hdr=vec3(1.0,.96,.91)*(core+inner)+vec3(.76,.85,1.0)*(outer+horizontal+vertical);
          gl_FragColor=vec4(hdr*edge*vStrength,1.0);
        }`,
    })
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.name = 'marquee-photography-optics'; this.mesh.frustumCulled = false
    this.mesh.renderOrder = 10; root.add(this.mesh)
    for (let i = 0; i < 10; i++) {
      const light = new THREE.PointLight(0xfff4ec, 0, 5, 2)
      light.name = `marquee-photography-spill-${i}`; light.castShadow = false; root.add(light); this.lights.push(light)
    }
  }

  apply(gains: ArrayLike<number>, quality: Cinema2RenderQualityLevel, camera: MarqueeFlashCenter, reduced: boolean): void {
    const array = this.strength.array as Float32Array
    for (let i = 0; i < this.centers.length; i++) {
      const gain = Math.max(0, Math.min(1, gains[i] ?? 0))
      const center = this.centers[i]!
      const distance = Math.hypot(center[0]-camera[0], center[1]-camera[1], center[2]-camera[2])
      // Attenuate very near glare and reject photographers already behind the walking viewpoint.
      const optic = center[2] > camera[2] + .5 ? 0 : gain * Math.min(1, distance / 2.5) * (reduced ? .35 : 1)
      array.fill(optic, i * 4, i * 4 + 4)
      this.scores[i] = gain / (1 + .055 * distance * distance)
    }
    this.strength.needsUpdate = true
    this.order.sort((a,b) => this.scores[b]! - this.scores[a]! || a-b)
    const limit = quality === 'high' ? 10 : quality === 'medium' ? 5 : 2
    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i]!, index = this.order[i], gain = index == null ? 0 : gains[index] ?? 0
      light.visible = i < limit
      light.intensity = i < limit ? Math.min(1, Math.max(0, gain)) * (reduced ? 7 : 32) : 0
      if (index != null && gain > .002) {
        const center = this.centers[index]!
        this.nudge.set(-Math.sign(center[0]) * .28, .06, 0)
        light.position.set(...center).add(this.nudge)
      }
    }
  }

  dispose(): void {
    this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose()
    for (const light of this.lights) { light.removeFromParent(); light.dispose() }
    this.lights.length = 0
  }
}
