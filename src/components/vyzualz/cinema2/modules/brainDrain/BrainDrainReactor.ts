/**
 * The chest reactor: opaque machined hardware standing proud of the chest, around a solid energy orb. It faces +Z and is about .47 units in
 * radius. The caller owns disposal through `geo` and `mat`, tints the materials and drives `update`.
 */
import type * as Three from 'three'

const TAU = Math.PI * 2
/** Radius and depth of the drum's stepped face, from the back centre round to the well under the orb. */
const DRUM: readonly (readonly [number, number])[] = [
  [0, -.1], [.4, -.1], [.465, .02], [.465, .11], [.44, .14], [.398, .14], [.386, .095], [.338, .095], [.326, .15], [.292, .15], [.278, .06],
  [.168, .06], [.158, .13], [.132, .13], [.12, .09], [0, .09],
]
export const BRAIN_DRAIN_ORB_RADIUS = .166

export interface BrainDrainReactorMotion {
  /** Accumulated turn of the moving rings, in radians. */
  spin: number
  /** 0 at rest, 1 vented open, below 0 clamped down. */
  open: number
  /** Orb swell, 0 at rest. */
  pulse: number
  /** Seconds that drive the plasma. */
  time: number
}

export function createBrainDrainReactor(T: typeof Three, geo: <G extends Three.BufferGeometry>(g: G) => G, mat: <M extends Three.Material>(m: M) => M) {
  const group = new T.Group()
  const steel = mat(new T.MeshStandardMaterial({ color: 0xa8b4b8, metalness: .95, roughness: .24 }))
  const dark = mat(new T.MeshStandardMaterial({ color: 0x39464a, metalness: .9, roughness: .4, flatShading: true }))
  const glow = mat(new T.MeshBasicMaterial({ color: 0x22ff44 }))
  const add = (geometry: Three.BufferGeometry, material: Three.Material, parent: Three.Object3D = group) => {
    const mesh = new T.Mesh(geo(geometry), material); parent.add(mesh); return mesh
  }
  const ring = (radius: number, tube: number, z: number, material: Three.Material, arc = TAU, turn = 0, parent: Three.Object3D = group) => {
    const mesh = add(new T.TorusGeometry(radius, tube, 10, 96, arc), material, parent); mesh.position.z = z; mesh.rotation.z = turn; return mesh
  }
  const around = (geometry: Three.BufferGeometry, material: Three.Material, count: number, radius: number, z: number, parent: Three.Object3D = group, offset = 0) => {
    const mesh = new T.InstancedMesh(geo(geometry), material, count), at = new T.Object3D()
    for (let i = 0; i < count; i++) {
      const angle = offset + i * TAU / count
      at.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, z); at.rotation.set(0, 0, angle); at.updateMatrix(); mesh.setMatrixAt(i, at.matrix)
    }
    parent.add(mesh); return mesh
  }

  add(new T.LatheGeometry(DRUM.map(([r, z]) => new T.Vector2(r, z)), 96).rotateX(Math.PI / 2), dark)
  ring(.452, .016, .128, steel)
  ring(.332, .007, .15, steel)
  const bolts = around(new T.CylinderGeometry(.014, .017, .022, 6).rotateX(Math.PI / 2), steel, 18, .42, .148)

  // The grille in the well: a lit channel seen between thin radial vanes.
  ring(.222, .03, .055, glow)
  const vanes = around(new T.BoxGeometry(.108, .012, .05), steel, 30, .222, .09)
  ring(.222, .006, .12, dark)

  // A toothed ring turning in the outer channel.
  const gear = new T.Group(); group.add(gear)
  const teeth = new T.Shape(), count = 40
  for (let i = 0; i < count * 4; i++) {
    const angle = i * TAU / (count * 4), radius = i % 4 < 2 ? .381 : .357
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
    if (i) teeth.lineTo(x, y); else teeth.moveTo(x, y)
  }
  teeth.holes.push(new T.Path().absarc(0, 0, .342, 0, TAU, true))
  add(new T.ExtrudeGeometry(teeth, { depth: .035, bevelEnabled: false, curveSegments: 64 }), steel, gear).position.z = .098

  // Six armored clamps over the rim, each with a lit slit and two pins. They slide outward when the reactor vents.
  const plate = new T.Shape(), half = .2
  plate.absarc(0, 0, .472, -half * .72, half * .72, false); plate.absarc(0, 0, .3, half, -half, true); plate.closePath()
  const plateGeometry = geo(new T.ExtrudeGeometry(plate, { depth: .032, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 2, curveSegments: 12 }))
  const slit = geo(new T.BoxGeometry(.075, .014, .01)), pin = geo(new T.CylinderGeometry(.011, .011, .02, 12).rotateX(Math.PI / 2))
  const clamps = Array.from({ length: 6 }, (_, i) => {
    const angle = i * TAU / 6 + Math.PI / 6, clamp = new T.Group(); clamp.rotation.z = angle; group.add(clamp)
    const slide = new T.Group(); clamp.add(slide)
    const body = new T.Mesh(plateGeometry, dark); body.position.z = .156; slide.add(body)
    const light = new T.Mesh(slit, glow); light.position.set(.385, 0, .204); slide.add(light)
    for (const side of [-1, 1]) { const stud = new T.Mesh(pin, steel); stud.position.set(.425, side * .045, .208); slide.add(stud) }
    return slide
  })

  // Lit arcs on the inner shelf.
  for (let i = 0; i < 3; i++) ring(.31, .008, .153, glow, TAU / 3 - .5, i * TAU / 3 + .25)

  // Collar and three curved prongs gripping the orb.
  ring(.146, .02, .136, steel)
  const collar = new T.Group(); group.add(collar)
  const claw = new T.CatmullRomCurve3([new T.Vector3(.196, 0, .12), new T.Vector3(.208, 0, .27), new T.Vector3(.165, 0, .365), new T.Vector3(.11, 0, .39)])
  const prong = geo(new T.TubeGeometry(claw, 24, .016, 8)), tip = geo(new T.SphereGeometry(.022, 12, 8))
  for (let i = 0; i < 3; i++) {
    const arm = new T.Group(); arm.rotation.z = i * TAU / 3 + Math.PI / 2; collar.add(arm)
    arm.add(new T.Mesh(prong, steel))
    const end = new T.Mesh(tip, dark); end.position.set(.11, 0, .39); arm.add(end)
  }

  // The orb is an opaque surface with plasma painted into it: nothing behind it shows through.
  const uniforms = { uOrbColor: { value: new T.Color(0x22ff44) }, uOrbHot: { value: new T.Color(0xd8ffd0) }, uOrbTime: { value: 0 }, uOrbPower: { value: 1 } }
  const orbMaterial = mat(new T.MeshBasicMaterial({ color: 0xffffff }))
  orbMaterial.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOrbAt;varying vec3 vOrbNormal;varying vec3 vOrbView;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvOrbAt=normalize(position);vOrbNormal=normalize(normalMatrix*normal);vOrbView=-mvPosition.xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uOrbColor;uniform vec3 uOrbHot;uniform float uOrbTime;uniform float uOrbPower;
        varying vec3 vOrbAt;varying vec3 vOrbNormal;varying vec3 vOrbView;
        float orbHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
        float orbNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(orbHash(i),orbHash(i+vec3(1,0,0)),f.x),mix(orbHash(i+vec3(0,1,0)),orbHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(orbHash(i+vec3(0,0,1)),orbHash(i+vec3(1,0,1)),f.x),mix(orbHash(i+vec3(0,1,1)),orbHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
        float orbCloud(vec3 p){return .57*orbNoise(p)+.29*orbNoise(p*2.1+7.)+.14*orbNoise(p*4.3+13.);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 drift=vec3(0.,uOrbTime*.55,uOrbTime*.32);
        vec3 warp=vec3(orbCloud(vOrbAt*2.4+drift),orbCloud(vOrbAt*2.4-drift+4.),orbCloud(vOrbAt*2.4+drift.zxy+9.));
        float cloud=orbCloud(vOrbAt*3.2+warp*2.4-drift.yzx);
        float veins=pow(clamp(1.-abs(orbCloud(vOrbAt*4.6+warp*3.+drift)*2.-1.)*2.2,0.,1.),2.);
        float facing=abs(dot(normalize(vOrbNormal),normalize(vOrbView)));
        // Kept mostly below full brightness so tone mapping leaves it green; only the veins run hot.
        vec3 orb=uOrbColor*((.14+.56*pow(facing,1.4))*(.55+.8*smoothstep(.34,.72,cloud))+.55*pow(1.-facing,3.));
        orb+=mix(uOrbColor,uOrbHot,.3)*(veins*.6*(.35+.65*facing)+pow(facing,6.)*.34);
        diffuseColor.rgb=orb*uOrbPower;`)
  }
  orbMaterial.customProgramCacheKey = () => 'brain-drain-orb'
  const orb = add(new T.SphereGeometry(BRAIN_DRAIN_ORB_RADIUS, 64, 48), orbMaterial)
  orb.position.z = .2; orb.name = 'brain-drain-core-orb'

  return {
    group, steel, dark, glow, orb: uniforms,
    instances: [bolts, vanes],
    /** How far out each clamp and the orb's skin currently sit, for inspection. */
    radii: () => [...clamps.map(clamp => 1 + clamp.position.x), orb.scale.x],
    update({ spin, open, pulse, time }: BrainDrainReactorMotion) {
      gear.rotation.z = spin
      collar.rotation.z = -spin * .45
      for (const clamp of clamps) clamp.position.x = open * .045
      orb.scale.setScalar(1 + pulse)
      uniforms.uOrbTime.value = time
    },
  }
}
