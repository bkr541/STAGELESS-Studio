import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { AFTERSTREET_TILE, type AfterstreetTextures } from './AfterstreetMaterials'

/** Road width, and the stretch of z it covers: from behind the end wall to behind the farthest camera. */
const WIDTH = 11.7, FAR_Z = -12, NEAR_Z = 28

/**
 * The wet road: asphalt baked from the BlendKit "Asphalt Complete" material (colour with its worn centre line and cracks, grain
 * normals, and a roughness map that is black where water stands), reflecting a mirrored render of the scene. The reflection is a
 * real second view rather than a screen-space estimate, so it has no missing or blocky patches.
 */
export class AfterstreetRoad {
  readonly mesh: Three.Mesh<Three.PlaneGeometry, Three.MeshStandardMaterial>
  private readonly reflection: Three.WebGLRenderTarget
  private readonly mirror: Three.PerspectiveCamera
  private readonly maps: Three.Texture[]
  private readonly uniforms
  private drawing = false
  /** Reflection size relative to the frame. */
  private scale = 0.75

  constructor(library: Cinema2ThreeLibrary, asphalt: AfterstreetTextures['asphalt']) {
    const T = library.THREE
    // The baked square spans the road once across and repeats along it, mirrored so no seam shows.
    const [map, normalMap, roughnessMap] = this.maps = [asphalt.color, asphalt.normal, asphalt.roughness].map(source => {
      const texture = source.clone()
      texture.wrapS = T.MirroredRepeatWrapping; texture.wrapT = T.ClampToEdgeWrapping; texture.repeat.set(1, 1)
      return texture
    })
    this.reflection = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })
    this.mirror = new T.PerspectiveCamera()
    this.uniforms = {
      asReflection: { value: this.reflection.texture }, asMirror: { value: new T.Matrix4() }, asWet: { value: 0.65 },
    }

    const geometry = new T.PlaneGeometry(WIDTH, NEAR_Z - FAR_Z).rotateX(-Math.PI / 2).translate(0, 0, (NEAR_Z + FAR_Z) / 2)
    const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv')
    // The baked road runs along u.
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getZ(i) / AFTERSTREET_TILE.asphalt, position.getX(i) / AFTERSTREET_TILE.asphalt + 0.5)
    const material = new T.MeshStandardMaterial({ map, normalMap, roughnessMap, color: 0xd6d9e2, roughness: 1, metalness: 0 })
    material.name = 'wet asphalt'; material.normalScale.set(1.2, 1.2)
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 asMirror;\nvarying vec4 vAsMirror;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvAsMirror = asMirror * modelMatrix * vec4(transformed, 1.0);')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D asReflection;
          uniform float asWet;
          varying vec4 vAsMirror;
          // Water and damp stone smear a light into a streak toward the viewer.
          vec3 asReflected(vec2 uv, float spread, float lod) {
            vec3 sum = vec3(0.0); float total = 0.0;
            for (int i = -6; i <= 6; i++) {
              float t = float(i) / 6.0, weight = exp(-2.2 * t * t);
              vec2 at = uv + vec2((mod(float(i), 2.0) - 0.5) * spread * 0.16, t * spread);
              sum += textureLod(asReflection, clamp(at, vec2(0.001), vec2(0.999)), lod).rgb * weight;
              total += weight;
            }
            return sum / total;
          }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          // The roughness map is black where the water stands.
          float asPuddle = (1.0 - smoothstep(0.12, 0.85, texture2D(roughnessMap, vRoughnessMapUv).g)) * smoothstep(0.0, 0.4, asWet);
          diffuseColor.rgb *= mix(1.0, 0.62, asWet) * mix(1.0, 0.4, asPuddle);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.88, 0.5, asWet), 0.06, asPuddle);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal = normalize(mix(normal, nonPerturbedNormal, asPuddle * 0.96));`)
        .replace('#include <opaque_fragment>', `
          float asFacing = clamp(dot(nonPerturbedNormal, normalize(vViewPosition)), 0.0, 1.0);
          float asFresnel = 0.03 + 0.97 * pow(1.0 - asFacing, 4.0);
          float asAmount = asWet * mix(clamp(asFresnel * 1.1 + 0.06, 0.0, 1.0) * 0.7, clamp(asFresnel * 1.6 + 0.4, 0.0, 1.0), asPuddle);
          vec2 asAt = vAsMirror.xy / max(vAsMirror.w, 0.0001) + (normal - nonPerturbedNormal).xy * mix(0.06, 0.02, asPuddle);
          vec3 asSeen = asReflected(asAt, mix(0.045, 0.004, asPuddle), mix(2.4, 0.0, asPuddle));
          outgoingLight = outgoingLight * (1.0 - asAmount * 0.5) + asSeen * asAmount;
          #include <opaque_fragment>`)
    }
    material.customProgramCacheKey = () => 'afterstreet-road'
    this.mesh = new T.Mesh(geometry, material)
    this.mesh.name = 'afterstreet-road'; this.mesh.receiveShadow = true
    this.mesh.onBeforeRender = (renderer, scene, camera) => this.reflect(renderer, scene, camera as Three.PerspectiveCamera, T)
  }

  /** Renders the scene mirrored in the road plane (y = 0), as Three's Reflector does. */
  private reflect(renderer: Three.WebGLRenderer, scene: Three.Scene, camera: Three.PerspectiveCamera, T: Cinema2ThreeLibrary['THREE']) {
    if (this.drawing || this.uniforms.asWet.value <= 0.001) return
    const eye = new T.Vector3().setFromMatrixPosition(camera.matrixWorld)
    if (eye.y <= 0) return

    const current = renderer.getRenderTarget()
    // The engine draws into a borrowed framebuffer whose target object keeps a placeholder size, so read the viewport in use.
    const frame = renderer.getCurrentViewport(new T.Vector4())
    const width = Math.max(4, Math.round(frame.z * this.scale)), height = Math.max(4, Math.round(frame.w * this.scale))
    if (this.reflection.width !== width || this.reflection.height !== height) this.reflection.setSize(width, height)

    const turn = new T.Matrix4().extractRotation(camera.matrixWorld)
    const at = new T.Vector3(0, 0, -1).applyMatrix4(turn).add(eye)
    const mirror = this.mirror
    mirror.position.set(eye.x, -eye.y, eye.z)
    mirror.up.set(0, 1, 0).applyMatrix4(turn); mirror.up.y = -mirror.up.y
    mirror.lookAt(at.x, -at.y, at.z)
    mirror.far = camera.far
    mirror.updateMatrixWorld()
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    this.uniforms.asMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse)

    // Clip at the road itself, so nothing under it shows in the reflection (oblique near plane).
    const plane = new T.Plane(new T.Vector3(0, 1, 0), 0).applyMatrix4(mirror.matrixWorldInverse)
    const clip = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const p = mirror.projectionMatrix.elements
    const corner = new T.Vector4((Math.sign(clip.x) + p[8]!) / p[0]!, (Math.sign(clip.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!)
    clip.multiplyScalar(2 / clip.dot(corner))
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1 - 0.003; p[14] = clip.w

    const shadows = renderer.shadowMap.autoUpdate
    this.drawing = true; this.mesh.visible = false; renderer.shadowMap.autoUpdate = false
    try {
      renderer.setRenderTarget(this.reflection)
      renderer.state.buffers.depth.setMask(true)
      if (renderer.autoClear === false) renderer.clear()
      renderer.render(scene, mirror)
    } finally {
      renderer.setRenderTarget(current)
      this.drawing = false; this.mesh.visible = true; renderer.shadowMap.autoUpdate = shadows
    }
  }

  apply(wet: number, quality: string) {
    this.uniforms.asWet.value = Math.max(0, Math.min(1, wet))
    this.scale = quality === 'low' ? 0.4 : quality === 'medium' ? 0.55 : 0.75
  }

  /** Half-float colour with its mip chain, plus depth. */
  get reflectionBytes() { return Math.round(this.reflection.width * this.reflection.height * (8 * 4 / 3 + 4)) }

  dispose() {
    this.mesh.removeFromParent()
    this.reflection.dispose()
    this.maps.forEach(texture => texture.dispose())
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
