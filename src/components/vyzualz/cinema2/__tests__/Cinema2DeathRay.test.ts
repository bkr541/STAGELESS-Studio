import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CINEMA2_DEATH_RAY_PRESET_MANIFEST as manifest, CINEMA2_DEATH_RAY_PRESET_ID, deathRayParameterId } from '../presets/Cinema2DeathRayPreset';
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry';
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring';
import { DEATH_RAY_FORMATIONS, DEATH_RAY_LASERS, DEATH_RAY_PATTERN_IDS, deathRayEyeFiring, deathRayFormation, deathRayLaserTarget, deathRayProgram } from '../modules/deathRay/Cinema2DeathRayPatterns';
describe('DEATH RAY production contract', () => {
    it('is registered, compiles, and uses the shared renderer and four parent groups', () => {
        expect(cinema2NativePresetRegistry.has(CINEMA2_DEATH_RAY_PRESET_ID)).toBe(true);
        const compiled = cinema2NativePresetRegistry.compile(CINEMA2_DEATH_RAY_PRESET_ID);
        expect(compiled.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
        expect(compiled.ok).toBe(true);
        expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([]);
        expect(new Set(manifest.parameters!.map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']));
        expect(manifest.parameters!.find(p => p.id === deathRayParameterId('pattern'))!.options).toHaveLength(8);
        expect(manifest.parameters!.filter(p => p.type === 'color')).toHaveLength(6);
    });
    it('ships the preserved full geometry and calibrated articulated components', () => {
        const b = readFileSync(new URL('../../../../../public/cinema2/models/death-ray-skull.glb', import.meta.url));
        const preparation = JSON.parse(readFileSync(new URL('../../../../../assets/cinema2/cinema2-death-ray-skull/preparation.json', import.meta.url), 'utf8'));
        expect(createHash('sha256').update(b).digest('hex')).toBe(preparation.runtimeSha256);
        const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
        expect(j.meshes.reduce((n: number, m: {
            primitives: {
                indices: number;
            }[];
        }) => n + m.primitives.reduce((n, p) => n + j.accessors[p.indices].count / 3, 0), 0)).toBe(19582);
        expect(j.nodes.map((n: {
            name: string;
        }) => n.name)).toEqual(expect.arrayContaining(['Jaw', 'LowTeeth', 'Skull']));
        expect(new Set(j.materials.map((m: {
            name: string;
        }) => m.name))).toEqual(new Set(['lambert1', 'armor', 'jaw', 'chrome', 'optics']));
    });
    it('authors eight distinct finite programs with six spatial formations and six optical behaviors', () => {
        expect(new Set(DEATH_RAY_PATTERN_IDS.map(p => JSON.stringify(deathRayProgram(p, 13.2)))).size).toBe(8);
        expect(new Set(DEATH_RAY_FORMATIONS.map(f => JSON.stringify(deathRayFormation(f, 0, 8, 3, 6, 0)))).size).toBe(6);
        expect(new Set(DEATH_RAY_LASERS.map(m => JSON.stringify(deathRayLaserTarget(m, 0, 1, 3, 5)))).size).toBe(6);
        for (const beat of [0, .01, 7.9, 24, 31.9, 1000])
            for (const f of DEATH_RAY_FORMATIONS)
                for (let i = 0; i < 6; i++) {
                    const pose = deathRayFormation(f, i, beat, 3, 6, .5);
                    expect([...pose.position, ...pose.rotation, pose.scale].every(Number.isFinite)).toBe(true);
                }
    });
    it('parks surplus heads in depth and preserves the requested pool count', () => {
        for (const [formation, count] of [['sentinel', 1], ['duality', 2], ['trinity', 3], ['orbital', 4], ['legion', 6], ['convergence', 5]] as const) {
            const positions = Array.from({ length: 6 }, (_, i) => deathRayFormation(formation, i, 4, 3, 6, 0));
            expect(positions.filter(p => p.position[2] > -40)).toHaveLength(count);
            expect(Array.from({ length: 6 }, (_, i) => deathRayFormation(formation, i, 4, 3, 1, 0)).filter(p => p.position[2] > -40)).toHaveLength(1);
        }
    });
});
// Decode the real shipped node/geometry structure without invoking browser image APIs in Node.
// Full textures are covered in the production renderer browser checks.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary';
import { Cinema2DeathRayScene } from '../modules/deathRay/Cinema2DeathRayScene';
import { DEATH_RAY_MUSICAL_AUTHORING } from '../modules/deathRay/Cinema2DeathRayMusicalAuthoring';
import { validMusicalAuthoring } from '../choreography/musical/MusicalChoreography';
async function structuralModel() {
    const b = readFileSync(new URL('../../../../../public/cinema2/models/death-ray-skull.glb', import.meta.url)), length = b.readUInt32LE(12);
    const json = JSON.parse(b.subarray(20, 20 + length).toString());
    json.materials = json.materials.map((m: unknown) => JSON.parse(JSON.stringify(m), (key, value) => /texture/i.test(key) ? undefined : value));
    delete json.images;
    delete json.textures;
    const text = Buffer.from(JSON.stringify(json)), pad = Buffer.alloc(Math.ceil(text.length / 4) * 4, 32);
    text.copy(pad);
    const bin = b.subarray(20 + length), out = Buffer.alloc(20 + pad.length + bin.length);
    out.writeUInt32LE(0x46546c67, 0);
    out.writeUInt32LE(2, 4);
    out.writeUInt32LE(out.length, 8);
    out.writeUInt32LE(pad.length, 12);
    out.writeUInt32LE(0x4e4f534a, 16);
    pad.copy(out, 20);
    bin.copy(out, 20 + pad.length);
    return (await new GLTFLoader().parseAsync(out.buffer.slice(out.byteOffset, out.byteOffset + out.length), '')).scene;
}
describe('DEATH RAY pooled scene ownership', () => {
    it('keeps the source untouched, attaches world-space eye beams, and disposes only its own resources', async () => {
        const root = await structuralModel(), children = [...root.children], sourceGeometry = new Set<THREE.BufferGeometry>();
        root.traverse(o => { if ((o as THREE.Mesh).isMesh)
            sourceGeometry.add((o as THREE.Mesh).geometry); });
        let sourceDisposals = 0;
        sourceGeometry.forEach(g => g.addEventListener('dispose', () => sourceDisposals++));
        const scene = new Cinema2DeathRayScene({ THREE } as unknown as Cinema2ThreeLibrary, root);
        const values = new Map(manifest.parameters!.map(p => [String(p.id).replace('death-ray-', '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), p.defaultValue]));
        const parameters = { get: (name: string) => values.get(name) } as never;
        scene.update(parameters, deathRayProgram('crossfire', 3), 3, .1, true, [3, 1, 12]);
        const first = scene.inspect(), geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
        scene.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) {
            if (!sourceGeometry.has(m.geometry))
                geometries.add(m.geometry);
            for (const material of Array.isArray(m.material) ? m.material : [m.material])
                materials.add(material);
        } });
        for (const head of first.heads)
            for (let e = 0; e < 2; e++)
                expect(new THREE.Vector3(...head.eyes[e]!).distanceTo(new THREE.Vector3(...head.beamOrigins[e]!))).toBeLessThan(1e-5);
        for (let i = 1; i <= 60; i++)
            scene.update(parameters, deathRayProgram('overclock', 3 + i / 10), 3 + i / 10, .05, false, [3, 1, 12]);
        expect(scene.inspect().ownedGeometries).toBe(first.ownedGeometries);
        expect(scene.inspect().layers[1]!.speed * scene.inspect().layers[2]!.speed).toBeLessThan(0);
        let disposed = 0;
        geometries.forEach(g => g.addEventListener('dispose', () => disposed++));
        scene.dispose();
        expect(disposed).toBe(geometries.size);
        expect(sourceDisposals).toBe(0);
        expect(root.children).toEqual(children);
        expect(children.every(o => o.visible)).toBe(true);
    });
    it('uses the shared arrangement/motif authoring with high-energy pattern boundaries', () => {
        expect(validMusicalAuthoring(DEATH_RAY_MUSICAL_AUTHORING)).toBe(true);
        expect(DEATH_RAY_MUSICAL_AUTHORING.preferredParentPatternsByRole.intro).toEqual(['sentinel']);
        for (const [role, patterns] of Object.entries(DEATH_RAY_MUSICAL_AUTHORING.preferredParentPatternsByRole))
            if (role !== 'drop')
                expect(patterns).not.toContain('annihilation');
        expect(DEATH_RAY_MUSICAL_AUTHORING.bindings.find(b => b.id === 'optical-motif')!.targetIds).toHaveLength(12);
    });
});

import { syntheticArrangement } from '../../../../features/musicIntelligence/arrangement/__tests__/fixtures'
import { compileMusicalScore, sampleMusicalScore } from '../choreography/musical/MusicalChoreography'
it('recalls optical motifs through the shared score, suppresses rests and reconstructs deterministically on seeks',()=>{
 const {artifact}=syntheticArrangement(),score=compileMusicalScore(artifact,DEATH_RAY_MUSICAL_AUTHORING,manifest.id)
 const one=score.cues.find(c=>c.role==='primary'&&c.startSec===0),returned=score.cues.find(c=>c.role==='primary'&&c.startSec===4)
 expect(one).toBeDefined();expect(returned?.targetIds).toEqual(one!.targetIds)
 expect(score.cues.some(c=>c.role==='secondary')).toBe(true)
 expect(sampleMusicalScore(score,DEATH_RAY_MUSICAL_AUTHORING,4.6)).toEqual(sampleMusicalScore(score,DEATH_RAY_MUSICAL_AUTHORING,4.6))
 expect(sampleMusicalScore(score,DEATH_RAY_MUSICAL_AUTHORING,9.8)).toMatchObject({rest:true,impact:0})
 expect(sampleMusicalScore(score,DEATH_RAY_MUSICAL_AUTHORING,10.05)!.impact).toBeGreaterThan(0)
})

import { Cinema2DeathRayController } from '../modules/Cinema2DeathRayNativeModule'
it('locks native motion to the local BPM Sync control, freezes pause and resets on a seek',()=>{
 const run=(bpm:number,sync:boolean)=>{
  const controller=new Cinema2DeathRayController({THREE} as unknown as Cinema2ThreeLibrary)
  const values=new Map(manifest.parameters!.map(p=>[String(p.id).replace('death-ray-','').replace(/-([a-z])/g,(_,c:string)=>c.toUpperCase()),p.defaultValue]));values.set('bpmSync',sync)
  const frame=(time:number,paused=false)=>controller.update({parameters:{get:(name:string)=>values.get(name)},frame:{frameId:Math.round(time*10),timestampMs:time*1000,deltaTimeSec:.1,elapsedTimeSec:time,contextGeneration:1,audio:null,director:null,transport:{sourcePresent:true,playing:!paused,paused,animationActive:!paused,trackId:'death-ray-timing',timeSec:time,bpmSync:false,bpm}}} as never)
  for(let i=0;i<=10;i++)frame(i/10)
  const beats=controller.inspect().beats as number;frame(1,true);expect(controller.inspect().beats).toBe(beats)
  frame(.25);expect(controller.inspect().beats).toBeLessThan(beats)
  controller.dispose();return beats
 }
 expect(run(120,true)).toBeCloseTo(2,4);expect(run(60,true)).toBeCloseTo(1,4)
 expect(run(60,false)).toBeCloseTo(run(120,false),4)
})


describe('DEATH RAY independent firing', () => {
    it('gives every skull and eye its own repeating bursts and true rests in every pattern and optical mode', () => {
        const patternSignatures = new Set<string>();
        for (const pattern of DEATH_RAY_PATTERN_IDS) {
            for (const mode of DEATH_RAY_LASERS) {
                const heads = Array.from({ length: 6 }, (_, head) => [0, 1].map(eye =>
                    Array.from({ length: 1024 }, (_, tick) => deathRayEyeFiring(pattern, head, eye, tick / 64, mode))));
                for (const eyes of heads) {
                    for (const samples of eyes) {
                        expect(samples.every(value => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true);
                        expect(samples.some(value => value > .5)).toBe(true);
                        expect(samples.filter(value => value === 0).length).toBeGreaterThan(samples.length / 2);
                    }
                    expect(eyes[0]).not.toEqual(eyes[1]);
                }
                const signatures = heads.map(eyes => eyes.map(samples => samples.map(value => value > .01 ? '1' : '0').join('')).join('/'));
                expect(new Set(signatures).size).toBe(6);
                if (mode === 'focus') patternSignatures.add(signatures.join('|'));
            }
        }
        expect(patternSignatures.size).toBe(8);
        for (const beat of [-.1, 0, .0625, 17.3, 1000000.1]) {
            const sample = deathRayEyeFiring('crossfire', 4, 1, beat);
            deathRayEyeFiring('annihilation', 0, 0, beat + 100);
            expect(deathRayEyeFiring('crossfire', 4, 1, beat)).toBe(sample);
        }
        expect(deathRayEyeFiring('sentinel', 0, 0, NaN)).toBe(0);
    });

    it('drives pooled beams independently, keeps accents inside firing windows, and fully suppresses muted/resting optics', async () => {
        const root = await structuralModel();
        const scene = new Cinema2DeathRayScene({ THREE } as unknown as Cinema2ThreeLibrary, root);
        const values = new Map(manifest.parameters!.map(p => [String(p.id).replace('death-ray-', '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), p.defaultValue]));
        values.set('formation', 'legion'); values.set('laserMode', 'focus'); values.set('pulse', 2);
        const parameters = { get: (name: string) => values.get(name) } as never;
        const signatures = Array.from({ length: 6 }, () => '');
        let fireBeat = 0;
        try {
            for (let tick = 0; tick < 128; tick++) {
                const beat = tick / 16;
                scene.update(parameters, deathRayProgram('crossfire', beat), beat, .016, tick === 0, [3, 1, 12]);
                scene.heads.forEach((head, index) => {
                    signatures[index] += head.beams.map(beam => beam.visible ? '1' : '0').join('');
                    head.beams.forEach((beam, eye) => {
                        if (beam.visible) fireBeat = beat;
                        if (deathRayEyeFiring('crossfire', index, eye, beat, 'focus') === 0) {
                            expect(beam.material.uniforms.power!.value).toBe(0);
                            expect(beam.visible).toBe(false);
                            expect(head.impacts[eye]!.visible).toBe(false);
                        }
                        const core = head.cores[eye]!;
                        expect(core.geometry.type).toBe('CylinderGeometry');
                        expect(core.visible).toBe(beam.visible);
                        expect(core.position.distanceTo(beam.position)).toBeLessThan(1e-8);
                        expect(core.quaternion.angleTo(beam.quaternion)).toBeLessThan(1e-7);
                        expect(core.scale.y).toBe(beam.scale.y);
                        expect(beam.scale.x).toBeGreaterThan(core.scale.x * 6);
                    });
                });
            }
            expect(new Set(signatures).size).toBe(6);
            expect(new Set(scene.heads.flatMap(head => head.eyes.map(eye => (eye as THREE.Mesh).material))).size).toBe(12);
            expect(new Set(scene.heads.flatMap(head => head.impacts.map(hit => hit.material))).size).toBe(12);
            const program = deathRayProgram('crossfire', fireBeat);
            for (const name of ['laserIntensity', 'opticalActivity', 'intensity']) {
                const saved = values.get(name)!; values.set(name, 0);
                scene.update(parameters, program, fireBeat, .016, false, [3, 1, 12]);
                expect(scene.heads.every(head => head.beams.every(beam => !beam.visible && beam.material.uniforms.power!.value === 0) && head.cores.every(core => !core.visible))).toBe(true);
                values.set(name, saved);
            }
            scene.update(parameters, program, fireBeat, .016, false, [3, 1, 12], { rest: true, targetLevels: {} } as never);
            expect(scene.heads.every(head => head.beams.every(beam => !beam.visible) && head.cores.every(core => !core.visible))).toBe(true);
        } finally { scene.dispose(); }
    });
});
