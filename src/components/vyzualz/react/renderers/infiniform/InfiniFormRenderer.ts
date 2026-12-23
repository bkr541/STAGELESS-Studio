import {ShaderCompiler} from '../../shaders/runtime/ShaderCompiler'
import {ShaderProgram} from '../../shaders/runtime/ShaderProgram'
import type {CanvasFitMode} from '../../ReactTypes'
import type {DirectWebGLSource,DirectWebGLTransform} from '../CanvasDirectWebGLLayer'
import {boundMorphSize,morphOutputEdge} from '../morph/MorphSettings'
import {buildInfiniFormMesh,infiniFormModeIndex,INFINIFORM_STRIDE,type InfiniFormMesh,type InfiniFormUvPlan} from './InfiniFormGeometry'
import type {InfiniFormFrame} from './InfiniFormPerformance'
import type {InfiniFormAssetPool} from './InfiniFormAssets'
import {INFINIFORM_QUALITY,INFINIFORM_SEED,INFINIFORM_PATTERNS,INFINIFORM_PLACEMENTS,INFINIFORM_ROLES,INFINIFORM_TREATMENTS,infiniFormAssetIds,isInfiniFormClean,resolveInfiniFormRole,type CanvasInfiniFormSettings,type InfiniFormRole} from './InfiniFormSettings'
import {INFINIFORM_COPY_FRAGMENT,INFINIFORM_FIT_FRAGMENT,INFINIFORM_FIT_VERTEX,INFINIFORM_FRAGMENT,INFINIFORM_VERTEX} from './InfiniFormShaders'

const NEAR=.09,FAR=120,TEXT_WIDTH=960,TEXT_HEIGHT=640
const hex=(h:string)=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255] as [number,number,number]
const PALETTES:Record<string,[[number,number,number],[number,number,number]]>={
 mono:[[.94,.95,.94],[.015,.017,.022]],acid:[[.85,1,.12],[.027,.04,.025]],ice:[[.53,.91,1],[.018,.035,.08]],red:[[1,.19,.15],[.05,.012,.018]]
}
/** [light, dark] colours for a palette (Custom uses the authored Light and Dark colours). */
export const infiniFormPalette=(s:Pick<CanvasInfiniFormSettings,'palette'|'light'|'dark'>):[[number,number,number],[number,number,number]]=>s.palette==='custom'?[hex(s.light),hex(s.dark)]:PALETTES[s.palette==='original'?'mono':s.palette]!
/** How the wall UVs are planned for a placement: Contain and Stretch fit one image per surface; Continuous wraps a single image around the chamber. */
export const infiniFormUvPlan=(placement:CanvasInfiniFormSettings['placement']):InfiniFormUvPlan=>placement==='contain'||placement==='stretch'?'fit':placement==='continuous'?'continuous':'tile'
/** Perspective projection scale for a vertical FOV, aspect ratio and the shared Scale control. */
export const infiniFormProjection=(fov:number,aspect:number,scale:number):[number,number]=>{const q=1/Math.tan(fov*Math.PI/360)*Math.max(.05,scale);return[q/Math.max(.01,aspect),q]}
/** Rolls a view basis around its forward axis (the shared Rotation control). */
export function rollBasis(right:readonly number[],up:readonly number[],degrees:number):[number[],number[]]{
 const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 return[right.map((v,i)=>v*c+up[i]!*s),up.map((v,i)=>v*c-right[i]!*s)]
}

/** The native typography for a surface group: oversized stacked lettering (walls: repeated words, bands: light ground, hero: the headline). */
export function drawInfiniFormText(canvas:HTMLCanvasElement,group:number,text:string){
 canvas.width=TEXT_WIDTH;canvas.height=TEXT_HEIGHT
 const ctx=canvas.getContext('2d');if(!ctx)return false
 const W=canvas.width,H=canvas.height,word=text.trim()||'INFINIFORM',words=word.split(/\s+/)
 ctx.fillStyle=group===1?'#f2f2ef':'#111216';ctx.fillRect(0,0,W,H)
 ctx.fillStyle=group===1?'#08090b':'#f3f3f0';ctx.textAlign='center';ctx.textBaseline='middle'
 const rows=group===2?(word.toUpperCase()==='INFINIFORM'?['INFINI','FORM']:words.slice(0,3)):group===0?(word.toUpperCase()==='INFINIFORM'?['NEW','FORM','NEW','FORM']:[word,word,word,word]):(word.toUpperCase()==='INFINIFORM'?['FORM','FORM']:[word,word])
 const rh=H/rows.length
 for(let j=0;j<rows.length;j++){
  ctx.font=`900 ${rh*.99}px "Arial Black", Arial, sans-serif`
  const tw=ctx.measureText(rows[j]!).width
  ctx.save();ctx.translate(W/2,(j+.5)*rh);ctx.scale(W*(group===2?.89:1.02)/Math.max(tw,1),group===2?.91:1.12);ctx.fillText(rows[j]!,0,0);ctx.restore()
 }
 return true
}

class MippedTexture {
 private tex:WebGLTexture|null;private w=0;private h=0
 constructor(private gl:WebGL2RenderingContext){
  this.tex=gl.createTexture();if(!this.tex)throw Error('INFINIFORM texture allocation failed')
  gl.bindTexture(gl.TEXTURE_2D,this.tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number))
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));gl.bindTexture(gl.TEXTURE_2D,null)
 }
 upload(source:TexImageSource,width:number,height:number){
  const gl=this.gl;if(!this.tex)return
  gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  if(this.w===width&&this.h===height)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source)
  else{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);this.w=width;this.h=height}
  gl.generateMipmap(gl.TEXTURE_2D);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.bindTexture(gl.TEXTURE_2D,null)
 }
 bind(unit:number){if(!this.tex)return;this.gl.activeTexture(this.gl.TEXTURE0+unit);this.gl.bindTexture(this.gl.TEXTURE_2D,this.tex)}
 dispose(){if(this.tex)this.gl.deleteTexture(this.tex);this.tex=null}
}

/** Which native typography layout a role uses: 0 dark walls, 1 light bands, 2 hero headline. */
export const infiniFormTextStyle=(role:InfiniFormRole)=>role==='hero'?2:role==='floor'||role==='ceiling'||role==='frame'?1:0
/** A texture fed by one media element (the active media, or a library asset): uploaded only when the source or a video frame changes. */
class MediaSlot {
 readonly texture:MippedTexture;source:DirectWebGLSource|null=null;stamp='';ratio=1.5
 constructor(gl:WebGL2RenderingContext){this.texture=new MippedTexture(gl)}
 /** Returns true when the texture holds a decoded frame of this source. */
 update(source:DirectWebGLSource|null,maxEdge:number,staging:()=>HTMLCanvasElement):boolean{
  if(!source)return false
  const video='videoWidth'in source
  if(video&&(source.readyState<2||source.seeking))return source===this.source&&this.stamp!==''
  const width=video?source.videoWidth:'naturalWidth'in source?source.naturalWidth:source.width,height=video?source.videoHeight:'naturalHeight'in source?source.naturalHeight:source.height
  if(!width||!height||('complete'in source&&!source.complete))return false
  const decoded=video?source.getVideoPlaybackQuality?.().totalVideoFrames??0:0
  const stamp=video?`${width}:${height}:${decoded>0?decoded:source.currentTime}`:'naturalWidth'in source?`${width}:${height}:${source.currentSrc}`:''
  if(source===this.source&&stamp===this.stamp&&stamp!=='')return true
  // Still images always go through a 2D canvas: SVGs are rasterized crisply at up to 1024 px (WebGL cannot upload them reliably), and
  // every still is bounded to the texture limit. Video frames upload directly.
  const vector=!video&&'currentSrc'in source&&/image\/svg|\.svg(\?|#|$)/i.test(source.currentSrc)
  const size=boundMorphSize(vector?Math.max(width,Math.round(width*1024/Math.max(width,height))):width,vector?Math.max(height,Math.round(height*1024/Math.max(width,height))):height,maxEdge);let drawable:TexImageSource=source
  if(!video&&('currentSrc'in source)||size.width!==width||size.height!==height){const stage=staging();stage.width=size.width;stage.height=size.height;const ctx=stage.getContext('2d');if(!ctx)throw Error('INFINIFORM source resize failed');ctx.clearRect(0,0,size.width,size.height);ctx.drawImage(source,0,0,size.width,size.height);drawable=stage}
  this.texture.upload(drawable,size.width,size.height);this.source=source;this.stamp=stamp;this.ratio=width/height
  return true
 }
 dispose(){this.texture.dispose();this.source=null}
}
interface FeedbackTarget{width:number;height:number;textures:[WebGLTexture,WebGLTexture];framebuffers:[WebGLFramebuffer,WebGLFramebuffer];depth:WebGLRenderbuffer;index:number;valid:boolean}
const ROLE_UNITS=INFINIFORM_ROLES.length,FEEDBACK_UNIT=ROLE_UNITS
export class InfiniFormRenderer {
 private scene:ShaderProgram|null=null;private fit:ShaderProgram|null=null;private copy:ShaderProgram|null=null
 private vao:WebGLVertexArrayObject|null=null;private buffer:WebGLBuffer|null=null;private emptyVao:WebGLVertexArrayObject|null=null
 private media:MediaSlot;private assets=new Map<string,MediaSlot>();private text:MippedTexture[];private blank:MippedTexture;private textKey='';private textCanvas:HTMLCanvasElement|null=null;private stage:HTMLCanvasElement|null=null
 private mesh:InfiniFormMesh|null=null;private meshTriangles=0;private feedbackTarget:FeedbackTarget|null=null
 private status:string|null=null;private disposed=false;private uploads=0;private maxEdge:number;private lastPlan:string[]=[]
 private constructor(private canvas:HTMLCanvasElement,private gl:WebGL2RenderingContext,private pool:InfiniFormAssetPool|null){
  this.media=new MediaSlot(gl);this.text=[0,1,2].map(()=>new MippedTexture(gl));this.blank=new MippedTexture(gl);this.maxEdge=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE))
 }
 /** `pool` supplies library assets for roles set to Asset; without it those roles show typography. */
 static create(canvas:HTMLCanvasElement,pool:InfiniFormAssetPool|null=null){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true,preserveDrawingBuffer:true})
  if(!gl)throw Error('INFINIFORM requires WebGL2')
  const r=new InfiniFormRenderer(canvas,gl,pool)
  try{
   const build=(label:string,vertSrc:string,fragSrc:string)=>{const p=ShaderProgram.create(gl,new ShaderCompiler(gl),{label,vertSrc,fragSrc});if(!p.program)throw Error(p.error.log);return p.program}
   r.scene=build('CANVAS/INFINIFORM',INFINIFORM_VERTEX,INFINIFORM_FRAGMENT);r.fit=build('CANVAS/INFINIFORM-FIT',INFINIFORM_FIT_VERTEX,INFINIFORM_FIT_FRAGMENT);r.copy=build('CANVAS/INFINIFORM-COPY',INFINIFORM_FIT_VERTEX,INFINIFORM_COPY_FRAGMENT)
   r.vao=gl.createVertexArray();r.emptyVao=gl.createVertexArray();r.buffer=gl.createBuffer();if(!r.vao||!r.emptyVao||!r.buffer)throw Error('INFINIFORM allocation failed')
   gl.bindVertexArray(r.vao);gl.bindBuffer(gl.ARRAY_BUFFER,r.buffer)
   for(const [attribute,size,offset]of [[0,3,0],[1,2,12],[2,3,20]] as const){gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,INFINIFORM_STRIDE*4,offset)}
   gl.bindVertexArray(null)
   return r
  }catch(e){r.dispose();throw e}
 }
 getStatus(){return this.status}
 inspect(){return{uploads:this.uploads,triangles:this.meshTriangles,status:this.status,programs:this.disposed?0:3,textures:this.disposed?0:2+this.text.length+this.assets.size,assets:[...this.assets.keys()],plan:this.lastPlan,feedback:Boolean(this.feedbackTarget)}}
 private staging=()=>this.stage??=document.createElement('canvas')
 private uploadText(s:CanvasInfiniFormSettings){
  if(s.text===this.textKey)return
  const canvas=this.textCanvas??=document.createElement('canvas')
  for(let style=0;style<3;style++){if(drawInfiniFormText(canvas,style,s.text))this.text[style]!.upload(canvas,canvas.width,canvas.height)}
  this.textKey=s.text
 }
 /** Resolves each role to what is bound for it this frame: a texture (media, asset or typography), a pattern, a solid or nothing. */
 private plan(s:CanvasInfiniFormSettings,mediaReady:boolean){
  const notes:string[]=[],ids=infiniFormAssetIds(s)
  this.pool?.retain(ids)
  for(const id of [...this.assets.keys()])if(!ids.includes(id)){this.assets.get(id)!.dispose();this.assets.delete(id)}
  const ready=new Map<string,MediaSlot>()
  for(const id of ids){
   const source=this.pool?.get(id)??null
   let slot=this.assets.get(id);if(!slot){slot=new MediaSlot(this.gl);this.assets.set(id,slot)}
   const before=slot.stamp;if(slot.update(source,this.maxEdge,this.staging)){ready.set(id,slot);if(slot.stamp!==before)this.uploads++}
   else notes.push(source?'An asset is still loading; its surfaces show typography until it is ready.':'An asset is missing from the media library; its surfaces show typography.')
  }
  const roles=INFINIFORM_ROLES.map(role=>{
   const r=resolveInfiniFormRole(s,role),style=infiniFormTextStyle(role)
   let kind=0,texture:MippedTexture=this.text[style]!,ratio=1.5
   if(r.content==='inherit'){if(mediaReady){texture=this.media.texture;ratio=this.media.ratio}else notes.push('Waiting for the media; its surfaces show typography until it is ready.')}
   else if(r.content==='asset'){const slot=r.assetId?ready.get(r.assetId):null;if(slot){texture=slot.texture;ratio=slot.ratio}}
   else if(r.content==='pattern')kind=1
   else if(r.content==='solid')kind=2
   else if(r.content==='off')kind=3
   return{kind,texture,ratio,treatment:INFINIFORM_TREATMENTS.indexOf(s.palette==='original'&&r.treatment==='palette'?'original':r.treatment),pattern:INFINIFORM_PATTERNS.indexOf(r.pattern),label:`${role}:${r.content}`}
  })
  this.status=notes.length?[...new Set(notes)][0]!:null
  this.lastPlan=roles.map(r=>r.label)
  return roles
 }
 private ensureFeedback(width:number,height:number){
  const gl=this.gl,f=this.feedbackTarget
  if(f&&f.width===width&&f.height===height)return f
  this.releaseFeedback()
  const textures=[0,1].map(()=>{const t=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}) as [WebGLTexture,WebGLTexture]
  const depth=gl.createRenderbuffer()!;gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,width,height)
  const framebuffers=textures.map(t=>{const fb=gl.createFramebuffer()!;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);return fb}) as [WebGLFramebuffer,WebGLFramebuffer]
  const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null)
  this.feedbackTarget={width,height,textures,framebuffers,depth,index:0,valid:false}
  if(!ok){this.releaseFeedback();return null}
  return this.feedbackTarget
 }
 private releaseFeedback(){
  const gl=this.gl,f=this.feedbackTarget;if(!f)return
  f.textures.forEach(t=>gl.deleteTexture(t));f.framebuffers.forEach(b=>gl.deleteFramebuffer(b));gl.deleteRenderbuffer(f.depth);this.feedbackTarget=null
 }
 render({source,settings:s,frame,fitMode,transform,viewport,dpr}:{source:DirectWebGLSource|null;settings:CanvasInfiniFormSettings;frame:InfiniFormFrame;fitMode:CanvasFitMode;transform:DirectWebGLTransform;viewport:{width:number;height:number};dpr:number}){
  const gl=this.gl,scene=this.scene,fit=this.fit,copy=this.copy;if(!scene||!fit||!copy||!this.vao||!this.buffer||!this.emptyVao||gl.isContextLost()||this.disposed)return false
  this.uploadText(s)
  const before=this.media.stamp,mediaReady=this.media.update(source,this.maxEdge,this.staging);if(mediaReady&&this.media.stamp!==before)this.uploads++
  const roles=this.plan(s,mediaReady)
  const edge=Math.min(morphOutputEdge(INFINIFORM_QUALITY,viewport.width,viewport.height),this.maxEdge,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),output=boundMorphSize(viewport.width*Math.max(1,Math.min(2,dpr)),viewport.height*Math.max(1,Math.min(2,dpr)),edge)
  if(this.canvas.width!==output.width)this.canvas.width=output.width;if(this.canvas.height!==output.height)this.canvas.height=output.height
  const [light,dark]=infiniFormPalette(s),duo=[hex(s.light),hex(s.dark)] as const
  const clean=mediaReady&&isInfiniFormClean(s)
  gl.disable(gl.BLEND);gl.clearColor(dark[0],dark[1],dark[2],1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.depthMask(true)
  const useFeedback=!clean&&s.feedback>0&&frame.geometry==='recursion'
  const target=useFeedback?this.ensureFeedback(output.width,output.height):null
  if(!useFeedback&&this.feedbackTarget)this.releaseFeedback()
  if(target&&frame.reset)target.valid=false
  gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.framebuffers[target.index]!:null);gl.viewport(0,0,output.width,output.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  if(!clean){
   const mesh=buildInfiniFormMesh({mode:frame.geometry,depth:s.chamberDepth,twist:s.twist,uv:infiniFormUvPlan(s.placement),quality:'balanced',seed:INFINIFORM_SEED})
   gl.bindVertexArray(this.vao)
   if(mesh!==this.mesh){gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);this.mesh=mesh;this.meshTriangles=mesh.triangles}
   scene.activate()
   roles.forEach((role,unit)=>{role.texture.bind(unit)})
   if(target&&target.valid)gl.activeTexture(gl.TEXTURE0+FEEDBACK_UNIT),gl.bindTexture(gl.TEXTURE_2D,target.textures[1-target.index]!)
   else this.blank.bind(FEEDBACK_UNIT)
   INFINIFORM_ROLES.forEach((_,unit)=>scene.setSampler(`uT${unit}`,unit));scene.setSampler('uFeedback',FEEDBACK_UNIT)
   gl.uniform1iv(scene.getUniform('uKind[0]'),Int32Array.from(roles,r=>r.kind));gl.uniform1iv(scene.getUniform('uTreat[0]'),Int32Array.from(roles,r=>r.treatment));gl.uniform1iv(scene.getUniform('uPat[0]'),Int32Array.from(roles,r=>r.pattern))
   gl.uniform1fv(scene.getUniform('uRatio[0]'),Float32Array.from(roles,r=>r.ratio))
   const aspect=viewport.width/Math.max(1,viewport.height),[proj0,proj1]=infiniFormProjection(frame.pose.fov,aspect,transform.scale),pose=frame.pose
   const [right,up]=rollBasis(pose.right,pose.up,transform.rotation),ch=frame.channels
   scene.setVec3('uEye',...pose.eye);scene.setVec3('uRight',right[0]!,right[1]!,right[2]!);scene.setVec3('uUp',up[0]!,up[1]!,up[2]!);scene.setVec3('uForward',...pose.forward)
   scene.setVec2('uProj',proj0,proj1);scene.setVec2('uShift',2*transform.positionX/100,-2*transform.positionY/100);scene.setVec2('uResolution',output.width,output.height)
   scene.setVec3('uLight',...light);scene.setVec3('uDark',...dark);scene.setVec3('uDuoLight',...duo[0]);scene.setVec3('uDuoDark',...duo[1])
   scene.setInt('uMode',infiniFormModeIndex(frame.geometry));scene.setInt('uPlacement',INFINIFORM_PLACEMENTS.indexOf(s.placement))
   for(const [key,value]of Object.entries({uTime:frame.motion,uDeform:s.deformation,uBass:frame.bass,uFold:ch.fold,uSpace:ch.space,uMirror:ch.mirror,uFlip:ch.flip,uShatter:ch.shatter,uNear:NEAR,uFar:FAR,uTiles:s.tiles,uFlow:s.uvFlow,uInvert:frame.invert,uFlash:frame.flashLevel,uSweep:ch.sweep,uProtect:Number(s.heroProtection),uFlowKick:ch.flowKick,uFeedbackAmount:target&&target.valid?s.feedback:0}))scene.setFloat(key,value)
   gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.vertexCount,Math.max(1,ch.copies))
  }
  if(target){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,output.width,output.height);gl.disable(gl.DEPTH_TEST)
   gl.bindVertexArray(this.emptyVao);copy.activate();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target.textures[target.index]!);copy.setSampler('source',0);gl.drawArrays(gl.TRIANGLES,0,3)
   target.index=1-target.index;target.valid=true
  }
  const original=mediaReady?(clean?1:frame.original):0
  if(original>.000001){
   const w=this.media.ratio>0?this.media.ratio:1,width=1000*w,height=1000
   const factor=fitMode==='cover'?Math.max(viewport.width/width,viewport.height/height):Math.min(viewport.width/width,viewport.height/height)
   gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.bindVertexArray(this.emptyVao);fit.activate();this.media.texture.bind(0);fit.setSampler('source',0)
   fit.setVec2('viewportSize',viewport.width,viewport.height);fit.setVec2('fitSize',fitMode==='stretch'?viewport.width:width*factor,fitMode==='stretch'?viewport.height:height*factor)
   fit.setVec2('position',viewport.width*transform.positionX/100,-viewport.height*transform.positionY/100);fit.setFloat('rotation',transform.rotation*Math.PI/180);fit.setFloat('transformScale',transform.scale);fit.setFloat('alpha',original)
   gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND)
  }
  gl.bindVertexArray(null)
  const error=gl.getError();if(error!==gl.NO_ERROR)throw Error(`INFINIFORM rendering failed (${error})`)
  return true
 }
 dispose(){
  if(this.disposed)return;this.disposed=true
  const gl=this.gl;this.scene?.dispose();this.fit?.dispose();this.copy?.dispose();this.scene=this.fit=this.copy=null
  this.releaseFeedback();this.media.dispose();for(const slot of this.assets.values())slot.dispose();this.assets.clear();this.text.forEach(t=>t.dispose());this.blank.dispose()
  if(this.buffer)gl.deleteBuffer(this.buffer);if(this.vao)gl.deleteVertexArray(this.vao);if(this.emptyVao)gl.deleteVertexArray(this.emptyVao)
  this.buffer=this.vao=this.emptyVao=null;this.mesh=null
  if(this.stage)this.stage.width=this.stage.height=0
  if(this.textCanvas)this.textCanvas.width=this.textCanvas.height=0
 }
}
