import type * as T from 'three'
/** Rest-space grain remains continuous when neighboring glyph fragments close. */
export function applyFaultlineStone(material: T.MeshStandardMaterial, fragment = false) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = `${fragment ? 'attribute vec3 faultRest;' : ''} varying vec3 vFaultRest; varying vec3 vFaultNormal;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFaultRest=${fragment ? 'faultRest' : 'position'}; vFaultNormal=normal;`)
    shader.fragmentShader = `varying vec3 vFaultRest; varying vec3 vFaultNormal;
      float faultGrain(vec3 p) { return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      float faultNoise(vec3 p) { vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(faultGrain(i),faultGrain(i+vec3(1,0,0)),f.x),mix(faultGrain(i+vec3(0,1,0)),faultGrain(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(faultGrain(i+vec3(0,0,1)),faultGrain(i+vec3(1,0,1)),f.x),mix(faultGrain(i+vec3(0,1,1)),faultGrain(i+vec3(1,1,1)),f.x),f.y),f.z); }
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grain=faultNoise(vFaultRest*190.0), mineral=faultNoise(vFaultRest*5.7);
        float side=${fragment ? 'mix(0.68,1.0,smoothstep(0.65,0.98,abs(vFaultNormal.z)))' : '1.0'};
        diffuseColor.rgb*=side*(0.88+mineral*0.16+(grain-0.5)*0.12);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(grain-0.5)*0.09+(mineral-0.5)*0.04,0.65,0.9);`)
  }
  material.customProgramCacheKey = () => `faultline-graphite-v2-${fragment}`
}
export interface FaultlineEnergyUniforms {
  time: { value: number }; emission: { value: number }; pressure: { value: number }
  primary: { value: T.Color }; accent: { value: T.Color }
}
/** Narrow stress filaments; geometry collapses across separated neighbors. */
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
      float traveling=pow(0.5+0.5*sin(route*18.0-faultTime*3.0),12.0);
      float filament=pow(max(0.0,1.0-abs(vFaultlineFlow.y*2.0-1.0)),1.5);
      diffuseColor.rgb=(faultPrimary*(0.55+filament*1.3)+faultAccent*traveling*(0.3+faultPressure*0.6))*faultEmission;
      `)
  }
  material.customProgramCacheKey = () => 'faultline-stress-filament-v2'
}
