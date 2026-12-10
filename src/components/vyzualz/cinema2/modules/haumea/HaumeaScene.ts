import type * as T from 'three';
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary';
import { Cinema2ThreeAnimationController } from '../three/Cinema2ThreeAnimation';
import type { HaumeaProgram } from './HaumeaDomain';
import type { HaumeaPerformance } from './HaumeaPerformance';
/** Authored scene content only. The shared bridge owns rendering, camera, lighting and source materials. */
export class HaumeaScene {
    private root: T.Object3D | null = null;
    private animation: Cinema2ThreeAnimationController | null = null;
    private readonly stars: T.Points<T.BufferGeometry, T.PointsMaterial>;
    private ring: T.Points<T.BufferGeometry, T.PointsMaterial> | null = null;
    private ringMaterial: T.PointsMaterial | null = null;
    private ringOriginal: T.PointsMaterial | null = null;
    private ringGeometry: T.BufferGeometry | null = null;
    private ringVisible = true;
    private readonly surfaces: {
        material: T.MeshStandardMaterial;
        color: T.Color;
        emissive: T.Color;
        emission: number;
        moon: number;
    }[] = [];
    private readonly uniforms: Record<string, T.IUniform> = { haumeaPhase: { value: 0 }, haumeaSweep: { value: 0 }, haumeaFocus: { value: 0 }, haumeaRing: { value: 0 } };
    private phase = 0;
    private clipTime = 0;
    private starPhase = 0;
    private lastPhase: number | null = null;
    private epoch = -1;
    private disposed = false;
    private modelCount = 0;
    private sourcePoints = 0;
    private readonly sourcePositions: Float32Array;
    private program: HaumeaProgram | null = null;
    private poseGain = .6;
    private heldResponse: Record<string, number> = {};
    private originalPose: {
        position: T.Vector3;
        quaternion: T.Quaternion;
        visible: boolean;
    } | null = null;
    constructor(private readonly lib: Cinema2ThreeLibrary) {
        const THREE = lib.THREE, geometry = new THREE.BufferGeometry(), positions = new Float32Array(512 * 3);
        const random = (i: number) => { const n = Math.sin(i * 127.1 + 71.7) * 43758.5453; return n - Math.floor(n); };
        for (let i = 0; i < 512; i++) {
            const az = random(i * 3) * Math.PI * 2, y = random(i * 3 + 1) * 1.7 - .85, r = 10 + random(i * 3 + 2) * 14;
            positions.set([Math.cos(az) * Math.sqrt(1 - y * y) * r, y * r, Math.sin(az) * Math.sqrt(1 - y * y) * r], i * 3);
        }
        this.sourcePositions = positions;
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setDrawRange(0, 0);
        this.stars = new THREE.Points(geometry, new THREE.PointsMaterial({ size: .06, sizeAttenuation: true, transparent: true, opacity: .75, depthTest: true, depthWrite: false }));
        this.stars.name = 'HaumeaStars';
        this.stars.frustumCulled = false;
    }
    attach(root: T.Object3D, clips: readonly T.AnimationClip[] = []) {
        if (this.root)
            this.detach(this.root);
        this.root = root;
        this.originalPose = { position: root.position.clone(), quaternion: root.quaternion.clone(), visible: root.visible };
        root.add(this.stars);
        root.traverse(object => {
            const mesh = object as T.Mesh;
            if (mesh.isMesh) {
                this.modelCount++;
                for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
                    const m = material as T.MeshStandardMaterial;
                    if (m.isMeshStandardMaterial)
                        this.surfaces.push({ material: m, color: m.color.clone(), emissive: m.emissive.clone(), emission: m.emissiveIntensity, moon: m.name === 'Hiiaka' ? 1 : m.name === 'Namaka' ? 2 : 0 });
                }
            }
            const points = object as T.Points<T.BufferGeometry, T.PointsMaterial>;
            if (points.isPoints && points !== this.stars) {
                this.ring = points;
                this.ringGeometry = points.geometry;
                points.geometry = points.geometry.clone();
                this.ringVisible = points.visible;
                this.sourcePoints = points.geometry.getAttribute('position').count;
                this.ringOriginal = points.material;
                this.ringMaterial = points.material.clone();
                points.material = this.ringMaterial;
                const material = this.ringMaterial;
                material.transparent = true;
                material.depthWrite = false;
                material.sizeAttenuation = true;
                material.onBeforeCompile = shader => { Object.assign(shader.uniforms, this.uniforms); shader.vertexShader = 'varying float vHaumeaAngle;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHaumeaAngle=atan(position.z,position.x);'); shader.fragmentShader = 'varying float vHaumeaAngle;uniform float haumeaPhase,haumeaSweep,haumeaFocus,haumeaRing;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat sector=pow(.5+.5*cos(vHaumeaAngle-haumeaPhase),mix(2.0,24.0,haumeaFocus));float glint=.88+.12*sin(vHaumeaAngle*137.0+haumeaPhase*.7);\nfloat pointRadius=length(gl_PointCoord-vec2(.5))*2.0;\ndiffuseColor.a*=1.0-smoothstep(.18,1.0,pointRadius);\ndiffuseColor.rgb*=haumeaRing*glint*(7.5+haumeaSweep*sector*4.0);'); };
                material.customProgramCacheKey = () => 'haumea-ring-ice-glints-v2';
                material.needsUpdate = true;
            }
        });
        this.animation = new Cinema2ThreeAnimationController(this.lib.THREE, root, clips);
        if (clips.length) {
            this.animation.play(clips[0]!.name);
            this.animation.sync(0);
        }
    }
    apply(p: HaumeaPerformance, quality: string) {
        if (!this.root || this.disposed)
            return;
        const n = (k: string, d: number, a = 0, b = 1) => p.n(k, d, a, b), movement = n('movement', .6) * p.safety, reset = this.epoch !== p.epoch;
        if (reset) {
            this.phase = this.clipTime = this.starPhase = 0;
            this.lastPhase = null;
            this.epoch = p.epoch;
            this.heldResponse = {};
            this.poseGain = movement || .6;
        }
        if (p.running && movement > 0) {
            this.poseGain = movement;
            this.heldResponse = { ...p.response };
        }
        if (n('reactivity', .75) === 0)
            this.heldResponse = {};
        const r = this.heldResponse;
        if (p.running && this.lastPhase !== null && movement > 0) {
            const delta = Math.max(0, Math.min(1, p.phase - this.lastPhase)) * movement;
            this.phase += delta;
            this.starPhase += delta * .003 * n('star-drift', .5);
            this.clipTime += delta * .5 * n('animation-speed', .25, 0, 2) * (1 + .15 * (r.bass ?? 0) + .1 * (r.energy ?? 0));
        }
        this.lastPhase = p.phase;
        const program = p.program;
        this.program = program;
        this.animation?.sync(this.clipTime + .72);
        const intensity = n('intensity', 1, 0, 2) * (1 - .9 * (p.response.silence ?? 0)), build = r.build ?? 0, drop = r.drop ?? 0, kick = r.kick ?? 0, snare = r.snare ?? 0;
        this.root.visible = intensity > 0;
        this.root.rotation.set(Math.sin(this.phase * .065) * program.tilt * this.poseGain, Math.sin(this.phase * .025) * .08 * this.poseGain, .35 + Math.sin(this.phase * .05) * program.roll * this.poseGain);
        this.root.position.y = Math.sin(this.phase * .035) * .035 * this.poseGain;
        for (const surface of this.surfaces) {
            const relay = surface.moon ? (surface.moon === 1 ? .5 + .5 * Math.sin(this.phase * Math.PI * .5) : .5 - .5 * Math.sin(this.phase * Math.PI * .5)) * program.relay : 0;
            surface.material.color.copy(surface.color).multiplyScalar(intensity);
            surface.material.emissive.copy(surface.emissive);
            surface.material.emissiveIntensity = surface.emission;
            if (surface.moon) {
                surface.material.emissive.copy(surface.color);
                surface.material.emissiveIntensity = n('moon-light', .12, 0, 1.5) * intensity * (.08 + .22 * relay + .1 * (surface.moon === 1 ? kick : snare));
            }
        }
        if (this.ring && this.ringMaterial) {
            const color = p.color('ring');
            this.ring.visible = n('ring-light', 1.15, 0, 2) > 0 && intensity > 0;
            this.ringMaterial.size = n('ring-size', .0035, .001, .02);
            this.ringMaterial.color.setRGB(color[0]!, color[1]!, color[2]!, this.lib.THREE.SRGBColorSpace);
            this.ring.geometry.setDrawRange(0, Math.min(this.sourcePoints, quality === 'low' ? 18000 : quality === 'medium' ? 36000 : this.sourcePoints));
            this.uniforms.haumeaPhase!.value = this.phase * .35;
            this.uniforms.haumeaSweep!.value = n('ring-sweep', .65) * program.sweep * (1 + .5 * build);
            this.uniforms.haumeaFocus!.value = Math.min(1, program.focus + build * .2);
            this.uniforms.haumeaRing!.value = n('ring-light', 1.15, 0, 2) * intensity * (1 + .25 * kick + .35 * snare + .6 * drop + .12 * (r.high ?? 0) + .2 * (r.impact ?? 0) + .12 * (r.downbeat ?? 0) + .08 * (r.phrase ?? 0) + .2 * program.solar);
        }
        const starColor = p.color('stars'), count = Math.min(quality === 'low' ? 96 : quality === 'medium' ? 256 : 512, Math.round(n('star-count', 0, 0, 512)));
        this.stars.geometry.setDrawRange(0, count);
        this.stars.visible = count > 0 && n('star-light', .55) > 0 && intensity > 0;
        this.stars.material.color.setRGB(starColor[0]!, starColor[1]!, starColor[2]!, this.lib.THREE.SRGBColorSpace);
        this.stars.material.opacity = n('star-light', .55) * intensity * (1 - .35 * (r.vocal ?? 0));
        this.stars.scale.setScalar(program.spread * (1 + .15 * drop));
        this.stars.rotation.y = this.starPhase;
    }
    inspect() { return { sourceMeshes: this.modelCount, ringPoints: this.ring?.geometry.drawRange.count ?? 0, sourceRingPoints: this.sourcePoints, sourceClips: this.animation?.clipNames, animationSeconds: this.clipTime, motionPhase: this.phase, starCount: this.stars.geometry.drawRange.count, program: this.program, ringBrightness: this.uniforms.haumeaRing!.value, sourceGeometry: 'direct-haumea-glb' }; }
    detach(root: T.Object3D) { if (this.root !== root)
        return; this.animation?.dispose(); this.animation = null; this.stars.removeFromParent(); if (this.ring && this.ringOriginal) {
        this.ring.material = this.ringOriginal;
        this.ring.geometry.dispose();
        this.ring.geometry = this.ringGeometry!;
        this.ring.visible = this.ringVisible;
    } this.ringMaterial?.dispose(); this.ringMaterial = null; this.ring = null; this.ringOriginal = null; this.ringGeometry = null; for (const s of this.surfaces) {
        s.material.color.copy(s.color);
        s.material.emissive.copy(s.emissive);
        s.material.emissiveIntensity = s.emission;
    } this.surfaces.length = 0; if (this.originalPose) {
        root.position.copy(this.originalPose.position);
        root.quaternion.copy(this.originalPose.quaternion);
        root.visible = this.originalPose.visible;
    } this.originalPose = null; this.modelCount = this.sourcePoints = 0; this.root = null; }
    dispose() { if (this.disposed)
        return; if (this.root)
        this.detach(this.root); this.disposed = true; this.stars.geometry.dispose(); this.stars.material.dispose(); }
    estimateGpuBytes() { return this.sourcePositions.byteLength + (this.ring ? Object.values(this.ring.geometry.attributes).reduce((sum, a) => sum + a.array.byteLength, 0) : 0); }
}
