import { describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { ArcAngelScene } from '../modules/arcAngel/ArcAngelScene'
import { ArcAngelSculpture } from '../modules/arcAngel/ArcAngelSculpture'
import { ARC_ANGEL_PALETTE, ARC_ANGEL_PATTERNS, arcAngelPatternWeights, type ArcAngelPattern } from '../modules/arcAngel/ArcAngelDomain'
import type { ArcAngelPerformance } from '../modules/arcAngel/ArcAngelPerformance'
import type { Cinema2ThreeLibrary } from '../modules/three/Cinema2ThreeLibrary'

const library = { THREE } as Cinema2ThreeLibrary
function performance(pattern: ArcAngelPattern = 'awakening', controls: Record<string, number> = {}, response: Record<string, number> = {}, phase = 3.2, safety = 1) {
  return { phase, safety, weights: arcAngelPatternWeights(pattern, pattern, 1), response, n: (key: string, fallback: number) => controls[key] ?? fallback, on: (key: string) => controls[key] !== 0, color: (key: keyof typeof ARC_ANGEL_PALETTE) => ARC_ANGEL_PALETTE[key] } as unknown as ArcAngelPerformance
}
function make() { const root = new THREE.Group(); const sculpture = new ArcAngelSculpture(library, root); return { root, sculpture } }
function joints(root: THREE.Object3D) {
  root.updateMatrixWorld(true)
  const result: number[] = []
  root.traverse(o => { if (/^(shoulder-|elbow-|wrist-|wing-.*joint-|neck-pivot)/.test(o.name)) result.push(...(o.rotation.toArray().slice(0, 3) as number[]).map(v => v === 0 ? 0 : v)) })
  return result
}
function wrists(sculpture: ArcAngelSculpture) { sculpture.root.updateMatrixWorld(true); return sculpture.wrists.flatMap(w => w.getWorldPosition(new THREE.Vector3()).toArray()) }

describe('ARC ANGEL original procedural sculpture', () => {
  it('builds connected limbs and six wing joints with bounded, original geometry', () => {
    const { root, sculpture } = make(); sculpture.apply(performance(), 'high', .8)
    expect(root.getObjectByName('neck-pivot')?.children).toHaveLength(2)
    expect(root.getObjectByName('floating-halo')).toBeTruthy()
    expect(sculpture.inspect()).toMatchObject({ provenance: 'original-procedural', armRigs: 2, wingRigs: 2, wingJoints: 6, featherCount: 24, clipGroups: 0 })
    let triangles = 0
    root.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      expect(mesh.type).not.toBe('SkinnedMesh')
      expect(Array.from(mesh.geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true)
      triangles += (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3 * ((mesh as THREE.InstancedMesh).count ?? 1)
    })
    expect(triangles).toBeLessThan(200000)
    for (const wrist of sculpture.wrists) {
      expect(wrist.parent?.name).toMatch(/^elbow-/)
      expect(wrist.position.length()).toBeCloseTo(Math.hypot(.88,.34))
    }
    const bounds = new THREE.Box3().setFromObject(root)
    expect(bounds.min.y).toBeGreaterThan(-4.1); expect(bounds.max.y).toBeGreaterThan(2.7)
    sculpture.dispose()
  })
  it('builds sculpted anatomical volume, open palms and a staggered levitation bind pose', () => {
    const { root, sculpture } = make(); sculpture.apply(performance('awakening', { movement: 0 }), 'high', .8)
    root.updateMatrixWorld(true)
    const torso = root.getObjectByName('arc-angel-faceted-torso') as THREE.Mesh
    const positions = torso.geometry.getAttribute('position')
    const widthAt = (y: number) => Array.from({ length: positions.count }, (_, i) => i).filter(i => Math.abs(positions.getY(i) - y) < .001).reduce((max, i) => Math.max(max, Math.abs(positions.getX(i))), 0)
    expect(widthAt(.60)).toBeGreaterThan(widthAt(-.55) * 2)
    expect(positions.count).toBeLessThan(200)
    const centerZ = (y: number) => {
      const values = Array.from({length:positions.count},(_,i)=>i).filter(i=>Math.abs(positions.getY(i)-y)<.001).map(i=>positions.getZ(i))
      return (Math.min(...values)+Math.max(...values))/2
    }
    expect(centerZ(-.96)-centerZ(.60)).toBeGreaterThan(.14)
    const head = root.getObjectByName('arc-angel-featureless-head') as THREE.Mesh
    head.geometry.computeBoundingBox()
    const skull = head.geometry.boundingBox!.getSize(new THREE.Vector3())
    expect(skull.z).toBeGreaterThan(.35); expect(skull.x).toBeGreaterThan(.42)
    for (const wrist of sculpture.wrists) {
      expect(wrist.children).toHaveLength(1)
      expect(wrist.children[0]!.name).toMatch(/^arc-angel-angular-hand-/)
      const hand = wrist.getWorldPosition(new THREE.Vector3())
      expect(hand.y).toBeLessThan(0); expect(Math.abs(hand.x)).toBeGreaterThan(1.7)
      // An open palm plus thumb and four fingers, all closed components in one draw.
      const mesh = wrist.children[0] as THREE.Mesh, g = mesh.geometry
      const parents = Array.from({length:g.getAttribute('position').count},(_,i)=>i)
      const find = (i:number):number => parents[i]===i?i:(parents[i]=find(parents[i]!))
      for(let i=0;i<g.index!.count;i+=3){const a=find(g.index!.getX(i));parents[find(g.index!.getX(i+1))]=a;parents[find(g.index!.getX(i+2))]=a}
      expect(new Set(parents.map((_,i)=>find(i))).size).toBe(6)
      const palmNormal = new THREE.Vector3(-Math.sin(.90)*Math.cos(.45),Math.cos(.90)*Math.cos(.45),Math.sin(.45)).transformDirection(mesh.matrixWorld)
      expect(palmNormal.y).toBeGreaterThan(.8)
    }
    const hips = [-1, 1].map(side => root.getObjectByName(`arc-angel-hip-bind-${side}`)!)
    expect(hips[0]!.position.z - hips[1]!.position.z).toBeGreaterThan(.2)
    for(const side of [-1,1])expect(root.getObjectByName(`arc-angel-knee-bind-${side}`)!.rotation.x).toBeGreaterThan(.2)
    const left = root.getObjectByName('wing-root--1')!, right = root.getObjectByName('wing-root-1')!
    const lb = new THREE.Box3().setFromObject(left), rb = new THREE.Box3().setFromObject(right)
    expect(lb.min.x).toBeCloseTo(-rb.max.x, 3); expect(lb.max.y).toBeCloseTo(rb.max.y, 3)
    expect(root.getObjectByName('wing-1-leading-panel-0')).toBeTruthy()
    sculpture.dispose()
  })
  it('creates closed, nondegenerate anatomy once and keeps geometry stable through animation', () => {
    const {root,sculpture}=make(),geometries=new Map<THREE.BufferGeometry,Float32Array>()
    root.traverse(o=>{
      const mesh=o as THREE.Mesh
      if(!mesh.isMesh||!/^arc-angel-(faceted-torso|featureless-head|integrated-neck|upper-arm-|forearm-|angular-hand-|thigh-|calf-|foot-)/.test(mesh.name))return
      const g=mesh.geometry,p=g.getAttribute('position'),normal=g.getAttribute('normal'),edges=new Map<string,number>()
      for(let i=0;i<normal.count;i++)expect(new THREE.Vector3().fromBufferAttribute(normal,i).length()).toBeCloseTo(1,4)
      for(let i=0;i<g.index!.count;i+=3){
        const ids=[g.index!.getX(i),g.index!.getX(i+1),g.index!.getX(i+2)]
        const a=new THREE.Vector3().fromBufferAttribute(p,ids[0]!),b=new THREE.Vector3().fromBufferAttribute(p,ids[1]!),c=new THREE.Vector3().fromBufferAttribute(p,ids[2]!)
        expect(b.sub(a).cross(c.sub(a)).lengthSq()).toBeGreaterThan(1e-14)
        for(let j=0;j<3;j++){const edge=[ids[j]!,ids[(j+1)%3]!].sort((a,b)=>a-b).join(':');edges.set(edge,(edges.get(edge)??0)+1)}
      }
      expect([...edges.values()].every(count=>count===2)).toBe(true)
      geometries.set(g,new Float32Array(p.array))
    })
    expect(geometries.size).toBe(9)
    for(const {value} of ARC_ANGEL_PATTERNS)sculpture.apply(performance(value,{}, {kick:1,snare:1,drop:1},12),'high',.8)
    for(const [geometry,positions]of geometries)expect(geometry.getAttribute('position').array).toEqual(positions)
    sculpture.dispose()
  })
  it('gives every pattern distinct joint targets and advances actual wrists and feather matrices', () => {
    const { root, sculpture } = make()
    const poses = ARC_ANGEL_PATTERNS.map(({ value }) => { sculpture.apply(performance(value), 'high', .8); return JSON.stringify(joints(root)) })
    expect(new Set(poses).size).toBe(12)
    sculpture.apply(performance('judgment'), 'high', .8); const before = wrists(sculpture)
    const feather = root.getObjectByName('wing-1-feathers-2') as THREE.InstancedMesh
    const matrix = feather.instanceMatrix.array.slice()
    sculpture.apply(performance('judgment', {}, {}, 4.1), 'high', .8)
    expect(wrists(sculpture)).not.toEqual(before); expect(feather.instanceMatrix.array).not.toEqual(matrix)
    sculpture.dispose()
  })
  it('articulates arms and wings from shared musical channels and honors zero motion and lockoff', () => {
    const { root, sculpture } = make()
    sculpture.apply(performance(), 'high', .8); const quiet = joints(root)
    sculpture.apply(performance('awakening', {}, { kick: 1, snare: 1, bass: 1, high: 1, drop: 1 }), 'high', .8)
    expect(joints(root)).not.toEqual(quiet)
    const wing = root.getObjectByName('wing-1-joint-1')!
    const musicWing = wing.rotation.toArray().map(v => v === 0 ? 0 : v)
    sculpture.apply(performance(), 'high', .8); expect(wing.rotation.toArray().map(v => v === 0 ? 0 : v)).not.toEqual(musicWing)
    for (const [controls, safety] of [[{ movement: 0 }, 1], [{ articulation: 0 }, 1], [{}, 0]] as const) {
      sculpture.apply(performance('awakening', controls, {}, 0, safety), 'high', .8); const still = joints(root)
      sculpture.apply(performance('judgment', controls, { kick: 1, snare: 1, bass: 1, drop: 1 }, 99, safety), 'high', .8)
      expect(joints(root)).toEqual(still)
    }
    sculpture.apply(performance('awakening', { 'wing-motion': 0 }), 'high', .8); const stopped = wing.rotation.toArray().map(v => v === 0 ? 0 : v)
    sculpture.apply(performance('judgment', { 'wing-motion': 0 }, { drop: 1 }, 42), 'high', .8); expect(wing.rotation.toArray().map(v => v === 0 ? 0 : v)).toEqual(stopped)
    sculpture.dispose()
  })
  it('reduces feather detail, respects visibility and disposes owned resources once', () => {
    const { root, sculpture } = make(); sculpture.apply(performance('awakening', { 'model-visible': 0 }), 'low', .8)
    expect(sculpture.root.visible).toBe(false); expect(sculpture.inspect().featherCount).toBe(18)
    let geometry: THREE.BufferGeometry | undefined
    root.traverse(o => { if ((o as THREE.Mesh).isMesh) geometry ??= (o as THREE.Mesh).geometry })
    const dispose = vi.spyOn(geometry!, 'dispose')
    sculpture.dispose(); sculpture.dispose(); expect(dispose).toHaveBeenCalledTimes(1); expect(root.children).toHaveLength(0)
  })
  it('enters the reference pose during performance and obeys body and wing permissions', () => {
    const {root,sculpture}=make()
    const full={movement:1,articulation:1,'animation-blend':1,'wing-motion':1,'wing-spread':1}
    const pose=(controls:Record<string,number>=full,active=true,safety=1)=>Object.assign(performance('ascension',controls,{energy:1},8,safety),{choreographyActive:active})
    sculpture.apply(pose(full,false),'high',.8)
    const wing=root.getObjectByName('wing-1-joint-2')!
    const wingAngle=()=>[0,1,2].reduce((sum,i)=>sum+root.getObjectByName(`wing-1-joint-${i}`)!.rotation.z,0)
    const restWing=wingAngle()
    const shoulder=root.getObjectByName('shoulder-1')!,restArm=shoulder.rotation.z
    sculpture.apply(pose(),'high',.8)
    expect(sculpture.inspect().ascensionPose).toBe(1)
    expect(wingAngle()-restWing).toBeGreaterThan(.1)
    expect(wingAngle()).toBeLessThan(Math.PI/2)
    expect(shoulder.rotation.z).toBeLessThan(restArm)
    expect(root.getObjectByName('neck-pivot')!.rotation.z).toBeCloseTo(-.26)
    expect(root.getObjectByName('knee-1')!.rotation.x).toBeGreaterThan(.15)
    for(const key of ['movement','articulation','animation-blend']){
      sculpture.apply(pose({...full,[key]:0}),'high',.8)
      expect(sculpture.inspect().ascensionPose).toBe(0)
    }
    sculpture.apply(pose(full,true,0),'high',.8);expect(sculpture.inspect().ascensionPose).toBe(0)
    for(const key of ['wing-motion','wing-spread']){
      sculpture.apply(pose({...full,[key]:0},false),'high',.8);const rest=wing.rotation.z
      sculpture.apply(pose({...full,[key]:0}),'high',.8);expect(wing.rotation.z).toBe(rest)
    }
    sculpture.dispose()
  })
  it('prioritizes the outstretched drop pose and returns to ascension without rebuilding meshes', () => {
    const {root,sculpture}=make(),controls={movement:1,articulation:1,'animation-blend':1,'wing-motion':1,'wing-spread':1}
    const frame=(amount:number,active=true,overrides:Record<string,number>={})=>Object.assign(performance('ascension',{...controls,...overrides},{energy:1,'drop-pose':amount},8),{choreographyActive:active})
    sculpture.apply(frame(0),'high',.8);expect(sculpture.inspect().ascensionPose).toBe(1)
    sculpture.apply(frame(1),'high',.8)
    expect(sculpture.inspect()).toMatchObject({ascensionPose:0,dropPose:1})
    expect(root.getObjectByName('shoulder-1')!.rotation.z).toBeCloseTo(-.16)
    for(const side of [-1,1]){
      const knee=root.getObjectByName(`knee-${side}`)!
      expect(knee.rotation.x+knee.parent!.rotation.x).toBeCloseTo(.055)
    }
    expect(root.getObjectByName('wing-1-joint-0')!.rotation.z).toBeCloseTo(.50)
    expect(root.getObjectByName('arc-angel-anatomical-axis')!.rotation.y).toBeCloseTo(-.18)
    const halo=root.getObjectByName('floating-halo')!.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>,flare=halo.material.emissiveIntensity
    sculpture.apply(frame(0),'high',.8);expect(sculpture.inspect()).toMatchObject({ascensionPose:1,dropPose:0});expect(halo.material.emissiveIntensity).toBeLessThan(flare)
    sculpture.apply(frame(1,false),'high',.8);expect(sculpture.inspect().dropPose).toBe(0)
    for(const key of ['movement','articulation','animation-blend']){sculpture.apply(frame(1,true,{[key]:0}),'high',.8);expect(sculpture.inspect().dropPose).toBe(0)}
    sculpture.apply(frame(1,true,{'wing-motion':0}),'high',.8);const wing=root.getObjectByName('wing-1-joint-0')!.rotation.z
    sculpture.apply(frame(0,true,{'wing-motion':0}),'high',.8);expect(root.getObjectByName('wing-1-joint-0')!.rotation.z).toBe(wing)
    sculpture.dispose()
  })
  it('gates celestial sky and particle enhancements with the existing effect amounts', () => {
    const root=new THREE.Group(),scene=new ArcAngelScene(library,root)
    const frame=(amount:number,controls:Record<string,number>={})=>Object.assign(performance('awakening',controls,{'drop-pose':amount},4),{choreographyActive:true})
    const sky=root.getObjectByName('arc-angel-open-atmosphere') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>
    const particles=root.children.find(o=>(o as THREE.Points).isPoints) as THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>
    scene.apply(frame(0),'high');const quiet=particles.material.opacity
    scene.apply(frame(1),'high');expect(sky.material.uniforms.celestial!.value).toBeGreaterThan(0);expect(particles.material.opacity).toBeGreaterThan(quiet)
    scene.apply(frame(1,{'flash-accents':0}),'high');expect(sky.material.uniforms.celestial!.value).toBe(0);expect(particles.material.opacity).toBe(quiet)
    scene.apply(frame(1,{atmosphere:0,particles:0}),'high');expect(sky.material.uniforms.celestial!.value).toBe(0);expect(particles.geometry.drawRange.count).toBe(0)
    scene.dispose()
  })
  it('releases every instanced scene buffer on preset exit', () => {
    const root = new THREE.Group(), scene = new ArcAngelScene(library, root)
    expect(scene.inspect()).toMatchObject({ armRigs: 2, ringCount: 3, architecture: false, openBackground: true })
    expect(root.getObjectByName('arc-angel-celestial-sanctum')).toBeUndefined()
    const disposals: ReturnType<typeof vi.spyOn>[] = []
    root.traverse(o => { if ((o as THREE.InstancedMesh).isInstancedMesh) disposals.push(vi.spyOn(o as THREE.InstancedMesh, 'dispose')) })
    expect(disposals.length).toBeGreaterThanOrEqual(15)
    scene.dispose(); scene.dispose()
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1)
    expect(root.children).toHaveLength(0)
  })

  it('skins the supplied continuous anatomy forward with downward feet and stable source ownership', async () => {
    const bytes=await readFile('public/cinema2/models/arc-angel/body-source.glb')
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('32c950dd7a153cb4e9384cf0f446cc17ca3f970534c9492c20cec5906b2dc373')
    const source=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene
    let original:THREE.BufferGeometry|undefined
    source.traverse(o=>{if((o as THREE.Mesh).isMesh)original=(o as THREE.Mesh).geometry})
    const rest=new Float32Array(original!.getAttribute('position').array),dispose=vi.spyOn(original!,'dispose')
    const root=new THREE.Group(),sculpture=new ArcAngelSculpture(library,root,source)
    sculpture.apply(performance('awakening',{movement:0}),'high',.8);root.updateMatrixWorld(true)
    expect(sculpture.inspect()).toMatchObject({provenance:'supplied-body-adaptation',bodyTopology:'continuous-skinned',bodyVertices:2591,bodyTriangles:5176,bodyBones:18})
    const mesh=root.getObjectByName('arc-angel-continuous-body') as THREE.SkinnedMesh
    expect(mesh.isSkinnedMesh).toBe(true)
    const weights=mesh.geometry.getAttribute('skinWeight'),indices=mesh.geometry.getAttribute('skinIndex')
    for(let i=0;i<weights.count;i++){
      expect(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)).toBeCloseTo(1,5)
      for(let j=0;j<4;j++)expect(indices.getComponent(i,j)).toBeLessThan(18)
    }
    const sourcePositions=original!.getAttribute('position')
    const fitted=mesh.geometry.getAttribute('position')
    // A single source-space fit preserves the face, short neck, projecting chest and abdominal contour.
    // No part may receive a separate fit, planar clamp or arm transform before skinning.
    for(let i=0;i<sourcePositions.count;i++){
      expect(fitted.getX(i)).toBeCloseTo(sourcePositions.getX(i)*3.6,5)
      expect(fitted.getY(i)).toBeCloseTo(sourcePositions.getY(i)*3.6-3.95,5)
      expect(fitted.getZ(i)).toBeCloseTo(sourcePositions.getZ(i)*3.6,5)
    }
    const restPoints=Array.from({length:fitted.count},(_,i)=>mesh.getVertexPosition(i,new THREE.Vector3()))
    const stretches:number[]=[]
    for(let i=0;i<mesh.geometry.index!.count;i+=3)for(let j=0;j<3;j++){
      const a=mesh.geometry.index!.getX(i+j),b=mesh.geometry.index!.getX(i+(j+1)%3)
      const length=new THREE.Vector3().fromBufferAttribute(fitted,a).distanceTo(new THREE.Vector3().fromBufferAttribute(fitted,b))
      if(length>.002)stretches.push(restPoints[a]!.distanceTo(restPoints[b]!)/length)
    }
    stretches.sort((a,b)=>a-b)
    expect(stretches[Math.floor(stretches.length*.99)]).toBeLessThan(1.3)
    // Individual joint-ring edges stretch more than the surface percentile during the held bind gesture.
    expect(stretches.at(-1)).toBeLessThan(2.6)
    const mean=(predicate:(x:number,y:number,z:number)=>boolean)=>{
      const center=new THREE.Vector3();let count=0
      for(let i=0;i<sourcePositions.count;i++)if(predicate(sourcePositions.getX(i),sourcePositions.getY(i),sourcePositions.getZ(i))){center.add(mesh.getVertexPosition(i,new THREE.Vector3()));count++}
      expect(count).toBeGreaterThan(0);return center.divideScalar(count)
    }
    const front=mean((_x,y,z)=>y>1.18&&y<1.25&&z>.04),back=mean((_x,y,z)=>y>1.18&&y<1.25&&z<-.05)
    expect(front.z).toBeGreaterThan(back.z)
    const toes=mean((_x,y,z)=>y<.06&&z>-.02),heels=mean((_x,y,z)=>y<.10&&z<-.075)
    expect(toes.y).toBeLessThan(heels.y)
    const buffer=new Float32Array(mesh.geometry.getAttribute('position').array)
    let clearanceSamples=0
    for(const [patternIndex,{value}] of ARC_ANGEL_PATTERNS.entries()){
      sculpture.apply(Object.assign(performance(value,{movement:1,articulation:1,'animation-blend':1,'wing-motion':1,'wing-spread':1}, {energy:1,'drop-pose':patternIndex%2},8),{choreographyActive:true}),'high',.8);root.updateMatrixWorld(true)
      for(let i=0;i<weights.count;i+=17)expect(mesh.getVertexPosition(i,new THREE.Vector3()).toArray().every(Number.isFinite)).toBe(true)
      const torso=root.getObjectByName('sternum-pivot')!,inverse=torso.matrixWorld.clone().invert()
      for(const side of [-1,1])for(const [startRole,endRole,radius] of [['shoulder','elbow',.22],['elbow','wrist',.17]] as const){
        const start=root.getObjectByName(`arc-angel-skin-${startRole}-${side}`)!.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse)
        const end=root.getObjectByName(`arc-angel-skin-${endRole}-${side}`)!.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse)
        const dx=end.x-start.x,dy=end.y-start.y,length=dx*dx+dy*dy
        for(const wingSide of [-1,1])root.getObjectByName(`wing-root-${wingSide}`)!.traverse(o=>{
          const wing=o as THREE.Mesh;if(!wing.isMesh)return
          const positions=wing.geometry.getAttribute('position'),count=(wing as THREE.InstancedMesh).isInstancedMesh?(wing as THREE.InstancedMesh).count:1
          for(let instance=0;instance<count;instance++){
            const matrix=new THREE.Matrix4().multiplyMatrices(inverse,wing.matrixWorld)
            if((wing as THREE.InstancedMesh).isInstancedMesh){const instanceMatrix=new THREE.Matrix4();(wing as THREE.InstancedMesh).getMatrixAt(instance,instanceMatrix);matrix.multiply(instanceMatrix)}
            for(let i=0;i<positions.count;i++){
              const p=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(matrix),t=Math.max(0,Math.min(1,((p.x-start.x)*dx+(p.y-start.y)*dy)/length))
              if((p.x-start.x-dx*t)**2+(p.y-start.y-dy*t)**2>radius*radius)continue
              expect(p.z).toBeLessThan(start.z+(end.z-start.z)*t-radius-.10);clearanceSamples++
            }
          }
        })
      }
    }
    expect(clearanceSamples).toBeGreaterThan(10)
    // The wing eases back from the arm; it must never pop in depth between two neighbouring frames.
    let depth: number | null = null
    for (let frame = 0; frame < 600; frame++) {
      sculpture.apply(Object.assign(performance('incantation', {}, { energy: .8 }, frame / 30), { ambient: frame / 60, choreographyActive: true }), 'high', .8)
      const next = root.getObjectByName('wing-root-1')!.position.z
      if (depth !== null) expect(Math.abs(next - depth)).toBeLessThan(.025)
      depth = next
    }
    expect(mesh.geometry.getAttribute('position').array).toEqual(buffer)
    expect(original!.getAttribute('position').array).toEqual(rest)
    sculpture.dispose();sculpture.dispose();expect(dispose).not.toHaveBeenCalled();expect(root.children).toHaveLength(0)
  })

})
