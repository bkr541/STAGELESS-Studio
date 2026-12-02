import VolumeRenderer from './vendor/VolumeRenderer.js'
import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/** Shared world-space density: visible cloud volumes and model light transmittance sample the same field. */
export const ION_VOLUME_DENSITY = `
uniform float ionTime; uniform float ionFog; uniform float ionScale; uniform float ionErosion; uniform float ionWind;
uniform highp sampler3D ionNoiseTexture;
uniform vec3 ionVolumeOrigin;uniform vec3 ionVolumeSize;uniform float ionCloudLight;uniform vec3 ionCameraPosition;
float ionNoise(vec3 p){return texture(ionNoiseTexture,p/32.).r;}
float ionDensity(vec3 p){vec3 world=p;p=p*ionScale+vec3(ionTime*.07,ionTime*.025,-ionTime*.04)*ionWind;
 vec3 warp=vec3(ionNoise(p*.45),ionNoise(p*.45+17.),ionNoise(p*.45+31.));p+=warp*3.;
 float n=ionNoise(p)*.58+ionNoise(p*2.05+9.)*.27+ionNoise(p*4.13+21.)*.15;
 float pocket=mix(.13,1.,smoothstep(1.05,2.4,length(world*vec3(1.,1.1,1.))));
 vec3 edge=min(world-ionVolumeOrigin,ionVolumeOrigin+ionVolumeSize-world);float boundary=smoothstep(0.,.8,min(edge.x,min(edge.y,edge.z)));
 vec3 viewAxis=normalize(ionCameraPosition);float axial=dot(world,viewAxis);float radial=length(world-viewAxis*axial);
 float sightline=mix(1.,mix(.06,1.,smoothstep(1.15,2.35,radial)),smoothstep(0.,.8,axial));
 return clamp((n-ionErosion)*2.7,0.,1.)*pocket*ionFog*boundary*sightline;}
`
export class IonStormClouds {
  readonly volume: VolumeRenderer
  private readonly volumeScene:T.Scene
  private readonly composite:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  private readonly fogTarget:T.WebGLRenderTarget
  private readonly pointLights=new Map<T.PointLight,T.PointLight>()
  private readonly noise: T.Data3DTexture
  private readonly palette: T.DataTexture
  private readonly depthTarget: T.WebGLRenderTarget
  private readonly depthMaterial: T.MeshDepthMaterial
  private readonly layers=new Map<T.Object3D,number>()
  private quality=''
  private width=1
  private height=1
  private readonly bindings=new Map<T.Material,{compile:T.Material['onBeforeCompile'];key:T.Material['customProgramCacheKey']}>()
  readonly uniforms={ionTime:{value:0},ionFog:{value:.65},ionScale:{value:1.15},ionErosion:{value:.45},ionWind:{value:1},ionVolumeOrigin:{value:null as unknown as T.Vector3},ionVolumeSize:{value:null as unknown as T.Vector3},ionCloudLight:{value:.3},ionCameraPosition:{value:null as unknown as T.Vector3},ionNoiseTexture:{value:null as unknown as T.Data3DTexture},ionFlash0:{value:null as unknown as T.Vector4},ionFlash1:{value:null as unknown as T.Vector4},ionTint:{value:null as unknown as T.Color}}
  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:T.Object3D){
    const THREE=lib.THREE,data=new Uint8Array(32*32*32);let seed=1202
    for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24}
    this.noise=new THREE.Data3DTexture(data,32,32,32);this.noise.format=THREE.RedFormat;this.noise.minFilter=this.noise.magFilter=THREE.LinearFilter;this.noise.wrapS=this.noise.wrapT=this.noise.wrapR=THREE.RepeatWrapping;this.noise.unpackAlignment=1;this.noise.needsUpdate=true;this.uniforms.ionNoiseTexture.value=this.noise
    const colors=new Uint8Array(256*4);for(let i=0;i<256;i++){colors.set([128+i*.4,128+i*.4,128+i*.4,255],i*4)}
    this.palette=new THREE.DataTexture(colors,256,1);this.palette.minFilter=this.palette.magFilter=THREE.LinearFilter;this.palette.needsUpdate=true
    this.depthTarget=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true});this.depthTarget.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType)
    this.depthMaterial=new THREE.MeshDepthMaterial();this.depthMaterial.blending=THREE.NoBlending
    this.volume=new VolumeRenderer();this.volume.name='IonStormRaymarchedVolume';this.volume.frustumCulled=false
    this.volumeScene=new THREE.Scene();this.volumeScene.add(this.volume)
    this.fogTarget=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter})
    this.composite=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{fog:{value:this.fogTarget.texture}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D fog;varying vec2 vUv;void main(){gl_FragColor=texture2D(fog,vUv);}',transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false}))
    this.composite.name='IonStormFogComposite';this.composite.frustumCulled=false;this.composite.renderOrder=1000;root.add(this.composite)
    this.uniforms.ionCameraPosition.value=new THREE.Vector3(0,.35,5.8);this.uniforms.ionFlash0.value=new THREE.Vector4();this.uniforms.ionFlash1.value=new THREE.Vector4();this.uniforms.ionTint.value=new THREE.Color(.018,.018,.018)
    this.volume.uniforms.volumeOrigin!.value.set(-6,-4,-6);this.volume.uniforms.volumeSize!.value.set(12,8,12);this.volume.uniforms.palette!.value=this.palette;this.volume.uniforms.depthTexture!.value=this.depthTarget.depthTexture
    this.uniforms.ionVolumeOrigin.value=this.volume.uniforms.volumeOrigin!.value;this.uniforms.ionVolumeSize.value=this.volume.uniforms.volumeSize!.value
    this.configure('high')
  }
  private configure(quality:string){
    if(this.quality===quality)return;this.quality=quality
    this.volume.updateMaterial({customDeclarations:ION_VOLUME_DENSITY+`
#define ION_FLASH_SCATTER_GAIN 0.08

vec3 ionCloudLighting(vec3 point,vec3 normal){vec3 lightDir=normalize(vec3(-.6,1.,.4));float shadow=0.;for(int i=0;i<5;i++){shadow+=ionDensity(point+lightDir*(float(i)+1.)*.4);}
float shape=.2+.8*max(dot(normal,lightDir),0.);float scatter=.12+1.8*shape*exp(-shadow*.7);return vec3(scatter*ionCloudLight);}
`,customFunction:'return ionDensity(vec3(x,y,z)+ionVolumeOrigin);',useVolumetricDepthTest:true,usePointLights:true,useDirectionalLights:false,useValueAsExtinctionCoefficient:true,customLighting:true,invertNormals:true,useRandomStart:true,raySteps:quality==='low'?24:quality==='medium'?40:56})
    Object.assign(this.volume.material.uniforms,this.uniforms)
    this.volume.uniforms.minCutoffValue!.value=.03;this.volume.uniforms.maxCutoffValue!.value=1.1;this.volume.uniforms.cutoffFadeRange!.value=.08
    this.volume.uniforms.extinctionMultiplier!.value=.7
  }
  prepareRender(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,width:number,height:number){
    if(!this.volume.visible)return
    if(width!==this.width||height!==this.height){this.depthTarget.setSize(width,height);this.fogTarget.setSize(Math.max(1,Math.ceil(width*.5)),Math.max(1,Math.ceil(height*.5)));this.width=width;this.height=height}
    const target=renderer.getRenderTarget(),mask=camera.layers.mask,override=scene.overrideMaterial,background=scene.background,clearColor=renderer.getClearColor(new this.lib.THREE.Color()),alpha=renderer.getClearAlpha()
    try{
      camera.layers.set(1);scene.overrideMaterial=this.depthMaterial;scene.background=null;renderer.setRenderTarget(this.depthTarget);renderer.setClearColor(0xffffff,1);renderer.clear();renderer.render(scene,camera)
      camera.layers.mask=mask;scene.overrideMaterial=override;scene.background=background
      const seen=new Set<T.PointLight>()
      scene.traverse(object=>{const light=object as T.PointLight;if(!light.isPointLight)return;seen.add(light);let copy=this.pointLights.get(light)
        if(!copy){copy=new this.lib.THREE.PointLight();this.pointLights.set(light,copy);this.volumeScene.add(copy)}
        light.getWorldPosition(copy.position);copy.color.copy(light.color);copy.intensity=light.intensity;copy.distance=light.distance;copy.decay=light.decay;copy.visible=light.visible
      })
      for(const [light,copy] of this.pointLights)if(!seen.has(light)){copy.removeFromParent();copy.dispose();this.pointLights.delete(light)}
      renderer.setRenderTarget(this.fogTarget);renderer.setClearColor(0,0);renderer.clear();renderer.render(this.volumeScene,camera)
    }finally{camera.layers.mask=mask;scene.overrideMaterial=override;scene.background=background;renderer.setClearColor(clearColor,alpha);renderer.setRenderTarget(target)}
  }
  attach(model:T.Object3D){model.traverse(o=>{const mesh=o as T.Mesh;if(!mesh.isMesh)return;this.layers.set(mesh,mesh.layers.mask);mesh.layers.enable(1);mesh.castShadow=mesh.receiveShadow=true
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      if(!(material as T.MeshStandardMaterial).isMeshStandardMaterial||this.bindings.has(material))continue
      this.bindings.set(material,{compile:material.onBeforeCompile,key:material.customProgramCacheKey})
      const original=material.onBeforeCompile
      material.onBeforeCompile=(shader,renderer)=>{original.call(material,shader,renderer);Object.assign(shader.uniforms,this.uniforms)
        shader.vertexShader='varying vec3 ionWorld;\n'+shader.vertexShader
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\nvec4 ionW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nionW=instanceMatrix*ionW;\n#endif\nionWorld=(modelMatrix*ionW).xyz;`)
        shader.fragmentShader=ION_VOLUME_DENSITY+'\nvarying vec3 ionWorld;\n'+shader.fragmentShader
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\nfloat ionOpticalDepth=0.;for(int i=0;i<6;i++){ionOpticalDepth+=ionDensity(ionWorld+vec3(-.35, .7, .25)*(float(i)+.5));}\nfloat ionTransmission=exp(-ionOpticalDepth*.65);reflectedLight.directDiffuse*=ionTransmission;reflectedLight.directSpecular*=ionTransmission;reflectedLight.indirectDiffuse*=mix(.3,1.,ionTransmission);reflectedLight.indirectSpecular*=mix(.18,1.,ionTransmission);`)
      }
      material.customProgramCacheKey=()=>`${this.bindings.get(material)?.key.call(material)}:ion-cloud-transmission-v1`;material.needsUpdate=true
    }
  })}
  detach(){for(const [material,saved] of this.bindings){material.onBeforeCompile=saved.compile;material.customProgramCacheKey=saved.key;material.needsUpdate=true}this.bindings.clear();for(const [mesh,mask] of this.layers)mesh.layers.mask=mask;this.layers.clear()}
  update(time:number,fog:number,quality:string,camera?:Readonly<{position:readonly [number,number,number]}>,options?:{extinction:number;scale:number;erosion:number;wind:number;radius:number;height:number;light?:number}){
    this.configure(quality);if(camera)this.uniforms.ionCameraPosition.value.fromArray(camera.position);this.uniforms.ionTime.value=time;this.uniforms.ionFog.value=fog
    if(options){this.uniforms.ionCloudLight.value=options.light??.3;this.uniforms.ionScale.value=options.scale;this.uniforms.ionErosion.value=options.erosion;this.uniforms.ionWind.value=options.wind;this.volume.uniforms.extinctionMultiplier!.value=options.extinction;this.volume.uniforms.volumeOrigin!.value.set(-options.radius,-options.height/2,-options.radius);this.volume.uniforms.volumeSize!.value.set(options.radius*2,options.height,options.radius*2)}
    this.volume.uniforms.time!.value=time;this.volume.visible=this.composite.visible=fog>0
  }
  flash(slot:number,point:readonly number[],power:number){const v=slot?this.uniforms.ionFlash1.value:this.uniforms.ionFlash0.value;v.set(point[0]??0,point[1]??0,point[2]??0,power)}
  inspect(){return {renderer:'Donitzo-depth-aware-raymarch',steps:this.quality==='low'?24:this.quality==='medium'?40:56,depthSize:[this.width,this.height],fogSize:[this.fogTarget.width,this.fogTarget.height]}}
  estimateGpuBytes(){return 32**3+1024+this.width*this.height*8+this.fogTarget.width*this.fogTarget.height*8}
  dispose(){this.detach();this.volume.removeFromParent();this.composite.removeFromParent();this.composite.geometry.dispose();this.composite.material.dispose();this.fogTarget.dispose();for(const light of this.pointLights.values())light.dispose();this.pointLights.clear();this.volume.geometry.dispose();this.volume.material.dispose();this.noise.dispose();this.palette.dispose();this.depthTarget.dispose();this.depthMaterial.dispose()}
}
