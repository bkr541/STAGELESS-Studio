import type * as Three from 'three'

export const ACCELERATOR_LIGHT_LIMIT = 24
const RADIUS_SQ = 110
const BASE_LIGHT = '0.45'

/**
 * Selective illumination: every note object lights only the machinery around it. Each light is a segment along the chamber (the note's
 * own length) and is shared by its mirrored twin, so the architecture stays dark until a note passes.
 */
export function createAcceleratorLighting(library: typeof Three) {
  const vectors = () => Array.from({ length: ACCELERATOR_LIGHT_LIMIT }, () => new library.Vector3())
  const uniforms = {
    uAccCount: { value: 0 },
    uAccSegment: { value: Array.from({ length: ACCELERATOR_LIGHT_LIMIT }, () => new library.Vector4()) },
    uAccLeft: { value: vectors() },
    uAccRight: { value: vectors() },
  }
  const apply = (material: Three.MeshStandardMaterial) => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAccPosition;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec4 accPosition = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            accPosition = instanceMatrix * accPosition;
          #endif
          vAccPosition = (modelMatrix * accPosition).xyz;`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vAccPosition;
          uniform int uAccCount;
          uniform vec4 uAccSegment[${ACCELERATOR_LIGHT_LIMIT}];
          uniform vec3 uAccLeft[${ACCELERATOR_LIGHT_LIMIT}];
          uniform vec3 uAccRight[${ACCELERATOR_LIGHT_LIMIT}];
          vec3 accLight(vec3 colour, vec3 toLight, vec3 surface) {
            float distanceSq = dot(toLight, toLight);
            float window = clamp(1.0 - distanceSq * distanceSq / ${(RADIUS_SQ * RADIUS_SQ).toFixed(1)}, 0.0, 1.0);
            float facing = 0.18 + 0.82 * max(dot(surface, toLight * inversesqrt(distanceSq + 0.001)), 0.0);
            return colour * window * window * facing / (1.0 + distanceSq * 0.65);
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {
            vec3 accSurface = inverseTransformDirection(normal, viewMatrix);
            vec3 accSum = vec3(0.0);
            for (int i = 0; i < ${ACCELERATOR_LIGHT_LIMIT}; i++) {
              if (i >= uAccCount) break;
              vec4 segment = uAccSegment[i];
              float along = clamp(vAccPosition.z, segment.z, segment.w) - vAccPosition.z;
              float up = segment.y - vAccPosition.y;
              accSum += accLight(uAccLeft[i], vec3(segment.x - vAccPosition.x, up, along), accSurface);
              accSum += accLight(uAccRight[i], vec3(-segment.x - vAccPosition.x, up, along), accSurface);
            }
            totalEmissiveRadiance += accSum * (diffuseColor.rgb * 1.9 + 0.012);
          }`)
        // General lighting is held down so the chamber reads by note light; emissive fixtures and the note light are unaffected.
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          reflectedLight.directDiffuse *= ${BASE_LIGHT};
          reflectedLight.indirectDiffuse *= ${BASE_LIGHT};
          reflectedLight.directSpecular *= ${BASE_LIGHT};
          reflectedLight.indirectSpecular *= ${BASE_LIGHT};`)
    }
    material.customProgramCacheKey = () => 'accelerator-selective'
  }
  return { uniforms, apply }
}
