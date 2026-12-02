import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'

/** Shared world-space density: visible cloud volumes and model light transmittance sample the same field. */
const DENSITY = `
uniform float ionTime; uniform float ionFog;
float ionHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float ionNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ionHash(i),ionHash(i+vec3(1,0,0)),f.x),mix(ionHash(i+vec3(0,1,0)),ionHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(ionHash(i+vec3(0,0,1)),ionHash(i+vec3(1,0,1)),f.x),mix(ionHash(i+vec3(0,1,1)),ionHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float ionDensity(vec3 p){p=p*1.3+vec3(ionTime*.035,ionTime*.012,-ionTime*.024);p+=vec3(ionNoise(p*.65),ionNoise(p*.65+9.),ionNoise(p*.65+17.))*1.4;float s=0.,a=.55;for(int i=0;i<4;i++){s+=ionNoise(p)*a;p=p*2.07+vec3(3.7,9.2,5.1);a*=.5;}return smoothstep(.38,.72,s)*ionFog;}
`
export class IonStormClouds {
  private readonly mesh: T.InstancedMesh
  private readonly material: T.ShaderMaterial
  private readonly positions: T.Vector3[]=[]
  private readonly dummy: T.Object3D
  private readonly camera: T.Vector3
  private readonly bindings=new Map<T.Material,{compile:T.Material['onBeforeCompile'];key:T.Material['customProgramCacheKey']}>()
  readonly uniforms={ionTime:{value:0},ionFog:{value:.65},ionFlash0:{value:null as unknown as T.Vector4},ionFlash1:{value:null as unknown as T.Vector4},ionTint:{value:null as unknown as T.Color}}
  constructor(private readonly lib:Cinema2ThreeLibrary,private readonly root:T.Object3D){
    const THREE=lib.THREE
    this.dummy=new THREE.Object3D();this.camera=new THREE.Vector3(0,.35,5.8)
    this.uniforms.ionFlash0.value=new THREE.Vector4();this.uniforms.ionFlash1.value=new THREE.Vector4();this.uniforms.ionTint.value=new THREE.Color(.025,.2,.4)
    this.material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:this.uniforms,
      vertexShader:'varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`${DENSITY} uniform vec4 ionFlash0;uniform vec4 ionFlash1;uniform vec3 ionTint;varying vec2 vUv;varying vec3 vWorld;
      void main(){vec2 q=(vUv-.5)*2.;float r=dot(q,q);if(r>1.)discard;vec3 dir=normalize(cameraPosition-vWorld);float mass=0.;for(int i=0;i<8;i++){float z=(float(i)/7.-.5)*2.*sqrt(1.-r);mass+=ionDensity(vWorld+dir*z);}
      float alpha=(1.-exp(-mass*.32))*smoothstep(1.,.35,r);float od=0.;for(int j=0;j<5;j++){od+=ionDensity(vWorld+vec3(-.3,.55,.15)*float(j+1));}float shade=exp(-od*1.5);
      float flash=exp(-dot(vWorld-ionFlash0.xyz,vWorld-ionFlash0.xyz)*.55)*ionFlash0.w/(.4+dot(vWorld-ionFlash0.xyz,vWorld-ionFlash0.xyz))+exp(-dot(vWorld-ionFlash1.xyz,vWorld-ionFlash1.xyz)*.55)*ionFlash1.w/(.4+dot(vWorld-ionFlash1.xyz,vWorld-ionFlash1.xyz));
      vec3 col=ionTint*(.015+shade*.8)+mix(ionTint,vec3(.38,.72,1.),.55)*flash*.65;gl_FragColor=vec4(col,alpha);}`})
    this.mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),this.material,36);this.mesh.name='IonStormCloudVolumes';this.mesh.frustumCulled=false;this.mesh.renderOrder=8;root.add(this.mesh)
    for(let i=0;i<36;i++){const a=i*2.399963,r=2.5+(i%5)*.7;this.positions.push(new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r*.72,Math.sin(i*1.71)*4.2))}
  }
  attach(model:T.Object3D){model.traverse(o=>{const mesh=o as T.Mesh;if(!mesh.isMesh)return;mesh.castShadow=mesh.receiveShadow=true
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      if(!(material as T.MeshStandardMaterial).isMeshStandardMaterial||this.bindings.has(material))continue
      this.bindings.set(material,{compile:material.onBeforeCompile,key:material.customProgramCacheKey})
      const original=material.onBeforeCompile
      material.onBeforeCompile=(shader,renderer)=>{original.call(material,shader,renderer);Object.assign(shader.uniforms,this.uniforms)
        shader.vertexShader='varying vec3 ionWorld;\n'+shader.vertexShader
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\nvec4 ionW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nionW=instanceMatrix*ionW;\n#endif\nionWorld=(modelMatrix*ionW).xyz;`)
        shader.fragmentShader=DENSITY+'\nvarying vec3 ionWorld;\n'+shader.fragmentShader
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\nfloat ionOpticalDepth=0.;for(int i=0;i<6;i++){ionOpticalDepth+=ionDensity(ionWorld+vec3(-.35, .7, .25)*(float(i)+.5));}\nfloat ionTransmission=exp(-ionOpticalDepth*.65);reflectedLight.directDiffuse*=ionTransmission;reflectedLight.directSpecular*=ionTransmission;reflectedLight.indirectDiffuse*=mix(.3,1.,ionTransmission);reflectedLight.indirectSpecular*=mix(.18,1.,ionTransmission);`)
      }
      material.customProgramCacheKey=()=>`${this.bindings.get(material)?.key.call(material)}:ion-cloud-transmission-v1`;material.needsUpdate=true
    }
  })}
  detach(){for(const [material,saved] of this.bindings){material.onBeforeCompile=saved.compile;material.customProgramCacheKey=saved.key;material.needsUpdate=true}this.bindings.clear()}
  update(time:number,fog:number,quality:string,camera?:Readonly<{position:readonly [number,number,number]}>){
    this.uniforms.ionTime.value=time;this.uniforms.ionFog.value=fog
    if(camera)this.camera.fromArray(camera.position)
    this.mesh.count=quality==='low'?14:quality==='medium'?24:36
    const sorted=this.positions.slice(0,this.mesh.count).map((p,i)=>({p,i,d:p.distanceToSquared(this.camera)})).sort((a,b)=>b.d-a.d)
    for(let i=0;i<this.mesh.count;i++){const {p,index}= {p:sorted[i]!.p,index:sorted[i]!.i};this.dummy.position.copy(p);this.dummy.position.y+=Math.sin(time*.08+index)*.25;this.dummy.lookAt(this.camera);this.dummy.scale.setScalar(2.0+(index%4)*.45);this.dummy.updateMatrix();this.mesh.setMatrixAt(i,this.dummy.matrix)}
    this.mesh.visible=fog>0;this.mesh.instanceMatrix.needsUpdate=true
  }
  flash(slot:number,point:readonly number[],power:number){const v=slot?this.uniforms.ionFlash1.value:this.uniforms.ionFlash0.value;v.set(point[0]??0,point[1]??0,point[2]??0,power)}
  dispose(){this.detach();this.mesh.removeFromParent();this.mesh.geometry.dispose();this.material.dispose();this.mesh.dispose()}
}
