import type * as Three from 'three'

/** Lights each facet of a see-through solid by how edge-on it is, so its cut shape still reads around the orb inside. */
export function arcAngelCrystalRim<M extends Three.MeshStandardMaterial>(material: M) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float edge=1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0);
      totalEmissiveRadiance+=vec3(0.75,0.85,1.0)*(0.02+0.55*edge*edge);`)
  }
  material.customProgramCacheKey = () => 'arc-angel-crystal-rim'
  return material
}
