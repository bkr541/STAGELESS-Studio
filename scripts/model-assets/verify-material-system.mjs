/* global window */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const output = 'artifacts/ribbed-rock'
const uiOnly = process.argv.includes('--ui-only')
await fs.mkdir(output, { recursive: true })
const manifest = JSON.parse(await fs.readFile('assets/materials/gray-diagonal-ribbed-rock.json', 'utf8'))
for (const map of manifest.runtimeMaps) {
  const bytes = await fs.readFile(map.path)
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), map.sha256)
}
await fs.writeFile(`${output}/review.html`, '<div id="root"></div><script type="module" src="./review.tsx"></script>')
await fs.writeFile(`${output}/review.tsx`, `
import React from 'react'; import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import {ModelEditorInspector} from '/src/components/vyzualz/media/ModelEditorInspector.tsx';
import {ModelEditorStage} from '/src/components/vyzualz/media/ModelEditorStage.tsx';
import {useModelEditorStore} from '/src/features/models/state/modelEditorStore.ts';
import {useMediaStore} from '/src/stores/mediaStore.ts';
import {createBuiltinModelEdit} from '/src/features/models/geometry/builtinModelEdits.ts';
import {exportModelGlb} from '/src/features/models/export/exportGlb.ts';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {createDefaultModelRecipe} from '/src/features/models/generator/createModelArtifact.ts';
import {applyModelMaterialTextures,createModelMaterials} from '/src/features/models/materials/modelMaterials.ts';
import {importModelLibraryMaterial,loadModelLibraryMaterial} from '/src/features/models/materials/modelMaterialLibrary.ts';
import {loadModelMaterialPreset} from '/src/features/models/materials/modelMaterialPresets.ts';
import '/src/styles.css'; import '/src/styles/vyzualz.css'; import '/src/styles/mediaManager.css'; import '/src/styles/workspaceShell.css'; import '/src/styles/floatingWorkspace.css'; import '/src/styles/tabRows.css'; import '/src/styles/typography.css';
const group=new THREE.Group(), material=new THREE.MeshPhysicalMaterial({color:'#aaaaaa',roughness:.6});
const loadedPatch=await new GLTFLoader().loadAsync('/artifacts/ribbed-rock/baked/reference-patch.glb');const sphere=loadedPatch.scene.getObjectByProperty('isMesh',true);sphere.material=material;group.add(loadedPatch.scene);
const originalPositions=[...sphere.geometry.attributes.position.array],originalIndices=[...sphere.geometry.index.array];
const stats={triangles:sphere.geometry.index.count/3,vertices:sphere.geometry.attributes.position.count,meshes:1,bounds:{min:[-.5,0,-.5],max:[.5,0,.5]}};
const edit=createBuiltinModelEdit(group,stats);
useMediaStore.setState({collections:[],loadCollections:async()=>{}});
useModelEditorStore.setState({asset:{id:'a0000000-0000-4000-8000-000000000001',userId:'b0000000-0000-4000-8000-000000000001',kind:'imported',sourceMediaId:null,name:'Alien Stone review',description:null,favorite:false,currentVersion:1,status:'ready',createdAt:'2026-12-02T00:00:00Z',updatedAt:'2026-12-02T00:00:00Z'},model:{group,stats,dispose:()=>{}},builtinEdit:{...edit,values:edit.original,exported:null},status:'ready',name:'Alien Stone review',sessionKey:1,versions:[],activeVersion:1});
createRoot(document.getElementById('root')).render(<div style={{display:'flex',height:900,background:'#11191c',color:'white'}}><main style={{width:720,height:850}}><ModelEditorStage/></main><aside style={{width:450,overflow:'auto'}}><ModelEditorInspector/></aside></div>);
window.__alien={status(){return {texture:useModelEditorStore.getState().builtinEdit?.values.materials[0].materialId,loading:useModelEditorStore.getState().builtinTextureLoading,error:useModelEditorStore.getState().builtinTextureError,channels:[sphere.material.map,sphere.material.normalMap,sphere.material.roughnessMap,sphere.material.displacementMap].map(t=>!!t),emissive:sphere.material.emissive.getHexString(),ior:sphere.material.ior,heightRange:(()=>{const p=sphere.geometry.attributes.position;let lo=Infinity,hi=-Infinity;for(let i=0;i<p.count;i++){const v=p.getY(i);lo=Math.min(lo,v);hi=Math.max(hi,v)}return hi-lo})(),unchanged:JSON.stringify(originalPositions)===JSON.stringify([...sphere.geometry.attributes.position.array])&&JSON.stringify(originalIndices)===JSON.stringify([...sphere.geometry.index.array])};},async roundtrip(){const blob=await exportModelGlb(group),buffer=await blob.arrayBuffer();const loaded=await new GLTFLoader().parseAsync(buffer,'');let result;loaded.scene.traverse(o=>{if(o.isMesh){let m=o.material;result={bytes:buffer.byteLength,channels:[m.map,m.normalMap,m.roughnessMap,m.displacementMap].map(t=>!!t),emissive:m.emissive.getHexString(),ior:m.ior??1.5}}});return result;},async exported(){const blob=await exportModelGlb(group);return new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob)});},async generated(id){const recipe=createDefaultModelRecipe();const source=await loadModelMaterialPreset(id);recipe.materials[0]={...recipe.materials[0],materialLibraryId:id,color:'#'+source.color.getHexString(),roughness:source.roughness,metalness:source.metalness};source.dispose();const materials=createModelMaterials(recipe),generated=new THREE.Group();generated.add(new THREE.Mesh(new THREE.BoxGeometry(),materials));await applyModelMaterialTextures(generated,recipe);return {normal:!!materials[0].normalMap,roughness:materials[0].roughness,ior:materials[0].ior};},async physical(){const group=new THREE.Group();const m=new THREE.MeshPhysicalMaterial({color:'#abcdef',roughness:.22,metalness:.1,transmission:.7,ior:1.8,clearcoat:.6,sheen:.4,sheenColor:'#445566'});group.add(new THREE.Mesh(new THREE.BoxGeometry(),m));const bytes=await exportModelGlb(group);const [entry]=await importModelLibraryMaterial(new File([bytes],'physical.glb'));const restored=await loadModelLibraryMaterial(entry.id);const result={transmission:restored.transmission,ior:restored.ior,clearcoat:restored.clearcoat,sheen:restored.sheen,roughness:restored.roughness};restored.dispose();return result;},reset(){useModelEditorStore.getState().resetBuiltinEdits();return this.status();}};
`)
const server = await createServer({ server: { host: '127.0.0.1', port: 5197, strictPort: false }, logLevel: 'error' })
await server.listen()
let browser
const errors = []
try {
  browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(new URL('artifacts/ribbed-rock/review.html', server.resolvedUrls.local[0]).href)
  await page.waitForFunction(() => window.__alien)
  console.log('Inspector tabs', await page.getByRole('tab').allTextContents(), 'errors', errors)
  await page.getByRole('tab', { name: /^edit$/i }).click()
  assert.equal(await page.getByRole('combobox', {name:'Material slot',exact:true}).count(),0,'single-slot models show the material picker directly')
  assert(await page.getByRole('button',{name:'Import material GLB',exact:true}).getByText('Import material GLB',{exact:true}).isVisible(),'GLB import has a visible label')
  const selector = page.getByRole('combobox', { name: 'Material', exact: true })
  await selector.click()
  if(uiOnly) await page.screenshot({path:`${output}/material-dropdown-options.png`})
  await page.getByRole('option', { name: 'Gray Diagonal Ribbed Rock', exact: true }).click()
  await page.waitForFunction(() => window.__alien.status().texture === 'Gray Diagonal Ribbed Rock' && !window.__alien.status().loading, {}, { timeout: 60000 })
  const applied = await page.evaluate(() => window.__alien.status())
  assert.equal(applied.error, null); assert.equal(applied.unchanged, true); assert.deepEqual(applied.channels, [true,true,true,true]); assert.equal(applied.emissive, '000000')
  await page.locator('canvas').screenshot({ path: `${output}/editor-ribbed-rock-surface.png` })
  if(uiOnly){await page.screenshot({path:`${output}/material-dropdown-selected.png`});assert.deepEqual(errors,[]);console.log('PASS: single-slot picker hidden, GLB button labeled, Gray Diagonal Ribbed Rock selectable and applied');process.exitCode=0;}
  else {
  const image = await sharp(`${output}/editor-ribbed-rock-surface.png`).stats()
  assert(image.entropy > 1, 'material preview must contain visible detail')
  await page.getByRole('switch', {name:'Geometry relief',exact:true}).click()
  const relief=await page.evaluate(()=>window.__alien.status());assert(relief.heightRange>.02,'Height changes actual geometry');assert.equal(relief.unchanged,false)
  await page.locator('canvas').screenshot({path:`${output}/editor-ribbed-rock-relief.png`})
  const saved = await page.evaluate(() => window.__alien.roundtrip())
  assert.deepEqual(saved.channels, [true,true,true,false]); assert(Math.abs(saved.ior-1.5)<1e-6); assert.equal(saved.emissive, '000000')
  const bytes=await page.evaluate(()=>window.__alien.exported());await fs.writeFile(`${output}/ribbed-rock-displaced.glb`,Buffer.from(bytes.split(',')[1],'base64'))
  await page.locator('input[type=file]').setInputFiles(`${output}/ribbed-rock-displaced.glb`)
  await page.waitForFunction(()=>/^[a-f0-9]{64}:/.test(window.__alien.status().texture??'')&&!window.__alien.status().loading,{}, {timeout:60000})
  const imported=await page.evaluate(()=>window.__alien.status());assert.deepEqual(imported.channels,[true,true,true,false]);assert.equal(imported.error,null)
  const generated=await page.evaluate(id=>window.__alien.generated(id),imported.texture);assert.equal(generated.normal,true)
  await page.reload();await page.waitForFunction(()=>window.__alien);await page.getByRole('tab',{name:/^edit$/i}).click();await page.getByRole('combobox',{name:'Material',exact:true}).click();assert((await page.getByRole('option',{name:/^Imported ·/}).count())>0,'library survives reload')
  const physical=await page.evaluate(()=>window.__alien.physical());assert(Math.abs(physical.transmission-.7)<1e-6);assert(Math.abs(physical.ior-1.8)<1e-6);assert(Math.abs(physical.clearcoat-.6)<1e-6);assert.equal(physical.sheen,1)
  const restored = await page.evaluate(() => window.__alien.reset())
  assert.deepEqual(restored.channels, [false,false,false,false]); assert.equal(restored.unchanged, true)
  assert.deepEqual(errors, [])
  const report = { applied, relief, saved, imported, generated, physical, restored, errors, runtimeBytes: manifest.runtimeMaps.reduce((n,m)=>n+m.bytes,0) }
  await fs.writeFile(`${output}/browser-report.json`, JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report,null,2))
  }
} finally { await browser?.close(); await server.close() }
