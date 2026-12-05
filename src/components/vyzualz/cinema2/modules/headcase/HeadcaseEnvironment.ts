import type * as T from 'three';
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary';
import type { HeadcaseField } from './HeadcasePerformance';

export interface HeadcaseEnvironmentControls {
    containment: number;
    scale: number;
    magnetism: number;
    storm: number;
    intensity: number;
    reflection: number;
    roughness: number;
    metal: readonly number[];
    cyan: readonly number[];
    blue: readonly number[];
    white: readonly number[];
}

/** Shared titanium finish keeps the anatomy and orbital rings on the same surface model. */
export function createHeadcaseMetal(library: Cinema2ThreeLibrary) {
    return new library.THREE.MeshPhysicalMaterial({ color: 0x53616f, metalness: 1, roughness: .24, clearcoat: .3, clearcoatRoughness: .18 });
}

export function updateHeadcaseMetal(material: T.MeshPhysicalMaterial, library: Cinema2ThreeLibrary, color: readonly number[], roughness: number, reflection: number) {
    material.color.setRGB(color[0]!, color[1]!, color[2]!, library.THREE.SRGBColorSpace).multiplyScalar(.65);
    material.roughness = roughness;
    material.envMapIntensity = reflection * .65;
}

/** The chamber, field and thunder cell consume the anatomy's field; none owns an audio clock. */
export class HeadcaseEnvironment {
    readonly group: T.Group;
    private readonly metal: T.MeshPhysicalMaterial;
    private readonly accents: T.MeshBasicMaterial;
    private readonly fieldMaterial: T.MeshBasicMaterial;
    private readonly stormMaterial: T.MeshBasicMaterial;
    private readonly haloMaterial: T.MeshBasicMaterial;
    private readonly bands: T.InstancedMesh;
    private readonly seams: T.InstancedMesh;
    private readonly fieldLines: T.InstancedMesh;
    private readonly lightning: T.InstancedMesh;
    private readonly halo: T.InstancedMesh;
    private readonly meshes: readonly T.InstancedMesh[];
    private readonly bandGeometry: T.ExtrudeGeometry;
    private readonly seamGeometry: T.TorusGeometry;
    private readonly cylinder: T.CylinderGeometry;
    private readonly light: T.PointLight;
    private readonly dummy: T.Object3D;
    private readonly direction: T.Vector3;
    private readonly up: T.Vector3;
    private readonly axis: T.Vector3;
    private readonly ringRotation: T.Quaternion;
    private readonly euler: T.Euler;
    private readonly anchor: T.Vector3;
    private readonly endpoints: T.Vector3[];
    private readonly fieldSegments = 64;
    private readonly fieldLoops = 16;
    private readonly boltSegments = 40;
    private readonly bolts = 12;
    private expansion = 0;
    private stormStrength = 0;
    private recall = 0;
    private activeBolts = 0;

    constructor(private readonly library: Cinema2ThreeLibrary) {
        const { THREE } = library;
        this.group = new THREE.Group();
        this.group.name = 'headcase-electromagnetic-chamber';
        const arc = Math.PI * 2 / 8 * .81;
        const shape = new THREE.Shape();
        shape.absarc(0, 0, 1.035, 0, arc, false);
        shape.absarc(0, 0, .965, arc, 0, true);
        shape.closePath();
        this.bandGeometry = new THREE.ExtrudeGeometry(shape, { depth: .045, steps: 1, bevelEnabled: true, bevelSegments: 2, bevelSize: .006, bevelThickness: .006, curveSegments: 24 });
        this.bandGeometry.translate(0, 0, -.0225);
        this.seamGeometry = new THREE.TorusGeometry(.975, .0035, 5, 28, arc);
        this.seamGeometry.translate(0, 0, .031);
        this.cylinder = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
        this.metal = createHeadcaseMetal(library);
        this.metal.name = 'headcase-containment-titanium';
        const emissive = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
        this.accents = emissive('#00d9ff', .85);
        this.fieldMaterial = emissive('#007bff', .22);
        this.stormMaterial = emissive('#a5f5ff', .9);
        this.haloMaterial = emissive('#007bff', .075);
        this.bands = new THREE.InstancedMesh(this.bandGeometry, this.metal, 24);
        this.seams = new THREE.InstancedMesh(this.seamGeometry, this.accents, 24);
        this.fieldLines = new THREE.InstancedMesh(this.cylinder, this.fieldMaterial, this.fieldSegments * this.fieldLoops);
        this.lightning = new THREE.InstancedMesh(this.cylinder, this.stormMaterial, this.bolts * this.boltSegments * 2);
        this.halo = new THREE.InstancedMesh(this.cylinder, this.haloMaterial, this.bolts * this.boltSegments * 2);
        this.bands.name = 'headcase-segmented-containment-rings';
        this.fieldLines.name = 'headcase-dipole-flux';
        this.lightning.name = 'headcase-thunder-cell';
        this.meshes = [this.bands, this.seams, this.fieldLines, this.lightning, this.halo];
        for (const mesh of this.meshes) {
            mesh.frustumCulled = false;
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            this.group.add(mesh);
        }
        this.light = new THREE.PointLight('#00d9ff', 0, 12, 2);
        this.group.add(this.light);
        this.dummy = new THREE.Object3D();
        this.direction = new THREE.Vector3();
        this.up = new THREE.Vector3(0, 1, 0);
        this.axis = new THREE.Vector3(0, 0, 1);
        this.ringRotation = new THREE.Quaternion();
        this.euler = new THREE.Euler();
        this.anchor = new THREE.Vector3();
        this.endpoints = Array.from({ length: 24 }, () => new THREE.Vector3());
    }

    private segment(mesh: T.InstancedMesh, index: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number) {
        this.direction.set(bx - ax, by - ay, bz - az);
        const length = this.direction.length();
        this.dummy.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
        this.dummy.quaternion.setFromUnitVectors(this.up, this.direction.multiplyScalar(1 / Math.max(.00001, length)));
        this.dummy.scale.set(width, length, width);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(index, this.dummy.matrix);
    }

    update(time: number, field: HeadcaseField, controls: HeadcaseEnvironmentControls) {
        const { THREE } = this.library;
        this.expansion = field.blast;
        this.recall = field.recall;
        this.group.visible = controls.containment > 0 || controls.magnetism > 0 || controls.storm > 0;
        this.bands.visible = this.seams.visible = controls.containment > 0;
        this.fieldLines.visible = controls.magnetism * controls.intensity > 0;
        this.stormStrength = Math.min(1, field.impulse * .75 + field.high * .3 + field.turbulence * field.blast * .55
            + (field.pattern === 'discharge' ? field.blast * .65 : 0));
        const discharge = this.stormStrength * controls.storm * controls.intensity;
        this.lightning.visible = this.halo.visible = discharge > .001;
        updateHeadcaseMetal(this.metal, this.library, controls.metal, controls.roughness, controls.reflection);
        this.accents.color.setRGB(controls.cyan[0]!, controls.cyan[1]!, controls.cyan[2]!, THREE.SRGBColorSpace).multiplyScalar(controls.intensity * (.65 + field.charge * .8 + field.impulse));
        this.fieldMaterial.color.setRGB(controls.blue[0]!, controls.blue[1]!, controls.blue[2]!, THREE.SRGBColorSpace).lerp(this.accents.color, .45).multiplyScalar(2);
        this.fieldMaterial.opacity = Math.min(.6, (.18 + field.charge * .14 + field.blast * .12) * controls.magnetism * controls.intensity);
        this.stormMaterial.color.setRGB(controls.white[0]!, controls.white[1]!, controls.white[2]!, THREE.SRGBColorSpace).multiplyScalar(1.2 + discharge * 1.8);
        this.haloMaterial.color.copy(this.accents.color);

        // Three oblique, spatially separated gimbals, eight independently moving sections apiece.
        for (let ring = 0; ring < 3; ring++) {
            // Keep the hero aperture open; edge-on gimbals would cut across the skull's face.
            this.euler.set((ring === 0 ? .35 : ring === 1 ? .85 : -.6) + Math.sin(time * .09 + ring) * .06,
                (ring === 0 ? .2 : ring === 1 ? -.55 : .6) + Math.sin(time * .07) * .06, ring * .65);
            this.ringRotation.setFromEuler(this.euler);
            const radius = (3.05 + ring * .23) * controls.scale;
            for (let part = 0; part < 8; part++) {
                const index = ring * 8 + part;
                const angle = part * Math.PI / 4 + (ring % 2 ? -1 : 1) * time * .025;
                const spread = field.blast * (.28 + .12 * Math.sin(index * 2.1) + field.impulse * .12);
                this.dummy.position.set(Math.cos(angle + .3) * spread, Math.sin(angle + .3) * spread,
                    field.blast * .32 * Math.sin(index * 2.4));
                this.dummy.position.applyQuaternion(this.ringRotation);
                this.dummy.quaternion.setFromAxisAngle(this.axis, angle).premultiply(this.ringRotation);
                this.euler.set(field.blast * .09 * Math.sin(index + time * .3), field.blast * .12 * Math.cos(index * 2 + time * .2), 0);
                this.dummy.rotateX(this.euler.x); this.dummy.rotateY(this.euler.y);
                this.dummy.scale.setScalar(radius * (1 + spread));
                this.dummy.updateMatrix();
                this.bands.setMatrixAt(index, this.dummy.matrix); this.seams.setMatrixAt(index, this.dummy.matrix);
                this.anchor.set(Math.cos(.3) * .99, Math.sin(.3) * .99, 0).applyMatrix4(this.dummy.matrix);
                this.endpoints[index]!.copy(this.anchor);
            }
        }

        // Dipole flux returns between poles rather than becoming decorative concentric hoops.
        const extent = (2.9 + field.blast * 1.1) * controls.scale;
        for (let line = 0; line < this.fieldLoops; line++) {
            const phi = line * Math.PI * 2 / this.fieldLoops + Math.sin(time * .13) * .12;
            let px = 0, py = -1.65, pz = 0;
            for (let step = 0; step < this.fieldSegments; step++) {
                const u = (step + 1) / this.fieldSegments, theta = u * Math.PI;
                const radial = Math.sin(theta) * Math.sin(theta) * extent;
                const twist = phi + Math.sin(theta * 2 - time * .3) * .15 * field.turbulence;
                const x = Math.cos(twist) * radial, y = -Math.cos(theta) * (1.65 + Math.sin(theta) * .7), z = Math.sin(twist) * radial;
                const flow = .5 + .5 * Math.sin(theta * 10 + (field.recall > .1 ? time * 3 : -time * 3) + line);
                this.segment(this.fieldLines, line * this.fieldSegments + step, px, py, pz, x, y, z, .004 + flow * .004);
                px = x; py = y; pz = z;
            }
        }

        // Organic, multi-scale branching discharges connect the nucleus to actual moving ring sections.
        this.activeBolts = 0;
        for (let bolt = 0; bolt < this.bolts; bolt++) {
            const endpoint = this.endpoints[(bolt * 7 + Math.floor(time * 1.5)) % 24]!;
            const gate = .5 + .5 * Math.sin(time * (7.3 + bolt * .31) + bolt * 2.7);
            const active = gate > 1 - this.stormStrength * .68;
            const width = active ? (.018 + discharge * .026) * Math.min(1, discharge) : 0;
            if (active && discharge > .001) this.activeBolts++;
            let px = 0, py = .25, pz = -.15, qx = 0, qy = .25, qz = -.15;
            for (let step = 0; step < this.boltSegments; step++) {
                const u = (step + 1) / this.boltSegments;
                const bend = Math.sin(u * Math.PI) * (.22 + field.turbulence * .36);
                const phase = bolt * 3.7 + time * (2.2 + bolt * .07);
                const x = endpoint.x * u + bend * (Math.sin(u * 9 + phase) + .22 * Math.sin(u * 31 - phase * 1.7));
                const y = .25 + (endpoint.y - .25) * u + bend * (Math.cos(u * 11 - phase) + .18 * Math.sin(u * 37 + phase));
                const z = -.15 + (endpoint.z + .15) * u + bend * Math.sin(u * 13 + phase * .8);
                const index = bolt * this.boltSegments * 2 + step;
                const taper = width * (1 - u * .55);
                this.segment(this.lightning, index, px, py, pz, x, y, z, taper);
                this.segment(this.halo, index, px, py, pz, x, y, z, taper * 3.5);
                // A shorter secondary branch fans away from the main channel into surrounding space.
                const branchU = Math.max(0, (u - .4) / .6);
                const bx = x + Math.sin(bolt * 2.1) * branchU * 1.1;
                const by = y + Math.cos(bolt * 3.4) * branchU * .8;
                const bz = z + Math.sin(bolt * 1.3 + 1) * branchU;
                this.segment(this.lightning, index + this.boltSegments, qx, qy, qz, bx, by, bz, u > .4 ? taper * .42 : 0);
                this.segment(this.halo, index + this.boltSegments, qx, qy, qz, bx, by, bz, u > .4 ? taper * 1.8 : 0);
                px = x; py = y; pz = z; qx = bx; qy = by; qz = bz;
            }
        }
        this.light.color.copy(this.accents.color);
        this.light.intensity = discharge * 3;
        this.light.position.copy(this.endpoints[Math.floor(time * 2) % 24]!).multiplyScalar(.65);
        for (const mesh of this.meshes) mesh.instanceMatrix.needsUpdate = true;
    }

    prepareRender(scene: T.Scene) { this.metal.envMap = scene.environment; }
    inspect() { return { rings: 3, sections: 24, expansion: this.expansion, recall: this.recall, stormStrength: this.stormStrength, activeBolts: this.activeBolts, fieldLoops: this.fieldLoops, visible: this.group.visible, ringVisible: this.bands.visible, fieldVisible: this.fieldLines.visible, stormVisible: this.lightning.visible, light: this.light.intensity }; }
    dispose() {
        this.group.removeFromParent();
        for (const mesh of this.meshes) mesh.dispose();
        this.bandGeometry.dispose(); this.seamGeometry.dispose(); this.cylinder.dispose();
        for (const material of [this.metal, this.accents, this.fieldMaterial, this.stormMaterial, this.haloMaterial]) material.dispose();
    }
}
