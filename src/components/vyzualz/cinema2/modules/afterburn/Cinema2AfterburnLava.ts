import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { AFTERBURN_FLOOR_Y } from './Cinema2AfterburnTypography'

export const AFTERBURN_LAVA_ASSET_ID = 'cinema2-afterburn-lava'
/** World width of the slab. The model is one unit wide with the top of its crust at its origin. */
const WIDTH = 14
/** Just under the letters and their contact shadows. */
const TOP = AFTERBURN_FLOOR_Y - .006

export interface AfterburnLavaUniforms {
  temperatures: { value: T.Vector3 }
  energy: { value: number }
  phase: { value: number }
  primary: { value: T.Color }
  secondary: { value: T.Color }
  accent: { value: T.Color }
}

const NOISE = `
  float afHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float afNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(afHash(i), afHash(i + vec2(1., 0.)), f.x), mix(afHash(i + vec2(0., 1.)), afHash(i + 1.), f.x), f.y);
  }
  float afFbm(vec2 p) { return afNoise(p) * .55 + afNoise(p * 2.13 + 7.3) * .3 + afNoise(p * 4.31 + 19.1) * .15; }`

/**
 * The floor: the supplied lava slab, a molten layer under a broken crust. The molten layer churns in the authored palette at the
 * temperatures of the scene's thermal field; the crust's broken sides are grained rock lit from the cracks, and the flat top of each
 * plate is finished like the chamber's back wall (`wall`). The geometry belongs to the asset cache; only the two materials are owned here.
 */
export function createAfterburnLava(library: Cinema2ThreeLibrary, model: T.Object3D, uniforms: AfterburnLavaUniforms, wall: T.MeshStandardMaterial) {
  const { THREE } = library
  const root = new THREE.Group(); root.name = 'afterburn-lava'
  root.add(model); root.position.set(0, TOP, 1); root.scale.setScalar(WIDTH)

  const patch = (material: T.MeshStandardMaterial, key: string, fragment: (source: string) => string) => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        afTemperatures: uniforms.temperatures, afEnergy: uniforms.energy, afPhase: uniforms.phase,
        afPrimary: uniforms.primary, afSecondary: uniforms.secondary, afAccent: uniforms.accent,
        // The wall's own colour object, so the plate tops follow the palette with it.
        afWall: { value: wall.color },
      })
      shader.vertexShader = 'varying vec3 vAfWorld, vAfFacing;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vAfWorld = (modelMatrix * vec4(transformed, 1.)).xyz; vAfFacing = normalize(mat3(modelMatrix) * objectNormal);`)
      shader.fragmentShader = `varying vec3 vAfWorld, vAfFacing; uniform vec3 afTemperatures, afPrimary, afSecondary, afAccent; uniform float afEnergy, afPhase; uniform vec3 afWall;
        ${NOISE}
        float afTemperature() {
          float x = clamp(vAfWorld.x / ${WIDTH.toFixed(1)} + .5, 0., 1.);
          return x < .5 ? mix(afTemperatures.x, afTemperatures.y, x * 2.) : mix(afTemperatures.y, afTemperatures.z, x * 2. - 1.);
        }\n` + fragment(shader.fragmentShader)
    }
    material.customProgramCacheKey = () => key
  }

  const molten = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0, roughness: 1 })
  patch(molten, 'afterburn-lava-molten', source => source.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    // Two currents crossing: slow bright pools and darker skin between them.
    vec2 afAt = vAfWorld.xz;
    float afFlow = afFbm(afAt * 1.7 + vec2(afPhase * .35, -afPhase * .2) + afFbm(afAt * .9 - afPhase * .12) * 1.6);
    float afHot = smoothstep(.32, .74, afFlow), afHeat = afTemperature();
    vec3 afMelt = mix(afSecondary * .55, afPrimary, afHot);
    afMelt = mix(afMelt, afAccent, smoothstep(.62, .84, afFlow) * (.35 + .65 * afHeat));
    totalEmissiveRadiance += afMelt * (.45 + afHeat * 2.1) * (.35 + 1.15 * afHot) * afEnergy * 2.;`))

  const crust = new THREE.MeshStandardMaterial({ metalness: .18, roughness: .84 })
  patch(crust, 'afterburn-lava-crust', source => source
    .replace('#include <color_fragment>', `#include <color_fragment>
      float afGrain = afFbm(vAfWorld.xz * 11.), afPatch = afFbm(vAfWorld.xz * 2.3 + 5.);
      diffuseColor.rgb *= (.45 + .85 * afGrain) * (.6 + .8 * afPatch);
      // The flat top of each plate is the back wall's smooth dark steel.
      float afTop = smoothstep(.8, .95, vAfFacing.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, afWall, afTop);`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, ${wall.roughness.toFixed(3)}, afTop);`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = mix(metalnessFactor, ${wall.metalness.toFixed(3)}, afTop);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // Pitted rock: the grain's own slope across the screen tilts the normal.
      float afHeight = (afGrain + afFbm(vAfWorld.xz * 27.) * .5) * .022;
      vec3 afSmooth = normal;
      vec3 afDx = dFdx(-vViewPosition), afDy = dFdy(-vViewPosition), afR1 = cross(afDy, normal), afR2 = cross(normal, afDx);
      float afDet = dot(afDx, afR1);
      normal = normalize(abs(afDet) * normal - sign(afDet) * (dFdx(afHeight) * afR1 + dFdy(afHeight) * afR2));
      normal = normalize(mix(normal, afSmooth, afTop));`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float afGlowHeat = .25 + afTemperature();
      // The plates' broken edges face the melt, and fine fissures run hot down them.
      float afEdge = (1. - smoothstep(.45, .92, vAfFacing.y)) * (.45 + .55 * smoothstep(${TOP.toFixed(4)}, ${(TOP - .09).toFixed(4)}, vAfWorld.y));
      float afFissure = (1. - smoothstep(.004, .022, abs(afFbm(vAfWorld.xz * 3.1 + 11.) - .5))) * smoothstep(.45, .7, afPatch) * (1. - afTop);
      totalEmissiveRadiance += mix(afSecondary, afPrimary, afTemperature()) * (afEdge * 1.1 + afFissure * .45) * afGlowHeat * afEnergy;`))

  const copies: T.Mesh[] = []
  root.traverse(node => { const mesh = node as T.Mesh; if (mesh.isMesh) copies.push(mesh) })
  for (const mesh of copies) {
    mesh.material = (mesh.material as T.Material).name === 'lava' ? molten : crust
    mesh.receiveShadow = true
  }
  return { root, crust, geometries: new Set(copies.map(mesh => mesh.geometry)), materials: [molten, crust] }
}
