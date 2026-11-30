import {ShaderCompiler} from '../../shaders/runtime/ShaderCompiler'
import {ShaderProgram} from '../../shaders/runtime/ShaderProgram'
import {ShaderTexture} from '../../shaders/runtime/ShaderTexture'
import type {CanvasFitMode} from '../../ReactTypes'
import type {DirectWebGLSource,DirectWebGLTransform} from '../CanvasDirectWebGLLayer'
import {boundMorphSize,morphOutputEdge} from '../morph/MorphSettings'
import {isInlayClean,type CanvasInlaySettings} from './InlaySettings'
import type {ContourField,ContourFieldInput} from '../contour/ContourDistance'
import type {InlayFrame} from './InlayPerformance'
import {INLAY_VERTEX,INLAY_FRAGMENT} from './InlayShaders'

export class InlayRenderer {
 private program:ShaderProgram|null=null;private vao:WebGLVertexArrayObject|null=null;private texture:ShaderTexture
 private fieldTexture:WebGLTexture|null=null;private field:ContourField|null=null;private worker:Worker|null=null;private job=0;private timer:ReturnType<typeof setTimeout>|null=null
 private source:DirectWebGLSource|null=null;private sourceStamp='';private fieldKey='';private staging:HTMLCanvasElement|null=null;private disposed=false
 private status:string|null=null;private preparations=0;private uploads=0;private maxEdge:number
 private constructor(private canvas:HTMLCanvasElement,private gl:WebGL2RenderingContext){this.texture=new ShaderTexture(gl);this.maxEdge=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE))}
 static create(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,preserveDrawingBuffer:true})
  if(!gl)throw Error('INLAY requires WebGL2')
  const r=new InlayRenderer(canvas,gl)
  try{
   const p=ShaderProgram.create(gl,new ShaderCompiler(gl),{label:'CANVAS/INLAY',vertSrc:INLAY_VERTEX,fragSrc:INLAY_FRAGMENT});if(!p.program)throw Error(p.error.log);r.program=p.program
   r.vao=gl.createVertexArray();r.fieldTexture=gl.createTexture();if(!r.vao||!r.fieldTexture)throw Error('INLAY allocation failed')
   gl.bindTexture(gl.TEXTURE_2D,r.fieldTexture);for(const name of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,name,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array([-2,0,0,0]));gl.bindTexture(gl.TEXTURE_2D,null)
   return r
  }catch(e){r.dispose();throw e}
 }
 getStatus(){return this.status}
 inspect(){return{preparations:this.preparations,uploads:this.uploads,fieldReady:Boolean(this.field),fieldWidth:this.field?.width??0,fieldHeight:this.field?.height??0,preparationMs:this.field?.preparationMs??0,mask:this.field?.mask??null,status:this.status,textureBytes:this.texture.width*this.texture.height*4+(this.field?this.field.width*this.field.height*16:16),textures:this.disposed?0:2,workers:this.worker?1:0,programs:this.program?1:0}}
 private invalidate(){this.job++;if(this.timer)clearTimeout(this.timer);this.timer=null;this.worker?.terminate();this.worker=null;this.field=null}
 private prepare(source:DirectWebGLSource,width:number,height:number,s:CanvasInlaySettings){
  const key=[width,height,source instanceof HTMLImageElement?source.currentSrc:'canvas',s.mask,s.threshold,s.quality].join(':')
  if(key===this.fieldKey)return
  this.fieldKey=key;this.invalidate();this.status='Preparing source material boundaries; showing the current original.'
  const id=this.job
  this.timer=setTimeout(()=>{
   this.timer=null;if(this.disposed||id!==this.job)return
   try{
    const size=boundMorphSize(width,height,s.quality==='low'?256:s.quality==='high'?768:512);let pixels:Uint8ClampedArray
    if(s.mask==='frame'){pixels=new Uint8ClampedArray(size.width*size.height*4);pixels.fill(255)}
    else{const analysis=document.createElement('canvas');analysis.width=size.width;analysis.height=size.height;const ctx=analysis.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Source analysis unavailable');ctx.drawImage(source,0,0,size.width,size.height);pixels=ctx.getImageData(0,0,size.width,size.height).data;analysis.width=analysis.height=0}
    const input:ContourFieldInput={pixels,width:size.width,height:size.height,mask:s.mask,threshold:s.threshold}
    const worker=new Worker(new URL('../contour/ContourDistance.worker.ts',import.meta.url),{type:'module'});this.worker=worker;this.preparations++
    worker.onmessage=(event:MessageEvent<{id:number;field?:ContourField;error?:string}>)=>{
     if(this.disposed||event.data.id!==this.job)return
     worker.terminate();this.worker=null
     if(event.data.error||!event.data.field){this.status=`Material boundary analysis unavailable: ${event.data.error??'invalid result'}. Showing the original.`;return}
     const field=event.data.field,gl=this.gl
     if(gl.isContextLost())return
     gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.fieldTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,field.width,field.height,0,gl.RGBA,gl.FLOAT,field.data)
     if(gl.getError()!==gl.NO_ERROR){this.status='Material boundary field allocation unavailable. Showing the original.';return}
     this.field={...field,data:new Float32Array(0)};this.status=!field.hasBoundary?'No stable boundary at this analysis scale; using direct coverage gradients.':field.opaque&&s.mask==='alpha'?'Opaque source: full-frame material. Choose luminance explicitly for tonal regions.':null
    }
    worker.onerror=()=>{if(id!==this.job)return;worker.terminate();this.worker=null;this.status='Material boundary worker unavailable. Showing the original source.'}
    worker.postMessage({id,input},[pixels.buffer])
   }catch{this.status='This source cannot be analyzed (empty, unreadable or cross-origin). Showing the original source.'}
  },100)
 }
 render({source,settings:s,frame,fitMode,transform,viewport,dpr}:{source:DirectWebGLSource|null;settings:CanvasInlaySettings;frame:InlayFrame;fitMode:CanvasFitMode;transform:DirectWebGLTransform;viewport:{width:number;height:number};dpr:number}){
  const gl=this.gl,p=this.program;if(!source||!p||gl.isContextLost()||this.disposed)return false
  const video='videoWidth'in source;if(video&&(source.readyState<2||source.seeking))return false
  const width=video?source.videoWidth:'naturalWidth'in source?source.naturalWidth:source.width,height=video?source.videoHeight:'naturalHeight'in source?source.naturalHeight:source.height
  if(!width||!height)return false
  const dynamic=video||'getContext'in source
  const decoded=video?source.getVideoPlaybackQuality?.().totalVideoFrames??0:0
  const stamp=video?`${width}:${height}:${decoded>0?decoded:source.currentTime}`:'naturalWidth'in source?`${width}:${height}:${source.currentSrc}`:''
  if(source!==this.source||(!video&&stamp!==this.sourceStamp)){this.invalidate();this.fieldKey=''}
  if(source!==this.source||stamp!==this.sourceStamp||stamp===''){
   const size=boundMorphSize(width,height,this.maxEdge);let drawable=source
   if(size.width!==width||size.height!==height){const stage=this.staging??=document.createElement('canvas');stage.width=size.width;stage.height=size.height;const ctx=stage.getContext('2d');if(!ctx)throw Error('INLAY source resize failed');ctx.clearRect(0,0,size.width,size.height);ctx.drawImage(source,0,0,size.width,size.height);drawable=stage}
   gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
   if('videoWidth'in drawable||'naturalWidth'in drawable)this.texture.uploadImage(drawable)
   else{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);this.texture.uploadCanvas(drawable);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
   this.source=source;this.sourceStamp=stamp;this.uploads++
  }
  const clean=isInlayClean(s)||frame.amount<=.000001
  if(!clean&&!dynamic)this.prepare(source,width,height,s)
  if(dynamic)this.status='Dynamic sources use live alpha/luminance gradients; no per-frame distance-field preparation.'
  const edge=Math.min(morphOutputEdge(s.quality,viewport.width,viewport.height),this.maxEdge,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),output=boundMorphSize(viewport.width*Math.max(1,Math.min(2,dpr)),viewport.height*Math.max(1,Math.min(2,dpr)),edge)
  if(this.canvas.width!==output.width)this.canvas.width=output.width;if(this.canvas.height!==output.height)this.canvas.height=output.height
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,output.width,output.height);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
  gl.bindVertexArray(this.vao);p.activate();this.texture.bind(0);p.setSampler('source',0)
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.fieldTexture);p.setSampler('field',1)
  const fit=fitMode==='cover'?Math.max(viewport.width/width,viewport.height/height):Math.min(viewport.width/width,viewport.height/height)
  p.setVec2('viewportSize',viewport.width,viewport.height);p.setVec2('fitSize',fitMode==='stretch'?viewport.width:width*fit,fitMode==='stretch'?viewport.height:height*fit)
  p.setVec2('position',viewport.width*transform.positionX/100,-viewport.height*transform.positionY/100);p.setFloat('rotation',transform.rotation*Math.PI/180);p.setFloat('transformScale',transform.scale)
  const field=this.field;p.setInt('fieldReady',Number(!dynamic&&Boolean(field?.hasBoundary)));p.setInt('preparing',Number(!clean&&!dynamic&&!field));p.setVec2('domainSize',field?.width??1,field?.height??1);p.setVec2('sourceSize',field?.sourceWidth??1,field?.sourceHeight??1);p.setVec2('imageSize',width,height);p.setFloat('padding',field?.padding??0)
  for(const [key,value]of Object.entries({amount:clean?0:frame.amount,motion:frame.motion,hit:frame.hit,accent:frame.accent,energy:frame.energy,identity:s.identity,threshold:s.threshold,softness:s.softness,detail:s.detail,boundary:s.boundary,flowDirection:s.flowDirection*Math.PI/180,turbulence:s.turbulence,waveSpread:s.waveSpread,phaseSeparation:s.phaseSeparation,reflectivity:s.reflectivity,roughness:s.roughness,thermalContrast:s.thermalContrast,spectralSpacing:s.spectralSpacing,plasmaInteraction:s.plasmaInteraction,brightness:s.brightness,emission:s.emission,seed:(s.seed%997)/997}))p.setFloat(key,value)
  p.setInt('maskMode',['alpha','luminance','inverted','frame'].indexOf(s.mask));p.setInt('presentation',Number(s.presentation==='mask-only'));p.setInt('colorTreatment',Number(s.colorTreatment==='replacement'));p.setInt('palette',['source','mono','custom'].indexOf(s.palette));p.setInt('octaves',s.quality==='low'?2:3)
  const rgb=(hex:string)=>[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255] as const
  p.setVec3('primaryColor',...rgb(s.primary));p.setVec3('secondaryColor',...rgb(s.secondary));p.setVec3('accentColor',...rgb(s.accent))
  gl.uniform1fv(p.getUniform('weights[0]'),frame.weights);gl.uniform1fv(p.getUniform('materials[0]'),frame.materials);gl.uniform4fv(p.getUniform('echoes[0]'),frame.echoes)
  gl.drawArrays(gl.TRIANGLES,0,3);const error=gl.getError();if(error!==gl.NO_ERROR)throw Error(`INLAY rendering failed (${error})`)
  return true
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.invalidate();this.program?.dispose();this.program=null;this.texture.dispose();this.gl.deleteTexture(this.fieldTexture);this.gl.deleteVertexArray(this.vao);this.fieldTexture=this.vao=null;this.source=null;if(this.staging)this.staging.width=this.staging.height=0}
}
