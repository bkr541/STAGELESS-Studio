/* global window */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import validator from 'gltf-validator'
const directory = 'artifacts/cinema2-fake-diamond'
const filename = 'DVYDRM Logo Procedural Fake Diamond.glb'
const glb = await fs.readFile(`${directory}/${filename}`)
const validation = await validator.validateBytes(new Uint8Array(glb))
assert.equal(validation.issues.numErrors, 0, JSON.stringify(validation.issues))
const conversion = JSON.parse(await fs.readFile(`${directory}/conversion-report.json`, 'utf8'))
await fs.writeFile(`${directory}/review.html`, `<style>body{margin:0}canvas{display:block}</style><canvas width="960" height="720"></canvas><script type="module" src="./review.js"></script>`)
await fs.writeFile(`${directory}/review.js`, `
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RectAreaLightUniformsLib} from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {getCinema2ThreeRenderer} from '/src/components/vyzualz/cinema2/modules/three/Cinema2ThreeRendererHost.ts';
import {applyCinema2FakeDiamondMaterial} from '/src/components/vyzualz/cinema2/model/Cinema2FakeDiamondMaterial.ts';
import {validateCinema2UserGlb} from '/src/components/vyzualz/cinema2/model/Cinema2UserModelResolver.ts';
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true});
const {renderer}=getCinema2ThreeRenderer({THREE,RoomEnvironment},gl); renderer.setSize(960,720,false); renderer.autoClear=true;
RectAreaLightUniformsLib.init();
const buffer=await (await fetch('./${encodeURIComponent(filename)}')).arrayBuffer(); validateCinema2UserGlb(buffer,{imported:true});
const loaded=await new GLTFLoader().parseAsync(buffer,''); const scene=new THREE.Scene();scene.add(loaded.scene);
scene.background=new THREE.Color(.12,.12,.12);
const box=new THREE.Box3().setFromObject(loaded.scene),center=box.getCenter(new THREE.Vector3()),extent=Math.max(...box.getSize(new THREE.Vector3()).toArray());
const source=${JSON.stringify(conversion)};
const convert=v=>new THREE.Vector3(v[0],v[2],-v[1]);
const lights=[];
for(const [offset,energy,size] of [[[-.4,-.65,.8],1800,4],[[.6,-.2,.2],1200,3],[[0,.4,.8],2200,3]]){
 const light=new THREE.RectAreaLight(0xffffff,energy/(Math.PI*size*size),size,size);light.position.copy(center).add(convert(offset).multiplyScalar(extent));light.lookAt(center);scene.add(light);lights.push(light);
}
// The reference's uniform grey world is represented by a constant image-based environment.
const pixels=new Float32Array(256*128*4); for(let i=0;i<pixels.length;i+=4){pixels[i]=pixels[i+1]=pixels[i+2]=.06;pixels[i+3]=1;}
const image=new THREE.DataTexture(pixels,256,128,THREE.RGBAFormat,THREE.FloatType);image.mapping=THREE.EquirectangularReflectionMapping;image.needsUpdate=true;
const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(image).texture;image.dispose();pmrem.dispose();
let count=0;loaded.scene.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){applyCinema2FakeDiamondMaterial(THREE,m);count++;}});
const camera=new THREE.OrthographicCamera(-source.referenceViews[0].orthoScale/2,source.referenceViews[0].orthoScale/2,source.referenceViews[0].orthoScale*720/960/2,-source.referenceViews[0].orthoScale*720/960/2,.01,1000);
window.__diamond={render(index){const view=source.referenceViews[index];camera.position.copy(convert(view.camera));camera.lookAt(center);lights.forEach((l,i)=>l.color.setRGB(...(index===2?[[1,.23,.06],[.08,.32,1],[.4,1,.7]][i]:[1,1,1])));renderer.setRenderTarget(null);renderer.render(scene,camera);gl.finish();return {materials:count,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,glError:gl.getError()};},measure(){const times=[];for(let i=0;i<45;i++){const start=performance.now();renderer.render(scene,camera);gl.finish();times.push(performance.now()-start);}times.sort((a,b)=>a-b);return {medianMs:times[22],p95Ms:times[42],renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)};}};
window.__diamond.render(0);
await renderer.compileAsync(scene,camera);
renderer.render(scene,camera);gl.finish();
window.__diamondReady=true;
`)
const errors = []
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 720 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173'}/${directory}/review.html`)
  await page.waitForFunction(() => window.__diamondReady, {}, { timeout: 60000 })
  const views = []
  for (const [index, name] of ['front-neutral', 'oblique-neutral', 'oblique-colored'].entries()) {
    const status = await page.evaluate(i => window.__diamond.render(i), index)
    assert.equal(status.glError, 0); assert.equal(status.materials, 3); assert.equal(status.triangles, 10648)
    const render = await page.locator('canvas').screenshot()
    await fs.writeFile(`${directory}/cinema2-${name}.png`, render)
    const stats = await sharp(render).extract({ left: 335, top: 400, width: 120, height: 60 }).stats()
    assert(stats.channels.some(c => c.max > 140 && c.stdev > 15), 'Faceted surface must render with visible lighting detail')
    const reference = await fs.readFile(`${directory}/blender-${name}.png`)
    await sharp({ create: { width: 1920, height: 720, channels: 3, background: '#222' } }).composite([{ input: reference, left: 0, top: 0 }, { input: render, left: 960, top: 0 }]).png().toFile(`${directory}/comparison-${name}.png`)
    views.push({ name, ...status })
  }
  const performance = await page.evaluate(() => window.__diamond.measure())
  assert.deepEqual(errors, [], errors.join('\n'))
  const report = { gltfValidation: { errors: validation.issues.numErrors, warnings: validation.issues.numWarnings }, views, performance, errors }
  await fs.writeFile(`${directory}/browser-report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
} finally { await browser.close() }
