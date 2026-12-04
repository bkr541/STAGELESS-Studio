import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { CINEMA2_HEADCASE_PRESET_ID, CINEMA2_HEADCASE_PRESET_MANIFEST as manifest } from '../presets/Cinema2HeadcasePreset';
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry';
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring';
import { Cinema2HeadcaseController } from '../modules/Cinema2HeadcaseNativeModule';
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary';
it('registers headcase in the production Cinema registry with standard control bindings', () => {
    expect(manifest.metadata.name).toBe('headcase');
    expect(cinema2NativePresetRegistry.compile(CINEMA2_HEADCASE_PRESET_ID).ok).toBe(true);
    expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest }).diagnostics).toEqual([]);
    expect(new Set(manifest.parameters!.map(p => p.designParentGroup))).toEqual(new Set(['master-controls', 'design', 'effects', 'palette']));
});
it('preserves every source face and all 50 logical fragment groups', () => {
    const bytes = readFileSync('public/cinema2/models/headcase-skull.glb'), record = JSON.parse(readFileSync('assets/headcase/model.json', 'utf8'));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(record.runtimeSha256);
    const j = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    expect(j.nodes).toHaveLength(50);
    expect(j.meshes).toHaveLength(50);
    expect(j.meshes.reduce((sum: number, m: {
        primitives: {
            indices: number;
        }[];
    }) => sum + m.primitives.reduce((sum, p) => sum + j.accessors[p.indices].count / 3, 0), 0)).toBe(7743369);
    expect(j.extensionsRequired).toContain('EXT_meshopt_compression');
});
it('animates the skull and fragments, replaces surfaces, and restores source resources on dispose', () => {
    const root = new THREE.Group(), geometry = new THREE.BoxGeometry(.4, .7, .3), material = new THREE.MeshStandardMaterial({ color: 0xe4d4b2 }), nodes = [-1, 0, 1].map((x, i) => { const node = new THREE.Mesh(geometry, material); node.name = `fragment-${i}`; node.position.set(x, i * .4, 0); root.add(node); return node; });
    const original = nodes.map(n => n.position.clone()), controller = new Cinema2HeadcaseController({ THREE } as unknown as Cinema2ThreeLibrary);
    controller.attach(root);
    const values = new Map(manifest.parameters!.map(p => [String(p.id).replace('headcase-', '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), p.defaultValue]));
    const frame = (time: number, paused = false, sourcePresent = true) => { controller.update({ parameters: { get: (name: string) => values.get(name) }, frame: { elapsedTimeSec: time, deltaTimeSec: sourcePresent ? .1 : 0, timestampMs: time * 1000, contextGeneration: 1, audio: null, director: null, transport: { sourcePresent, playing: !paused, paused, animationActive: sourcePresent && !paused, trackId: 'headcase-test', timeSec: time, bpm: 120 } } } as never); controller.beforeDraw(); };
    frame(0);
    const initial = controller.inspect();
    frame(4);
    const moved = controller.inspect();
    expect(moved.skullRotation).not.toEqual(initial.skullRotation);
    expect(moved.fragmentPositions).not.toEqual(initial.fragmentPositions);
    expect(nodes.every(n => (n.material as THREE.MeshPhysicalMaterial).metalness >= .88)).toBe(true);
    frame(4, true);
    expect(controller.inspect().time).toBe(moved.time);
    frame(4.2,false,false);expect(controller.inspect().time).toBeGreaterThan(moved.time);
    let disposed = false;
    geometry.addEventListener('dispose', () => { disposed = true; });
    controller.dispose();
    expect(disposed).toBe(false);
    nodes.forEach((n, i) => { expect(n.parent).toBe(root); expect(n.position).toEqual(original[i]); expect(n.material).toBe(material); });
    geometry.dispose();
    material.dispose();
});
