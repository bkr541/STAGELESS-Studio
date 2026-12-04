import type { MusicalPerformance } from '../../choreography/musical/types';
import type * as T from 'three';
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary';
import type { Cinema2ModuleParameterReadFacet } from '../Cinema2ModuleContracts';
import { deathRayEyeFiring, deathRayFormation, deathRayLaserTarget, type DeathRayFormation, type DeathRayLaser, type DeathRayProgram } from './Cinema2DeathRayPatterns';
type Head = {
    root: T.Group;
    jaw: T.Group;
    eyes: T.Object3D[];
    beams: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[];
    cores: T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial>[];
    impacts: T.Mesh[];
    direction: T.Vector3[];
};
const beamVertex = `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const beamFragment = `varying vec2 vUv; uniform vec3 color; uniform vec3 highlight; uniform float power;
void main(){float x=abs(vUv.x-.5)*2.;float aa=max(fwidth(x),.001);
float core=1.-smoothstep(max(0.,.18-aa*.5),.18+aa*.5,x);
float sheath=1.-smoothstep(.16,.6,x);float halo=exp(-x*x*7.)*.25;
float ends=smoothstep(0.,.006,vUv.y)*(1.-smoothstep(.985,1.,vUv.y));
vec3 light=mix(color,highlight,.6)*core*3.2+color*(sheath*2.+halo);
gl_FragColor=vec4(light*power,clamp((core+sheath*.85+halo)*ends,0.,1.));}`;
/** Owns only this preset's pooled meshes. Cinema owns the renderer, camera, cache, IBL and output graph. */
export class Cinema2DeathRayScene {
    readonly group: T.Group;
    private readonly formation: T.Group;
    readonly heads: Head[] = [];
    readonly layers: T.Group[] = [];
    private readonly geometry: T.BufferGeometry[] = [];
    private readonly materials: T.Material[] = [];
    private readonly metals: T.MeshStandardMaterial[] = [];
    private readonly lamps: T.MeshStandardMaterial[] = [];
    private readonly original: T.Object3D[] = [];
    private readonly lights: T.PointLight[] = [];
    private readonly speed = [0, 0, 0, 0, 0];
    private readonly angles = [0, 0, 0, 0, 0];
    private readonly v: T.Vector3;
    private readonly origin: T.Vector3;
    private readonly end: T.Vector3;
    private readonly dir: T.Vector3;
    private readonly right: T.Vector3;
    private readonly normal: T.Vector3;
    private readonly eyeCamera: T.Vector3;
    private readonly basis: T.Matrix4;
    private readonly lightPhase = { value: 0 };
    private initialized = false;
    private materialKey = '';
    private poseKey = '';
    private readonly armor: T.MeshStandardMaterial[] = [];
    private readonly chrome: T.MeshStandardMaterial[] = [];
    constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D) {
        const { THREE } = library;
        this.group = new THREE.Group();
        this.group.name = 'death-ray-machine';
        this.formation = new THREE.Group();
        this.formation.name = 'death-ray-formation';
        this.group.add(this.formation);
        this.v = new THREE.Vector3();
        this.origin = new THREE.Vector3();
        this.end = new THREE.Vector3();
        this.dir = new THREE.Vector3();
        this.right = new THREE.Vector3();
        this.normal = new THREE.Vector3();
        this.eyeCamera = new THREE.Vector3();
        this.basis = new THREE.Matrix4();
        const template = root.clone(true);
        root.traverse(o => { const mesh = o as T.Mesh; if (!mesh.isMesh)
            return; for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            const s = m as T.MeshStandardMaterial;
            if (!this.metals.includes(s)) {
                this.metals.push(s);
                (s.name === 'chrome' ? this.chrome : this.armor).push(s);
            }
        } });
        this.original = [...root.children];
        this.original.forEach(o => { o.visible = false; });
        root.add(this.group);
        const plane = this.own(new THREE.PlaneGeometry(1, 1)), sphere = this.own(new THREE.SphereGeometry(1, 12, 8));
        const shaft = this.own(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true));
        for (let i = 0; i < 6; i++) {
            const head = new THREE.Group();
            head.name = `death-ray-head-${i}`;
            const model = template.clone(true), normalized = new THREE.Group();
            // File front is +Z. Height 2.34716 → 3.2 world units; center the complete jaw/skull silhouette.
            model.position.set(0, .1717725, -.1105915);
            normalized.scale.setScalar(3.2 / 2.347161);
            normalized.add(model);
            head.add(normalized);
            const jaw = new THREE.Group();
            jaw.name = 'death-ray-jaw-hinge';
            jaw.position.set(0, -.4, .10);
            model.add(jaw);
            model.updateMatrixWorld(true);
            const moving: T.Object3D[] = [];
            model.traverse(o => { if (o.name === 'Jaw' || o.name === 'LowTeeth')
                moving.push(o); });
            moving.forEach(o => jaw.attach(o));
            const eyes: T.Object3D[] = [], beams: Head['beams'] = [], cores: Head['cores'] = [], impacts: T.Mesh[] = [];
            for (let eye = 0; eye < 2; eye++) {
                const socket = this.mat(new THREE.MeshBasicMaterial({ color: 0xff1838, toneMapped: false }));
                const impact = this.mat(new THREE.MeshBasicMaterial({ color: 0xff1838, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
                const socketMesh = new THREE.Mesh(sphere, socket);
                socketMesh.name = `death-ray-eye-${eye}`;
                socketMesh.position.set(eye === 0 ? -.32 : .32, -.18, .925);
                socketMesh.scale.setScalar(.055);
                model.add(socketMesh);
                eyes.push(socketMesh);
                const material = this.mat(new THREE.ShaderMaterial({ vertexShader: beamVertex, fragmentShader: beamFragment, uniforms: { color: { value: new THREE.Color('#ff1838') }, highlight: { value: new THREE.Color('#fff2ef') }, power: { value: 1 } }, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
                const beam = new THREE.Mesh(plane, material);
                beam.name = `death-ray-beam-${i}-${eye}`;
                beam.frustumCulled = false;
                beam.visible = false;
                this.group.add(beam);
                beams.push(beam);
                const core = new THREE.Mesh(shaft, this.mat(new THREE.MeshBasicMaterial({
                    color: '#fff2ef', transparent: true, blending: THREE.AdditiveBlending,
                    depthWrite: false, toneMapped: false, fog: false,
                })));
                core.name = `death-ray-core-${i}-${eye}`;
                core.frustumCulled = false;
                core.visible = false;
                this.group.add(core);
                cores.push(core);
                const hit = new THREE.Mesh(sphere, impact);
                hit.scale.setScalar(.055);
                hit.visible = false;
                this.group.add(hit);
                impacts.push(hit);
            }
            this.formation.add(head);
            this.heads.push({ root: head, jaw, eyes, beams, cores, impacts, direction: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)] });
        }
        template.clear();
        this.buildMachine();
        for (let i = 0; i < 2; i++) {
            const light = new THREE.PointLight(0xff1838, 3, 3, 2);
            this.group.add(light);
            this.lights.push(light);
        }
    }
    private own<G extends T.BufferGeometry>(g: G): G { this.geometry.push(g); return g; }
    private mat<M extends T.Material>(m: M): M { this.materials.push(m); return m; }
    private buildMachine(): void {
        const { THREE } = this.library;
        const steel = this.mat(new THREE.MeshStandardMaterial({ color: '#40566b', metalness: .94, roughness: .31 })), dark = this.mat(new THREE.MeshStandardMaterial({ color: '#22272d', metalness: .9, roughness: .4 }));
        this.metals.push(steel, dark);
        for (const m of [steel, dark]) {
            m.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= 0.22;\n#include <opaque_fragment>'); };
            m.customProgramCacheKey = () => 'death-ray-machine-metal-v1';
        }
        const trim = this.mat(new THREE.MeshStandardMaterial({ color: '#ff1838', emissive: '#ff1838', emissiveIntensity: 2, metalness: .5, roughness: .25 }));
        this.lamps.push(trim);
        const cool = this.mat(new THREE.MeshStandardMaterial({ color: '#aab6c2', emissive: '#40566b', emissiveIntensity: .65, metalness: .9, roughness: .24 }));
        this.lamps.push(cool);
        for (const m of [trim, cool]) {
            m.onBeforeCompile = shader => {
                shader.uniforms.deathRayBeat = this.lightPhase;
                shader.vertexShader = 'uniform float deathRayBeat; varying float deathRaySequence;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n deathRaySequence=.25+.75*smoothstep(-.4,.8,sin(atan(instanceMatrix[3].y,instanceMatrix[3].x)*3.-deathRayBeat*.7));');
                shader.fragmentShader = 'varying float deathRaySequence;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= deathRaySequence;');
            };
            m.customProgramCacheKey = () => 'death-ray-sequenced-light-v1';
        }
        const box = this.own(new THREE.BoxGeometry(1, 1, 1)), wedge = () => {
            const shape = new THREE.Shape(), inner = 1, outer = 1.14, angle = Math.PI * 2 / 28 * .78;
            shape.absarc(0, 0, outer, -angle / 2, angle / 2, false);
            shape.lineTo(inner * Math.cos(angle / 2), inner * Math.sin(angle / 2));
            shape.absarc(0, 0, inner, angle / 2, -angle / 2, true);
            shape.closePath();
            return this.own(new THREE.ExtrudeGeometry(shape, { depth: .08, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1, steps: 1, curveSegments: 4 }));
        };
        const segment = wedge(), dummy = new THREE.Object3D(), bolt = this.own(new THREE.CylinderGeometry(.045, .045, .07, 6));
        bolt.rotateX(Math.PI / 2);
        const instances = (parent: T.Group, g: T.BufferGeometry, m: T.Material, count: number, place: (i: number, o: T.Object3D) => void) => { const mesh = new THREE.InstancedMesh(g, m, count); mesh.name = 'death-ray-mechanical-segments'; for (let i = 0; i < count; i++) {
            dummy.position.set(0, 0, 0);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            place(i, dummy);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        } mesh.instanceMatrix.needsUpdate = true; parent.add(mesh); return mesh; };
        for (let layer = 0; layer < 5; layer++) {
            const group = new THREE.Group();
            group.name = ['enclosure', 'outer-rotor', 'inner-counter-rotor', 'optical-vane-bank', 'depth-bulkheads'][layer]!;
            this.group.add(group);
            this.layers.push(group);
            if (layer === 0) {
                instances(group, box, dark, 40, (i, o) => { const a = i / 40 * Math.PI * 2; o.position.set(Math.cos(a) * 10.8, Math.sin(a) * 10.8, -11); o.rotation.z = a; o.scale.set(.5, .75, 40); });
                instances(group, box, cool, 40, (i, o) => { const a = i / 40 * Math.PI * 2; o.position.set(Math.cos(a) * 10.4, Math.sin(a) * 10.4, -12); o.rotation.z = a; o.scale.set(.055, .13, 35); });
            }
            else if (layer === 4) {
                instances(group, segment, steel, 28 * 9, (i, o) => { const n = Math.floor(i / 28), a = i % 28 / 28 * Math.PI * 2 + n * .12; o.position.z = -8 - n * 4; o.rotation.z = a; o.scale.set(6.6, 6.6, 6.6); });
                instances(group, box, cool, 24 * 8, (i, o) => { const n = Math.floor(i / 24), a = i % 24 / 24 * Math.PI * 2; o.position.set(Math.cos(a) * 6.4, Math.sin(a) * 6.4, -9 - n * 4); o.rotation.z = a; o.scale.set(.05, .34, .11); });
            }
            else {
                const radius = [0, 6.1, 4.9, 3.9][layer]!;
                group.position.z = [0, -.8, -2.6, -4][layer]!;
                instances(group, segment, layer === 2 ? dark : steel, 28, (i, o) => { o.rotation.z = i / 28 * Math.PI * 2; o.scale.set(radius, radius, radius * (layer === 1 ? 1.8 : 1)); });
                instances(group, box, steel, 28, (i, o) => { const a = i / 28 * Math.PI * 2; o.position.set(Math.cos(a) * (radius + .65), Math.sin(a) * (radius + .65), .05); o.rotation.z = a; o.scale.set(.85, .21, .22); });
                instances(group, bolt, dark, 56, (i, o) => { const a = Math.floor(i / 2) / 28 * Math.PI * 2 + (i % 2 === 0 ? -.035 : .035); o.position.set(Math.cos(a) * (radius + .32), Math.sin(a) * (radius + .32), radius * .08 + .08); });
                instances(group, box, layer === 3 ? trim : cool, 28, (i, o) => { const a = i / 28 * Math.PI * 2; o.position.set(Math.cos(a) * (radius + .22), Math.sin(a) * (radius + .22), .64); o.rotation.z = a; o.scale.set(.07, .42, .055); });
            }
        }
    }
    update(p: Cinema2ModuleParameterReadFacet, program: DeathRayProgram, beat: number, dt: number, reset: boolean, camera?: readonly [
        number,
        number,
        number
    ], musical?: MusicalPerformance | null): void {
        const { THREE } = this.library;
        const n = (name: string, f: number, min = 0, max = 10) => { const v = p.get(name); return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : f; };
        const color = (name: string, f: string) => { const c = p.get(name); return Array.isArray(c) && c.length >= 3 ? new THREE.Color().setRGB(Number(c[0]), Number(c[1]), Number(c[2]), THREE.SRGBColorSpace) : new THREE.Color(f); };
        this.lightPhase.value = beat;
        const motion = n('movement', 1, 0, 2), orbit = n('orbitalRadius', 3, 1.5, 5), size = n('skullScale', 1, .5, 1.5), tracking = n('headTracking', 1, 0, 1.5);
        const formation = (p.get('formation') === 'pattern' ? program.formation : p.get('formation') ?? program.formation) as DeathRayFormation;
        const mode = (p.get('laserMode') === 'pattern' ? program.laser : p.get('laserMode') ?? program.laser) as DeathRayLaser;
        const poseKey = JSON.stringify(['pattern', 'formation', 'skullCount', 'skullScale', 'orbitalRadius', 'headTracking', 'jaw', 'laserMode'].map(k => p.get(k)));
        const immediate = reset || !this.initialized || (dt === 0 && poseKey !== this.poseKey);
        this.poseKey = poseKey;
        const ease = immediate ? 1 : 1 - Math.exp(-dt * 3.5), rotEase = immediate ? 1 : 1 - Math.exp(-dt * 5);
        // Parameter edits update materials without rebuilding any geometry. All pool members share these clones.
        const key = JSON.stringify(['metalColor', 'chromeColor', 'supportColor', 'laserColor', 'highlightColor', 'roughness', 'reflection', 'metalFinish'].map(k => p.get(k)));
        if (key !== this.materialKey) {
            const metal = color('metalColor', '#22272d'), chrome = color('chromeColor', '#aab6c2'), support = color('supportColor', '#40566b'), laser = color('laserColor', '#ff1838');
            this.armor.forEach(m => m.color.copy(metal).lerp(chrome, .35));
            this.chrome.forEach(m => m.color.copy(chrome));
            this.metals.forEach(m => { m.roughness = Math.min(.9, n('roughness', .25, .08, .7) * (m.name === 'chrome' ? .65 : m.name === 'optics' ? 1.3 : m.name === 'jaw' ? 1.15 : 1) * (p.get('metalFinish') === 'brushed' ? 1.7 : 1)); m.envMapIntensity = n('reflection', 1.5, 0, 3); });
            this.metals.slice(-2).forEach(m => { m.color.copy(support).multiplyScalar(.35); m.envMapIntensity = .12; m.roughness = .43; });
            this.lamps[0]!.color.copy(laser);
            this.lamps[0]!.emissive.copy(laser);
            this.lamps[1]!.emissive.copy(support);
            this.heads.forEach(h => h.beams.forEach(b => { (b.material.uniforms.color!.value as T.Color).copy(laser); (b.material.uniforms.highlight!.value as T.Color).copy(color('highlightColor', '#fff2ef')); }));
            this.heads.forEach(h => h.impacts.forEach(hit => (hit.material as T.MeshBasicMaterial).color.copy(laser)));
            this.lights.forEach(l => l.color.copy(laser));
            this.materialKey = key;
        }
        const optical = n('opticalActivity', 1, 0, 2) * program.optical, charge = n('laserIntensity', 1, 0, 3), pulse = n('pulse', 0, 0, 2), width = n('beamWidth', 1, .25, 3);
        const energy = optical * charge * (1 + pulse * .75);
        this.eyeCamera.set(...(camera ?? [0, 0, 12]));
        this.formation.rotation.set(program.tilt * .15 * motion, .08 * Math.sin(beat * .09) * motion, program.tilt * .3 * motion);
        this.formation.updateMatrixWorld(true);
        for (let i = 0; i < this.heads.length; i++) {
            const h = this.heads[i]!, target = deathRayFormation(formation, i, beat * n('skullSpeed', 1, 0, 2), orbit, Math.round(n('skullCount', 6, 1, 6)), program.compression * n('formationVariation', 1, 0, 1.5));
            this.v.set(...target.position);
            h.root.position.lerp(this.v, ease);
            h.root.scale.lerp(this.v.setScalar(target.scale * size), ease);
            const yaw = target.rotation[1] + Math.sin(beat * .26 + i) * .15 * tracking * motion, pitch = target.rotation[0] + Math.sin(beat * .18 + i) * .06 * tracking * motion;
            h.root.rotation.x += (pitch - h.root.rotation.x) * rotEase;
            h.root.rotation.y += (yaw - h.root.rotation.y) * rotEase;
            h.root.rotation.z += (target.rotation[2] + program.tilt * Math.sin(i + beat * .1) * motion - h.root.rotation.z) * rotEase;
            h.jaw.rotation.x = -(.025 + .09 * Math.max(0, Math.sin(beat * Math.PI * .5 + i))) * n('jaw', .65, 0, 1.5) * (1 + pulse * .3);
            h.root.updateMatrixWorld(true);
            for (let eye = 0; eye < 2; eye++) {
                const socket = h.eyes[eye]!, beam = h.beams[eye]!, hit = h.impacts[eye]!;
                socket.getWorldPosition(this.origin);
                const target = deathRayLaserTarget(mode, eye, i, beat * n('scanSpeed', 1, 0, 3), n('sweepAngle', 5, 0, 12));
                // Convergence's world-space aim is shared across every head; other modes use head-local targets.
                if (formation === 'convergence' && mode === 'focus')
                    this.end.set(0, 0, 7);
                else {
                    this.end.set(...target);
                    h.root.localToWorld(this.end);
                }
                this.dir.copy(this.end).sub(this.origin).normalize();
                h.direction[eye]!.lerp(this.dir, rotEase).normalize();
                this.dir.copy(h.direction[eye]!);
                // Analytic intersection with the authored enclosure cylinder and front optical bulkhead (bounded O(1)).
                const a = this.dir.x * this.dir.x + this.dir.y * this.dir.y, b = 2 * (this.origin.x * this.dir.x + this.origin.y * this.dir.y), c = this.origin.x * this.origin.x + this.origin.y * this.origin.y - 10.4 ** 2;
                const wall = a > 1e-5 ? (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a) : 100;
                const cap = 100;
                const length = Math.max(.1, Math.min(wall, cap, n('beamLength', 22, 3, 40)));
                this.end.copy(this.origin).addScaledVector(this.dir, length);
                this.right.copy(this.eyeCamera).sub(this.origin).cross(this.dir).normalize();
                if (this.right.lengthSq() < .01)
                    this.right.set(Math.abs(this.dir.y) > .9 ? 1 : 0, Math.abs(this.dir.y) > .9 ? 0 : 1, 0).cross(this.dir).normalize();
                this.normal.copy(this.right).cross(this.dir).normalize();
                this.basis.makeBasis(this.right, this.dir, this.normal);
                beam.quaternion.setFromRotationMatrix(this.basis);
                beam.position.copy(this.origin).addScaledVector(this.dir, length * .5);
                beam.scale.set(.34 * width, length, 1);
                const score = musical ? (musical.rest ? 0 : .6 + .8 * (musical.targetLevels[`eye:${i * 2 + eye}`] ?? 0)) : 1;
                const firing = deathRayEyeFiring(program.pattern, i, eye, beat, mode);
                const level = energy * score * firing * n('intensity', 1, 0, 2);
                beam.material.uniforms.power!.value = level;
                beam.visible = h.root.position.z > -35 && level > .005;
                const core = h.cores[eye]!;
                core.position.copy(beam.position);
                core.quaternion.copy(beam.quaternion);
                core.scale.set(.024 * width, length, .024 * width);
                core.material.color.copy(beam.material.uniforms.color!.value as T.Color)
                    .lerp(beam.material.uniforms.highlight!.value as T.Color, .72).multiplyScalar(level * 1.8);
                core.visible = beam.visible;
                hit.position.copy(this.end);
                hit.scale.setScalar(.035 + .045 * level);
                hit.visible = beam.visible && length >= Math.min(wall, cap) - .01;
                (hit.material as T.MeshBasicMaterial).opacity = Math.min(.9, level);
                (socket as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>).material.color.copy(beam.material.uniforms.color!.value as T.Color).multiplyScalar(n('intensity',1,0,2) * (.12 + Math.min(2, level) * .85));
                socket.scale.setScalar((.044 + .013 * n('opticalGlow', 1, 0, 3)) * (1 + Math.min(1, level) * .25));
                if (i === 0) {
                    this.lights[eye]!.position.copy(this.origin);
                    this.lights[eye]!.intensity = level * 2 * n('opticalGlow', 1, 0, 3);
                }
            }
        }
        const env = n('environmentMotion', 1, 0, 2), counter = p.get('counterRotation') !== false, scale = n('environmentScale', 1, .8, 1.4), depth = n('chamberDepth', 1, .5, 1.5);
        this.layers.forEach((layer, i) => {
            const direction = i % 2 === 0 || !counter ? 1 : -1, rate = program.speed * (1 - program.lock) * (1 + (musical?.targetLevels[`layer:${i}`] ?? 0) * .25) * direction * (1 + i * .21) * env * n('environmentSpeed', 1, 0, 2) * motion;
            this.speed[i]! += (rate - this.speed[i]!) * (reset ? 1 : 1 - Math.exp(-dt * 1.8));
            this.angles[i] = reset ? beat * .015 * direction : this.angles[i]! + this.speed[i]! * dt * .22;
            layer.position.x = i === 4 ? Math.sin(beat * .04) * .25 * env : 0;
            layer.position.y = i === 0 ? Math.sin(beat * .03) * .15 * env : 0;
            layer.rotation.set(i === 1 ? .17 * Math.sin(beat * .07) * motion : i === 2 ? -.23 : 0, i === 2 ? .2 * Math.cos(beat * .08) * motion : 0, this.angles[i]!);
            const breathing = 1 - program.compression * .24 + n('displacement', 0, 0, .5) * .08;
            layer.scale.set(scale * breathing, scale * breathing, i === 0 || i === 4 ? depth : 1);
            // Density is draw count only; never allocates on a control or music update.
            layer.children.forEach(o => { const m = o as T.InstancedMesh; if (m.isInstancedMesh)
                m.count = Math.round(m.instanceMatrix.count * n('mechanicalDensity', 1, .35, 1)); });
        });
        this.metals.forEach(m => { m.envMapRotation.y = beat * .025 * env; m.envMapRotation.z = .1 * Math.sin(beat * .05); });
        this.lamps[0]!.emissiveIntensity = (.7 + optical + pulse) * n('intensity', 1, 0, 2);
        this.lamps[1]!.emissiveIntensity = (.4 + n('lightAccent', 0, 0, 2)) * n('intensity', 1, 0, 2);
        this.initialized = true;
    }
    prepare(scene: T.Scene): void {
        for (const material of this.metals)
            material.envMap = scene.environment;
    }
    inspect() { return { heads: this.heads.map(h => ({ position: h.root.position.toArray(), rotation: h.root.rotation.toArray().slice(0, 3), eyes: h.eyes.map(e => e.getWorldPosition(this.v).toArray()), beamLevels: h.beams.map(b => b.material.uniforms.power!.value as number), beamVisible: h.beams.map(b => b.visible), beamWidths: h.beams.map(b => b.scale.x), beamOrigins: h.beams.map(b => b.position.clone().addScaledVector(this.dir.set(0, 1, 0).applyQuaternion(b.quaternion), -b.scale.y * .5).toArray()) })), layers: this.layers.map((g, i) => ({ name: g.name, rotation: g.rotation.toArray().slice(0, 3), speed: this.speed[i] })), ownedGeometries: this.geometry.length, ownedMaterials: this.materials.length }; }
    dispose(): void { this.group.removeFromParent(); this.geometry.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.original.forEach(o => { o.visible = true; }); this.heads.length = 0; this.layers.length = 0; }
}
