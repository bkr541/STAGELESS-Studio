import type * as T from 'three';
import { cinema2StableId, type Cinema2ModuleTypeId } from '../contracts/Cinema2NativePresetManifest';
import { createCinema2ThreeSceneModuleDefinition } from './Cinema2ThreeSceneModule';
import { Cinema2ThreeAssetRegistry } from './three/Cinema2ThreeAssetRegistry';
import type { Cinema2ThreeLibrary } from './three/Cinema2ThreeLibrary';
import type { Cinema2ModuleUpdateContext } from './Cinema2ModuleContracts';
import { Cinema2BeatClock } from './Cinema2BeatClock';
import { headcaseFragmentPose } from './headcase/HeadcaseMotion';
export const CINEMA2_HEADCASE_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('headcase-native');
/** Review-only asset: a faithful multi-million-face import, kept separate from the shipped production asset allowlist. */
export const headcaseAssetRegistry = new Cinema2ThreeAssetRegistry();
headcaseAssetRegistry.register({ id: 'headcase-skull-review', url: '/cinema2/models/headcase-skull.glb', compression: 'meshopt', license: 'User-supplied for local rendering review; archive contains no license metadata.', attribution: 'human skull.zip supplied by the owner. Original fragment geometry retained; robotic surface adaptation by STAGELESS.' });
type Fragment = {
    node: T.Object3D;
    home: T.Vector3;
    rotation: T.Quaternion;
    parent: T.Object3D;
};
export class Cinema2HeadcaseController {
    private rig: T.Group | null = null;
    private normalized: T.Group | null = null;
    private fragments: Fragment[] = [];
    private owned: T.MeshPhysicalMaterial[] = [];
    private originalMaterials = new Map<T.Mesh, T.Material | T.Material[]>();
    private clock = new Cinema2BeatClock();
    private time = 0;
    private params: Cinema2ModuleUpdateContext['parameters'] | null = null;
    private previousTime: number | null = null;
    private identity = '';
    private timestamp: number | null = null;
    private center: T.Vector3;
    constructor(private library: Cinema2ThreeLibrary) { this.center = new library.THREE.Vector3(); }
    attach(root: T.Object3D): void {
        const { THREE } = this.library;
        root.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(root), size = bounds.getSize(new THREE.Vector3());
        bounds.getCenter(this.center);
        const source = [...root.children];
        this.rig = new THREE.Group();
        this.rig.name = 'headcase-skull-motion';
        this.normalized = new THREE.Group();
        const scale = 3.8 / size.y;
        this.normalized.scale.setScalar(scale);
        this.normalized.position.copy(this.center).multiplyScalar(-scale);
        this.rig.add(this.normalized);
        root.add(this.rig);
        const looks = [{ color: 0x566a7d, metalness: .96, roughness: .27 }, { color: 0xb9c7d1, metalness: 1, roughness: .19 }, { color: 0x171e27, metalness: .9, roughness: .38 }];
        this.owned = looks.map((look, index) => {
            const material = new THREE.MeshPhysicalMaterial({ ...look, clearcoat: .32, clearcoatRoughness: .18 });
            material.name = ['headcase-brushed-titanium', 'headcase-liquid-chrome', 'headcase-recessed-gunmetal'][index]!;
            // Object-space etched panel seams and fine brushed variation replace an organic bone surface.
            material.onBeforeCompile = shader => {
                shader.vertexShader = 'varying vec3 headcaseSurface;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n headcaseSurface=position;');
                shader.fragmentShader = 'varying vec3 headcaseSurface;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+.025*sin(headcaseSurface.y*700.),.08,.85);').replace('#include <color_fragment>', '#include <color_fragment>\n vec2 cell=abs(fract(headcaseSurface.xz*12.+headcaseSurface.y*.7)-.5);float panel=min(cell.x,cell.y);float seam=1.-smoothstep(.006,.006+fwidth(panel)*1.1,panel);diffuseColor.rgb*=1.-seam*.7;');
            };
            material.customProgramCacheKey = () => `headcase-robotic-metal-${index}`;
            return material;
        });
        source.forEach(node => {
            this.fragments.push({ node, home: node.position.clone(), rotation: node.quaternion.clone(), parent: root });
            this.normalized!.add(node);
            node.traverse(o => { const mesh = o as T.Mesh; if (!mesh.isMesh)
                return; this.originalMaterials.set(mesh, mesh.material); const original = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material; mesh.material = this.owned[original?.name === 'chrome' ? 1 : original?.name === 'gunmetal' ? 2 : 0]!; });
        });
    }
    update({ frame, parameters }: Cinema2ModuleUpdateContext): void {
        this.params = parameters;
        const time = frame.audio?.upstream.timeSec ?? frame.transport?.timeSec ?? frame.elapsedTimeSec;
        const identity = JSON.stringify([frame.contextGeneration, frame.transport?.trackId, frame.audio?.discontinuity.generation]);
        if (identity !== this.identity || (this.previousTime != null && Math.abs(time - this.previousTime) > Math.max(1, frame.deltaTimeSec * 4))) {
            this.clock.reset();
        }
        const delta = frame.transport?.sourcePresent ? frame.deltaTimeSec : this.timestamp == null ? 0 : Math.min(.1, Math.max(0, (frame.timestampMs - this.timestamp) / 1000));
        this.timestamp = frame.timestampMs;
        const active=!frame.transport?.paused&&(!frame.transport?.sourcePresent||frame.transport.animationActive!==false);
        this.time = this.clock.update({ ...frame, elapsedTimeSec: time, deltaTimeSec: active?delta:0,...(frame.transport?{transport:{...frame.transport,animationActive:active}}:{}) }, parameters.get('bpmSync') !== false).beats / 2;
        this.previousTime = time;
        this.identity = identity;
    }
    beforeDraw(): void {
        if (!this.rig)
            return;
        const speed = this.number('speed', .7, 0, 2), time = this.time * speed, motion = this.number('fragmentMotion', 1, 0, 2), spread = this.number('spread', 1, .6, 2);
        this.rig.rotation.set(.05 * Math.sin(time * .22), .28 * Math.sin(time * .18), .025 * Math.sin(time * .13));
        this.rig.position.y = .07 * Math.sin(time * .35);
        this.fragments.forEach((f, index) => {
            const pose = headcaseFragmentPose(index, time, spread, motion);
            f.node.position.copy(f.home).sub(this.center).multiplyScalar(pose.spread).add(this.center);
            f.node.rotation.set(...pose.rotation);
            f.node.quaternion.premultiply(f.rotation);
        });
        const palette = ['titanium', 'chrome', 'gunmetal'];
        this.owned.forEach((m, index) => {
            const c = this.params?.get(palette[index]!);
            if (Array.isArray(c))
                m.color.setRGB(Number(c[0]), Number(c[1]), Number(c[2]), this.library.THREE.SRGBColorSpace);
            m.roughness = this.number('roughness', .28, .1, .7) * (index === 1 ? .65 : index === 2 ? 1.3 : 1);
            m.envMapIntensity = this.number('reflection', 1.25, 0, 3);
            m.envMapRotation.y = time * .035;
        });
    }
    prepareRender(_renderer: T.WebGLRenderer, scene: T.Scene): void { for (const material of this.owned)
        material.envMap = scene.environment; }
    private number(name: string, fallback: number, min: number, max: number): number { const n = this.params?.get(name); return typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; }
    inspect() { return { time: this.time, fragments: this.fragments.length, materials: this.owned.map(m => ({ name: m.name, metalness: m.metalness, roughness: m.roughness })), skullRotation: this.rig?.rotation.toArray(), fragmentPositions: this.fragments.map(f => f.node.position.toArray()) }; }
    dispose(): void {
        for (const f of this.fragments) {
            f.parent.add(f.node);
            f.node.position.copy(f.home);
            f.node.quaternion.copy(f.rotation);
        }
        for (const [mesh, material] of this.originalMaterials)
            mesh.material = material;
        this.rig?.removeFromParent();
        this.owned.forEach(m => m.dispose());
        this.fragments = [];
        this.originalMaterials.clear();
        this.owned = [];
        this.rig = null;
        this.normalized = null;
        this.clock.reset();
    }
}
export const cinema2HeadcaseModuleDefinition = createCinema2ThreeSceneModuleDefinition({ typeId: CINEMA2_HEADCASE_MODULE_TYPE_ID, registry: headcaseAssetRegistry, resourceKey: 'headcase-review:bridge', createModelController: library => new Cinema2HeadcaseController(library) });
