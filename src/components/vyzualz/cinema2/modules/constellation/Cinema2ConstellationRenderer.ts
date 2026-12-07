import { loadCinema2ConstellationCrystals, type Cinema2ConstellationCrystalPack } from './Cinema2ConstellationCrystals'
import { ShaderCompiler } from '../../../react/shaders/runtime/ShaderCompiler'
import { ShaderProgram } from '../../../react/shaders/runtime/ShaderProgram'
import { assertCinema2NoGlErrors } from '../../runtime/Cinema2GpuValidation'

const INSTANCE_FLOATS=4
export const CINEMA2_CONSTELLATION_QUALITY_COUNTS=Object.freeze({
  nodes:Object.freeze([32,96,176] as const),stars:Object.freeze([80,320,900] as const),
})

const POSITION_GLSL=`
vec3 topologyPosition(float rawId,vec3 seed){
  float count=max(u_activeNodes,1.0),id=mod(rawId,count),t=id/max(count-1.0,1.0),tau=6.28318530718;
  float a=t*tau,ring=mod(id,3.0),branch=mod(id,6.0),stepId=floor(id/6.0);
  vec3 p=vec3(0);
  if(u_look==0){float z=seed.x*2.0-1.0,az=seed.y*tau,r=sqrt(max(0.0,1.0-z*z));p=vec3(cos(az)*r,z,sin(az)*r)*(0.32+1.35*t);}
  else if(u_look==1){float ba=branch/6.0*tau,reach=.22+stepId/max(1.0,floor(count/6.0))*1.45;p=vec3(cos(ba)*reach,(seed.x-.5)*.46+sin(reach*3.0)*.22,sin(ba)*reach*.72);}
  else if(u_look==2){float cluster=mod(id,4.0),ca=cluster/4.0*tau;p=vec3(cos(ca)*.92+(seed.x-.5)*.34,(seed.y-.5)*1.55,sin(ca)*.92+(seed.z-.5)*.34);}
  else if(u_look==3){float side=mod(id,2.0)<1.0?-1.0:1.0;p=vec3(side*(.72+seed.x*.78),(seed.y-.5)*1.55,(seed.z-.5)*1.15+side*.22*sin(a*3.0));}
  else if(u_look==4){p=vec3(cos(a)*1.42,sin(a*2.0)*.16,sin(a)*1.42);}
  else if(u_look==5){float x=mod(id,4.0),y=mod(floor(id/4.0),4.0),z=floor(id/16.0);p=vec3(x-1.5,y-1.5,z-max(1.0,floor(count/16.0))*.5)*.72;}
  else if(u_look==6){float petals=5.0,radial=.22+1.35*t,wave=.3*sin(a*petals+u_phrase*tau);p=vec3(cos(a)*(radial+wave),sin(a*2.0+seed.x)*.58,sin(a)*(radial-wave));}
  else if(u_look==7){p=vec3((t-.5)*2.7,sin(a*1.5)*.32,cos(a*1.5)*.42);}
  else if(u_look==8){float z=seed.x*2.0-1.0,az=seed.y*tau,r=sqrt(max(0.0,1.0-z*z));p=vec3(cos(az)*r,z,sin(az)*r)*(.48+seed.z*.92);}
  else if(u_look==9){float turns=3.2;p=vec3(cos(t*tau*turns)*.86,(t-.5)*2.7,sin(t*tau*turns)*.86);}
  else if(u_look==10){float z=seed.x*2.0-1.0,az=seed.y*tau,r=sqrt(max(0.0,1.0-z*z));p=vec3(cos(az)*r,z,sin(az)*r)*(.38+1.45*pow(t,.72));}
  else{if(id<.5)p=vec3(0);else{float orbit=mod(id-1.0,3.0),local=floor((id-1.0)/3.0),oa=local/max(1.0,floor((count-1.0)/3.0))*tau+orbit*1.1;p=vec3(cos(oa)*(1.0+orbit*.38),(orbit-1.0)*.34,sin(oa)*(1.0+orbit*.38));}}
  p.x*=u_spread;p.y*=mix(.72,1.25,u_depthSpread);p.z*=u_depthSpread;
  p*=1.0-u_collapse*.78;p+=normalize(p+vec3(.0001))*u_burst*(.42+seed.x*.72);
  float turn=u_time*u_spin*(.055+float(u_look==4||u_look==11)*.04)+u_phrase*.32;
  float c=cos(turn),s=sin(turn);p.xz=mat2(c,-s,s,c)*p.xz;
  p+=vec3(sin(u_time*.21+seed.x*9.0),cos(u_time*.17+seed.y*8.0),sin(u_time*.13+seed.z*7.0))*u_drift*.09;
  return p;
}`

const NODE_VERT=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec3 a_position;layout(location=1) in vec3 a_normal;layout(location=2) in vec4 i_idSeed;layout(location=3) in vec2 a_uv;layout(location=4) in vec4 a_tangent;
uniform mat4 u_viewProjection;uniform float u_time;uniform int u_look;uniform float u_activeNodes;uniform float u_spread;uniform float u_depthSpread;uniform float u_nodeScale;uniform float u_scaleVariation;uniform float u_spin;uniform float u_drift;uniform float u_collapse;uniform float u_burst;uniform float u_phrase;uniform float u_bass;uniform float u_kick;uniform int u_starMode;
out vec2 v_uv;out vec4 v_tangent;out vec3 v_world;out vec3 v_normal;flat out float v_random;flat out float v_group;flat out float v_star;
${POSITION_GLSL}
void main(){
  vec3 center;
  if(u_starMode==1){float z=i_idSeed.y*2.0-1.0,a=i_idSeed.z*6.2831853,r=7.0+i_idSeed.w*24.0,flatRadius=sqrt(max(0.0,1.0-z*z));center=vec3(cos(a)*flatRadius*r,z*r,sin(a)*flatRadius*r);}
  else center=topologyPosition(i_idSeed.x,i_idSeed.yzw);
  float pulse=1.0+u_bass*.18+u_kick*.24;float variation=mix(1.0-u_scaleVariation*.42,1.0+u_scaleVariation*.52,i_idSeed.y);
  float scale=u_starMode==1?(.012+i_idSeed.y*.032):u_nodeScale*variation*pulse;
  float spin=u_time*u_spin*(.32+i_idSeed.z*.55)+i_idSeed.y*6.2831853;float c=cos(spin),s=sin(spin);mat3 rotation=mat3(c,-s,0,s,c,0,0,0,1);
  vec3 local=rotation*(a_position*scale);v_world=center+local;v_normal=rotation*a_normal;v_uv=a_uv;v_tangent=vec4(rotation*a_tangent.xyz,a_tangent.w);v_random=i_idSeed.y;v_group=mod(i_idSeed.x,8.0);v_star=float(u_starMode);gl_Position=u_viewProjection*vec4(v_world,1);
}`

const NODE_FRAG=`#version 300 es
precision highp float;precision highp int;
in vec2 v_uv;in vec4 v_tangent;in vec3 v_world;in vec3 v_normal;flat in float v_random;flat in float v_group;flat in float v_star;
uniform sampler2D u_colorMap;uniform sampler2D u_normalMap;
uniform vec3 u_cameraPosition;uniform vec3 u_primary;uniform vec3 u_secondary;uniform vec3 u_accent;uniform vec3 u_highlight;uniform float u_intensity;uniform float u_internalGlow;uniform float u_edgeGlow;uniform float u_energy;uniform float u_highs;uniform float u_snare;uniform float u_drop;uniform float u_activeGroup;
out vec4 outColor;
void main(){
  if(v_star>.5){float twinkle=.68+.32*sin(v_random*43.0+u_energy*2.0);vec3 stars=mix(mix(u_primary,u_secondary,v_random),mix(u_accent,u_highlight,v_random),v_random);outColor=vec4(stars*(1.1+u_highs*.8)*twinkle,1);return;}
  vec3 n=normalize(v_normal),t=normalize(v_tangent.xyz),b=normalize(cross(n,t))*v_tangent.w;
  n=normalize(mat3(t,b,n)*(texture(u_normalMap,v_uv).xyz*2.0-1.0));
  vec3 view=normalize(u_cameraPosition-v_world);
  float diffuse=max(dot(n,normalize(vec3(-.38,.72,.58))),0.0),rim=pow(1.0-max(dot(n,view),0.0),2.7);
  float groupHit=1.0-step(.45,abs(v_group-u_activeGroup));
  // The attachment owns crystal hue; musical accents change brightness, never recolor the material.
  vec3 base=texture(u_colorMap,v_uv).rgb;
  float fill=max(dot(n,normalize(vec3(.45,-.3,-.7))),0.0);
  float light=.28+diffuse*.72+fill*.12+rim*u_edgeGlow;
  vec3 emission=base*(u_internalGlow*(.16+u_energy*.28+u_drop*.5)+groupHit*(.22+u_snare*.48))+vec3(1.0)*rim*.12;
  // SRGB8_ALPHA8 sampling already decoded the attachment to linear light. Cinema's
  // finishing pass expects display-encoded input and decodes it with gamma 2.2.
  // Encode the lit result once here so that pass receives the correct linear energy.
  vec3 linearColor=max((base*light+emission)*u_intensity,vec3(0.0));
  outColor=vec4(pow(linearColor,vec3(1.0/2.2)),1);
}`

interface MeshSet{vao:WebGLVertexArrayObject;buffers:readonly WebGLBuffer[];indexCount:number;counts:readonly[number,number,number];bytes:number;textures?:readonly WebGLTexture[]}
export interface Cinema2ConstellationDrawState{viewProjection:readonly number[];cameraPosition:readonly[number,number,number];timeSeconds:number;look:number;primary:readonly[number,number,number];secondary:readonly[number,number,number];accent:readonly[number,number,number];highlight:readonly[number,number,number];intensity:number;nodeDensity:number;spread:number;depthSpread:number;nodeScale:number;scaleVariation:number;spin:number;drift:number;collapse:number;burst:number;internalGlow:number;edgeGlow:number;starDensity:number;energy:number;bass:number;kick:number;snare:number;highs:number;downbeat:number;phrase:number;drop:number;quality:'low'|'medium'|'high'}

export class Cinema2ConstellationRenderer{
  private readonly nodeProgram:ShaderProgram
  private nodeSets:MeshSet[]=[]
  private readonly starSet:MeshSet
  private readonly fallbackTextures:readonly WebGLTexture[]
  private disposed=false
  private requestedLook:number|null=null
  private generation=0
  private pending:Promise<void>|null=null
  private activeLook:number|null=null
  private problem:string|null=null
  constructor(private readonly gl:WebGL2RenderingContext,private readonly loadCrystals:(look:number)=>Promise<Cinema2ConstellationCrystalPack>=loadCinema2ConstellationCrystals){
    this.nodeProgram=createProgram(gl,'Cinema2/Constellation/Nodes',NODE_VERT,NODE_FRAG,['u_viewProjection','u_cameraPosition','u_time','u_look','u_activeNodes','u_spread','u_depthSpread','u_nodeScale','u_scaleVariation','u_spin','u_drift','u_collapse','u_burst','u_phrase','u_bass','u_kick','u_starMode','u_primary','u_secondary','u_accent','u_highlight','u_intensity','u_internalGlow','u_edgeGlow','u_energy','u_highs','u_snare','u_drop','u_activeGroup','u_colorMap','u_normalMap'])
    this.fallbackTextures=[this.createFallbackTexture([255,255,255,255]),this.createFallbackTexture([128,128,255,255])]
    this.starSet=this.createSet(buildTetrahedron(),buildInstances(900,9001),CINEMA2_CONSTELLATION_QUALITY_COUNTS.stars)
    assertCinema2NoGlErrors(gl,'Constellation renderer setup')
  }
  estimateGpuBytes():number{return [this.starSet,...this.nodeSets].reduce((sum,set)=>sum+set.bytes,8)}
  inspect(){return {crystalsReady:this.nodeSets.length>0,crystalVariants:this.nodeSets.length,crystalLook:this.activeLook,crystalLoading:this.pending!==null,crystalError:this.problem,crystalTriangles:this.nodeSets.reduce((sum,set)=>sum+set.indexCount/3,0)}}
  draw(state:Readonly<Cinema2ConstellationDrawState>):void{
    if(this.disposed)return
    this.ensureCrystals(state.look)
    const {gl}=this,tier=state.quality==='low'?0:state.quality==='medium'?1:2,nodeCount=Math.max(8,Math.floor(CINEMA2_CONSTELLATION_QUALITY_COUNTS.nodes[tier]*state.nodeDensity)),activeGroup=Math.floor(state.timeSeconds*.35+state.phrase*5+state.downbeat*2)%8
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.depthMask(true)
    for(const [unit,texture] of this.fallbackTextures.entries()){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture)}
    this.bindNodes(state,nodeCount,activeGroup,1);this.drawSet(this.starSet,Math.floor(this.starSet.counts[tier]*state.starDensity))
    this.bindNodes(state,nodeCount,activeGroup,0)
    for(const [variant,set] of this.nodeSets.entries()){
      for(const [unit,texture] of (set.textures??[]).entries()){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture)}
      this.drawSet(set,Math.max(0,Math.ceil((nodeCount-variant)/this.nodeSets.length)))
    }
    gl.activeTexture(gl.TEXTURE0);gl.disable(gl.CULL_FACE);assertCinema2NoGlErrors(gl,'Constellation world draw')
  }
  private ensureCrystals(look:number):void{
    if(this.requestedLook===look)return
    this.requestedLook=look;const generation=++this.generation
    this.pending=this.loadCrystals(look).then(pack=>{
      const next:MeshSet[]=[]
      try{
        if(this.disposed||generation!==this.generation)return
        for(const [variant,crystal] of pack.crystals.entries()){
          const all=buildInstances(176,7001),instances=new Float32Array(Math.ceil((176-variant)/pack.crystals.length)*INSTANCE_FLOATS)
          let offset=0;for(let i=variant;i<176;i+=pack.crystals.length){instances.set(all.subarray(i*4,i*4+4),offset);offset+=4}
          const set=this.createSet(crystal,instances,CINEMA2_CONSTELLATION_QUALITY_COUNTS.nodes,12);next.push(set)
          const textures:WebGLTexture[]=[];set.textures=textures
          textures.push(this.uploadTexture(crystal.colorImage,true));textures.push(this.uploadTexture(crystal.normalImage,false));set.bytes+=crystal.textureBytes
        }
        assertCinema2NoGlErrors(this.gl,'Constellation supplied crystal upload')
        for(const set of this.nodeSets)this.releaseSet(set)
        this.nodeSets=next;this.activeLook=look;this.problem=null
      }catch(error){for(const set of next)this.releaseSet(set);throw error}finally{pack.release()}
    }).catch(error=>{if(!this.disposed&&generation===this.generation)this.problem=error instanceof Error?error.message:String(error)}).finally(()=>{if(generation===this.generation)this.pending=null})
  }
  private createFallbackTexture(pixel:readonly number[]):WebGLTexture{
    const gl=this.gl,texture=gl.createTexture();if(!texture)throw Error('Constellation could not allocate fallback texture.')
    gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixel));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.bindTexture(gl.TEXTURE_2D,null);return texture
  }
  private uploadTexture(image:TexImageSource,color:boolean):WebGLTexture{
    const gl=this.gl,texture=gl.createTexture();if(!texture)throw Error('Constellation could not allocate crystal textures.')
    try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,color?gl.SRGB8_ALPHA8:gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D);return texture}catch(error){gl.deleteTexture(texture);throw error}finally{gl.bindTexture(gl.TEXTURE_2D,null)}
  }
  private releaseSet(set:MeshSet):void{for(const buffer of set.buffers)this.gl.deleteBuffer(buffer);for(const texture of set.textures??[])this.gl.deleteTexture(texture);this.gl.deleteVertexArray(set.vao)}
  dispose():void{if(this.disposed)return;this.disposed=true;this.generation++;this.nodeProgram.dispose();for(const texture of this.fallbackTextures)this.gl.deleteTexture(texture);for(const set of [...this.nodeSets,this.starSet])this.releaseSet(set);this.nodeSets=[]}
  private bindShared(program:ShaderProgram,state:Readonly<Cinema2ConstellationDrawState>,nodeCount:number,activeGroup:number):void{program.setMat4('u_viewProjection',new Float32Array(state.viewProjection));program.setInt('u_look',state.look);program.setVec3('u_primary',...state.primary);program.setVec3('u_secondary',...state.secondary);program.setVec3('u_accent',...state.accent);for(const [name,value] of Object.entries({u_time:state.timeSeconds,u_activeNodes:nodeCount,u_spread:state.spread,u_depthSpread:state.depthSpread,u_spin:state.spin,u_drift:state.drift,u_collapse:state.collapse,u_burst:state.burst,u_phrase:state.phrase,u_energy:state.energy,u_kick:state.kick,u_intensity:state.intensity,u_edgeGlow:state.edgeGlow,u_activeGroup:activeGroup}))program.setFloat(name,value)}
  private bindNodes(state:Readonly<Cinema2ConstellationDrawState>,nodeCount:number,activeGroup:number,starMode:number):void{const p=this.nodeProgram;p.activate();this.bindShared(p,state,nodeCount,activeGroup);p.setVec3('u_cameraPosition',...state.cameraPosition);p.setVec3('u_highlight',...state.highlight);p.setInt('u_starMode',starMode);p.setInt('u_colorMap',0);p.setInt('u_normalMap',1);for(const [name,value] of Object.entries({u_nodeScale:state.nodeScale,u_scaleVariation:state.scaleVariation,u_bass:state.bass,u_internalGlow:state.internalGlow,u_highs:state.highs,u_snare:state.snare,u_drop:state.drop}))p.setFloat(name,value)}
  private drawSet(set:MeshSet,count:number):void{this.gl.bindVertexArray(set.vao);this.gl.drawElementsInstanced(this.gl.TRIANGLES,set.indexCount,this.gl.UNSIGNED_SHORT,0,count);this.gl.bindVertexArray(null)}
  private createSet(geometry:Readonly<{vertices:Float32Array;indices:Uint16Array}>,instances:Float32Array,counts:readonly[number,number,number],stride=6):MeshSet{const {gl}=this,vao=gl.createVertexArray(),vertex=gl.createBuffer(),index=gl.createBuffer(),instance=gl.createBuffer();if(!vao||!vertex||!index||!instance)throw new Error('Constellation could not allocate instanced geometry.');gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vertex);gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,stride*4,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,stride*4,12);if(stride===12){gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.FLOAT,false,48,24);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,48,32)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,instance);gl.bufferData(gl.ARRAY_BUFFER,instances,gl.STATIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,INSTANCE_FLOATS*4,0);gl.vertexAttribDivisor(2,1);gl.bindVertexArray(null);return{vao,buffers:Object.freeze([vertex,index,instance]),indexCount:geometry.indices.length,counts,bytes:geometry.vertices.byteLength+geometry.indices.byteLength+instances.byteLength}}
}

function createProgram(gl:WebGL2RenderingContext,label:string,vertSrc:string,fragSrc:string,requiredUniforms:string[]):ShaderProgram{const result=ShaderProgram.create(gl,new ShaderCompiler(gl),{label,vertSrc,fragSrc,requiredUniforms});if(!result.program)throw new Error(`Shader compilation failed at ${result.error.stage} for "${result.error.label}": ${result.error.log}`);return result.program}
function seeded(index:number,salt:number):number{const value=Math.sin(index*127.1+salt*311.7)*43758.5453;return value-Math.floor(value)}
function buildInstances(count:number,salt:number):Float32Array{const values:number[]=[];for(let i=0;i<count;i+=1)values.push(i,seeded(i,salt),seeded(i,salt+1),seeded(i,salt+2));return new Float32Array(values)}
function geometryFromFaces(positions:readonly(readonly[number,number,number])[],faces:readonly(readonly number[])[]):{vertices:Float32Array;indices:Uint16Array}{const vertices:number[]=[],indices:number[]=[];for(const face of faces){const a=positions[face[0]!]!,b=positions[face[1]!]!,c=positions[face[2]!]!,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,length=Math.hypot(nx,ny,nz)||1,base=vertices.length/6;for(const vertexIndex of face){const p=positions[vertexIndex]!;vertices.push(p[0],p[1],p[2],nx/length,ny/length,nz/length)}for(let i=1;i<face.length-1;i+=1)indices.push(base,base+i,base+i+1)}return{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}}
function buildTetrahedron(){return geometryFromFaces([[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]],[[0,2,1],[0,1,3],[0,3,2],[1,2,3]])}
