import {ShaderCompiler} from '../../shaders/runtime/ShaderCompiler'
import {ShaderProgram} from '../../shaders/runtime/ShaderProgram'
import {ShaderTexture} from '../../shaders/runtime/ShaderTexture'
import type {CanvasFitMode} from '../../ReactTypes'
import type {DirectWebGLSource,DirectWebGLTransform} from '../CanvasDirectWebGLLayer'
import {boundMorphSize,morphOutputEdge} from '../morph/MorphSettings'
import {isMembraneClean,type CanvasMembraneSettings} from './MembraneSettings'
import {MembraneSimulation} from './MembraneSimulation'
import type {MembraneFrame} from './MembranePerformance'
import {MEMBRANE_VERTEX,MEMBRANE_FRAGMENT,MEMBRANE_CLEAN_VERTEX,MEMBRANE_CLEAN_FRAGMENT} from './MembraneShaders'
export class MembraneRenderer {
 private program:ShaderProgram|null=null;private cleanProgram:ShaderProgram|null=null;private vao:WebGLVertexArrayObject|null=null;private cleanVao:WebGLVertexArrayObject|null=null
 private vertices:WebGLBuffer|null=null;private indices:WebGLBuffer|null=null;private texture:ShaderTexture;private simulation:MembraneSimulation|null=null
 private source:DirectWebGLSource|null=null;private stamp='';private meshKey='';private staging:HTMLCanvasElement|null=null;private disposed=false;private uploads=0;private vertexUploads=0;private rebuilds=0;private maxEdge:number;private wasClean=true;private simulationMs=0
 private constructor(private canvas:HTMLCanvasElement,private gl:WebGL2RenderingContext){this.texture=new ShaderTexture(gl);this.maxEdge=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS))}
 static create(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:true,preserveDrawingBuffer:true});if(!gl)throw Error('MEMBRANE requires WebGL2')
  const r=new MembraneRenderer(canvas,gl)
  try{
   const compile=(label:string,vertSrc:string,fragSrc:string)=>{const p=ShaderProgram.create(gl,new ShaderCompiler(gl),{label,vertSrc,fragSrc});if(!p.program)throw Error(p.error.log);return p.program}
   r.program=compile('CANVAS/MEMBRANE',MEMBRANE_VERTEX,MEMBRANE_FRAGMENT);r.cleanProgram=compile('CANVAS/MEMBRANE/Clean',MEMBRANE_CLEAN_VERTEX,MEMBRANE_CLEAN_FRAGMENT)
   r.vao=gl.createVertexArray();r.cleanVao=gl.createVertexArray();r.vertices=gl.createBuffer();r.indices=gl.createBuffer();if(!r.vao||!r.cleanVao||!r.vertices||!r.indices)throw Error('MEMBRANE allocation failed')
   gl.bindVertexArray(r.vao);gl.bindBuffer(gl.ARRAY_BUFFER,r.vertices);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,r.indices)
   for(const [location,size,offset]of [[0,3,0],[1,3,12],[2,2,24]]){gl.enableVertexAttribArray(location!);gl.vertexAttribPointer(location!,size!,gl.FLOAT,false,32,offset!)}gl.bindVertexArray(null)
   return r
  }catch(e){r.dispose();throw e}
 }
 getStatus(){return null}
 inspect(){const sim=this.simulation?.inspect();return{uploads:this.uploads,vertexUploads:this.vertexUploads,rebuilds:this.rebuilds,simulationMs:this.simulationMs,simulation:sim??null,textureBytes:this.texture.width*this.texture.height*4,bufferBytes:(this.simulation?.packed.byteLength??0)+(this.simulation?.indices.byteLength??0),programs:this.program?2:0,textures:this.disposed?0:1}}
 render({source,settings:s,frame:f,fitMode,transform,viewport,dpr}:{source:DirectWebGLSource|null;settings:CanvasMembraneSettings;frame:MembraneFrame;fitMode:CanvasFitMode;transform:DirectWebGLTransform;viewport:{width:number;height:number};dpr:number}){
  const gl=this.gl;if(!source||!this.program||!this.cleanProgram||this.disposed||gl.isContextLost())return false
  const video='videoWidth'in source;if(video&&(source.readyState<2||source.seeking))return false
  const width=video?source.videoWidth:'naturalWidth'in source?source.naturalWidth:source.width,height=video?source.videoHeight:'naturalHeight'in source?source.naturalHeight:source.height;if(!width||!height)return false
  const decoded=video?source.getVideoPlaybackQuality?.().totalVideoFrames??0:0,stamp=video?`${width}:${height}:${decoded>0?decoded:source.currentTime}`:'naturalWidth'in source?`${width}:${height}:${source.currentSrc}`:''
  const changed=source!==this.source||(!video&&stamp!==this.stamp&&stamp!=='')
  if(changed||stamp!==this.stamp||stamp===''){
   let drawable=source;const size=boundMorphSize(width,height,this.maxEdge)
   if(size.width!==width||size.height!==height){const stage=this.staging??=document.createElement('canvas');stage.width=size.width;stage.height=size.height;const c=stage.getContext('2d');if(!c)throw Error('MEMBRANE source resize failed');c.clearRect(0,0,size.width,size.height);c.drawImage(source,0,0,size.width,size.height);drawable=stage}
   gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
   if('naturalWidth'in drawable||'videoWidth'in drawable)this.texture.uploadImage(drawable);else{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);this.texture.uploadCanvas(drawable);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
   this.uploads++;this.source=source;this.stamp=stamp
  }
  const quality=s.meshDetail==='auto'?s.quality:s.meshDetail,key=[width,height,quality,s.seed].join(':')
  let rebuilt=false
  if(key!==this.meshKey||!this.simulation){this.simulation=new MembraneSimulation(width,height,quality);this.meshKey=key;this.rebuilds++;rebuilt=true;gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.vertices);gl.bufferData(gl.ARRAY_BUFFER,this.simulation.packed,gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,this.simulation.indices,gl.STATIC_DRAW)}
  const sim=this.simulation,clean=isMembraneClean(s)||f.amount<=.000001
  if(changed||f.reset||clean!==this.wasClean)sim.reset()
  const start=performance.now(),updated=!clean&&sim.advance(f.delta,s,{...f,reset:false});this.simulationMs=performance.now()-start
  if(rebuilt||updated||changed||f.reset||clean!==this.wasClean){gl.bindBuffer(gl.ARRAY_BUFFER,this.vertices);gl.bufferSubData(gl.ARRAY_BUFFER,0,sim.packed);this.vertexUploads++}this.wasClean=clean
  const output=boundMorphSize(viewport.width*Math.max(1,Math.min(2,dpr)),viewport.height*Math.max(1,Math.min(2,dpr)),Math.min(this.maxEdge,morphOutputEdge(s.quality,viewport.width,viewport.height)))
  if(this.canvas.width!==output.width)this.canvas.width=output.width;if(this.canvas.height!==output.height)this.canvas.height=output.height
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,output.width,output.height);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  const program=clean?this.cleanProgram:this.program;program.activate();gl.bindVertexArray(clean?this.cleanVao:this.vao);this.texture.bind(0);program.setSampler('source',0)
  const fit=fitMode==='cover'?Math.max(viewport.width/width,viewport.height/height):Math.min(viewport.width/width,viewport.height/height)
  program.setVec2('viewportSize',viewport.width,viewport.height);program.setVec2('fitSize',fitMode==='stretch'?viewport.width:width*fit,fitMode==='stretch'?viewport.height:height*fit);program.setVec2('position',viewport.width*transform.positionX/100,-viewport.height*transform.positionY/100);program.setFloat('transformScale',transform.scale);program.setFloat('rotation',transform.rotation*Math.PI/180)
  if(clean){gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLES,0,3)}else{
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
   const amplitude=f.amount*(1-s.identity*.35),sway=s.cameraSway*Math.PI/180*amplitude
   program.setVec2('aspect',sim.aspectX,sim.aspectY);program.setFloat('deformation',amplitude);program.setFloat('amount',f.amount);program.setFloat('cameraYaw',sway*(.35+.65*Math.sin(f.motion*.5))*(.7+f.weights[3]!*.3));program.setFloat('cameraPitch',sway*.6*Math.cos(f.motion*.23))
   program.setFloat('roughness',s.roughness);program.setFloat('light',s.light);program.setFloat('motion',f.motion);program.setFloat('accent',f.accent);program.setInt('presentation',Number(s.presentation==='surface'));program.setInt('finish',['fabric','satin','foil','matte'].indexOf(s.finish));program.setInt('backFace',Number(s.backFace==='solid'));program.setBool('sourceColors',s.sourceColors)
   program.setVec3('surfaceColor',...([1,3,5].map(i=>parseInt(s.surfaceColor.slice(i,i+2),16)/255) as [number,number,number]));gl.drawElements(gl.TRIANGLES,sim.indices.length,gl.UNSIGNED_SHORT,0)
  }
  const error=gl.getError();if(error!==gl.NO_ERROR)throw Error(`MEMBRANE rendering failed (${error})`);return true
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.program?.dispose();this.cleanProgram?.dispose();this.program=this.cleanProgram=null;this.texture.dispose();this.gl.deleteVertexArray(this.vao);this.gl.deleteVertexArray(this.cleanVao);this.gl.deleteBuffer(this.vertices);this.gl.deleteBuffer(this.indices);this.simulation=null;this.source=null;if(this.staging)this.staging.width=this.staging.height=0}
}
