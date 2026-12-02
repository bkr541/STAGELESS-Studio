/* global window */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const output = 'artifacts/alien-stone'
await fs.mkdir(output, { recursive: true })
const manifest = JSON.parse(await fs.readFile('assets/materials/alien-stone.json', 'utf8'))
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
import '/src/styles.css'; import '/src/styles/vyzualz.css'; import '/src/styles/mediaManager.css'; import '/src/styles/workspaceShell.css'; import '/src/styles/floatingWorkspace.css'; import '/src/styles/tabRows.css'; import '/src/styles/typography.css';
const group=new THREE.Group(), material=new THREE.MeshPhysicalMaterial({color:'#aaaaaa',roughness:.6});
const sphere=new THREE.Mesh(new THREE.SphereGeometry(1,64,32),material);group.add(sphere);
const originalPositions=[...sphere.geometry.attributes.position.array],originalIndices=[...sphere.geometry.index.array];
const stats={triangles:sphere.geometry.index.count/3,vertices:sphere.geometry.attributes.position.count,meshes:1,bounds:{min:[-1,-1,-1],max:[1,1,1]}};
const edit=createBuiltinModelEdit(group,stats);
useMediaStore.setState({collections:[],loadCollections:async()=>{}});
useModelEditorStore.setState({asset:{id:'a0000000-0000-4000-8000-000000000001',userId:'b0000000-0000-4000-8000-000000000001',kind:'imported',sourceMediaId:null,name:'Alien Stone review',description:null,favorite:false,currentVersion:1,status:'ready',createdAt:'2026-12-02T00:00:00Z',updatedAt:'2026-12-02T00:00:00Z'},model:{group,stats,dispose:()=>{}},builtinEdit:{...edit,values:edit.original,exported:null},status:'ready',name:'Alien Stone review',sessionKey:1,versions:[],activeVersion:1});
createRoot(document.getElementById('root')).render(<div style={{display:'flex',height:900,background:'#11191c',color:'white'}}><main style={{width:720,height:850}}><ModelEditorStage/></main><aside style={{width:450,overflow:'auto'}}><ModelEditorInspector/></aside></div>);
window.__alien={status(){return {texture:useModelEditorStore.getState().builtinEdit?.values.materials[0].materialId,loading:useModelEditorStore.getState().builtinTextureLoading,error:useModelEditorStore.getState().builtinTextureError,channels:[sphere.material.map,sphere.material.normalMap,sphere.material.roughnessMap,sphere.material.emissiveMap].map(t=>!!t),emissive:sphere.material.emissive.getHexString(),ior:sphere.material.ior,unchanged:JSON.stringify(originalPositions)===JSON.stringify([...sphere.geometry.attributes.position.array])&&JSON.stringify(originalIndices)===JSON.stringify([...sphere.geometry.index.array])};},async roundtrip(){const blob=await exportModelGlb(group),buffer=await blob.arrayBuffer();const loaded=await new GLTFLoader().parseAsync(buffer,'');let result;loaded.scene.traverse(o=>{if(o.isMesh){let m=o.material;result={bytes:buffer.byteLength,channels:[m.map,m.normalMap,m.roughnessMap,m.emissiveMap].map(t=>!!t),emissive:m.emissive.getHexString(),ior:m.ior}}});return result;},reset(){useModelEditorStore.getState().resetBuiltinEdits();return this.status();}};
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
  await page.goto(new URL('artifacts/alien-stone/review.html', server.resolvedUrls.local[0]).href)
  await page.waitForFunction(() => window.__alien)
  console.log('Inspector tabs', await page.getByRole('tab').allTextContents(), 'errors', errors)
  await page.getByRole('tab', { name: /^edit$/i }).click()
  const selector = page.getByRole('combobox', { name: 'Material', exact: true })
  await selector.click()
  await page.getByRole('option', { name: 'Alien Stone', exact: true }).click()
  await page.waitForFunction(() => window.__alien.status().texture === 'Alien Stone' && !window.__alien.status().loading, {}, { timeout: 60000 })
  const applied = await page.evaluate(() => window.__alien.status())
  assert.equal(applied.error, null); assert.equal(applied.unchanged, true); assert.deepEqual(applied.channels, [true,true,true,true]); assert.equal(applied.emissive, 'ffffff')
  await page.locator('canvas').screenshot({ path: `${output}/editor-alien-stone.png` })
  const image = await sharp(`${output}/editor-alien-stone.png`).stats()
  assert(image.entropy > 2, 'material preview must contain visible detail')
  const saved = await page.evaluate(() => window.__alien.roundtrip())
  assert.deepEqual(saved.channels, [true,true,true,true]); assert(Math.abs(saved.ior-1.45)<1e-6); assert.equal(saved.emissive, 'ffffff')
  const restored = await page.evaluate(() => window.__alien.reset())
  assert.deepEqual(restored.channels, [false,false,false,false]); assert.equal(restored.unchanged, true)
  assert.deepEqual(errors, [])
  const report = { applied, saved, restored, errors, runtimeBytes: manifest.runtimeMaps.reduce((n,m)=>n+m.bytes,0) }
  await fs.writeFile(`${output}/browser-report.json`, JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report,null,2))
} finally { await browser?.close(); await server.close() }
