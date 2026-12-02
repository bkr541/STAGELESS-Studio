/* global window */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
const out = 'artifacts/granite-material'
await fs.mkdir(out,{recursive:true})
const materialPath=process.argv[2]??'/Users/kodyrobinson/Downloads/locker3d-flamed-blue-granite-001-1k.glb'
const modelPath=process.argv[3]??'artifacts/cinema2-fake-diamond/original.glb'
await fs.copyFile(modelPath,`${out}/target.glb`)
await fs.writeFile(`${out}/index.html`,'<div id="root"></div><script type="module" src="./review.tsx"></script>')
await fs.writeFile(`${out}/review.tsx`, `
import React from 'react';import{createRoot}from'react-dom/client';
import * as T from 'three';import{GLTFLoader}from'three/examples/jsm/loaders/GLTFLoader.js';
import{ModelEditorInspector}from'/src/components/vyzualz/media/ModelEditorInspector.tsx';
import{ModelEditorStage}from'/src/components/vyzualz/media/ModelEditorStage.tsx';
import{createBuiltinModelEdit}from'/src/features/models/geometry/builtinModelEdits.ts';
import{useModelEditorStore as store}from'/src/features/models/state/modelEditorStore.ts';
import{useMediaStore}from'/src/stores/mediaStore.ts';
import{exportModelGlb}from'/src/features/models/export/exportGlb.ts';
import '/src/styles.css';import '/src/styles/vyzualz.css';import '/src/styles/mediaManager.css';import '/src/styles/typography.css';
const loaded=await new GLTFLoader().loadAsync('./target.glb'),group=loaded.scene,meshes=[];
group.traverse(o=>{if(o.isMesh)meshes.push(o)});
const snapshot=()=>meshes.map(o=>({positions:[...o.geometry.attributes.position.array],indices:[...o.geometry.index.array],normal:!!o.geometry.attributes.normal}));
const original=JSON.stringify(snapshot()), box=new T.Box3().setFromObject(group);
const stats={triangles:meshes.reduce((n,m)=>n+m.geometry.index.count/3,0),vertices:meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0),meshes:meshes.length,bounds:{min:box.min.toArray(),max:box.max.toArray()}};
const edit=createBuiltinModelEdit(group,stats);
useMediaStore.setState({collections:[],loadCollections:async()=>{}});
store.setState({asset:{id:'a0000000-0000-4000-8000-000000000001',userId:'b0000000-0000-4000-8000-000000000001',kind:'imported',sourceMediaId:null,name:'Granite logo',description:null,favorite:false,currentVersion:1,status:'ready',createdAt:'2026-12-02T00:00:00Z',updatedAt:'2026-12-02T00:00:00Z'},model:{group,stats,dispose:()=>{}},builtinEdit:{...edit,values:edit.original,exported:null},status:'ready',name:'Granite logo',sessionKey:1,versions:[],activeVersion:1});
createRoot(document.getElementById('root')).render(<div style={{display:'flex',height:900,background:'#10181d',color:'white'}}><main style={{width:760,height:850}}><ModelEditorStage/></main><aside style={{width:420,overflow:'auto'}}><ModelEditorInspector/></aside></div>);
window.granite={status(){return {id:store.getState().builtinEdit.values.materials[0].materialId,loading:store.getState().builtinTextureLoading,error:store.getState().builtinTextureError,unchanged:JSON.stringify(snapshot())===original,meshes:meshes.map(o=>({normal:!!o.geometry.attributes.normal,flatShading:o.material.flatShading,normalScale:o.material.normalScale.toArray(),maps:[o.material.map,o.material.normalMap,o.material.roughnessMap].map(t=>!!t),color:o.material.color.toArray()}))}},async roundtrip(){const bytes=await(await exportModelGlb(group)).arrayBuffer(),g=await new GLTFLoader().parseAsync(bytes,'');let result=[];g.scene.traverse(o=>{if(o.isMesh)result.push({normal:!!o.geometry.attributes.normal,flatShading:o.material.flatShading,maps:[o.material.map,o.material.normalMap,o.material.roughnessMap].map(t=>!!t)})});return result;}};
`)
const server=await createServer({server:{host:'127.0.0.1',port:5196,strictPort:false},logLevel:'error'});await server.listen()
let browser;const errors=[]
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:1200,height:900}})
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(new URL(`${out}/index.html`,server.resolvedUrls.local[0]).href);await page.waitForFunction(()=>window.granite)
 await page.getByRole('tab',{name:/^edit$/i}).click()
 await page.locator('input[type=file]').setInputFiles(path.resolve(materialPath))
 await page.waitForFunction(()=>!!window.granite.status().id&&!window.granite.status().loading,{}, {timeout:60000})
 const applied=await page.evaluate(()=>window.granite.status());console.log(JSON.stringify(applied));assert.equal(applied.error,null);assert.equal(applied.unchanged,true)
 const png=await page.locator('canvas').screenshot();await fs.writeFile(`${out}/applied.png`,png)
 // The model is centered; exclude the floor/grid and require lit texture detail on its face.
 const pixels=await sharp(png).extract({left:200,top:120,width:360,height:170}).removeAlpha().raw().toBuffer();let lit=0;for(let i=0;i<pixels.length;i+=3)if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>55)lit++
 assert(lit>1000,`Granite must be lit on the logo, not black (${lit} bright pixels)`)
 assert(applied.meshes.every(m=>m.normal||m.flatShading),'meshes without normals must retain derivative face normals')
 const roundtrip=await page.evaluate(()=>window.granite.roundtrip());assert(roundtrip.every(m=>m.maps.every(Boolean)))
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({applied,lit,roundtrip,errors},null,2))
 console.log('PASS: actual granite imports, renders lit texture, preserves geometry and exports/reloads')
}finally{await browser?.close();await server.close()}
