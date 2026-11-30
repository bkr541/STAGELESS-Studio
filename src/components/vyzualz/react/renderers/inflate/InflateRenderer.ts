import {ShaderCompiler} from '../../shaders/runtime/ShaderCompiler'
import {ShaderProgram} from '../../shaders/runtime/ShaderProgram'
import {ShaderTexture} from '../../shaders/runtime/ShaderTexture'
import type {CanvasFitMode} from '../../ReactTypes'
import type {DirectWebGLSource,DirectWebGLTransform} from '../CanvasDirectWebGLLayer'
import {boundMorphSize,morphOutputEdge} from '../morph/MorphSettings'
import {inflateBudget,isInflateClean,type CanvasInflateSettings} from './InflateSettings'
import type {InflateMesh,InflateGeometryInput} from './InflateGeometry'
import type {InflateFrame} from './InflatePerformance'
import {INFLATE_VERTEX,INFLATE_FRAGMENT,INFLATE_CLEAN_VERTEX,INFLATE_CLEAN_FRAGMENT} from './InflateShaders'
export class InflateRenderer {
 private program:ShaderProgram|null=null;private cleanProgram:ShaderProgram|null=null;private vao:WebGLVertexArrayObject|null=null;private cleanVao:WebGLVertexArrayObject|null=null;private vertices:WebGLBuffer|null=null;private indices:WebGLBuffer|null=null;private texture:ShaderTexture
 private mesh:InflateMesh|null=null;private source:DirectWebGLSource|null=null;private stamp='';private meshKey='';private staging:HTMLCanvasElement|null=null;private worker:Worker|null=null;private timer:ReturnType<typeof setTimeout>|null=null;private job=0;private disposed=false;private status:string|null=null;private preparations=0;private uploads=0;private maxEdge:number;private vertexCount=0;private indexCount=0;private bufferBytes=0;private yaw=0
 private constructor(private canvas:HTMLCanvasElement,private gl:WebGL2RenderingContext){this.texture=new ShaderTexture(gl);this.maxEdge=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS))}
 static create(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true,preserveDrawingBuffer:true});if(!gl)throw Error('INFLATE requires WebGL2')
  const r=new InflateRenderer(canvas,gl)
  try{
   const compile=(label:string,vertSrc:string,fragSrc:string)=>{const p=ShaderProgram.create(gl,new ShaderCompiler(gl),{label,vertSrc,fragSrc});if(!p.program)throw Error(p.error.log);return p.program}
   r.program=compile('CANVAS/INFLATE',INFLATE_VERTEX,INFLATE_FRAGMENT);r.cleanProgram=compile('CANVAS/INFLATE/Clean',INFLATE_CLEAN_VERTEX,INFLATE_CLEAN_FRAGMENT)
   r.vao=gl.createVertexArray();r.cleanVao=gl.createVertexArray();r.vertices=gl.createBuffer();r.indices=gl.createBuffer();if(!r.vao||!r.cleanVao||!r.vertices||!r.indices)throw Error('INFLATE allocation failed')
   gl.bindVertexArray(r.vao);gl.bindBuffer(gl.ARRAY_BUFFER,r.vertices);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,r.indices)
   for(const [location,size,offset]of [[0,3,0],[1,3,12],[2,2,24]]){gl.enableVertexAttribArray(location!);gl.vertexAttribPointer(location!,size!,gl.FLOAT,false,32,offset!)}gl.bindVertexArray(null);return r
  }catch(error){r.dispose();throw error}
 }
 getStatus(){return this.status}
 inspect(){return{preparations:this.preparations,uploads:this.uploads,meshReady:Boolean(this.mesh),vertices:this.vertexCount,triangles:this.indexCount/3,preparationMs:this.mesh?.preparationMs??0,mask:this.mesh?.mask??null,missedComponents:this.mesh?.missedComponents??0,analysis:this.mesh?.analysis??null,grid:this.mesh?.grid??null,bufferBytes:this.bufferBytes,textureBytes:this.texture.width*this.texture.height*4,workers:this.worker?1:0,programs:this.program?2:0,yaw:this.yaw,status:this.status}}
 private invalidate(){this.job++;if(this.timer)clearTimeout(this.timer);this.timer=null;this.worker?.terminate();this.worker=null;this.mesh=null;this.indexCount=this.vertexCount=0}
 private prepare(source:DirectWebGLSource,width:number,height:number,s:CanvasInflateSettings,dynamic:boolean){
  const detail=s.geometryDetail==='auto'?s.quality:s.geometryDetail,mode=dynamic?'frame':s.mask,key=[width,height,mode,s.threshold,s.profile,s.roundness,s.minimumIsland,detail].join(':')
  if(this.meshKey===key)return
  this.meshKey=key;this.invalidate();this.status='Preparing source volume; showing the current original.';const id=this.job
  this.timer=setTimeout(()=>{this.timer=null;if(this.disposed||id!==this.job)return
   try{
    const size=boundMorphSize(width,height,inflateBudget(detail).analysis);let pixels:Uint8ClampedArray
    if(mode==='frame'){pixels=new Uint8ClampedArray(size.width*size.height*4);pixels.fill(255)}else{const c=document.createElement('canvas');c.width=size.width;c.height=size.height;const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Source mask unavailable');ctx.drawImage(source,0,0,size.width,size.height);pixels=ctx.getImageData(0,0,size.width,size.height).data;c.width=c.height=0}
    const input:InflateGeometryInput={pixels,width:size.width,height:size.height,mask:mode,threshold:s.threshold,profile:s.profile,roundness:s.roundness,minimumIsland:s.minimumIsland,detail}
    const worker=new Worker(new URL('./InflateGeometry.worker.ts',import.meta.url),{type:'module'});this.worker=worker;this.preparations++
    worker.onmessage=(event:MessageEvent<{id:number;mesh?:InflateMesh;error?:string}>)=>{if(this.disposed||event.data.id!==this.job)return;worker.terminate();this.worker=null
     const m=event.data.mesh;if(!m||event.data.error){this.status=`Volume unavailable: ${event.data.error??'invalid result'}. Showing the original.`;return}
     if(!m.indices.length){this.mesh=m;this.status='The selected geometry mask is empty. Showing the original source.';return}
     const gl=this.gl;if(gl.isContextLost())return;gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.vertices);gl.bufferData(gl.ARRAY_BUFFER,m.vertices,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW)
     if(gl.getError()!==gl.NO_ERROR){this.status='Volume allocation unavailable. Showing the original.';return}
     this.vertexCount=m.vertices.length/8;this.indexCount=m.indices.length;this.bufferBytes=m.vertices.byteLength+m.indices.byteLength;this.mesh={...m,vertices:new Float32Array(0),indices:new Uint32Array(0)}
     this.status=dynamic?'Video/dynamic sources use a full-frame pillow; dynamic alpha/luminance remeshing is unavailable.':m.missedComponents?`${m.missedComponents} small region(s) were below this geometry grid. Increase Geometry Detail.`:m.removedIslands?`${m.removedIslands} island(s) removed by Minimum Island Area.`:`Geometry uses ${m.grid[0]} × ${m.grid[1]} cells. Thin strokes and tight holes may be simplified; increase Geometry Detail when needed.`
    }
    worker.onerror=()=>{if(id!==this.job)return;worker.terminate();this.worker=null;this.status='Volume worker unavailable. Showing the original source.'};worker.postMessage({id,input},[pixels.buffer])
   }catch{this.status='The source mask cannot be read. Showing the original source.'}
  },125)
 }
 render({source,settings:s,frame:f,fitMode,transform,viewport,dpr}:{source:DirectWebGLSource|null;settings:CanvasInflateSettings;frame:InflateFrame;fitMode:CanvasFitMode;transform:DirectWebGLTransform;viewport:{width:number;height:number};dpr:number}){
  const gl=this.gl;if(!source||!this.program||!this.cleanProgram||this.disposed||gl.isContextLost())return false
  const video='videoWidth'in source;if(video&&(source.readyState<2||source.seeking))return false
  const width=video?source.videoWidth:'naturalWidth'in source?source.naturalWidth:source.width,height=video?source.videoHeight:'naturalHeight'in source?source.naturalHeight:source.height;if(!width||!height)return false
  const dynamic=video||'getContext'in source,decoded=video?source.getVideoPlaybackQuality?.().totalVideoFrames??0:0,stamp=video?`${width}:${height}:${decoded>0?decoded:source.currentTime}`:'naturalWidth'in source?`${width}:${height}:${source.currentSrc}`:''
  if(source!==this.source||(!dynamic&&stamp!==this.stamp)){this.invalidate();this.meshKey=''}
  if(source!==this.source||stamp!==this.stamp||stamp===''){
   let drawable=source;const size=boundMorphSize(width,height,this.maxEdge)
   if(size.width!==width||size.height!==height){const stage=this.staging??=document.createElement('canvas');stage.width=size.width;stage.height=size.height;const c=stage.getContext('2d');if(!c)throw Error('INFLATE source resize failed');c.clearRect(0,0,size.width,size.height);c.drawImage(source,0,0,size.width,size.height);drawable=stage}
   gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
   if('naturalWidth'in drawable||'videoWidth'in drawable)this.texture.uploadImage(drawable);else{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);this.texture.uploadCanvas(drawable);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}this.source=source;this.stamp=stamp;this.uploads++
  }
  const original=isInflateClean(s)||f.amount<=.000001||f.pressure<=.000001
  if(!original)this.prepare(source,width,height,s,dynamic)
  const m=this.mesh,clean=original||!m||this.indexCount===0,output=boundMorphSize(viewport.width*Math.max(1,Math.min(2,dpr)),viewport.height*Math.max(1,Math.min(2,dpr)),Math.min(this.maxEdge,morphOutputEdge(s.quality,viewport.width,viewport.height)))
  if(this.canvas.width!==output.width)this.canvas.width=output.width;if(this.canvas.height!==output.height)this.canvas.height=output.height
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,output.width,output.height);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  const p=clean?this.cleanProgram:this.program;p.activate();gl.bindVertexArray(clean?this.cleanVao:this.vao);this.texture.bind(0);p.setSampler('source',0)
  const fit=fitMode==='cover'?Math.max(viewport.width/width,viewport.height/height):Math.min(viewport.width/width,viewport.height/height),fw=fitMode==='stretch'?viewport.width:width*fit,fh=fitMode==='stretch'?viewport.height:height*fit
  p.setVec2('viewportSize',viewport.width,viewport.height);p.setVec2('fitSize',fw,fh);p.setVec2('position',viewport.width*transform.positionX/100,-viewport.height*transform.positionY/100);p.setFloat('rotation',transform.rotation*Math.PI/180);p.setFloat('transformScale',transform.scale)
  if(clean){gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3)}else{
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
   const strength=f.amount*(1-s.identity*.2)*(1-f.settle*.85),phase=f.motion,depth=s.volumeDepth*f.pressure*strength
   // SCULPTURE authorizes an object turntable. The camera orbit itself remains
   // within Orbit Range; an aligned front returns once per sixteen motion units.
   const objectYaw=f.weights[4]!*Math.PI*(1-Math.cos(phase*Math.PI*2/16))*Math.min(1,s.orbit/25),yaw=(s.orbit*Math.PI/180*(.2+.8*Math.sin(phase*.38))+objectYaw)*strength,pitch=s.pitch*Math.PI/180*Math.sin(phase*.27+.35)*strength
   this.yaw=yaw;const distance=Math.max(...m.aspect)*2.6*(1-s.dolly*.5*Math.sin(phase*.3)),z=m.bounds[4]*depth*(1+s.pressureTravel*.12)
   let maxX=0,maxY=0
   for(const x of [m.bounds[0],m.bounds[1]])for(const y of [m.bounds[2],m.bounds[3]])for(const zz of [-z,z]){const xx=x*Math.cos(yaw)-zz*Math.sin(yaw),z1=x*Math.sin(yaw)+zz*Math.cos(yaw),yy=y*Math.cos(pitch)-z1*Math.sin(pitch),z2=y*Math.sin(pitch)+z1*Math.cos(pitch),w=Math.max(.2,1-z2/distance);maxX=Math.max(maxX,Math.abs(xx/m.aspect[0]*fw/w));maxY=Math.max(maxY,Math.abs(yy/m.aspect[1]*fh/w))}
   const framing=fitMode==='cover'?1:Math.min(1,viewport.width*(.5-.02*strength)/Math.max(1,maxX),viewport.height*(.5-.02*strength)/Math.max(1,maxY))
   p.setVec2('aspect',...m.aspect);for(const [key,value]of Object.entries({depthScale:depth,yaw,pitch,cameraDistance:distance,framing,travel:s.pressureTravel,motion:phase,roughness:s.roughness,metallic:s.metallic,ambient:s.ambient,lightSweep:s.lightSweep,accent:f.accent,chrome:f.weights[1]!,effectAmount:f.amount,seed:(s.seed%997)/997}))p.setFloat(key,value)
   p.setInt('finish',['source','chrome','satin','solid'].indexOf(s.finish));p.setBool('sourceColors',s.sourceColors);p.setVec3('tint',...([1,3,5].map(i=>parseInt(s.tint.slice(i,i+2),16)/255) as [number,number,number]));gl.drawElements(gl.TRIANGLES,this.indexCount,gl.UNSIGNED_INT,0)
  }
  const error=gl.getError();if(error!==gl.NO_ERROR)throw Error(`INFLATE rendering failed (${error})`);return true
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.invalidate();this.program?.dispose();this.cleanProgram?.dispose();this.program=this.cleanProgram=null;this.texture.dispose();this.gl.deleteVertexArray(this.vao);this.gl.deleteVertexArray(this.cleanVao);this.gl.deleteBuffer(this.vertices);this.gl.deleteBuffer(this.indices);this.source=null;if(this.staging)this.staging.width=this.staging.height=0}
}
