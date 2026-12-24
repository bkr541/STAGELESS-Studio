/** The block surface: black polished alloy, a fine LED trim on the bevel, soft coloured light pools, and a bright lit face for the hero. */
import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

const VERTEX = /* glsl */`
  #ifdef RELIEF
    uniform vec4 uLight;
  #else
    attribute vec4 aLight;
    attribute vec2 aSeed;
  #endif
  varying vec3 vObject, vObjectNormal, vWorld, vNormal;
  varying vec4 vLight;
  varying vec2 vSeed;
  void main() {
    vec4 local = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      n = mat3(instanceMatrix) * n;
    #endif
    vec4 world = modelMatrix * local;
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * n);
    vObject = position;
    vObjectNormal = normal;
    #ifdef RELIEF
      vLight = uLight;
      vSeed = vec2(0.0, 1.0);
    #else
      vLight = aLight;
      vSeed = aSeed;
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

const FRAGMENT = /* glsl */`
  uniform vec3 uBackground, uBody, uPrimary, uSecondary, uAccent, uPool;
  uniform float uIntensity, uIllumination, uEdge, uCircuit, uPoolStrength, uBeat;
  uniform vec3 uPoolPosition[4];
  varying vec3 vObject, vObjectNormal, vWorld, vNormal;
  varying vec4 vLight;
  varying vec2 vSeed;
  /** The hero's face under one soft light above and to the left, across the whole word rather than letter by letter. */
  vec3 heroLight(vec3 at, vec3 hotColour) {
    float falloff = exp(-dot(at.xy - vec2(-2.0, 2.2), at.xy - vec2(-2.0, 2.2)) / 42.0);
    vec3 tint = mix(mix(hotColour, uPrimary, clamp(at.y * 0.22 + 0.75, 0.0, 1.0)), vec3(0.82, 0.88, 0.92), falloff * 0.85);
    return tint * (0.34 + 0.72 * falloff);
  }
  void main() {
    vec3 N = normalize(vNormal), V = normalize(cameraPosition - vWorld);
    vec3 R = reflect(-V, N);
    vec3 hotColour = mix(uSecondary, uAccent, vLight.w);
    float diffuse = max(dot(N, normalize(vec3(-0.4, 0.65, 0.65))), 0.0);
    // Soft pools of coloured light: each reaches only the blocks near it, so most of the wall stays dark.
    vec3 pool = vec3(0.0), glint = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec3 L = uPoolPosition[i] - vWorld;
      float d2 = dot(L, L);
      L *= inversesqrt(d2);
      vec3 tint = i == 0 ? uPrimary : (i == 1 ? uSecondary : uPool);
      float reach = exp(-d2 / 17.0) * uPoolStrength;
      pool += tint * max(dot(N, L), 0.0) * reach;
      glint += tint * pow(max(dot(R, L), 0.0), 16.0) * reach;
    }
    // A studio softbox high to one side gives polished faces their sheen.
    float box = smoothstep(0.55, 1.0, dot(R, normalize(vec3(-0.35, 0.45, 0.82))));
    float lit = vLight.x * uIllumination;
    #ifdef RELIEF
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 colour = heroLight(vWorld, hotColour) * (0.25 + 0.75 * diffuse) * (0.35 + 0.8 * lit);
      colour += pool * 0.3 + glint + uPrimary * fresnel * (0.3 + vLight.y) * uEdge;
    #else
      float front = step(0.96, vObjectNormal.z);
      float rim = (1.0 - front) * step(0.2, vObjectNormal.z);
      float side = (1.0 - front) * (1.0 - rim);
      float hero = vSeed.y;
      // Wall faces are near-black gloss: light lands only where a pool, the spill from the hero or the choreography puts it.
      vec3 gradient = mix(hotColour, uPrimary, clamp(vObject.y * 1.1, 0.0, 1.0));
      float spill = exp(-dot(vWorld.xy, vWorld.xy) / 26.0) * (0.35 + 0.65 * fract(vSeed.x * 17.0));
      vec3 wallFace = uBody * (0.08 + box * 0.9) + mix(uPrimary, vec3(0.45), 0.6) * spill * 0.11 + pool * 0.55 + glint * 0.6 + gradient * lit * lit * 0.42;
      float sweep = exp(-pow((vWorld.x + vWorld.y * 0.6 - fract(uBeat * 0.125) * 30.0 + 15.0) * 0.8, 2.0));
      vec3 heroFace = heroLight(vWorld, hotColour) * (0.35 + 0.72 * lit) + uPrimary * sweep * 0.16;
      // Bevel: a thin chamfer that catches the light on the edges turned toward it.
      float catching = 0.18 + 0.95 * diffuse;
      vec3 wallRim = mix(hotColour, uPrimary, 0.3 + lit * 0.5) * vLight.y * 0.7 * uEdge * catching + pool * 0.4 + uBody * 0.6;
      vec3 heroRim = mix(uPrimary, vec3(1.0), 0.55) * catching * 1.05 * uEdge;
      // Sides: long, smooth and mostly in shadow, with one hair line of light behind the face.
      float depth = max(0.0, -vObject.z);
      float travel = fract(uBeat * 0.25 + vSeed.x) * 6.0;
      float packet = exp(-pow((depth - travel) * 1.7, 2.0));
      float seam = 1.0 - smoothstep(0.01, 0.028, abs(depth - 0.2));
      vec3 sides = uBody * (0.05 + 0.3 * diffuse) + pool * 0.75 + glint * 0.8;
      sides += mix(uPrimary, hotColour, 0.65) * vLight.z * uCircuit * (seam * 0.8 + packet * 0.3);
      // The hero lights the walls of its own block.
      sides += hero * uPrimary * exp(-depth * 1.4) * 0.22;
      sides *= exp(-depth * 0.14);
      vec3 colour = front * mix(wallFace, heroFace, hero) + rim * mix(wallRim, heroRim, hero) + side * sides;
    #endif
    colour = mix(colour, uBackground, clamp(-vWorld.z / 20.0, 0.0, 1.0) * 0.9);
    gl_FragColor = vec4(colour * uIntensity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export interface TypepopUniforms {
  [name: string]: T.IUniform
}

export function createTypepopUniforms(THREE: Cinema2ThreeLibrary['THREE']): TypepopUniforms {
  const colour = () => ({ value: new THREE.Color() })
  return {
    uBackground: colour(), uBody: colour(), uPrimary: colour(), uSecondary: colour(), uAccent: colour(), uPool: colour(),
    uIntensity: { value: 1 }, uIllumination: { value: 1 }, uEdge: { value: 1 }, uCircuit: { value: 1 }, uPoolStrength: { value: .4 }, uBeat: { value: 0 },
    uPoolPosition: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  }
}

/** `relief` is the variant for a user model's own geometry; both share the scene's uniforms. */
export function createTypepopMaterial(THREE: Cinema2ThreeLibrary['THREE'], uniforms: TypepopUniforms, relief = false) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: relief ? THREE.DoubleSide : THREE.FrontSide,
    defines: relief ? { RELIEF: '' } : {},
    uniforms: relief ? { ...uniforms, uLight: { value: new THREE.Vector4(.8, .6, 0, 0) } } : uniforms,
  })
}
