import {ShaderCompiler} from '../../shaders/runtime/ShaderCompiler'
import {ShaderProgram} from '../../shaders/runtime/ShaderProgram'
import {ShaderTexture} from '../../shaders/runtime/ShaderTexture'
import type {CanvasFitMode} from '../../ReactTypes'
import type {DirectWebGLSource,DirectWebGLTransform} from '../CanvasDirectWebGLLayer'
import {boundMorphSize,morphOutputEdge} from '../morph/MorphSettings'
import {ERODE_MAX_PIECES,type ErodePieceField,type ErodePieceInput} from './ErodePieces'
import type {ErodeFrame} from './ErodePerformance'
import {isErodeClean,type CanvasErodeSettings} from './ErodeSettings'
import {ERODE_FRAGMENT,ERODE_VERTEX} from './ErodeShaders'

/** Piece boxes for the shader: box centre and half size, in source UVs with y up (the field's rows run top-down). */
export function erodePieceBoxes(field:Pick<ErodePieceField,'pieces'>):Float32Array{
 const out=new Float32Array(ERODE_MAX_PIECES*4)
 field.pieces.slice(0,ERODE_MAX_PIECES).forEach((p,i)=>out.set([(p.x0+p.x1)/2,1-(p.y0+p.y1)/2,(p.x1-p.x0)/2,(p.y1-p.y0)/2],i*4))
 return out
}

export class ErodeRenderer {
 private program:ShaderProgram|null=null;private vao:WebGLVertexArrayObject|null=null;private texture:ShaderTexture
 private fieldTexture:WebGLTexture|null=null;private field:Omit<ErodePieceField,'data'>|null=null;private boxes:Float32Array=new Float32Array(ERODE_MAX_PIECES*4)
 private fieldKey='';private job=0;private worker:Worker|null=null;private timer:ReturnType<typeof setTimeout>|null=null
 private source:DirectWebGLSource|null=null;private sourceStamp='';private staging:HTMLCanvasElement|null=null;private disposed=false
 private status:string|null=null;private preparations=0;private uploads=0;private maxEdge:number;private started=performance.now()
 private constructor(private canvas:HTMLCanvasElement,private gl:WebGL2RenderingContext){this.texture=new ShaderTexture(gl);this.maxEdge=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE))}
 static create(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,preserveDrawingBuffer:true})
  if(!gl)throw Error('ERODE requires WebGL2')
  const r=new ErodeRenderer(canvas,gl)
  try{
   const p=ShaderProgram.create(gl,new ShaderCompiler(gl),{label:'CANVAS/ERODE',vertSrc:ERODE_VERTEX,fragSrc:ERODE_FRAGMENT});if(!p.program)throw Error(p.error.log);r.program=p.program
   r.vao=gl.createVertexArray();r.fieldTexture=gl.createTexture();if(!r.vao||!r.fieldTexture)throw Error('ERODE allocation failed')
   gl.bindTexture(gl.TEXTURE_2D,r.fieldTexture)
   for(const name of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,name,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));gl.bindTexture(gl.TEXTURE_2D,null)
   return r
  }catch(e){r.dispose();throw e}
 }
 getStatus(){return this.status}
 inspect(){return{preparations:this.preparations,uploads:this.uploads,fieldReady:Boolean(this.field),pieces:this.field?.pieces.length??0,fieldWidth:this.field?.width??0,fieldHeight:this.field?.height??0,preparationMs:this.field?.preparationMs??0,status:this.status,textures:this.disposed?0:2,workers:this.worker?1:0,programs:this.program?1:0}}
 private invalidate(){this.job++;if(this.timer)clearTimeout(this.timer);this.timer=null;this.worker?.terminate();this.worker=null;this.field=null}
 private prepare(source:DirectWebGLSource,width:number,height:number,s:CanvasErodeSettings){
  const url=source instanceof HTMLImageElement?source.currentSrc||source.src:'canvas'
  const key=[url,width,height,s.mask,s.threshold,s.quality].join(':')
  if(key===this.fieldKey)return
  this.fieldKey=key;this.invalidate();this.status='Finding the pieces of this artwork; showing the original until they are ready.'
  const id=this.job
  this.timer=setTimeout(()=>{
   this.timer=null;if(this.disposed||id!==this.job)return
   try{
    const size=boundMorphSize(width,height,s.quality==='low'?384:s.quality==='high'?1024:768)
    const analysis=document.createElement('canvas');analysis.width=size.width;analysis.height=size.height
    const ctx=analysis.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Source analysis unavailable')
    ctx.drawImage(source,0,0,size.width,size.height);const pixels=ctx.getImageData(0,0,size.width,size.height).data;analysis.width=analysis.height=0
    const input:ErodePieceInput={pixels,width:size.width,height:size.height,mask:s.mask,threshold:s.threshold}
    const worker=new Worker(new URL('./ErodePieces.worker.ts',import.meta.url),{type:'module'});this.worker=worker;this.preparations++
    worker.onmessage=(event:MessageEvent<{id:number;field?:ErodePieceField;error?:string}>)=>{
     if(this.disposed||event.data.id!==id)return
     worker.terminate();this.worker=null
     const field=event.data.field
     if(event.data.error||!field){this.status=`Piece analysis unavailable: ${event.data.error??'invalid result'}. Showing the original.`;return}
     const gl=this.gl;if(gl.isContextLost())return
     gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.fieldTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,field.width,field.height,0,gl.RGBA,gl.UNSIGNED_BYTE,field.data)
     if(gl.getError()!==gl.NO_ERROR){this.status='Piece field allocation unavailable. Showing the original.';return}
     const {data:_data,...meta}=field;this.field=meta;this.boxes=erodePieceBoxes(field)
     this.status=field.pieces.length===0?'No shapes found at this mask threshold. Try Luminance, Inverted or a different threshold.':null
    }
    worker.onerror=()=>{if(id!==this.job)return;worker.terminate();this.worker=null;this.status='Piece analysis worker unavailable. Showing the original.'}
    worker.postMessage({id,input},[pixels.buffer])
   }catch{this.status='This image cannot be analyzed (empty, unreadable or cross-origin). Showing the original.'}
  },100)
 }
 render({source,settings:s,frame,fitMode,transform,viewport,dpr}:{source:DirectWebGLSource|null;settings:CanvasErodeSettings;frame:ErodeFrame;fitMode:CanvasFitMode;transform:DirectWebGLTransform;viewport:{width:number;height:number};dpr:number}){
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
   if(size.width!==width||size.height!==height){const stage=this.staging??=document.createElement('canvas');stage.width=size.width;stage.height=size.height;const ctx=stage.getContext('2d');if(!ctx)throw Error('ERODE source resize failed');ctx.clearRect(0,0,size.width,size.height);ctx.drawImage(source,0,0,size.width,size.height);drawable=stage}
   gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
   if('videoWidth'in drawable||'naturalWidth'in drawable)this.texture.uploadImage(drawable)
   else{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);this.texture.uploadCanvas(drawable);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
   this.source=source;this.sourceStamp=stamp;this.uploads++
  }
  const clean=isErodeClean(s)||frame.amount<=.000001
  if(!clean&&!dynamic)this.prepare(source,width,height,s)
  if(dynamic)this.status='ERODE supports still images and SVG. Video and live sources are shown with the film and lens layers only.'
  const edge=Math.min(morphOutputEdge(s.quality,viewport.width,viewport.height),this.maxEdge,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),output=boundMorphSize(viewport.width*Math.max(1,Math.min(2,dpr)),viewport.height*Math.max(1,Math.min(2,dpr)),edge)
  if(this.canvas.width!==output.width)this.canvas.width=output.width;if(this.canvas.height!==output.height)this.canvas.height=output.height
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,output.width,output.height);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
  gl.bindVertexArray(this.vao);p.activate();this.texture.bind(0);p.setSampler('source',0)
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.fieldTexture);p.setSampler('pieceField',1)
  const fit=fitMode==='cover'?Math.max(viewport.width/width,viewport.height/height):Math.min(viewport.width/width,viewport.height/height)
  p.setVec2('viewportSize',viewport.width,viewport.height);p.setVec2('fitSize',fitMode==='stretch'?viewport.width:width*fit,fitMode==='stretch'?viewport.height:height*fit)
  p.setVec2('position',viewport.width*transform.positionX/100,-viewport.height*transform.positionY/100);p.setFloat('rotation',transform.rotation*Math.PI/180);p.setFloat('transformScale',transform.scale)
  p.setVec2('imageSize',width,height);p.setVec2('fieldSize',this.field?.width??1,this.field?.height??1)
  const ready=Boolean(this.field&&!dynamic)
  p.setInt('fieldReady',Number(ready));p.setInt('pieceCount',ready?Math.min(ERODE_MAX_PIECES,this.field!.pieces.length):0);p.setInt('taps',s.quality==='low'?2:6)
  const tint=[parseInt(s.tint.slice(1,3),16)/255,parseInt(s.tint.slice(3,5),16)/255,parseInt(s.tint.slice(5,7),16)/255] as const
  p.setVec3('tint',...tint)
  for(const [key,value]of Object.entries({amount:clean?0:frame.amount,motion:frame.motion,split:frame.split,flash:frame.flash,energy:frame.energy,time:(performance.now()-this.started)/1000,seed:(s.seed%997)/997,edgeBias:s.edgeBias,grunge:s.grunge,grain:s.grain,dust:s.dust,flicker:s.flicker,bloom:s.bloom,softness:s.softness,smearLength:s.smearLength,smearAngle:s.smearAngle*Math.PI/180}))p.setFloat(key,value)
  gl.uniform4fv(p.getUniform('pieceBox[0]'),this.boxes);gl.uniform4fv(p.getUniform('pieceA[0]'),frame.pieceA);gl.uniform4fv(p.getUniform('pieceB[0]'),frame.pieceB)
  gl.drawArrays(gl.TRIANGLES,0,3);const error=gl.getError();if(error!==gl.NO_ERROR)throw Error(`ERODE rendering failed (${error})`)
  return true
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.invalidate();this.program?.dispose();this.program=null;this.texture.dispose();this.gl.deleteTexture(this.fieldTexture);this.gl.deleteVertexArray(this.vao);this.fieldTexture=this.vao=null;this.source=null;if(this.staging)this.staging.width=this.staging.height=0}
}
