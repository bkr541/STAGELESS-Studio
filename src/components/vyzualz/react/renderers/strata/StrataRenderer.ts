import {ShaderCompiler} from '../../shaders/runtime/ShaderCompiler'
import {ShaderProgram} from '../../shaders/runtime/ShaderProgram'
import {ShaderTexture} from '../../shaders/runtime/ShaderTexture'
import type {CanvasFitMode} from '../../ReactTypes'
import type {DirectWebGLSource,DirectWebGLTransform} from '../CanvasDirectWebGLLayer'
import {boundMorphSize,morphOutputEdge} from '../morph/MorphSettings'
import type {ContourField,ContourFieldInput} from '../contour/ContourDistance'
import {estimateStrataDepth,strataShapeDepth,type StrataDepthMap} from './StrataDepth'
import type {StrataFrame} from './StrataPerformance'
import {STRATA_PALETTE_STOPS,isStrataClean,type CanvasStrataSettings,type StrataPalette} from './StrataSettings'
import {STRATA_FRAGMENT,STRATA_VERTEX} from './StrataShaders'

const hex=(value:string)=>[parseInt(value.slice(1,3),16)/255,parseInt(value.slice(3,5),16)/255,parseInt(value.slice(5,7),16)/255]
/** Five sRGB stops for a palette; Custom runs black → primary → secondary → accent → white-hot accent. */
export function strataPaletteStops(palette:StrataPalette,s:Pick<CanvasStrataSettings,'primary'|'secondary'|'accent'>):Float32Array{
 const stops=palette==='custom'?['#000000',s.primary,s.secondary,s.accent,s.accent]:STRATA_PALETTE_STOPS[palette]
 const out=new Float32Array(15);stops.forEach((stop,i)=>out.set(hex(stop),i*3))
 if(palette==='custom')for(let c=0;c<3;c++)out[12+c]=Math.min(1,out[12+c]!*.6+.4)
 return out
}

/** Whether a still has meaningful transparency (SVG, cut-outs): those take shape depth in Auto, since a depth model sees only a flat graphic. */
function hasTransparency(source:DirectWebGLSource,width:number,height:number){
 const probe=document.createElement('canvas'),size=boundMorphSize(width,height,64);probe.width=size.width;probe.height=size.height
 const ctx=probe.getContext('2d',{willReadFrequently:true});if(!ctx)return false
 ctx.drawImage(source,0,0,size.width,size.height);const pixels=ctx.getImageData(0,0,size.width,size.height).data;probe.width=probe.height=0
 let clear=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]!<250)clear++
 return clear/(pixels.length/4)>.02
}

export class StrataRenderer {
 private program:ShaderProgram|null=null;private vao:WebGLVertexArrayObject|null=null;private texture:ShaderTexture
 private depthTexture:WebGLTexture|null=null;private depth:StrataDepthMap|null=null;private depthKey='';private job=0;private worker:Worker|null=null;private timer:ReturnType<typeof setTimeout>|null=null
 private source:DirectWebGLSource|null=null;private sourceStamp='';private staging:HTMLCanvasElement|null=null;private disposed=false
 private status:string|null=null;private preparations=0;private uploads=0;private maxEdge:number
 private constructor(private canvas:HTMLCanvasElement,private gl:WebGL2RenderingContext){this.texture=new ShaderTexture(gl);this.maxEdge=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE))}
 static create(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,preserveDrawingBuffer:true})
  if(!gl)throw Error('STRATA requires WebGL2')
  const r=new StrataRenderer(canvas,gl)
  try{
   const p=ShaderProgram.create(gl,new ShaderCompiler(gl),{label:'CANVAS/STRATA',vertSrc:STRATA_VERTEX,fragSrc:STRATA_FRAGMENT});if(!p.program)throw Error(p.error.log);r.program=p.program
   r.vao=gl.createVertexArray();r.depthTexture=gl.createTexture();if(!r.vao||!r.depthTexture)throw Error('STRATA allocation failed')
   gl.bindTexture(gl.TEXTURE_2D,r.depthTexture)
   for(const name of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,name,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,1,1,0,gl.RED,gl.FLOAT,new Float32Array([.5]));gl.bindTexture(gl.TEXTURE_2D,null)
   return r
  }catch(e){r.dispose();throw e}
 }
 getStatus(){return this.status}
 inspect(){return{preparations:this.preparations,uploads:this.uploads,depthReady:Boolean(this.depth),depthMethod:this.depth?.method??null,depthWidth:this.depth?.width??0,depthHeight:this.depth?.height??0,preparationMs:this.depth?.preparationMs??0,status:this.status,textures:this.disposed?0:2,workers:this.worker?1:0,programs:this.program?1:0}}
 private invalidate(){this.job++;if(this.timer)clearTimeout(this.timer);this.timer=null;this.worker?.terminate();this.worker=null;this.depth=null}
 private upload(map:StrataDepthMap){
  const gl=this.gl;if(gl.isContextLost())return
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.depthTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,map.width,map.height,0,gl.RED,gl.FLOAT,map.data)
  if(gl.getError()!==gl.NO_ERROR){this.status='Depth texture allocation unavailable. Showing the brightness stand-in.';return}
  this.depth={...map,data:new Float32Array(0)}
  this.status=null
 }
 private prepare(source:DirectWebGLSource,width:number,height:number,s:CanvasStrataSettings){
  const url=source instanceof HTMLImageElement?source.currentSrc||source.src:'canvas'
  const key=[url,width,height,s.depthSource,s.quality].join(':')
  if(key===this.depthKey)return
  this.depthKey=key;this.invalidate()
  if(s.depthSource==='luminance'){this.status=null;return}
  this.status='Estimating depth for this image; showing a brightness stand-in until it is ready.'
  const id=this.job
  this.timer=setTimeout(()=>{
   this.timer=null;if(this.disposed||id!==this.job)return
   try{
    const shape=s.depthSource==='shape'||(s.depthSource==='auto'&&hasTransparency(source,width,height))
    if(!shape){
     this.preparations++
     estimateStrataDepth(`${url}:${width}x${height}`,source,width,height).then(map=>{if(!this.disposed&&id===this.job)this.upload(map)})
      .catch(error=>{if(!this.disposed&&id===this.job)this.status=`Depth estimation unavailable (${error instanceof Error?error.message:String(error)}). Showing the brightness stand-in.`})
     return
    }
    const size=boundMorphSize(width,height,s.quality==='low'?256:s.quality==='high'?768:512)
    const analysis=document.createElement('canvas');analysis.width=size.width;analysis.height=size.height
    const ctx=analysis.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Source analysis unavailable')
    ctx.drawImage(source,0,0,size.width,size.height);const pixels=ctx.getImageData(0,0,size.width,size.height).data;analysis.width=analysis.height=0
    const input:ContourFieldInput={pixels,width:size.width,height:size.height,mask:'alpha',threshold:.5}
    const worker=new Worker(new URL('../contour/ContourDistance.worker.ts',import.meta.url),{type:'module'});this.worker=worker;this.preparations++
    worker.onmessage=(event:MessageEvent<{id:number;field?:ContourField;error?:string}>)=>{
     if(this.disposed||event.data.id!==id)return
     worker.terminate();this.worker=null
     if(event.data.error||!event.data.field){this.status=`Shape depth unavailable: ${event.data.error??'invalid result'}. Showing the brightness stand-in.`;return}
     this.upload(strataShapeDepth(event.data.field))
    }
    worker.onerror=()=>{if(id!==this.job)return;worker.terminate();this.worker=null;this.status='Shape depth worker unavailable. Showing the brightness stand-in.'}
    worker.postMessage({id,input},[pixels.buffer])
   }catch{this.status='This image cannot be analyzed (empty, unreadable or cross-origin). Showing the brightness stand-in.'}
  },100)
 }
 render({source,settings:s,frame,fitMode,transform,viewport,dpr}:{source:DirectWebGLSource|null;settings:CanvasStrataSettings;frame:StrataFrame;fitMode:CanvasFitMode;transform:DirectWebGLTransform;viewport:{width:number;height:number};dpr:number}){
  const gl=this.gl,p=this.program;if(!source||!p||gl.isContextLost()||this.disposed)return false
  const video='videoWidth'in source;if(video&&(source.readyState<2||source.seeking))return false
  const width=video?source.videoWidth:'naturalWidth'in source?source.naturalWidth:source.width,height=video?source.videoHeight:'naturalHeight'in source?source.naturalHeight:source.height
  if(!width||!height)return false
  const dynamic=video||'getContext'in source
  const decoded=video?source.getVideoPlaybackQuality?.().totalVideoFrames??0:0
  const stamp=video?`${width}:${height}:${decoded>0?decoded:source.currentTime}`:'naturalWidth'in source?`${width}:${height}:${source.currentSrc}`:''
  if(source!==this.source||(!video&&stamp!==this.sourceStamp)){this.invalidate();this.depthKey=''}
  if(source!==this.source||stamp!==this.sourceStamp||stamp===''){
   const size=boundMorphSize(width,height,this.maxEdge);let drawable=source
   if(size.width!==width||size.height!==height){const stage=this.staging??=document.createElement('canvas');stage.width=size.width;stage.height=size.height;const ctx=stage.getContext('2d');if(!ctx)throw Error('STRATA source resize failed');ctx.clearRect(0,0,size.width,size.height);ctx.drawImage(source,0,0,size.width,size.height);drawable=stage}
   gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
   if('videoWidth'in drawable||'naturalWidth'in drawable)this.texture.uploadImage(drawable)
   else{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);this.texture.uploadCanvas(drawable);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
   this.source=source;this.sourceStamp=stamp;this.uploads++
  }
  const clean=isStrataClean(s)||frame.amount<=.000001
  if(!clean&&!dynamic)this.prepare(source,width,height,s)
  if(dynamic)this.status='STRATA supports still images and SVG. Video and live sources use the brightness stand-in.'
  const edge=Math.min(morphOutputEdge(s.quality,viewport.width,viewport.height),this.maxEdge,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),output=boundMorphSize(viewport.width*Math.max(1,Math.min(2,dpr)),viewport.height*Math.max(1,Math.min(2,dpr)),edge)
  if(this.canvas.width!==output.width)this.canvas.width=output.width;if(this.canvas.height!==output.height)this.canvas.height=output.height
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,output.width,output.height);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
  gl.bindVertexArray(this.vao);p.activate();this.texture.bind(0);p.setSampler('source',0)
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.depthTexture);p.setSampler('depthMap',1)
  const fit=fitMode==='cover'?Math.max(viewport.width/width,viewport.height/height):Math.min(viewport.width/width,viewport.height/height)
  p.setVec2('viewportSize',viewport.width,viewport.height);p.setVec2('fitSize',fitMode==='stretch'?viewport.width:width*fit,fitMode==='stretch'?viewport.height:height*fit)
  p.setVec2('position',viewport.width*transform.positionX/100,-viewport.height*transform.positionY/100);p.setFloat('rotation',transform.rotation*Math.PI/180);p.setFloat('transformScale',transform.scale)
  p.setVec2('imageSize',width,height);p.setVec2('depthSize',this.depth?.width??1,this.depth?.height??1)
  p.setInt('depthMode',this.depth&&!dynamic?1:2);p.setInt('invertDepth',Number(s.invert))
  for(const [key,value]of Object.entries({amount:clean?0:frame.amount,near:s.near,far:s.far,gamma:s.gamma,detail:s.detail,exposure:s.exposure,bands:s.bands,bandSoftness:s.bandSoftness,rimLight:s.rimLight,bloom:s.bloom,parallax:s.parallax,focusWidth:s.focusWidth,waveSpread:s.waveSpread,motion:frame.motion,pump:frame.pump,inversion:frame.inversion,energy:frame.energy,build:frame.build,paletteBlend:frame.paletteBlend}))p.setFloat(key,value)
  gl.uniform3fv(p.getUniform('paletteA[0]'),strataPaletteStops(frame.palette,s));gl.uniform3fv(p.getUniform('paletteB[0]'),strataPaletteStops(frame.previousPalette,s))
  gl.uniform1fv(p.getUniform('weights[0]'),frame.weights);gl.uniform2fv(p.getUniform('waves[0]'),frame.waves)
  gl.drawArrays(gl.TRIANGLES,0,3);const error=gl.getError();if(error!==gl.NO_ERROR)throw Error(`STRATA rendering failed (${error})`)
  return true
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.invalidate();this.program?.dispose();this.program=null;this.texture.dispose();this.gl.deleteTexture(this.depthTexture);this.gl.deleteVertexArray(this.vao);this.depthTexture=this.vao=null;this.source=null;if(this.staging)this.staging.width=this.staging.height=0}
}
