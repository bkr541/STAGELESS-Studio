import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/** A cone of lit haze with its point at the mesh's origin, running down its -Y axis. Set `strength` and `color` each frame. */
export function createAfterstreetBeam(library: Cinema2ThreeLibrary, radius: number, length: number) {
  const T = library.THREE
  const geometry = new T.ConeGeometry(radius, length, 36, 1, true).translate(0, -length / 2, 0)
  const uniforms = { color: { value: new T.Color() }, strength: { value: 0 }, span: { value: length } }
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `
      uniform float span;
      varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
      void main() {
        vAlong = -position.y / span;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vView = -view.xyz; vNormalView = normalMatrix * normal;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float strength;
      varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
      void main() {
        float facing = abs(dot(normalize(vNormalView), normalize(vView)));
        float alpha = strength * pow(1.0 - clamp(vAlong, 0.0, 1.0), 1.4) * pow(facing, 2.0);
        gl_FragColor = vec4(color, alpha);
      }`,
  })
  const mesh: Three.Mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false; mesh.renderOrder = 5
  return { mesh, geometry, material, color: uniforms.color.value, set strength(value: number) { uniforms.strength.value = value; mesh.visible = value > 0.001 } }
}
export type AfterstreetBeam = ReturnType<typeof createAfterstreetBeam>
