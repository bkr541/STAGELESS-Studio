import type * as T from 'three';
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary';
import type { HeadcaseField } from './HeadcasePerformance';
import { headcaseEnergyState } from './HeadcaseMotion';

/** Turbulent central plasma mass with pooled outward discharges and kinetic streaks. */
export class HeadcaseEnergy {
    readonly group: T.Group;
    private bolts: T.InstancedMesh<T.CylinderGeometry, T.MeshBasicMaterial>;
    private glow: T.InstancedMesh<T.CylinderGeometry, T.MeshBasicMaterial>;
    private sparks: T.InstancedMesh<T.CylinderGeometry, T.MeshBasicMaterial>;
    private light: T.PointLight;
    private geometry: T.CylinderGeometry;
    private core: T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
    private wave: T.Mesh<T.SphereGeometry,T.ShaderMaterial>;
    private materials: T.MeshBasicMaterial[];
    private dummy: T.Object3D;
    private direction: T.Vector3;
    private up: T.Vector3;
    private state: ReturnType<typeof headcaseEnergyState> & Partial<HeadcaseField> = headcaseEnergyState(0);
    private power = 0;
    private activeDischarges = 0;
    private readonly segments = 32;
    constructor(private library: Cinema2ThreeLibrary, private fragments: number) {
        const { THREE } = library;
        this.group = new THREE.Group();
        this.group.name = 'headcase-chaotic-energy';
        this.geometry = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
        this.materials = [1, .08, .65].map(opacity => new THREE.MeshBasicMaterial({ color: '#ff751f', transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        this.bolts = new THREE.InstancedMesh(this.geometry, this.materials[0]!, fragments * (this.segments+8));
        this.glow = new THREE.InstancedMesh(this.geometry, this.materials[1]!, fragments * (this.segments+8));
        this.sparks = new THREE.InstancedMesh(this.geometry, this.materials[2]!, 24);
        for (const mesh of [this.bolts, this.glow, this.sparks]) {
            mesh.frustumCulled = false;
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            this.group.add(mesh);
        }
        this.light = new THREE.PointLight('#ff751f', 0, 7, 2);
        this.group.add(this.light);
        this.dummy = new THREE.Object3D();
        this.direction = new THREE.Vector3();
        this.up = new THREE.Vector3(0, 1, 0);
        this.core = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true,
            uniforms: { time: { value: 0 }, power: { value: 0 }, tint: { value: new THREE.Color('#00d9ff') }, blue:{value:new THREE.Color('#007bff')}, nucleus:{value:new THREE.Color('#f1ffff')}, eye:{value:new THREE.Vector3(0,0,8)} },
            vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader: `uniform float time;uniform float power;uniform vec3 tint;uniform vec3 blue;uniform vec3 nucleus;uniform vec3 eye;varying vec3 p;
            float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
            float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);}
            float fbm(vec3 p){return noise(p)*.57+noise(p*2.03+4.)*.28+noise(p*4.07-2.)*.15;}
            void main(){vec3 ray=normalize(p-eye);float span=max(0.,-2.*dot(p,ray));vec4 sum=vec4(0.);float t=span/28.;
            for(int i=0;i<28;i++){vec3 q=p+ray*(float(i)+.5)*t;vec3 swirl=vec3(sin(q.y*5.+time),cos(q.z*5.-time*.8),sin(q.x*6.+time*.7));float field=fbm(q*4.+swirl*.65+vec3(time*.3,-time*.4,time*.2));float r=length(q*vec3(1.,.9,1.1));float envelope=(1.-smoothstep(.18,1.,r+field*.25));float streams=pow(max(0.,1.-abs(sin(q.y*10.+field*10.-time*2.))),4.);float density=envelope*(.08+smoothstep(.3,.67,field)*1.1+streams*.3);float hot=exp(-dot(q,q)*48.)*(.7+.3*sin(time*13.+field*5.));vec3 c=mix(blue,tint,smoothstep(.35,.75,field));c=mix(c,nucleus,hot);float alpha=1.-exp(-(density+hot*.8)*t*3.);sum.rgb+=(1.-sum.a)*c*(density*1.6+hot*3.)*t*power*2.;sum.a+=(1.-sum.a)*alpha;}
            gl_FragColor=vec4(sum.rgb,sum.a);}`,

        }));
        const localEye = new THREE.Vector3();
        this.core.onBeforeRender=(_renderer,_scene,camera)=>{camera.getWorldPosition(localEye);this.core.worldToLocal(localEye);(this.core.material.uniforms.eye!.value as T.Vector3).copy(localEye);};
        this.core.name = 'headcase-turbulent-plasma';
        this.group.add(this.core);
        this.wave=new THREE.Mesh(this.core.geometry,new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
          uniforms:{tint:{value:new THREE.Color('#007bff')},alpha:{value:0},time:{value:0}},
          vertexShader:'varying vec3 n;varying vec3 v;varying vec3 p;void main(){p=position;n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);v=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
          fragmentShader:'varying vec3 n;varying vec3 v;varying vec3 p;uniform vec3 tint;uniform float alpha;uniform float time;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),4.);float broken=smoothstep(.1,.8,sin(p.x*13.+p.y*9.+time)*sin(p.z*11.-time));gl_FragColor=vec4(tint*1.8,rim*broken*alpha);}',
        }));this.wave.name='headcase-discharge-wave';this.group.add(this.wave);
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
    update(time: number, intensity: number, endpoints: readonly T.Vector3[], center: T.Vector3, scale: number, color: readonly number[], field?: HeadcaseField | null, palette?: {blue:unknown;nucleus:unknown;filaments:unknown}) {
        const { THREE } = this.library;
        this.state = field ?? headcaseEnergyState(time);
        const e = this.state;
        this.power = intensity * e.intensity;
        this.group.visible = intensity > 0;
        const travel=(e.phase-2.05)/1.1;
        this.wave.visible=e.pattern==='discharge'&&travel>0&&travel<1;
        this.wave.scale.setScalar(.5+Math.max(0,travel)*2.4);
        this.wave.material.uniforms.alpha!.value=intensity*Math.max(0,1-travel)*.18;
        this.wave.material.uniforms.time!.value=time;
        const waveColor=Array.isArray(palette?.blue)?palette.blue:[0,.48,1];
        (this.wave.material.uniforms.tint!.value as T.Color).setRGB(Number(waveColor[0]),Number(waveColor[1]),Number(waveColor[2]),THREE.SRGBColorSpace);
        const radius = .36 + e.charge * .2 + e.blast * .42 - e.recall * .05;
        this.core.position.set(0,.25,-.15);
        this.core.scale.set(radius * (1 + .045 * Math.sin(time * 7)), radius * (1 + .07 * Math.sin(time * 5.3)), radius);
        this.core.rotation.set(time * .19, time * .31, time * -.16);
        this.core.material.uniforms.time!.value = time;
        this.core.material.uniforms.power!.value = this.power * 1.5;
        (this.core.material.uniforms.tint!.value as T.Color).setRGB(color[0]!, color[1]!, color[2]!, THREE.SRGBColorSpace);
        for(const [key,fallback] of [['blue',[0,.48,1]],['nucleus',[.945,1,1]]] as const){const value=palette?.[key];const c=Array.isArray(value)?value:fallback;(this.core.material.uniforms[key]!.value as T.Color).setRGB(Number(c[0]),Number(c[1]),Number(c[2]),THREE.SRGBColorSpace);}
        const churn = .08 + e.charge * .08 + e.blast * .14 + e.recall * .1;
        this.activeDischarges = 0;
        // Discharges originate inside the turbulent mass and reach the surrounding fragments.
        for (let i = 0; i < this.fragments; i++) {
            const end = endpoints[i]!;
            const ax = Math.sin(time * 2.3 + i * 2.1) * radius * .4;
            const ay = Math.sin(time * 3.1 + i * 1.7) * radius * .5 + .25;
            const az = Math.cos(time * 2.7 + i * 2.9) * radius * .4 - .15;
            const bx = (end.x - center.x) * scale, by = (end.y - center.y) * scale, bz = (end.z - center.z) * scale;
            const gate = .5 + .5 * Math.sin(time * (5 + i % 5) + i * 2.4);
            const width = gate > .88 ? .004 + .003 * gate : 0;
            if (width > 0) this.activeDischarges++;
            let px = ax, py = ay, pz = az;
            for (let j = 0; j < this.segments; j++) {
                const u = (j + 1) / this.segments, bend = Math.sin(u * Math.PI) * churn;
                const x = ax + (bx - ax) * u + (Math.sin(u * 7. + i * 3.2 + time * 2.) + .25*Math.sin(u*21.+i-time*3.)) * bend;
                const y = ay + (by - ay) * u + Math.sin(u * 9. + i * 7.3 - time * 2.7) * bend;
                const z = az + (bz - az) * u + Math.cos(u * 8. + i * 4.7 + time * 2.3) * bend;
                const index = i * this.segments + j;
                this.segment(this.bolts, index, px, py, pz, x, y, z, width);
                this.segment(this.glow, index, px, py, pz, x, y, z, width * 2.8);
                px = x; py = y; pz = z;
            }
            let qx=(ax+bx)*.55,qy=(ay+by)*.55,qz=(az+bz)*.55;
            for(let j=0;j<8;j++){
                const u=(j+1)/8,wave=Math.sin(u*Math.PI)*churn*.45;
                const x=(ax+bx)*.55+(bx-(ax+bx)*.55)*u+wave*Math.sin(u*7+time*2+i);
                const y=(ay+by)*.55+(by-(ay+by)*.55)*u+wave*Math.cos(u*6-time*2+i);
                const z=(az+bz)*.55+(bz-(az+bz)*.55)*u+wave*Math.sin(u*5+time*3+i);
                const k=this.fragments*this.segments+i*8+j;
                this.segment(this.bolts,k,qx,qy,qz,x,y,z,width*.45);
                this.segment(this.glow,k,qx,qy,qz,x,y,z,width*1.5);
                qx=x;qy=y;qz=z;
            }
        }
        // Short streaks move out with the blast and back toward the skull during recall.
        for (let i = 0; i < this.sparks.count; i++) {
            const end = endpoints[i % endpoints.length]!;
            let u = ((time * (.6 + (i % 7) * .045) + i * .618) % 1 + 1) % 1;
            if (e.recall > .1) u = 1 - u;
            const reach = .7 + e.blast * 1.1;
            const x = (end.x - center.x) * scale * reach, y = (end.y - center.y) * scale * reach, z = (end.z - center.z) * scale * reach;
            const drift = Math.sin(u * Math.PI) * churn;
            const ax = x * u + Math.sin(i + time * 5) * drift, ay = y * u + Math.cos(i * 2 - time * 4) * drift, az = z * u + Math.sin(i * 3 + time * 6) * drift;
            const trail = (e.recall > .1 ? -1 : 1) * (.06 + .05 * Math.sin(i * 2.3));
            this.segment(this.sparks, i, ax, ay, az, ax + x * trail, ay + y * trail, az + z * trail, .004 + e.blast * .003);
        }
        for (const mesh of [this.bolts, this.glow, this.sparks]) mesh.instanceMatrix.needsUpdate = true;
        this.materials.forEach((material, i) => {
            material.color.setRGB(color[0]!, color[1]!, color[2]!, THREE.SRGBColorSpace);
            if (i === 0 && Array.isArray(palette?.filaments))material.color.setRGB(Number(palette.filaments[0]),Number(palette.filaments[1]),Number(palette.filaments[2]),THREE.SRGBColorSpace);
            else if (i === 0) material.color.lerp(this.light.color.setRGB(1, .78, .4), .12);
            material.color.multiplyScalar(this.power * (i === 0 ? .8 : .55));
        });
        this.light.color.setRGB(color[0]!, color[1]!, color[2]!, THREE.SRGBColorSpace);
        this.light.position.set(Math.sin(time * 3.7) * churn, Math.cos(time * 4.1) * churn, Math.sin(time * 2.9) * churn);
        this.light.intensity = this.power * 1.3;
    }
    inspect() { return { ...this.state, visible: this.group.visible, power: this.power, coreRadius: this.core.scale.z, light: this.light.intensity, dischargeSegments: this.bolts.count, kineticStreaks: this.sparks.count, activeDischarges: this.activeDischarges }; }
    dispose() { this.group.removeFromParent(); for (const mesh of [this.bolts, this.glow, this.sparks]) mesh.dispose(); this.geometry.dispose(); this.core.geometry.dispose(); this.core.material.dispose(); this.wave.material.dispose(); this.materials.forEach(m => m.dispose()); }
}
