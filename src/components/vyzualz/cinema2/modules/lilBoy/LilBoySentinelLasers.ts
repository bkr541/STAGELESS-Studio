import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { LilBoyPerformance } from './LilBoyPerformance'
import { LIL_BOY_CAMERA } from './LilBoyDomain'

export type LilBoyWorldCamera = Readonly<{ position: readonly [number, number, number]; target?: readonly [number, number, number] }>
const clamp = (x: number) => Math.max(0, Math.min(1, x))

/** Stateless two-beat salvo; both sides reconstruct the same pose after pause/re-entry. */
export function lilBoySentinelAttack(phase: number, side: number) {
  const beat = Math.max(0, phase) + (side < 0 ? 0 : 1)
  const shot = Math.floor(beat / 2), age = beat - shot * 2
  const burstAge = age - (age < .76 ? .28 : .76)
  const progress = clamp(burstAge / .46)
  const fire = burstAge >= 0 && burstAge < .46 ? Math.sin(progress * Math.PI) ** .45 : 0
  return { shot, age, progress, fire, charge: age < .28 ? age / .28 : 0, camera: shot % 3 === 0 }
}
type Attack = ReturnType<typeof lilBoySentinelAttack>
interface Lane {
  group: Three.Group
  beam: Three.Group
  muzzle: Three.Mesh
  impact: Three.Group
  sparks: Three.Mesh[]
  hot: Three.MeshBasicMaterial
  haze: Three.MeshBasicMaterial
  origin: Three.Vector3
  target: Three.Vector3
  renderTarget: Three.Vector3
  blocked: boolean
  state: Attack
  power: number
}

/** A fixed pool of depth-tested world rays. No renderer, timers or audio ownership. */
export class LilBoySentinelLasers {
  private readonly lanes: Lane[] = []
  private readonly geometries: Three.BufferGeometry[] = []
  private readonly camera: Three.Vector3
  private readonly cameraTarget: Three.Vector3
  private readonly previous: Three.Vector3
  private readonly stageTarget: Three.Vector3
  private readonly delta: Three.Vector3
  private readonly center: Three.Vector3
  private readonly up: Three.Vector3
  private readonly collisionRay: Three.Ray
  private readonly collisionBox: Three.Box3
  private readonly worldOrigin: Three.Vector3
  private readonly worldTarget: Three.Vector3
  private readonly contact: Three.Vector3
  private readonly tint: Three.Color
  private disposed = false

  constructor(private readonly lib: Cinema2ThreeLibrary, private readonly parent: Three.Object3D, count = 2, private readonly main = false) {
    const T = lib.THREE
    this.camera = new T.Vector3(); this.cameraTarget = new T.Vector3(); this.previous = new T.Vector3(); this.stageTarget = new T.Vector3(); this.delta = new T.Vector3(); this.center = new T.Vector3()
    this.collisionRay=new T.Ray();this.collisionBox=new T.Box3();this.worldOrigin=new T.Vector3();this.worldTarget=new T.Vector3();this.contact=new T.Vector3()
    this.up = new T.Vector3(0, 1, 0); this.tint = new T.Color()
    const ray = new T.CylinderGeometry(1, 1, 1, 8), ring = new T.TorusGeometry(1, .055, 6, 32), spark = new T.BoxGeometry(1, 1, 1)
    this.geometries.push(ray, ring, spark)
    for (let i = 0; i < count; i++) {
      const group = new T.Group(); group.name = `lil-boy-${main ? 'main-' : ''}lasers-${i}`; parent.add(group)
      const hot = new T.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
      const haze = hot.clone()
      const beam = new T.Group(); beam.name = 'lil-boy-laser-ray'; group.add(beam)
      const core = new T.Mesh(ray, hot); core.scale.set(.014, 1, .014); beam.add(core)
      const sheath = new T.Mesh(ray, haze); sheath.scale.set(.055, 1, .055); beam.add(sheath)
      const muzzle = new T.Mesh(ring, hot); muzzle.name = 'lil-boy-laser-muzzle'; group.add(muzzle)
      const impact = new T.Group(); impact.name = 'lil-boy-laser-impact'; group.add(impact)
      impact.add(new T.Mesh(ring, hot))
      const sparks = Array.from({ length: 8 }, () => { const m = new T.Mesh(spark, hot); impact.add(m); return m })
      this.lanes.push({ group, beam, muzzle, impact, sparks, hot, haze, origin: new T.Vector3(), target: new T.Vector3(), blocked:false,renderTarget:new T.Vector3(),state: lilBoySentinelAttack(0, i ? 1 : -1), power: 0 })
    }
  }

  private destination(shot: number, side: number, out: Three.Vector3, p: LilBoyPerformance) {
    const cue=p.program,r=p.response
    this.cameraTarget.copy(this.camera).add(this.delta.set(-side*.18,side*.09,-1.1))
    if (((shot % 3) + 3) % 3 === 0) return out.copy(this.cameraTarget)
    const route = ((shot % 4) + 4) % 4
    out.set([side * 6, -side * 5, side * 5, -side * 4][route]!, [2.6, -2.3, 2, -1.7][route]!, [1.5, -2, 3, 1][route]!)
    out.y=Math.max(-2.6,Math.min(3.5,out.y+cue.targetY+.3*(r.phrase??0)))
    out.lerp(this.stageTarget.set(-side*5,side*.9+cue.targetY,1.8+.2*(r.section??0)),cue.cross)
    out.lerp(this.stageTarget.set(side*(4.5+.6*Math.sin(p.phase*.5)),2*Math.sin(p.phase*.35+side)+cue.targetY,2.5),cue.sweep)
    return out.lerp(this.cameraTarget,cue.camera)
  }

  aim(index: number, p: LilBoyPerformance, side: number, camera?: LilBoyWorldCamera) {
    const lane = this.lanes[index]!, state = lane.state = lilBoySentinelAttack(p.phase, side),r=p.response,cue=p.program
    const musicWeight=p.musicPresent?(.35+.65*(r.energy??0))*(1-.55*(r.vocal??0))*(1-.95*(r.silence??0)):.3
    const accent=this.main?Math.min(1,(index===0?(r.snare??0):((r.kick??0)+(r.downbeat??0)*.6))+.65*(r.drop??0)):Math.min(1,(r.snare??0)*.8+(r.downbeat??0)*.35+(r.drop??0)*.75)
    const clockFire=this.main?0:state.fire*musicWeight
    if(accent>clockFire){state.fire=accent;state.progress=Math.max(.05,Math.min(.98,1-accent*.75))}else state.fire=clockFire
    if(!this.main&&cue.barrage>.5&&state.age>1.3&&state.age<1.65){state.progress=(state.age-1.3)/.35;state.fire=Math.max(state.fire,Math.sin(state.progress*Math.PI)*musicWeight*cue.barrage)}
    state.charge=Math.max(state.charge*musicWeight,cue.charge*.6+(r.build??0)*.3)
    state.camera=state.camera||cue.camera>.5
    if(p.safety===0||!p.performing||p.taunting){state.fire=0;state.charge=0}

    this.camera.fromArray(camera?.position ?? LIL_BOY_CAMERA.position)
    this.parent.updateWorldMatrix(true, false); this.parent.worldToLocal(this.camera)
    this.destination(state.shot - 1, side, this.previous,p); this.destination(state.shot, side, lane.target,p)
    const blend = clamp(state.age / .22)
    lane.target.lerpVectors(this.previous, lane.target, blend * blend * (3 - 2 * blend))
    return { target: lane.target, ...state }
  }

  draw(index: number, p: LilBoyPerformance, origin: Three.Vector3, blocker?: Three.Box3) {
    const lane = this.lanes[index]!, { fire, progress, charge } = lane.state
    const permitted = p.performing&&p.safety>0&&(this.main?p.on('main-lasers')&&p.musicPresent:p.on('sentinels-visible')&&p.on('sentinel-lasers'))
    const power = lane.power = permitted ? p.n('laser-power', .75) * p.n('intensity', .85) * p.n(this.main?'panel-lights':'sentinel-lights',this.main?.7:.75) : 0
    lane.group.visible = power > 0
    lane.origin.copy(origin);lane.renderTarget.copy(lane.target);lane.blocked=false
    if(blocker&&power>0){
      this.parent.localToWorld(this.worldOrigin.copy(origin));this.parent.localToWorld(this.worldTarget.copy(lane.target))
      this.delta.subVectors(this.worldTarget,this.worldOrigin);const length=this.delta.length();this.delta.normalize()
      this.collisionRay.set(this.worldOrigin,this.delta);this.collisionBox.copy(blocker).expandByScalar(.12+.06*p.n('laser-width',1,.35,2))
      if(this.collisionBox.containsPoint(this.worldOrigin)){lane.renderTarget.copy(origin);lane.blocked=true}
      else if(this.collisionRay.intersectBox(this.collisionBox,this.contact)&&this.worldOrigin.distanceTo(this.contact)<length){
        this.contact.addScaledVector(this.delta,-.035);this.parent.worldToLocal(this.contact);lane.renderTarget.copy(this.contact);lane.blocked=true
      }
    }
    const color = p.color('glow'); this.tint.setRGB(color[0]!, color[1]!, color[2]!, this.lib.THREE.SRGBColorSpace)
    lane.hot.color.copy(this.tint).multiplyScalar(power * 16)
    lane.hot.opacity = Math.max(fire, charge * .45)
    lane.haze.color.copy(this.tint).multiplyScalar(power * 4); lane.haze.opacity = fire * .22
    const width = p.n('laser-width', 1, .35, 2)
    this.delta.subVectors(lane.renderTarget, origin)
    const distance = this.delta.length(); this.delta.normalize()
    const head = Math.min(1, progress / .32), tail = clamp((progress - .42) / .58)
    this.center.copy(origin).addScaledVector(this.delta, distance * (head + tail) / 2)
    lane.beam.position.copy(this.center); lane.beam.quaternion.setFromUnitVectors(this.up, this.delta)
    lane.beam.scale.set(width, Math.max(.001, distance * (head - tail)), width)
    lane.beam.visible = fire > .001 && distance > .01
    lane.muzzle.position.copy(origin); lane.muzzle.lookAt(lane.renderTarget)
    lane.muzzle.scale.setScalar((.10 + fire * .17 + charge * .08) * width); lane.muzzle.visible = fire > 0 || charge > 0
    lane.impact.position.copy(lane.renderTarget); lane.impact.lookAt(origin)
    const arrival = clamp((progress - .32) / .68)
    lane.impact.visible = fire > 0 && arrival > 0
    // Near-lens impacts stay compact in screen space; stage impacts retain their world scale.
    const impactScale = lane.blocked ? .2 : lane.state.camera ? .16 : 1
    const detail=1+.2*(p.response.air??0)
    const size = (.045 + arrival * .32) * width * impactScale * detail
    lane.impact.children[0]!.scale.setScalar(size)
    lane.sparks.forEach((spark, i) => {
      const angle = i * Math.PI / 4 + lane.state.shot * .73, radius = arrival * (.20 + (i % 3) * .12) * impactScale * detail
      spark.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -.05 * arrival)
      spark.scale.set(.012 * width * impactScale, (.045 + arrival * .08) * width * impactScale, .012 * width * impactScale); spark.rotation.z = angle - Math.PI / 2
    })
  }

  clipAgainst(p:LilBoyPerformance,blocker:Three.Box3){for(let i=0;i<this.lanes.length;i++)this.draw(i,p,this.lanes[i]!.origin,blocker)}

  retarget(index:number,target:Three.Vector3){this.lanes[index]!.target.copy(target)}

  inspect() {
    return this.lanes.map(l => ({ visible: l.group.visible, firing: l.group.visible && l.beam.visible, charging:l.group.visible&&l.state.charge>.01,blocked:l.blocked,camera: l.state.camera, shot: l.state.shot, origin: l.origin.toArray(), target: l.renderTarget.toArray(),aimTarget:l.target.toArray(), power: l.power }))
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    for (const l of this.lanes) { l.group.removeFromParent(); l.hot.dispose(); l.haze.dispose() }
    for (const g of this.geometries) g.dispose()
  }
}
