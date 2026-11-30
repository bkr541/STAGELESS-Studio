/* global document */
// Diagnostic CPU/GPU parity test only. This canvas is never a product render host.
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {chromium} from '@playwright/test'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});let browser
try{
 await server.listen();browser=await chromium.launch({headless:true,args:process.argv.includes('--native-gpu')?[]:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage();await page.route('**/centrifuge-lighting',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}));await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/centrifuge-lighting`)
 const result=await page.evaluate(async()=>{
  const {CENTRIFUGE_LIGHTING_GLSL,evaluateCentrifugeLight}=await import('/src/components/vyzualz/cinema2/modules/centrifuge/CentrifugeLighting.ts')
  const gl=document.querySelector('canvas').getContext('webgl2');if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('Float WebGL2 parity target unavailable')
  const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
  const vs=compile(gl.VERTEX_SHADER,'#version 300 es\nprecision highp float;void main(){vec2 p=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);gl_Position=vec4(p,0.,1.);}')
  const fs=compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;precision highp int;\n'+CENTRIFUGE_LIGHTING_GLSL.replace('varying vec4 vCentrifuge;','')+'\nout vec4 result;void main(){float i=floor(gl_FragCoord.x);float route=floor(i/24.);float along=mod(i,24.)/24.;result=vec4(cfLight(route,along,along),0.,0.,1.);}')
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program)
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,168,1,0,gl.RGBA,gl.FLOAT,null)
  const target=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Float target incomplete')
  gl.viewport(0,0,168,1);const vao=gl.createVertexArray();gl.bindVertexArray(vao)
  const p={beat:5.3,energy:.7,build:.6,vocal:.3,master:.9,density:.55,width:.45,flicker:0,weights:new Float32Array(6),dropAges:new Float32Array([-1,-1,-1,-1]),dropIntensity:1,impulses:new Float32Array([.7,.4,.2,0,.5,.5,.6,.7,0]),silence:.2}
  const loc=n=>gl.getUniformLocation(program,n),cases=[];let maxError=0
  for(let pattern=0;pattern<6;pattern++)for(const density of [0,.55,1])for(const width of [0,.45,1]){
   p.weights.fill(0);p.weights[pattern]=1;p.density=density;p.width=width;p.dropAges.set(pattern%2?[-1,-1,-1,-1]:[0,1.2,2.4,4.2])
   gl.uniform4f(loc('cfTime'),p.beat,p.energy,p.build,p.vocal);gl.uniform4f(loc('cfControl'),p.master,p.density,p.width,0);gl.uniform4fv(loc('cfDrops'),p.dropAges);gl.uniform1fv(loc('cfWeights[0]'),p.weights);gl.uniform1fv(loc('cfImpulses[0]'),p.impulses);gl.uniform1f(loc('cfDropIntensity'),p.dropIntensity);gl.uniform1f(loc('cfSilence'),p.silence)
   gl.drawArrays(gl.TRIANGLES,0,3);const pixels=new Float32Array(168*4);gl.readPixels(0,0,168,1,gl.RGBA,gl.FLOAT,pixels);let error=0
   for(let i=0;i<168;i++){const expected=evaluateCentrifugeLight(p,Math.floor(i/24),(i%24)/24,(i%24)/24);error=Math.max(error,Math.abs(expected-pixels[i*4]))}
   maxError=Math.max(maxError,error);cases.push({pattern,density,width,error})
  }
  const error=gl.getError(),ext=gl.getExtension('WEBGL_debug_renderer_info'),renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  gl.deleteFramebuffer(target);gl.deleteTexture(texture);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);gl.deleteVertexArray(vao)
  return{cases:cases.length,samples:cases.length*168,maxError,glError:error,renderer}
 })
 await mkdir('artifacts/centrifuge',{recursive:true});await writeFile(`artifacts/centrifuge/lighting-gpu${process.argv.includes('--native-gpu')?'-native':''}.json`,JSON.stringify(result,null,2));assert.equal(result.glError,0);assert(result.maxError<.0004,JSON.stringify(result));console.log('CENTRIFUGE CPU/GPU lighting parity passed:',result)
}finally{await browser?.close();await server.close()}
