import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/** Side of the square dock plate, in metres; both cached captures cover exactly this area. */
const PLATE = 2.6
const WELD_SIZE = 512

/**
 * The bead and contact shadow around the raised logo, derived once per placement from the front mask: R is the bump height of a lumpy
 * fillet hugging the outline, G how much of each texel is weld metal, B the soft shadow the part casts down and to the right.
 */
const WELD_FRAGMENT = /* glsl */`
  uniform sampler2D mask;
  uniform float width;
  varying vec2 vUv;
  float solid(vec2 at) { return texture2D(mask, at).a; }
  float lump(vec2 at) {
    vec2 i = floor(at), f = fract(at); f = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(vec4(dot(i, vec2(12.9898, 78.233)), dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233)),
      dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233)), dot(i + 1.0, vec2(12.9898, 78.233)))) * 43758.5453);
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
  }
  void main() {
    float nearest = 1.0;
    for (int a = 0; a < 20; a++) {
      vec2 dir = vec2(cos(float(a) * 0.314159), sin(float(a) * 0.314159));
      for (int r = 1; r <= 8; r++) {
        float t = float(r) / 8.0;
        if (t >= nearest) break;
        if (solid(vUv + dir * width * t) > 0.5) { nearest = t; break; }
      }
    }
    if (solid(vUv) > 0.5) nearest = 0.0;
    float ripple = 0.62 + 0.38 * lump(vUv * 70.0);
    float bead = sqrt(max(0.0, 1.0 - nearest * nearest)) * step(nearest, 0.999);
    float shade = 0.0;
    for (int i = 0; i < 9; i++) {
      vec2 tap = vec2(float(i - (i / 3) * 3 - 1), float(i / 3 - 1)) * 0.008;
      shade += solid(vUv + vec2(-0.02, 0.026) + tap);
    }
    gl_FragColor = vec4(bead * ripple, bead, shade / 9.0, 1.0);
  }`

/**
 * The user's model, welded to the dock plate: its own geometry pressed to a shallow relief that stands proud of the surface, with a weld
 * bead around the foot. Captures are made by the native bridge renderer, never a second renderer.
 */
export class CrossvaultEtching {
  /** The raised logo; the scene adds it at the plate's surface. */
  readonly relief: T.Group
  readonly reliefMaterial: T.MeshStandardMaterial
  private height = 0
  private readonly weld: T.WebGLRenderTarget
  private readonly weldScene: T.Scene
  private readonly weldCamera: T.OrthographicCamera
  private readonly weldMaterial: T.ShaderMaterial
  private readonly weldQuad: T.PlaneGeometry
  private offsetX = 0
  private offsetY = 0
  private fit = 1
  readonly material: T.MeshStandardMaterial
  private readonly target: T.WebGLRenderTarget
  private readonly scene: T.Scene
  private readonly camera: T.OrthographicCamera
  private readonly depth: T.MeshDepthMaterial
  private readonly wrapper: T.Group
  private source: T.Object3D | null = null
  private center: T.Vector3
  private size: T.Vector3
  private dirty = true
  private settings = ''
  private visible = { value: 1 }
  private readonly clear: T.Color
  private disposed = false

  constructor(private readonly library: Cinema2ThreeLibrary, private readonly plateZ: number) {
    const { THREE } = library
    this.target = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
    this.target.texture.name = 'crossvault-front-etch-depth'
    this.target.texture.colorSpace = THREE.NoColorSpace
    this.scene = new THREE.Scene()
    this.wrapper = new THREE.Group(); this.scene.add(this.wrapper)
    this.camera = new THREE.OrthographicCamera(-PLATE / 2, PLATE / 2, PLATE / 2, -PLATE / 2, .1, 100)
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, side: THREE.DoubleSide })
    this.scene.overrideMaterial = this.depth
    this.center = new THREE.Vector3(); this.size = new THREE.Vector3(); this.clear = new THREE.Color()
    this.weld = new THREE.WebGLRenderTarget(WELD_SIZE, WELD_SIZE, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
    this.weld.texture.name = 'crossvault-weld-bead'
    this.weld.texture.colorSpace = THREE.NoColorSpace
    this.weldMaterial = new THREE.ShaderMaterial({
      uniforms: { mask: { value: this.target.texture }, width: { value: .058 / PLATE } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: WELD_FRAGMENT, depthTest: false, depthWrite: false,
    })
    this.weldQuad = new THREE.PlaneGeometry(2, 2)
    this.weldScene = new THREE.Scene(); this.weldScene.add(new THREE.Mesh(this.weldQuad, this.weldMaterial))
    this.weldCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.material = new THREE.MeshStandardMaterial({ color: 0x647687, metalness: .8, roughness: .36, bumpMap: this.weld.texture, bumpScale: 2.4 })
    this.material.onBeforeCompile = shader => {
      shader.uniforms.uCrossvaultWeldVisible = this.visible
      shader.fragmentShader = 'uniform float uCrossvaultWeldVisible;\n' + shader.fragmentShader
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec4 weld = vec4(0.0);
        #ifdef USE_BUMPMAP
          weld = texture2D(bumpMap, vBumpMapUv) * uCrossvaultWeldVisible;
          diffuseColor.rgb *= 1.0 - 0.6 * weld.b;
          // Bright weld metal at the foot, fading into a straw-to-blue heat tint where the arc ran.
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.62, 0.66), smoothstep(0.0, 0.35, weld.g));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.37) * (0.45 + 0.75 * weld.r), smoothstep(0.45, 0.8, weld.g));
        #endif`)
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.3, smoothstep(0.45, 0.8, weld.g));`)
    }
    this.material.customProgramCacheKey = () => 'crossvault-welded-relief-v1'
    this.reliefMaterial = new THREE.MeshStandardMaterial({ color: 0x3a4450, metalness: .9, roughness: .34, side: THREE.DoubleSide })
    this.reliefMaterial.name = 'welded-logo'
    this.relief = new THREE.Group(); this.relief.name = 'crossvault-welded-logo'
  }

  attach(root: T.Object3D) {
    this.wrapper.clear()
    this.source = root
    const clone = root.clone(true)
    clone.visible = true
    // Borrow geometry; overrideMaterial owns the capture shading. Never mutate cached assets.
    this.wrapper.add(clone)
    this.wrapper.position.set(0, 0, 0); this.wrapper.scale.setScalar(1)
    this.wrapper.updateMatrixWorld(true)
    const box = new this.library.THREE.Box3().setFromObject(clone)
    box.getCenter(this.center); box.getSize(this.size)
    if (box.isEmpty() || !Number.isFinite(this.size.lengthSq())) throw new Error('The model has no finite front bounds.')
    // A second clone borrows the same geometry and becomes the visible raised part in welded steel.
    const raised = root.clone(true)
    raised.visible = true
    raised.traverse(node => {
      const mesh = node as T.Mesh
      if (mesh.isMesh) { mesh.material = this.reliefMaterial; mesh.castShadow = true; mesh.receiveShadow = true }
      else if ((node as T.Line).isLine || (node as T.Points).isPoints) node.visible = false
    })
    this.relief.clear(); this.relief.add(raised)
    this.settings = ''; this.dirty = true
  }

  detach(root: T.Object3D) {
    if (root !== this.source) return
    this.source = null; this.wrapper.clear(); this.relief.clear(); this.settings = ''; this.dirty = true
  }

  apply(scale: number, x: number, y: number, height: number, visible: boolean) {
    if (this.source) this.source.visible = false
    this.visible.value = visible ? 1 : 0
    // The bead shrinks away with the part, so a nearly flush logo never wears a tall fillet.
    this.material.bumpScale = visible ? 2.4 * Math.min(1, height / .08) : 0
    this.relief.visible = visible && !!this.source
    const settings = `${scale}:${x}:${y}`
    if (settings !== this.settings) {
      this.settings = settings
      this.fit = Math.min(2.3 / Math.max(this.size.x, 1e-6), 2.3 / Math.max(this.size.y, 1e-6)) * scale
      this.offsetX = x * 2; this.offsetY = y * 2
      this.wrapper.scale.setScalar(this.fit)
      this.wrapper.position.set(-this.center.x * this.fit + this.offsetX, -this.center.y * this.fit + this.offsetY, -this.center.z * this.fit)
      const halfDepth = this.size.z * this.fit / 2
      this.camera.position.set(0, 0, halfDepth + 1)
      this.camera.lookAt(0, 0, 0)
      this.camera.far = 2 * halfDepth + 2
      this.camera.updateProjectionMatrix(); this.dirty = true
    }
    // Depth is scaled on its own so any model, shallow or deep, stands exactly `height` off the plate with its back on the surface.
    this.height = height
    const depth = this.size.z > 1e-6 ? height / this.size.z : this.fit
    this.relief.scale.set(this.fit, this.fit, depth)
    const back = (this.center.z - this.size.z / 2) * depth
    this.relief.position.x = -this.center.x * this.fit + this.offsetX
    this.relief.position.y = -this.center.y * this.fit + this.offsetY
    // A perfectly flat model has no sides to raise, so it is held at the height itself.
    this.relief.position.z = this.plateZ + (this.size.z > 1e-6 ? -back : height - this.center.z * depth)
  }

  prepare(renderer: T.WebGLRenderer) {
    if (!this.dirty || this.disposed) return
    const target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), autoClear = renderer.autoClear
    renderer.getClearColor(this.clear)
    try {
      renderer.autoClear = true
      renderer.setRenderTarget(this.target); renderer.setClearColor(0x000000, 0)
      renderer.clear(true, true, true); renderer.render(this.scene, this.camera)
      renderer.setRenderTarget(this.weld); renderer.render(this.weldScene, this.weldCamera)
      this.dirty = false
    } finally {
      renderer.setRenderTarget(target); renderer.setClearColor(this.clear, alpha); renderer.autoClear = autoClear
    }
  }

  inspect() { return { stationary: true, front: '+Z', sourceAttached: !!this.source, dirty: this.dirty, width: this.size.x, height: this.size.y, depth: this.size.z, raised: this.relief.visible ? this.height : 0 } }
  estimateGpuBytes() { return 1024 * 1024 * 8 + WELD_SIZE * WELD_SIZE * 4 }
  dispose() {
    if (this.disposed) return
    this.disposed = true; this.wrapper.clear(); this.relief.clear(); this.source = null
    this.target.dispose(); this.depth.dispose(); this.material.dispose()
    this.weld.dispose(); this.weldMaterial.dispose(); this.weldQuad.dispose(); this.reliefMaterial.dispose()
  }
}
