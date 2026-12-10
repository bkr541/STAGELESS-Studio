import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, it, expect, beforeEach } from 'vitest';
import { CINEMA2_HAUMEA_PRESET_MANIFEST as manifest } from '../presets/Cinema2HaumeaPreset';
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler';
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring';
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog';
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset';
import { HAUMEA_PALETTE, HAUMEA_PATTERNS, haumeaProgram, haumeaWeights, type HaumeaPattern } from '../modules/haumea/HaumeaDomain';
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState';
import { migrateCinema2PresetDefaults } from '../parameters/Cinema2PresetDefaultsMigration';
import { HaumeaScene } from '../modules/haumea/HaumeaScene';
import { HaumeaPerformance } from '../modules/haumea/HaumeaPerformance';
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary';
import { Cinema2AudioIntelligenceBridge } from '../audio/Cinema2AudioIntelligenceBridge';
import { nightshiftMusicFixture, type NightshiftFixtureOptions } from '../../../../test/support/NightshiftMusicFixture';
import type { Cinema2ModuleFrameReadContext, Cinema2ModuleUpdateContext } from '../modules/Cinema2ModuleContracts';
import { moodTwin } from './support/MoodMigrationHarness';
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest';
const controls = new Map<string, number>();
const perf = (phase = 0, response: Record<string, number> = {}, pattern: HaumeaPattern = 'axial-drift', safety = 1, running = true, epoch = 0) => ({ phase, epoch, response, safety, running, program: haumeaProgram(haumeaWeights(pattern, pattern, 1)), n: (k: string, d: number) => controls.get(k) ?? d, color: (k: keyof typeof HAUMEA_PALETTE) => HAUMEA_PALETTE[k] }) as unknown as HaumeaPerformance;
const setup = () => { const root = new THREE.Group(), planet = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshStandardMaterial()), ring = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(58923 * 3), 3)), new THREE.PointsMaterial({ vertexColors: true })); root.add(planet, ring); const original = ring.material, sourceGeometry = ring.geometry, scene = new HaumeaScene({ THREE } as Cinema2ThreeLibrary); scene.attach(root); return { root, planet, ring, scene, original, sourceGeometry }; };
beforeEach(() => controls.clear());
describe('HAUMEA', () => {
    it('compiles the registered reference with shared conventions and eleven canonical triggers', () => {
        const registered = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(p => p.manifest.id === manifest.id)!;
        expect(registered.role).toBe('reference');
        for (const m of [manifest, registered.manifest]) {
            expect(validateCinema2PresetAuthoringConventions({ role: 'reference', manifest: m }).diagnostics).toEqual([]);
            expect(compileCinema2NativePreset(m).diagnostics).toEqual([]);
        }
        expect(manifest.parameters!.find(p => p.id === 'haumea-trigger')?.options).toEqual(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS);
    });
    it('ships the exact original with all source objects, textures, point ring and animation', () => {
        const bytes = readFileSync('public/cinema2/models/haumea-dwarf-planet.glb');
        expect(createHash('sha256').update(bytes).digest('hex')).toBe('bc2549ace9865f6d9b78b32980a008bb604ce2f43d413c6675923f84dad13090');
        const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
        expect(gltf.meshes).toHaveLength(4);
        expect(gltf.images).toHaveLength(6);
        expect(gltf.meshes[1].primitives[0].mode).toBe(0);
        expect(gltf.accessors[gltf.meshes[1].primitives[0].attributes.POSITION].count).toBe(58923);
        expect(gltf.animations[0].channels).toHaveLength(6);
    });
    it('defines six distinct programs with continuous normalized transitions', () => {
        expect(new Set(HAUMEA_PATTERNS.map(p => JSON.stringify(haumeaProgram(haumeaWeights(p.value, p.value, 1))))).size).toBe(6);
        expect(haumeaWeights('ring-sweep', 'axial-drift', .5).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    });
    it('keeps source geometry and materials intact while capping ring/star populations by quality', () => {
        const { root, ring, scene, planet, original, sourceGeometry } = setup(), vertices = ring.geometry.attributes.position!.array, map = new THREE.Texture();
        planet.material.map = map;
        controls.set('star-count', 320);
        scene.apply(perf(), 'low');
        expect(scene.inspect()).toMatchObject({ ringPoints: 18000, starCount: 96, sourceRingPoints: 58923 });
        scene.apply(perf(1), 'high');
        expect(scene.inspect().ringPoints).toBe(58923);
        expect(ring.geometry.attributes.position!.array).toBe(vertices);
        expect(planet.material.map).toBe(map);
        scene.dispose();
        scene.dispose();
        expect(ring.material).toBe(original);
        expect(ring.geometry).toBe(sourceGeometry);
        expect(ring.geometry.drawRange.count).toBe(Infinity);
        expect(root.getObjectByName('HaumeaStars')).toBeUndefined();
    });
    it('holds source animation, pose and transient state under pause, Lock Off and zero Movement; resets on seek', () => {
        for (const mode of ['pause', 'lockoff', 'zero']) {
            controls.clear();
            const { root, scene } = setup();
            scene.apply(perf(), 'high');
            scene.apply(perf(1, { build: .7 }), 'high');
            const held = scene.inspect(), pose = root.quaternion.clone();
            if (mode === 'zero')
                controls.set('movement', 0);
            scene.apply(perf(2, { drop: 1 }, 'axial-drift', mode === 'lockoff' ? 0 : 1, mode !== 'pause'), 'high');
            expect(scene.inspect().animationSeconds).toBe(held.animationSeconds);
            expect(scene.inspect().ringBrightness).toBe(held.ringBrightness);
            expect(root.quaternion.toArray()).toEqual(pose.toArray());
            scene.apply(perf(0, {}, 'axial-drift', 1, false, 1), 'high');
            expect(scene.inspect().animationSeconds).toBe(0);
            scene.dispose();
        }
    });
    it('honors zero brightness/count permissions and only advances future animation when speed changes', () => {
        const { scene, root, ring } = setup();
        scene.apply(perf(), 'high');
        scene.apply(perf(1), 'high');
        const time = scene.inspect().animationSeconds;
        controls.set('animation-speed', 2);
        scene.apply(perf(1), 'high');
        expect(scene.inspect().animationSeconds).toBe(time);
        scene.apply(perf(2), 'high');
        expect(scene.inspect().animationSeconds).toBeGreaterThan(time);
        controls.set('ring-light', 0);
        controls.set('star-count', 0);
        scene.apply(perf(3), 'high');
        expect(ring.visible).toBe(false);
        expect(scene.inspect().starCount).toBe(0);
        controls.set('intensity', 0);
        scene.apply(perf(4), 'high');
        expect(root.visible).toBe(false);
        scene.dispose();
        expect(root.visible).toBe(true);
    });
    it('consumes shared build/drop/bass/vocal channels and preserves manual baselines under Mood drives', () => {
        const { scene } = setup();
        scene.apply(perf(), 'high');
        const baseline = scene.inspect().ringBrightness;
        scene.apply(perf(1, { drop: 1, kick: 1 }), 'high');
        expect(scene.inspect().ringBrightness).toBeGreaterThan(baseline);
        scene.dispose();
        const twin = moodTwin(manifest, 'haumea-auto-performance' as Cinema2ParameterId);
        twin.play(3, { energy: .9, tension: .8, section: 'build', build: .8 });
        expect(twin.on.read('haumea-stage', 'ring-sweep')).toBeGreaterThanOrEqual(twin.off.read('haumea-stage', 'ring-sweep'));
        expect(twin.off.read('haumea-stage', 'movement')).toBe(twin.stripped.read('haumea-stage', 'movement'));
    });
});
function runner(initial: Record<string, unknown> = {}) {
    const values: Record<string, unknown> = { pattern: 'axial-drift', 'pattern-change': false, trigger: 'beat', reactivity: .75, ...initial };
    let revision = 0, frameId = 0, time = 0;
    const p = new HaumeaPerformance(i => (i * .381966 + .2) % 1);
    const audio = new Cinema2AudioIntelligenceBridge({ getFrame: () => nightshiftMusicFixture({ frameId: Math.round(time * 1000), timeSec: time, event: (values.fixtureEvent ?? 'beat') as NightshiftFixtureOptions['event'], beatIndex: Math.round(time * 2), eventId: Math.round(time * 2), advanceBeatGrid: true }), getPublicationMeta: () => ({ sequence: frameId, publisherId: 'haumea-unit', kind: 'frame', publishedAtMs: time * 1000 }) });
    const step = (next: number, patch: Record<string, unknown> = {}, overrides: Partial<Cinema2ModuleFrameReadContext> = {}) => {
        if (Object.hasOwn(patch, 'pattern'))
            revision++;
        Object.assign(values, patch);
        time = next;
        frameId++;
        const frame = { frameId, timestampMs: time * 1000, elapsedTimeSec: time, deltaTimeSec: .05, contextGeneration: 1, viewport: { width: 960, height: 540, dpr: 1 }, audio: audio.capture(frameId), director: null, transport: { playing: true, paused: false, sourcePresent: true, animationActive: true, analysisActive: true, timeSec: time, trackId: 'haumea-unit', bpm: 120 }, ...overrides };
        p.update({ frame, parameters: { get: (k: string) => values[k], getAuthored: (k: string) => values[k], getEditRevision: () => revision, resolve: () => null }, targets: {} } as unknown as Cinema2ModuleUpdateContext);
        return p.inspect();
    };
    return { p, values, step };
}
describe('HAUMEA musical authority', () => {
    it.each(CINEMA2_AFTERHOURS_TRIGGER_OPTIONS.map(t => t.value))('advances once on fresh %s and lets manual selection reclaim control', trigger => {
        const event = trigger === 'kick' ? 'kick' : trigger === 'snare' ? 'snare' : trigger === 'drop' ? 'drop' : trigger === 'phrase' ? 'phrase' : trigger === 'downbeat' ? 'downbeat' : trigger.startsWith('bar') ? 'bar' : 'beat';
        const r = runner({ trigger, 'pattern-change': true, fixtureEvent: event });
        r.step(15.5);
        r.step(16);
        expect(r.p.pattern).not.toBe('axial-drift');
        const next = r.p.pattern;
        r.step(16);
        expect(r.p.pattern).toBe(next);
        r.step(16, { pattern: 'polar-turn' });
        expect(r.p.pattern).toBe('polar-turn');
        r.step(16);
        expect(r.p.pattern).toBe('polar-turn');
        expect(r.values['pattern-change']).toBe(true);
    });
    it('holds on pause and Lock Off, clears on seek, and accepts an idle manual preview', () => {
        const r = runner();
        r.step(0);
        r.step(.5);
        const phase = r.p.phase;
        r.step(.5, {}, { transport: { playing: false, paused: true, sourcePresent: true, animationActive: false, analysisActive: true, timeSec: .5, trackId: 'haumea-unit' } });
        expect(r.p.phase).toBe(phase);
        r.step(.6, { 'motion-safety': 'lockoff' });
        expect(r.p.phase).toBe(phase);
        r.step(0, { 'motion-safety': 'full' });
        expect(r.p.phase).toBe(0);
        r.step(0, { pattern: 'polar-turn' }, { deltaTimeSec: 0, transport: { playing: false, paused: false, sourcePresent: false, animationActive: false, analysisActive: false, timeSec: 0, trackId: null } });
        expect(r.p.pattern).toBe('polar-turn');
        expect(r.p.patternBlend).toBe(1);
    });
});

it('HAUMEA zero Movement holds automatic pattern transitions, while manual selection still previews',()=>{
 const r=runner({'pattern-change':true,trigger:'beat'});r.step(0);r.step(.5);const pattern=r.p.pattern,blend=r.p.patternBlend;r.step(1,{movement:0});r.step(1.5);expect(r.p.pattern).toBe(pattern);expect(r.p.patternBlend).toBe(blend);r.step(1.5,{pattern:'polar-turn'});expect(r.p.pattern).toBe('polar-turn')
})
it('HAUMEA zero Star Drift holds its current orientation and zero Reactivity clears held musical accents',()=>{
 const {scene,root}=setup();scene.apply(perf(),'high');scene.apply(perf(1,{drop:1}),'high');const stars=root.getObjectByName('HaumeaStars')!,yaw=stars.rotation.y;controls.set('star-drift',0);scene.apply(perf(2,{drop:1}),'high');expect(stars.rotation.y).toBe(yaw)
 controls.set('movement',0);controls.set('reactivity',0);scene.apply(perf(3,{drop:1}),'high');expect(scene.inspect().ringBrightness).toBeCloseTo(1.15);scene.dispose()
})

it('HAUMEA repairs the old stock view once, preserves custom settings, and restores existing revision-1 sessions', () => {
  const compiled = compileCinema2NativePreset(manifest);
  if (!compiled.ok) throw new Error('HAUMEA must compile');
  const state = new Cinema2ParameterState(compiled.plan.parameters);
  const saved = JSON.parse(state.serialize());
  delete saved.presetDefaultsVersion;
  Object.assign(saved.values, { 'haumea-camera-distance': 8, 'haumea-key-light': 2.2, 'haumea-ring-light': .7, 'haumea-star-count': 320, 'haumea-background': [.002, .004, .009, 1], 'haumea-movement': .2 });
  expect(state.restore(saved).ok).toBe(true);
  expect(state.getSnapshot().persistentValues).toMatchObject({ 'haumea-camera-distance': 1.32, 'haumea-key-light': 6, 'haumea-ring-light': 1.15, 'haumea-star-count': 0, 'haumea-background': [0, 0, 0, 1], 'haumea-movement': .2 });
  const migrated = JSON.parse(state.serialize());
  expect(migrated.presetDefaultsVersion).toBe(1);
  migrated.values['haumea-camera-distance'] = 8;
  expect(state.restore(migrated).ok).toBe(true);
  expect(state.getSnapshot().persistentValues['haumea-camera-distance']).toBe(8);
  const custom = { 'haumea-ring-light': .4, 'haumea-background': [.1, .2, .3, 1] };
  expect(migrateCinema2PresetDefaults(manifest.id, 1, custom, undefined)).toEqual(custom);
})
