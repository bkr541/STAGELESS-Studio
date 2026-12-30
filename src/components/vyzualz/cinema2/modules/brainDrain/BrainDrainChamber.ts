/**
 * The activation chamber around the android: the owner-supplied model, its lights and the air in it. The model is authored in metres with its
 * floor at the origin; here it is scaled and lowered so the android floats above the platform. The caller owns disposal through `geo` and `mat`.
 */
import type * as Three from 'three'
import { createBrainDrainArms } from './BrainDrainArms'
import { BRAIN_DRAIN_HERO_LIFT } from './BrainDrainDomain'

export const BRAIN_DRAIN_CHAMBER_SCALE = 2.75
/** Height in the chamber, in its own metres, of the scene's origin: high enough that the android's feet clear the platform. */
const FLOAT_HEIGHT = 2.64

/** A point given in the chamber's metres, in scene units. */
export const brainDrainChamberPoint = (x: number, y: number, z: number) =>
  [x * BRAIN_DRAIN_CHAMBER_SCALE, (y - FLOAT_HEIGHT) * BRAIN_DRAIN_CHAMBER_SCALE, z * BRAIN_DRAIN_CHAMBER_SCALE] as const

export interface BrainDrainChamberDrive {
  /** Overall level: master intensity less silence. */
  gain: number
  /** The Chamber Light slider. */
  light: number
  charge: number
  release: number
  hit: number
  energy: number
  bass: number
  mid: number
  high: number
  time: number
}

type Tone = 'primary' | 'secondary' | 'accent'
/** The model's light-emitting materials: which palette color each takes and how brightly it burns at rest. */
const EMITTERS: Readonly<Record<string, { tone: Tone; level: number; band: 'bass' | 'mid' | 'high' | 'energy' }>> = {
  green: { tone: 'primary', level: .6, band: 'bass' },
  mint: { tone: 'primary', level: .55, band: 'mid' },
  white: { tone: 'accent', level: .35, band: 'high' },
  dim: { tone: 'secondary', level: .4, band: 'energy' },
  screen: { tone: 'primary', level: .05, band: 'high' },
}

export function createBrainDrainChamber(T: typeof Three, model: Three.Object3D, geo: <G extends Three.BufferGeometry>(g: G) => G, mat: <M extends Three.Material>(m: M) => M) {
  const group = new T.Group(); group.name = 'brain-drain-chamber'
  const scale = BRAIN_DRAIN_CHAMBER_SCALE, floor = brainDrainChamberPoint(0, .39, 0)[1]
  model.scale.setScalar(scale); model.position.y = -FLOAT_HEIGHT * scale; group.add(model)

  // Everything behind the android, as seen from whichever camera is live, falls away toward black, so its whole silhouette reads first.
  const focus = { value: new T.Vector3(0, BRAIN_DRAIN_HERO_LIFT, 0) }
  const stageBehindAndroid = (material: Three.MeshStandardMaterial) => {
    material.onBeforeCompile = shader => {
      shader.uniforms.uBrainFocus = focus
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBrainFocus;')
        .replace('#include <opaque_fragment>', `
          vec3 brainFocus=(viewMatrix*vec4(uBrainFocus,1.)).xyz;
          vec3 brainAt=-vViewPosition;
          // Where this point lands on a plane through the android, measured from its centre.
          vec2 brainOff=brainAt.xy*(brainFocus.z/brainAt.z)-brainFocus.xy;
          float brainCentre=1.-smoothstep(.75,1.7,length(brainOff/vec2(6.5,9.)));
          float brainBehind=smoothstep(-2.5,2.,brainFocus.z-brainAt.z);
          outgoingLight*=1.-.86*brainCentre*brainBehind;
          #include <opaque_fragment>`)
    }
    material.customProgramCacheKey = () => 'brain-drain-chamber-focus'
  }

  // Materials are copied so the cached model is never altered by this instance's color or light.
  const emitters: { material: Three.MeshStandardMaterial; spec: (typeof EMITTERS)[string] }[] = []
  let meshes = 0
  model.traverse(object => {
    const mesh = object as Three.Mesh
    if (!mesh.isMesh) return
    meshes++
    const material = mat((mesh.material as Three.MeshStandardMaterial).clone()); mesh.material = material
    const spec = EMITTERS[material.name]
    stageBehindAndroid(material)
    // Darkened surfaces keep the room in shadow, so its own lights pick out edges and the android stays the brightest thing in it.
    if (spec) { material.color.multiplyScalar(.12); emitters.push({ material, spec }) }
    else material.color.multiplyScalar(.36)
  })
  if (!meshes) throw Error('BRAIN DRAIN requires its prepared activation chamber.')
  // Cut after the materials are prepared, so an arm shares the look of the mesh it came from.
  const arms = createBrainDrainArms(T, model, geo)

  const lamp = (x: number, y: number, z: number, distance: number) => {
    const light = new T.PointLight(0xffffff, 0, distance, 1.7); light.position.set(x, y, z); group.add(light); return light
  }
  const lamps = {
    reactor: lamp(0, 10, -6, 34), key: lamp(-7, 7.5, 11, 40), left: lamp(-13, 2, -3, 30), right: lamp(13, 2, -3, 30),
    platform: lamp(0, floor + 1.4, -3, 16), tunnel: lamp(0, -.5, -24, 30),
  }

  const white = new T.Color(0xffffff), keyColor = new T.Color(0xc7dbd6)
  const clock = { value: 0 }
  const additive = (vertexShader: string, fragmentShader: string, uniforms: Record<string, Three.IUniform>) =>
    mat(new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }))
  const haze = { uColor: { value: new T.Color(0x39ff14) }, uStrength: { value: .1 }, uTime: clock }

  // Light falling from the reactor: a soft column that fades at its edges and toward the floor, with slow bands drifting down it.
  const top = brainDrainChamberPoint(0, 6.2, 0)[1], height = top - floor
  const shaft = new T.Mesh(geo(new T.CylinderGeometry(5.8, 8.6, height, 64, 1, true)), additive(
    `varying vec2 vUv;varying vec3 vNormalView;varying vec3 vView;
     void main(){vUv=uv;vec4 view=modelViewMatrix*vec4(position,1.);vNormalView=normalize(normalMatrix*normal);vView=-view.xyz;gl_Position=projectionMatrix*view;}`,
    `uniform vec3 uColor;uniform float uStrength;uniform float uTime;varying vec2 vUv;varying vec3 vNormalView;varying vec3 vView;
     void main(){float edge=pow(abs(dot(normalize(vNormalView),normalize(vView))),2.6);
       float fall=smoothstep(0.,.35,vUv.y)*(.25+.75*vUv.y*vUv.y);
       float ray=.72+.28*sin(vUv.x*75.4+sin(vUv.x*31.4)*2.+uTime*.12)*sin(vUv.x*44.+uTime*.07);
       float band=.85+.15*sin(vUv.y*26.+uTime*1.4);
       gl_FragColor=vec4(uColor*uStrength*edge*fall*ray*band,1.);}`, haze))
  shaft.position.set(0, floor + height / 2, -.6); group.add(shaft)

  // A pool of light on the platform below the android.
  const pool = { uColor: haze.uColor, uStrength: { value: .4 } }
  const glow = new T.Mesh(geo(new T.CircleGeometry(7.4, 72).rotateX(-Math.PI / 2)), additive(
    'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    `uniform vec3 uColor;uniform float uStrength;varying vec2 vUv;
     void main(){float r=length(vUv-.5)*2.;float a=pow(max(0.,1.-r),2.2)+.5*exp(-pow((r-.62)*14.,2.));
       gl_FragColor=vec4(uColor*uStrength*a,1.);}`, pool))
  glow.position.set(0, floor + .06, 0); group.add(glow)

  // Dust hanging in the light. Positions come from fixed sequences, so every run shows the same motes.
  const count = 650, positions = new Float32Array(count * 3), seeds = new Float32Array(count)
  const sequence = (i: number, step: number) => (.5 + i * step) % 1
  for (let i = 0; i < count; i++) {
    positions.set([(sequence(i, .7548776662) - .5) * 26, floor + sequence(i, .5698402909) * height, -14 + sequence(i, .6180339887) * 24], i * 3)
    seeds[i] = sequence(i, .3819660113)
  }
  const dustGeometry = geo(new T.BufferGeometry())
  dustGeometry.setAttribute('position', new T.BufferAttribute(positions, 3)); dustGeometry.setAttribute('seed', new T.BufferAttribute(seeds, 1))
  const dust = { uColor: haze.uColor, uStrength: { value: .5 }, uTime: clock }
  const motes = new T.Points(dustGeometry, additive(
    `attribute float seed;uniform float uTime;varying float vGlow;
     void main(){vec3 p=position;p.x+=sin(uTime*.11+seed*40.)*.7;p.y+=sin(uTime*.07+seed*17.)*.9;
       vec4 view=modelViewMatrix*vec4(p,1.);vGlow=.35+.65*fract(seed*7.3);
       gl_PointSize=min(7.,(18.+34.*fract(seed*3.1))/-view.z);gl_Position=projectionMatrix*view;}`,
    `uniform vec3 uColor;uniform float uStrength;varying float vGlow;
     void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(mix(uColor,vec3(1.),.45)*uStrength*vGlow*a*a,1.);}`, dust))
  motes.frustumCulled = false; group.add(motes)

  return {
    group, meshes, arms,
    /** `tint` copies a palette color into the target. */
    update(drive: BrainDrainChamberDrive, tint: (target: Three.Color, tone: Tone) => void) {
      const { gain, light, charge, release, hit, energy, bass, mid, high, time } = drive
      const level = gain * light / (.72 * .6), surge = 1 + .35 * charge + .9 * release
      const bands = { bass, mid, high, energy }
      for (const { material, spec } of emitters) {
        tint(material.emissive, spec.tone)
        if (spec.tone === 'accent') material.emissive.lerp(white, .45)
        material.emissiveIntensity = spec.level * level * (.8 + .7 * bands[spec.band] + .35 * hit) * surge
      }
      const set = (lampLight: Three.PointLight, tone: Tone | null, intensity: number) => {
        if (tone) tint(lampLight.color, tone); else lampLight.color.copy(keyColor)
        lampLight.intensity = intensity * level
      }
      set(lamps.reactor, 'primary', 24 * (1 + .5 * hit) * surge)
      set(lamps.key, null, 9)
      set(lamps.left, 'primary', 18 * (1 + .8 * bass))
      set(lamps.right, 'primary', 18 * (1 + .8 * mid))
      set(lamps.platform, 'primary', 5 * surge)
      set(lamps.tunnel, 'primary', 9 * (1 + .6 * energy))
      clock.value = time
      tint(haze.uColor.value, 'primary')
      haze.uStrength.value = .01 * level * (1 + .5 * charge + 1.2 * release + .3 * hit)
      pool.uStrength.value = .05 * level * surge
      dust.uStrength.value = .28 * level * (1 + .6 * release)
    },
  }
}
