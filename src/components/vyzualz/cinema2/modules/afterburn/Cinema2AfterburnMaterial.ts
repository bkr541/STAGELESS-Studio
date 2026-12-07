import type * as T from 'three'
export interface AfterburnUniforms {
  abWeights: { value: number[] }; abPhase: { value: number }; abHeat: { value: number }; abWidth: { value: number }
  abMotion: { value: number }; abConduction: { value: number }; abEmission: { value: number }; abOxide: { value: number }
  abKick: { value: number }; abSnare: { value: number }; abDrop: { value: number }; abPrimary: { value: T.Color }; abSecondary: { value: T.Color }; abAccent: { value: T.Color }
  abRank: { value: number }; abSize: { value: T.Vector2 }
}
export function applyAfterburnMaterial(material: T.MeshStandardMaterial, uniforms: AfterburnUniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = `varying vec3 vAbPoint; varying vec3 vAbNormal;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAbPoint = position; vAbNormal = normal;')
    shader.fragmentShader = `
      varying vec3 vAbPoint; varying vec3 vAbNormal;
      uniform float abWeights[10]; uniform float abPhase, abHeat, abWidth, abMotion, abConduction, abEmission, abOxide;
      uniform float abKick, abSnare, abDrop, abRank; uniform vec2 abSize;
      uniform vec3 abPrimary, abSecondary, abAccent;
      float abFront(float p, float t, float w) { return exp(-pow((p-t)/max(.025,w),2.)); }
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grain = .5 + .25*sin(vAbPoint.y*780. + sin(vAbPoint.x*13.)*.7) + .12*sin(vAbPoint.y*1470.+vAbPoint.x*7.);
        float oxide = .5 + .25*sin(vAbPoint.x*17.+sin(vAbPoint.y*23.)*1.8) + .18*sin(vAbPoint.y*37.-vAbPoint.x*11.);
        float face = smoothstep(.75,.98,abs(normalize(vAbNormal).z));
        diffuseColor.rgb *= mix(.76,1.16,face) * (1. - abOxide * (.06*grain+.22*oxide));
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(.32,roughnessFactor,face) + (grain-.5)*.06 + oxide*abOxide*.15,.25,.75);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 p = vAbPoint.xy / max(abSize,vec2(.01)) + .5;
        float cycle = fract(abPhase * (.35 + abConduction * 1.2) * abMotion);
        float edge = 1. - smoothstep(.15,.93,abs(normalize(vAbNormal).z));
        float w = .04 + abWidth * .32;
        float base = .16 + abHeat * .66;
        float heat = 0.;
        heat += abWeights[0] * (base*.04 + exp(-pow(max(0.,p.y)/(.075+abWidth*.18+cycle*.27+abHeat*.12),1.8))*(.83+abHeat*.12));
        heat += abWeights[1] * (base*.23 + (abFront(p.x,cycle,w)+abFront(p.x,1.-cycle,w))*.43);
        heat += abWeights[2] * (base*.25 + abFront((abRank + p.x*.15)*.87,cycle,w)*.72);
        heat += abWeights[3] * (base*.12 + abFront(length(p-vec2(fract(abRank*2.7),.3)),0.,w*.8)*pow(1.-cycle,4.)*.88);
        heat += abWeights[4] * (.52 + abHeat*.35 + sin(p.y*5.+abPhase)*.035);
        heat += abWeights[5] * (.14 + abFront(abs(p.x-.5),cycle*.55,w)*.5 + edge*.15);
        heat += abWeights[6] * (.055 + edge*(.5+.24*sin(abPhase*6.28+abRank*3.14)));
        heat += abWeights[7] * (.075 + abFront(p.y,1.-cycle,w)*.6 + (1.-p.y)*.18);
        heat += abWeights[8] * (.15 + (.5+.5*sin(abPhase*3.14-p.y*2.))* (.32+abHeat*.38));
        heat += abWeights[9] * (.035+edge*.32+(1.-p.y)*.065);
        heat += abKick * abFront(p.y,.12,w)*.23 + abSnare * (abFront(p.x,cycle,w*.5)+abFront(p.x,1.-cycle,w*.5))*.16;
        heat += abDrop * abFront((abRank+p.y*.2)*.8,fract(abPhase*.3),w*1.7)*.32;
        heat = clamp(heat*(.84+abHeat*.35),0.,.96);
        vec3 thermal = mix(abSecondary,abPrimary,smoothstep(.2,.64,heat));
        thermal = mix(thermal,abAccent,smoothstep(.79,.98,heat)*.65);
        totalEmissiveRadiance += thermal * pow(heat,2.2) * abEmission * (1.+edge*.45);
      `)
  }
  material.customProgramCacheKey = () => 'afterburn-machined-alloy-v2'
}
