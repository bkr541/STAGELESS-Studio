import type * as T from 'three'
/** The supplied rock's actual PBR maps replace the previous synthetic grain.
 * Keep its albedo/normal/ORM sampling intact. Recolor its baked emissive mineral
 * regions through the existing palette and advect light along the authored map. */
export function applyFaultlineStone(material: T.MeshStandardMaterial, uniforms: FaultlineEnergyUniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { faultTime: uniforms.time, faultPrimary: uniforms.primary, faultAccent: uniforms.accent, faultStoneEmission: { get value() { return material.emissiveIntensity } } })
    shader.fragmentShader = `uniform float faultTime,faultStoneEmission; uniform vec3 faultPrimary,faultAccent;
${shader.fragmentShader}`
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          vec3 mineral=texture2D(emissiveMap,vEmissiveMapUv).rgb;
          float flow=0.85+0.3*sin(vEmissiveMapUv.x*47.0+vEmissiveMapUv.y*23.0-faultTime*3.4);
          totalEmissiveRadiance=faultStoneEmission*(faultPrimary*mineral.b*flow+faultAccent*mineral.r*0.65);
        #endif
      `)
  }
  material.customProgramCacheKey = () => 'faultline-artifact-stone-v1'
}
export interface FaultlineEnergyUniforms {
  time: { value: number }; emission: { value: number }; pressure: { value: number }
  primary: { value: T.Color }; accent: { value: T.Color }
}
/** HDR energy belongs to the physical connective seam ribbons and exposed walls.
 * Motion is an advected field along the ribbon, with bright moving filaments. */
export function applyFaultlineEnergy(material: T.MeshBasicMaterial, uniforms: FaultlineEnergyUniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { faultTime: uniforms.time, faultEmission: uniforms.emission,
      faultPressure: uniforms.pressure, faultPrimary: uniforms.primary, faultAccent: uniforms.accent })
    shader.vertexShader = `varying vec2 vFaultlineFlow;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFaultlineFlow=uv;')
    shader.fragmentShader = `varying vec2 vFaultlineFlow;
      uniform float faultTime,faultEmission,faultPressure; uniform vec3 faultPrimary,faultAccent;
      ${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      float route=vFaultlineFlow.x;
      float traveling=pow(0.5+0.5*sin(route*37.0-faultTime*7.0+sin(route*13.0-faultTime*2.1)),8.0);
      float filament=pow(1.0-abs(vFaultlineFlow.y*2.0-1.0),2.0);
      float plasma=0.78+0.32*sin(route*17.0+faultTime*3.2);
      diffuseColor.rgb=(faultPrimary*(1.5+plasma+filament*0.8)+faultAccent*traveling*(0.35+faultPressure*0.4))*faultEmission;
      `)
  }
  material.customProgramCacheKey = () => 'faultline-connected-plasma-v1'
}
