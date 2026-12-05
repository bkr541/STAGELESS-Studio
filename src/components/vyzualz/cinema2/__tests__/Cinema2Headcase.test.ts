import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { CINEMA2_HEADCASE_PRESET_ID, CINEMA2_HEADCASE_PRESET_MANIFEST as manifest } from '../presets/Cinema2HeadcasePreset';
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry';
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring';
import { Cinema2HeadcaseController } from '../modules/Cinema2HeadcaseNativeModule';
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary';
import { HeadcaseEnergy } from '../modules/headcase/HeadcaseEnergy';
import { HeadcaseEnvironment, type HeadcaseEnvironmentControls } from '../modules/headcase/HeadcaseEnvironment';
import { headcaseEnergyState, headcaseFragmentPose } from '../modules/headcase/HeadcaseMotion';
it('uses one pressure cycle for a charged core, explosion and complete return', () => {
    expect(headcaseEnergyState(2.7).charge).toBe(1);
    expect(headcaseEnergyState(4).blast).toBe(1);
    expect(headcaseEnergyState(8).recall).toBe(1);
    for (let i = 0; i < 50; i++) {
        expect(headcaseFragmentPose(i, 4, 1.08, 1).spread).toBeGreaterThan(1.3);
        expect(headcaseFragmentPose(i, 11.7, 1.08, 1).spread).toBeCloseTo(.63);
        expect(headcaseFragmentPose(i, 4, 1.08, 0).spread).toBe(1.08);
    }
});
it('pools energy resources, keeps tethers finite, mutes the light, and disposes its owned geometry', () => {
    const energy = new HeadcaseEnergy({ THREE } as unknown as Cinema2ThreeLibrary, 3);
    const parent = new THREE.Group();parent.add(energy.group);
    const endpoints = [new THREE.Vector3(1, 1, 0), new THREE.Vector3(-1, 0, 1), new THREE.Vector3(0, -1, -1)];
    const count = energy.group.children.length;
    for (let t = 0; t < 24; t += .1) {
        energy.update(t, 1, endpoints, new THREE.Vector3(), 1, [.22, .81, 1]);
        expect(energy.group.children.length).toBe(count);
        energy.group.traverse(node => {
            if (node instanceof THREE.InstancedMesh) expect(Array.from(node.instanceMatrix.array).every(Number.isFinite)).toBe(true);
            if (node instanceof THREE.Mesh) expect(['CylinderGeometry', 'SphereGeometry']).toContain(node.geometry.type);
        });
        expect(energy.inspect().power).toBeGreaterThan(1);
        expect(energy.inspect().coreRadius).toBeGreaterThan(.25);
    }
    energy.update(4, 1, endpoints, new THREE.Vector3(), 1, [.22, .81, 1]);
    const matrices = (energy.group.children[0] as THREE.InstancedMesh).instanceMatrix.array.slice();
    energy.update(4.1, 1, endpoints, new THREE.Vector3(), 1, [.22, .81, 1]);
    expect((energy.group.children[0] as THREE.InstancedMesh).instanceMatrix.array).not.toEqual(matrices);
    energy.update(4, 0, endpoints, new THREE.Vector3(), 1, [.22, .81, 1]);
    expect(energy.inspect()).toMatchObject({ visible: false, power: 0, light: 0 });
    let disposed = 0;
    const geometries = new Set<THREE.BufferGeometry>();
    energy.group.traverse(node => {if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments) geometries.add(node.geometry)});
    geometries.forEach(g => g.addEventListener('dispose', () => disposed++));
    energy.dispose();expect(disposed).toBe(2);expect(parent.children).toHaveLength(0);
});
it('registers headcase in the production Cinema registry with standard control bindings', () => {
    expect(manifest.metadata.name).toBe('headcase');
    expect(cinema2NativePresetRegistry.compile(CINEMA2_HEADCASE_PRESET_ID).ok).toBe(true);
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([]);
    expect(new Set(manifest.parameters!.map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']));
});
it('preserves the supplied GLB bytes, 25 meshes and authored 22-target assembly clip', () => {
    const bytes = readFileSync('public/cinema2/models/headcase-skull.glb'), record = JSON.parse(readFileSync('assets/headcase/model.json', 'utf8'));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(record.runtimeSha256);
    const j = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    expect(j.nodes).toHaveLength(56);
    expect(j.meshes).toHaveLength(25);
    expect(j.meshes.reduce((sum: number, m: {
        primitives: {
            indices: number;
        }[];
    }) => sum + m.primitives.reduce((sum, p) => sum + j.accessors[p.indices].count / 3, 0), 0)).toBe(1126158);
    expect(j.animations).toHaveLength(1);
    expect(j.animations[0].channels).toHaveLength(22);
    expect(j.asset.extras.license).toContain('CC-BY-NC-ND-4.0');
});
it('animates the skull and fragments, replaces surfaces, and restores source resources on dispose', () => {
    const root = new THREE.Group(), geometry = new THREE.BoxGeometry(.4, .7, .3), material = new THREE.MeshStandardMaterial({ color: 0xe4d4b2 }), nodes = [-1, 0, 1].map((x, i) => { const node = new THREE.Mesh(geometry, material); node.name = ['cranium', 'teeth', 'mandible'][i]!; node.position.set(x, i * .4, 0); root.add(node); return node; });
    const original = nodes.map(n => n.position.clone()), controller = new Cinema2HeadcaseController({ THREE } as unknown as Cinema2ThreeLibrary);
    controller.attach(root);
    const values = new Map(manifest.parameters!.map(p => [String(p.id).replace('headcase-', '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), p.defaultValue]));
    const frame = (time: number, paused = false, sourcePresent = true) => { controller.update({ parameters: { get: (name: string) => values.get(name) }, frame: { elapsedTimeSec: time, deltaTimeSec: sourcePresent ? .1 : 0, timestampMs: time * 1000, contextGeneration: 1, audio: null, director: null, transport: { sourcePresent, playing: !paused, paused, animationActive: sourcePresent && !paused, trackId: 'headcase-test', timeSec: time, bpm: 120 } } } as never); controller.beforeDraw(); };
    frame(0);
    const initial = controller.inspect();
    frame(4);
    const moved = controller.inspect();
    expect(moved.skullRotation).not.toEqual(initial.skullRotation);
    expect(moved.fragments).toBe(3);
    expect(moved.assemblyVerified).toBe(false);
    const rings = root.getObjectByName('headcase-segmented-containment-rings') as THREE.InstancedMesh;
    const ringMetal = rings.material as THREE.MeshPhysicalMaterial;
    const scene = new THREE.Scene(), environment = new THREE.Texture();scene.environment = environment;
    controller.prepareRender(null as unknown as THREE.WebGLRenderer, scene);
    const expectMatchingSurfaces = () => nodes.forEach(node => {
        const surface = node.material as THREE.MeshPhysicalMaterial;
        expect(surface.color).toEqual(ringMetal.color);
        for (const key of ['metalness', 'roughness', 'clearcoat', 'clearcoatRoughness', 'envMapIntensity'] as const) expect(surface[key]).toBe(ringMetal[key]);
        expect(surface.envMap).toBe(environment);
        expect(surface.envMapRotation).toEqual(ringMetal.envMapRotation);
        expect(surface.map).toBeNull();expect(surface.normalMap).toBeNull();
    });
    expectMatchingSurfaces();
    values.set('roughness', .53);values.set('reflection', 1.7);values.set('titanium', [.3, .4, .5, 1]);frame(4.1);
    expectMatchingSurfaces();expect(ringMetal.roughness).toBe(.53);
    environment.dispose();
    const beforePause = controller.inspect().time;
    frame(4.1, true);
    expect(controller.inspect().time).toBe(beforePause);
    frame(4.2,false,false);expect(controller.inspect().time).toBeGreaterThan(moved.time);
    let disposed = false;
    geometry.addEventListener('dispose', () => { disposed = true; });
    controller.dispose();
    expect(disposed).toBe(false);
    nodes.forEach((n, i) => { expect(n.parent).toBe(root); expect(n.position).toEqual(original[i]); expect(n.material).toBe(material); });
    geometry.dispose();
    material.dispose();
});

import { HEADCASE_PATTERNS, headcaseField } from '../modules/headcase/HeadcasePerformance';
it('coordinates chamber disassembly, dipole expansion, branching storm and convergence with the skull field',()=>{
 const environment=new HeadcaseEnvironment({THREE} as unknown as Cinema2ThreeLibrary);
 const controls:HeadcaseEnvironmentControls={containment:1,scale:1,magnetism:1,storm:1,intensity:1,reflection:.9,roughness:.25,metal:[.5,.53,.57],cyan:[0,.85,1],blue:[0,.48,1],white:[.65,.96,1]};
 const meshes=environment.group.children.filter((node):node is THREE.InstancedMesh=>node instanceof THREE.InstancedMesh);
 const ring=meshes[0]!,fieldMesh=meshes[2]!;
 const closed=headcaseField(0,'containment');environment.update(2,closed,controls);
 const assembled=ring.instanceMatrix.array.slice(),initialField=fieldMesh.instanceMatrix.array.slice();
 const count=environment.group.children.length;
 const burst=headcaseField(8,'discharge',1,1,1,1);environment.update(2,burst,controls);
 expect(environment.inspect()).toMatchObject({rings:3,sections:24,expansion:burst.blast,stormVisible:true});
 expect(environment.inspect().activeBolts).toBeGreaterThan(0);
 expect(ring.instanceMatrix.array).not.toEqual(assembled);expect(fieldMesh.instanceMatrix.array).not.toEqual(initialField);
 const suspended=headcaseField(8,'exposure');environment.update(2,suspended,controls);
 expect(environment.inspect().stormStrength).toBeLessThan(1);
 environment.update(2,headcaseField(32,'reformation'),controls);
 expect(ring.instanceMatrix.array).toEqual(assembled);expect(fieldMesh.instanceMatrix.array).toEqual(initialField);
 for(let time=0;time<10;time+=.1){environment.update(time,headcaseField(time*2,'polarity'),controls);expect(environment.group.children).toHaveLength(count);for(const mesh of meshes)expect(Array.from(mesh.instanceMatrix.array).every(Number.isFinite)).toBe(true);}
 const scene=new THREE.Scene(),texture=new THREE.Texture();scene.environment=texture;environment.prepareRender(scene);expect((ring.material as THREE.MeshPhysicalMaterial).envMap).toBe(texture);
 environment.update(2,burst,{...controls,containment:0,magnetism:0,storm:0});expect(environment.inspect().visible).toBe(false);
 environment.update(2,burst,{...controls,intensity:0});expect(environment.inspect()).toMatchObject({ringVisible:true,fieldVisible:false,stormVisible:false,light:0});
 const geometries=new Set(meshes.map(mesh=>mesh.geometry)),materials=new Set(meshes.map(mesh=>mesh.material));let disposedGeometry=0,disposedMaterial=0;
 geometries.forEach(g=>g.addEventListener('dispose',()=>disposedGeometry++));materials.forEach(m=>(m as THREE.Material).addEventListener('dispose',()=>disposedMaterial++));
 environment.dispose();expect(disposedGeometry).toBe(3);expect(disposedMaterial).toBe(5);texture.dispose();
});
it('authors eight distinct energy programs with containment, discharge, suspension and asymmetrical recall',()=>{
 const signatures=HEADCASE_PATTERNS.map(p=>Array.from({length:64},(_,i)=>headcaseField(i/2,p)).map(s=>[s.blast,s.charge,s.recall,s.turbulence].map(v=>v.toFixed(3)).join(':')).join('|'));
 expect(new Set(signatures).size).toBe(8);
 expect(headcaseField(8,'containment').blast).toBe(0);
 expect(headcaseField(8,'exposure').blast).toBe(.85);
 expect(headcaseField(2,'discharge').charge).toBeGreaterThan(0);
 expect(headcaseField(8,'discharge').blast).toBe(1);
 expect(headcaseField(31,'reformation').blast).toBe(0);
 expect(headcaseField(8,'fracture',1,1,1,1).intensity).toBeGreaterThan(headcaseField(8,'fracture').intensity);
 const patterns=manifest.parameters!.find(p=>p.id==='headcase-pattern')!;
 expect(patterns.options).toHaveLength(8);
 expect(manifest.parameters!.find(p=>p.id==='headcase-trigger')!.options).toHaveLength(11);
 expect(Object.keys(manifest.cameras![0]!.rigVariants!)).toHaveLength(9);
});

import { HeadcasePerformance } from '../modules/headcase/HeadcasePerformance';
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge';
import { nightshiftMusicFixture } from '../../../../test/support/NightshiftMusicFixture';
it('uses upstream band/event evidence, freezes pause and preserves manual pattern authority',()=>{
 let t=0,id=0,event:'kick'|null=null;
 const bridge=new Cinema2AudioIntelligenceBridge({getFrame:()=>nightshiftMusicFixture({timeSec:t,frameId:id,event,eventId:4,eventTime:.2,energy:.8,bass:1,advanceBeatGrid:true}),getPublicationMeta:()=>({sequence:id,publishedAtMs:t*1000,publisherId:'test',kind:'frame'})});
 const performance=new HeadcasePerformance(),values=new Map<string,unknown>([['pattern','fracture'],['autoPerformance',false],['patternChange',false],['reactivity',1],['trigger','bar4']]);
 const step=(dt:number,reset=false)=>{t+=dt;id++;return {...performance.update({parameters:{get:(k:string)=>values.get(k)},frame:{audio:bridge.capture(id),director:null,mood:null,elapsedTimeSec:t,deltaTimeSec:dt,timestampMs:t*1000,contextGeneration:1,transport:{sourcePresent:true,playing:dt>0,paused:dt===0,animationActive:dt>0,timeSec:t,bpm:120}}} as never,t*2,dt,reset)}};
 const base=step(.1,true);event='kick';const hit=step(.1);expect(hit.intensity).toBeGreaterThan(base.intensity);
 const decayed=step(.3);expect(decayed.impulse).toBeLessThan(hit.impulse);
 const frozen=step(0);expect(frozen).toEqual(decayed);
 values.set('pattern','containment');const manual=step(.1);expect(manual.pattern).toBe('containment');
 values.set('reactivity',0);event=null;for(let i=0;i<40;i++)step(.1);expect(step(.1).blast).toBeLessThan(.001);
});


import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
it('reassembles the real authored skull exactly and preserves its nested hierarchy on disposal',async()=>{
 const bytes=readFileSync('public/cinema2/models/headcase-skull.glb');
 const gltf=await new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>((resolve,reject)=>new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',resolve,reject));
 const parentMap=new Map<THREE.Object3D,THREE.Object3D|null>();gltf.scene.traverse(node=>parentMap.set(node,node.parent));
 const expected=gltf.animations[0]!.tracks.map(track=>{const node=THREE.PropertyBinding.findNode(gltf.scene,THREE.PropertyBinding.parseTrackName(track.name).nodeName) as THREE.Object3D;return {node,position:Array.from((track as THREE.KeyframeTrack & {createInterpolant():THREE.Interpolant}).createInterpolant().evaluate(0))};});
 const controller=new Cinema2HeadcaseController({THREE} as unknown as Cinema2ThreeLibrary);controller.attach(gltf.scene,false,gltf.animations);
 const values=new Map<string,unknown>(manifest.parameters!.map(p=>[String(p.id).replace('headcase-','').replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase()),p.defaultValue]));
 let time=0;const tick=()=>{time+=.1;controller.update({parameters:{get:(name:string)=>values.get(name)},frame:{elapsedTimeSec:time,deltaTimeSec:.1,timestampMs:time*1000,contextGeneration:1,audio:null,director:null,mood:null,transport:{sourcePresent:true,playing:true,paused:false,animationActive:true,trackId:'authored',timeSec:time,bpm:120}}} as never);controller.beforeDraw();};
 try{
  tick();expect(controller.inspect()).toMatchObject({assemblyVerified:true,sourceAnimationDuration:8,fragments:22});
  expect(controller.inspect().environment?.expansion).toBe(controller.inspect().energy?.blast);
  for(const entry of expected)expect(entry.node.position.toArray()).toEqual(entry.position);
  values.set('pattern','exposure');for(let i=0;i<100;i++)tick();
  expect(controller.inspect().fragmentAmounts.some(n=>n>.7)).toBe(true);
  expect(controller.inspect().environment?.expansion).toBe(controller.inspect().energy?.blast);
  expect(expected.some(entry=>entry.node.position.distanceTo(new THREE.Vector3().fromArray(entry.position))>.1)).toBe(true);
  values.set('pattern','containment');for(let i=0;i<200;i++)tick();
  for(const entry of expected)expect(entry.node.position.toArray()).toEqual(entry.position);
 }finally{controller.dispose();}
 for(const[node,parent]of parentMap)expect(node.parent).toBe(parent);
});
