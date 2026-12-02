/* global window */
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const output = 'artifacts/ribbed-rock'
await fs.writeFile(`${output}/comparison.html`, '<style>body{margin:0}</style><canvas width="640" height="640"></canvas><script type="module" src="./comparison.js"></script>')
await fs.writeFile(`${output}/comparison.js`, `
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RectAreaLightUniformsLib} from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {getCinema2ThreeRenderer} from '/src/components/vyzualz/cinema2/modules/three/Cinema2ThreeRendererHost.ts';
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true});
const {renderer}=getCinema2ThreeRenderer({THREE,RoomEnvironment},gl);renderer.setSize(640,640,false);renderer.autoClear=true;
const scene=new THREE.Scene();scene.background=new THREE.Color(.06,.06,.06);
const loaded=await new GLTFLoader().loadAsync('./ribbed-rock-displaced.glb');scene.add(loaded.scene);
const pixels=new Float32Array(256*128*4);for(let i=0;i<pixels.length;i+=4){pixels[i]=pixels[i+1]=pixels[i+2]=.06;pixels[i+3]=1;}
const image=new THREE.DataTexture(pixels,256,128,THREE.RGBAFormat,THREE.FloatType);image.mapping=THREE.EquirectangularReflectionMapping;image.needsUpdate=true;
const generator=new THREE.PMREMGenerator(renderer);scene.environment=generator.fromEquirectangular(image).texture;image.dispose();generator.dispose();renderer.resetState();
RectAreaLightUniformsLib.init();
const convert=v=>new THREE.Vector3(v[0],v[2],-v[1]);
for(const [pos,power] of [[[-1,-1,2],60],[[1,.5,1],25]]){const light=new THREE.RectAreaLight(0xffffff,power/Math.PI,1,1);light.position.copy(convert(pos));light.lookAt(0,0,0);scene.add(light);}
const camera=new THREE.OrthographicCamera(-.7,.7,.7,-.7,.01,100);
const poses=[[.7,-.9,1],[.2,-1.4,.4]];
window.__rock={render(index,colored=false){camera.position.copy(convert(poses[index]));camera.lookAt(0,0,0);const lights=scene.children.filter(o=>o.isRectAreaLight);lights.forEach((light,i)=>light.color.set(colored?(i?'#4488ff':'#ffaa55'):'#ffffff'));renderer.setRenderTarget(null);renderer.render(scene,camera);gl.finish();return {triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,glError:gl.getError()};},measure(){const samples=[];for(let i=0;i<30;i++){camera.position.x+=.0001;camera.lookAt(0,0,0);const start=performance.now();renderer.render(scene,camera);gl.finish();samples.push(performance.now()-start);}samples.sort((a,b)=>a-b);return {medianMs:samples[15],p95Ms:samples[28],renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)};}};
window.__rock.render(0);await renderer.compileAsync(scene,camera);window.__rockReady=true;
`)
const server = await createServer({ server: { host: '127.0.0.1', port: 5198, strictPort: false }, logLevel: 'error' })
await server.listen()
let browser
const errors = []
try {
  browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } })
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(new URL('artifacts/ribbed-rock/comparison.html', server.resolvedUrls.local[0]).href)
  await page.waitForFunction(() => window.__rockReady)
  const views = []
  for (const [i,name] of ['oblique','grazing'].entries()) {
    const status = await page.evaluate(index => window.__rock.render(index), i)
    assert.equal(status.glError,0); assert.equal(status.drawCalls,1)
    const png = await page.locator('canvas').screenshot()
    await fs.writeFile(`${output}/cinema-${name}.png`,png)
    await sharp({create:{width:1280,height:640,channels:3,background:'#444'}}).composite([{input:`${output}/baked/blender-${name}.png`,left:0,top:0},{input:png,left:640,top:0}]).png().toFile(`${output}/comparison-${name}.png`)
    views.push({name,...status})
  }
  await page.evaluate(()=>window.__rock.render(0,true));await page.locator('canvas').screenshot({path:`${output}/cinema-colored-light.png`})
  const performance = await page.evaluate(()=>window.__rock.measure())
  assert.deepEqual(errors,[])
  await fs.writeFile(`${output}/comparison-report.json`,JSON.stringify({views,performance,errors},null,2)+'\n')
  console.log(JSON.stringify({views,performance,errors},null,2))
} finally {await browser?.close();await server.close()}
