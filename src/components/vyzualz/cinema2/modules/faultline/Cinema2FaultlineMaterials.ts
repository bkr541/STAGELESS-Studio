import type * as T from 'three'
/** Rest-space grain remains continuous when neighboring glyph fragments close. */
export function applyFaultlineStone(material: T.MeshStandardMaterial, fragment = false) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = `attribute vec3 faultRest; varying vec3 vFaultRest; varying vec3 vFaultNormal;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFaultRest=faultRest; vFaultNormal=normal;`)
    shader.fragmentShader = `varying vec3 vFaultRest; varying vec3 vFaultNormal;
      float faultGrain(vec3 p) { return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      float faultNoise(vec3 p) { vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(faultGrain(i),faultGrain(i+vec3(1,0,0)),f.x),mix(faultGrain(i+vec3(0,1,0)),faultGrain(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(faultGrain(i+vec3(0,0,1)),faultGrain(i+vec3(1,0,1)),f.x),mix(faultGrain(i+vec3(0,1,1)),faultGrain(i+vec3(1,1,1)),f.x),f.y),f.z); }
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grain=faultNoise(vFaultRest*165.0), mineral=faultNoise(vFaultRest*9.7);
        float broad=faultNoise(vFaultRest*1.35+vec3(7.1,2.8,1.9));
        float strata=faultNoise(vFaultRest*vec3(3.1,22.0,4.7));
        float surfaceRelief=mineral*0.0025+grain*0.0005+strata*0.001;
        float side=${fragment ? 'mix(0.68,1.0,smoothstep(0.65,0.98,abs(vFaultNormal.z)))' : '1.0'};
        diffuseColor.rgb*=side*(0.58+mineral*0.33+broad*0.39+strata*0.11+(grain-0.5)*0.15);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(grain-0.5)*0.13+(mineral-0.5)*0.12,0.65,0.9);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);
        vec3 r1=cross(q1,normal),r2=cross(normal,q0);
        float det=dot(q0,r1);
        normal=normalize(abs(det)*normal-sign(det)*(dFdx(surfaceRelief)*r1+dFdy(surfaceRelief)*r2));`)
  }
  material.customProgramCacheKey = () => `faultline-mineral-v3-${fragment}`
}
export interface FaultlineEnergyUniforms {
  time: { value: number }; emission: { value: number }; pressure: { value: number }
  routeContrast?: {value:number}
  primary: { value: T.Color }; accent: { value: T.Color }
}
/** Narrow stress filaments; geometry collapses across separated neighbors. */
export function applyFaultlineEnergy(material: T.MeshBasicMaterial, uniforms: FaultlineEnergyUniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { faultTime: uniforms.time, faultEmission: uniforms.emission,
      faultPressure: uniforms.pressure, faultRouteContrast:uniforms.routeContrast??{value:.25}, faultPrimary: uniforms.primary, faultAccent: uniforms.accent })
    shader.vertexShader = `varying vec2 vFaultlineFlow;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFaultlineFlow=uv;')
    shader.fragmentShader = `varying vec2 vFaultlineFlow;
      uniform float faultTime,faultEmission,faultPressure,faultRouteContrast; uniform vec3 faultPrimary,faultAccent;
      ${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      float route=vFaultlineFlow.x;
      float traveling=pow(0.5+0.5*sin(route*18.0-faultTime*3.0),12.0);
      float filament=pow(max(0.0,1.0-abs(vFaultlineFlow.y*2.0-1.0)),1.5);
      float stress=mix(1.0,0.22+0.78*smoothstep(-0.65,0.8,sin(route*3.7)+0.25*sin(route*11.0)),faultRouteContrast);
      diffuseColor.rgb=stress*(faultPrimary*(0.9+filament*1.8)+faultAccent*traveling*(0.8+faultPressure*1.2))*faultEmission*2.4;
      `)
  }
  material.customProgramCacheKey = () => 'faultline-recessed-stress-v3'
}
