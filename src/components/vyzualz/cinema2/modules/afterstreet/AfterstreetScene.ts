import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
// The alley shares Thunder God's generic merged-geometry builder.
import { ThunderGodBuilder, type ThunderGodMerge } from '../thunderGod/ThunderGodBuilder'
import { createAfterstreetBeam, type AfterstreetBeam } from './AfterstreetBeam'
import { AS_FACADE_Z, buildAfterstreetBlock } from './AfterstreetBlock'
import {
  AFTERSTREET_WINDOWS, AS_FACADE_X, AS_SIGNS, AS_FIRST_FLOOR_Y, AS_FLOODS, AS_FLOOD_X, AS_FLOOD_Y, AS_FLOOD_Z, AS_FLOORS, AS_FLOOR_HEIGHT, AS_LAMP,
  AS_ROAD_SEGMENTS, AS_WALL, AS_WINDOWS, AS_WINDOW_INSET, type AfterstreetSignModel,
} from './AfterstreetDomain'
import { createAfterstreetMaterials, disposeAfterstreetTextures, type AfterstreetTextures } from './AfterstreetMaterials'
import type { AfterstreetPerformance } from './AfterstreetPerformance'
import { AfterstreetRoad } from './AfterstreetRoad'
import { AfterstreetSky, type AfterstreetSkyLook } from './AfterstreetSky'
import { AfterstreetWall, type AfterstreetPaintLook } from './AfterstreetWall'

/**
 * The night alley in native Y-up: a street between two brick facades hung with neon signs, closed by a wall with the typed words sprayed
 * across it under four gooseneck floodlights, with the city and its sky behind (`AfterstreetSky`). Standing structure is merged by material; every window,
 * strip and lamp is an instance, so a frame only changes colors.
 */
export class AfterstreetScene {
  readonly root: Three.Group
  private readonly materials = new Set<Three.Material>()
  private readonly geometries = new Set<Three.BufferGeometry>()
  private readonly instanced: Three.InstancedMesh[] = []
  private readonly windows: Three.InstancedMesh
  private readonly ledges: Three.InstancedMesh
  private readonly road: Three.InstancedMesh
  private readonly lampHeads: Three.InstancedMesh
  private readonly floodLenses: Three.InstancedMesh
  private readonly wall: AfterstreetWall
  private readonly sky: AfterstreetSky
  private readonly pavement: AfterstreetRoad
  private readonly paintLook: AfterstreetPaintLook
  private readonly skyLook: AfterstreetSkyLook
  private readonly signs: { side: -1 | 1; tubes: { material: Three.MeshStandardMaterial; level: number }[] }[] = []
  private readonly lampBeams: AfterstreetBeam[] = []
  private readonly floodBeams: AfterstreetBeam[] = []
  private readonly blueLights: Three.PointLight[] = []
  private readonly pinkLights: Three.PointLight[] = []
  private readonly lampLights: Three.PointLight[] = []
  private readonly floodLights: Three.SpotLight[] = []
  private readonly fills: { light: Three.Light; base: number }[] = []
  private readonly key: Three.DirectionalLight
  private readonly fog: Three.FogExp2
  private fogScene: Three.Scene | null = null
  private previousFog: Three.Scene['fog'] = null
  private readonly dummy: Three.Object3D
  private readonly color: Three.Color
  private readonly blue: Three.Color
  private readonly pink: Three.Color
  private readonly warm: Three.Color
  private readonly paint: Three.Color
  private readonly night: Three.Color
  private readonly glass: Three.Color
  private readonly white: Three.Color
  private disposed = false

  constructor(
    private readonly library: Cinema2ThreeLibrary, merge: ThunderGodMerge, parent: Three.Object3D, private readonly surfaces: AfterstreetTextures,
    models: Readonly<Record<AfterstreetSignModel, Three.Object3D>>,
  ) {
    const T = library.THREE
    this.root = new T.Group(); this.root.name = 'afterstreet-world'; parent.add(this.root)
    this.dummy = new T.Object3D()
    this.color = new T.Color(); this.blue = new T.Color(); this.pink = new T.Color(); this.warm = new T.Color(); this.paint = new T.Color()
    this.night = new T.Color(); this.glass = new T.Color(); this.white = new T.Color(1, 1, 1)
    this.fog = new T.FogExp2(0x141a2c, 0.008)

    const materials = createAfterstreetMaterials(library, surfaces, this.materials)
    const near = new ThunderGodBuilder(library, merge, this.geometries, material => material.userData.uv as number | undefined ?? 1)
    buildAfterstreetBlock(library, near, materials)
    near.build(this.root, true)
    this.pavement = new AfterstreetRoad(library, surfaces.asphalt)
    this.root.add(this.pavement.mesh)

    // ── Windows and other lit families ──────────────────────────────────────
    const lamp = (name: string, color = 0xffffff) => { const m = new T.MeshBasicMaterial({ color }); m.name = name; this.materials.add(m); return m }
    const lit = lamp('neon and lenses')
    const instances = (geometry: Three.BufferGeometry, material: Three.Material, count: number) => {
      this.geometries.add(geometry)
      const mesh = new T.InstancedMesh(geometry, material, count)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false
      for (let i = 0; i < count; i++) mesh.setColorAt(i, this.white)
      this.instanced.push(mesh); this.root.add(mesh)
      return mesh
    }
    const put = (mesh: Three.InstancedMesh, i: number, x: number, y: number, z: number) => {
      this.dummy.position.set(x, y, z); this.dummy.updateMatrix(); mesh.setMatrixAt(i, this.dummy.matrix)
    }
    const pane = new T.BoxGeometry(0.05, 0.96, 0.9), panePosition = pane.getAttribute('position')
    const shade = new Float32Array(panePosition.count * 3)
    // Glass is a little brighter toward the top, where it would catch the sky.
    for (let i = 0; i < panePosition.count; i++) shade.fill(panePosition.getY(i) > 0 ? 1.18 : 0.78, i * 3, i * 3 + 3)
    pane.setAttribute('color', new T.BufferAttribute(shade, 3))
    const glassLamp = lamp('window glass'); glassLamp.vertexColors = true
    // Each room behind the glass has its own curtains, blind and furniture.
    glassLamp.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vRoom = vec3(position.z / 0.9 + 0.5, position.y / 0.96 + 0.5, 0.0);
          #ifdef USE_INSTANCING
            vRoom.z = fract(sin(dot(instanceMatrix[3].yz, vec2(12.9898, 78.233))) * 43758.5453);
          #endif`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float room = vRoom.z, other = fract(room * 7.31), more = fract(room * 23.7);
          float side = min(vRoom.x, 1.0 - vRoom.x);
          float curtain = step(0.45, other) * step(side, 0.1 + more * 0.22);
          diffuseColor.rgb *= mix(1.0, 0.34 + 0.16 * sin(vRoom.x * 70.0), curtain);
          float blind = step(other, 0.45) * step(1.0 - more * 0.75, vRoom.y);
          diffuseColor.rgb *= mix(1.0, 0.3 + 0.45 * step(0.45, fract(vRoom.y * 17.0)), blind);
          float thing = step(vRoom.y, 0.12 + 0.3 * step(0.6, more) * step(abs(vRoom.x - 0.25 - other * 0.5), 0.13));
          diffuseColor.rgb *= mix(1.0, 0.25, thing);
          diffuseColor.rgb *= 0.72 + 0.4 * smoothstep(0.75, 0.05, distance(vRoom.xy, vec2(0.3 + more * 0.4, 0.85)));`)
    }
    glassLamp.customProgramCacheKey = () => 'afterstreet-glass'
    this.windows = instances(pane, glassLamp, AS_WINDOWS)
    for (const w of AFTERSTREET_WINDOWS) put(this.windows, w.index, w.position[0] + w.side * AS_WINDOW_INSET, w.position[1], w.position[2])
    const length = AS_FACADE_Z[0] - AS_FACADE_Z[1], middle = (AS_FACADE_Z[0] + AS_FACADE_Z[1]) / 2
    this.ledges = instances(new T.BoxGeometry(0.05, 0.045, length - 0.3), lit, AS_FLOORS * 2)
    for (let f = 0; f < AS_FLOORS * 2; f++) {
      const side = f < AS_FLOORS ? -1 : 1, floor = f % AS_FLOORS
      put(this.ledges, f, side * (AS_FACADE_X - 0.19), AS_FIRST_FLOOR_Y + floor * AS_FLOOR_HEIGHT - 0.73, middle)
    }
    this.road = instances(new T.BoxGeometry(0.09, 0.03, 1.5), lit, AS_ROAD_SEGMENTS * 2)
    for (let i = 0; i < AS_ROAD_SEGMENTS * 2; i++) put(this.road, i, (i < AS_ROAD_SEGMENTS ? -1 : 1) * 4.7, 0.015, 20.4 - (i % AS_ROAD_SEGMENTS) * 1.72)
    this.lampHeads = instances(new T.CylinderGeometry(0.27, 0.27, 0.035, 20), lit, 2)
    for (const [i, side] of [-1, 1].entries()) put(this.lampHeads, i, side * AS_LAMP.headX, AS_LAMP.headY - 0.06, AS_LAMP.z)
    this.floodLenses = instances(new T.BoxGeometry(0.42, 0.035, 0.26), lit, AS_FLOODS)
    AS_FLOOD_X.forEach((x, i) => put(this.floodLenses, i, x, AS_FLOOD_Y - 0.005, AS_FLOOD_Z))

    // ── Neon signs ──────────────────────────────────────────────────────────
    for (const sign of AS_SIGNS) {
      const model = models[sign.model], holder = new T.Group()
      holder.name = 'afterstreet-sign'; holder.add(model); holder.scale.setScalar(sign.height)
      holder.updateMatrixWorld(true)
      // The model is one unit tall and centred; its own brackets reach to its outer edge, so that edge meets the facade.
      const width = new T.Box3().setFromObject(model).getSize(new T.Vector3()).x
      const x = sign.side * (AS_FACADE_X - width / 2 - (sign.bracket ? 0.18 : 0))
      holder.position.set(x, sign.y, sign.z)
      this.root.add(holder)
      if (sign.bracket) for (const offset of [0.36, -0.22]) {
        const geometry = new T.BoxGeometry(Math.abs(sign.side * AS_FACADE_X - x), 0.045, 0.045)
        const arm = new T.Mesh(geometry, materials.iron)
        arm.position.set((x + sign.side * AS_FACADE_X) / 2, sign.y + offset * sign.height, sign.z - 0.08)
        this.geometries.add(geometry); this.root.add(arm)
      }
      // The cached model is shared, so its materials are copied before their glow is driven.
      const tubes: { material: Three.MeshStandardMaterial; level: number }[] = [], copies = new Map<Three.Material, Three.Material>()
      model.traverse(node => {
        const mesh = node as Three.Mesh
        if (!mesh.isMesh) return
        const copy = (source: Three.Material) => {
          let made = copies.get(source)
          if (!made) {
            made = source.clone(); copies.set(source, made); this.materials.add(made)
            const material = made as Three.MeshStandardMaterial
            // Glow may be a map or, where the map was one flat colour, only a colour.
            if (material.emissiveMap || material.emissive?.getHex() > 0) tubes.push({ material, level: Math.min(2, material.emissiveIntensity) * sign.glow })
          }
          return made
        }
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material)
      })
      this.signs.push({ side: sign.side, tubes })
    }

    // ── Light in the haze ───────────────────────────────────────────────────
    const beam = (list: AfterstreetBeam[], radius: number, reach: number, at: [number, number, number], lean: number) => {
      const cone = createAfterstreetBeam(library, radius, reach)
      cone.mesh.position.set(...at); cone.mesh.rotation.x = lean
      this.geometries.add(cone.geometry); this.materials.add(cone.material); this.root.add(cone.mesh); list.push(cone)
    }
    for (const side of [-1, 1]) beam(this.lampBeams, 1.8, 4.5, [side * AS_LAMP.headX, AS_LAMP.headY - 0.08, AS_LAMP.z], 0)
    for (const x of AS_FLOOD_X) beam(this.floodBeams, 1.2, 3.6, [x, AS_FLOOD_Y - 0.05, AS_FLOOD_Z], 0.32)

    this.wall = new AfterstreetWall(library, surfaces.brick)
    this.root.add(this.wall.mesh)
    this.paintLook = {
      fillLow: new T.Color(), fillHigh: new T.Color(), cloud: new T.Color(), block: new T.Color(), key: new T.Color(), highlight: new T.Color(),
      glow: 0, sweep: 0, sweepGain: 0, outlineLeft: 0, outlineRight: 0, climb: 0, checker: 0, checkerPhase: 0, drop: 0,
    }
    this.sky = new AfterstreetSky(library, merge, this.root, surfaces.brick.color, surfaces.concrete.color)
    this.skyLook = {
      timeSec: 0, beat: 0, blue: this.blue, pink: this.pink, warm: this.warm, night: this.night,
      bass: 0, mid: 0, high: 0, energy: 0, downbeat: 0, drop: 0, dimmer: 1, haze: 0,
    }

    // ── Lighting ────────────────────────────────────────────────────────────
    const fill = (light: Three.Light) => { this.root.add(light); this.fills.push({ light, base: light.intensity }) }
    fill(new T.HemisphereLight(0x7486c4, 0x0e0b14, 0.08))
    this.key = new T.DirectionalLight(0x9fb2ff, 0.08); this.key.position.set(2, 14, 9); this.key.target.position.set(0, 1, 1)
    this.key.shadow.mapSize.set(2048, 2048)
    Object.assign(this.key.shadow.camera, { left: -11, right: 11, top: 12, bottom: -12, near: 2, far: 42 })
    this.key.shadow.bias = -0.0005; this.key.shadow.normalBias = 0.03
    this.root.add(this.key.target); fill(this.key)
    const point = (at: [number, number, number], range: number, list: Three.PointLight[]) => {
      const light = new T.PointLight(0xffffff, 0, range, 2); light.position.set(...at); this.root.add(light); list.push(light); return light
    }
    for (const [x, y, z] of [[-4.6, 4.4, 4.4], [-3.6, 4.2, 12]] as const) { point([x, y, z], 22, this.blueLights); point([-x, y, z], 22, this.pinkLights) }
    for (const side of [-1, 1]) point([side * AS_LAMP.headX, AS_LAMP.headY - 0.3, AS_LAMP.z], 9, this.lampLights)
    for (const x of AS_FLOOD_X) {
      const spot = new T.SpotLight(0xffffff, 0, 11, 0.74, 0.8, 1.6)
      spot.position.set(x, AS_FLOOD_Y - 0.05, AS_FLOOD_Z); spot.target.position.set(x, 2.4, AS_WALL.z)
      this.root.add(spot, spot.target); this.floodLights.push(spot)
    }
  }

  get ready() { return !this.disposed }

  prepareRender(renderer: Three.WebGLRenderer, scene: Three.Scene) {
    if (this.fogScene !== scene) { this.fogScene = scene; this.previousFog = scene.fog }
    scene.fog = this.fog
    // The bridge only enables shadows for its own light rig; the key light here casts its own.
    renderer.shadowMap.enabled = this.key.castShadow
  }

  apply(look: AfterstreetPerformance, quality: string) {
    if (this.disposed) return
    const T = this.library.THREE, palette = look.palette, field = look.field
    const tint = (color: Three.Color, c: readonly number[], scale = 1) => color.setRGB(c[0]!, c[1]!, c[2]!, T.SRGBColorSpace).multiplyScalar(scale)
    tint(this.blue, palette.blue); tint(this.pink, palette.pink); tint(this.warm, palette.warm); tint(this.paint, palette.paint)
    tint(this.night, palette.sky); tint(this.glass, palette.sky, 0.65)
    // Unchanged from the default upward; below it Master Intensity fades every emitter toward unlit glass.
    const dimmer = Math.min(1, look.intensity / 0.6), gain = 0.25 + look.intensity, engage = look.engage
    const lamp = (base: Three.Color, level: number, hot: number, rest: number) =>
      this.color.copy(base).multiplyScalar(rest + Math.max(0, Math.min(1, level)) * hot * gain).multiplyScalar(dimmer)

    for (const w of AFTERSTREET_WINDOWS) {
      const level = Math.min(1, field.windows[w.index]! * look.windowLight)
      this.color.copy(this.glass)
      // The small hours: a few rooms are still up, most have only a lamp left on.
      if (w.warm) this.color.lerp(this.warm, Math.min(1, look.warmWindows * 1.6) * dimmer * (w.index % 3 === 0 ? 0.42 : 0.07))
      if (level > 0.001) {
        const side = w.side < 0 ? this.blue : this.pink
        this.color.lerp(side, Math.min(1, level * 1.25) * dimmer).multiplyScalar(1 + level * level * gain * 1.5 * dimmer)
      }
      this.windows.setColorAt(w.index, this.color)
    }
    for (let f = 0; f < AS_FLOORS * 2; f++) this.ledges.setColorAt(f, lamp(f < AS_FLOORS ? this.blue : this.pink, field.ledges[f]! * look.neon, 1.1, 0.025))
    for (let i = 0; i < AS_ROAD_SEGMENTS * 2; i++) this.road.setColorAt(i, lamp(i < AS_ROAD_SEGMENTS ? this.blue : this.pink, field.road[i]! * look.neon, 1.6, 0.05))
    for (let i = 0; i < 2; i++) this.lampHeads.setColorAt(i, this.color.setRGB(1, 0.86, 0.62).multiplyScalar(0.3 + field.lamps * 2.4 * dimmer))
    for (const beam of this.lampBeams) { beam.color.setRGB(1, 0.8, 0.52); beam.strength = 0.22 * field.lamps * dimmer * (0.4 + look.haze * 2) }

    // Floodlights: warm white, leaning blue on the left of the wall and pink on the right.
    for (let i = 0; i < AS_FLOODS; i++) {
      const level = field.floods[i]! * look.floodLight
      this.color.setRGB(1, 0.9, 0.76).lerp(i < AS_FLOODS / 2 ? this.blue : this.pink, 0.35)
      this.floodLights[i]!.color.copy(this.color)
      this.floodLights[i]!.intensity = (0.4 + level * 9 * gain) * dimmer * Math.min(1, look.floodLight * 4)
      this.floodBeams[i]!.color.copy(this.color)
      this.floodBeams[i]!.strength = level * 0.22 * dimmer * (0.4 + look.haze * 2)
      this.floodLenses.setColorAt(i, this.color.multiplyScalar((0.15 + level * 2.6) * dimmer))
    }

    // Signs buzz at rest and brighten with their side of the street; one has a loose tube.
    this.signs.forEach((sign, i) => {
      const side = sign.side < 0 ? field.left : field.right
      const loose = i === 1 && Math.sin(look.textClockSec * 23) + Math.sin(look.textClockSec * 7.3) > 1.55 ? 0.25 : 1
      for (const tube of sign.tubes) tube.material.emissiveIntensity = tube.level * (0.75 + side * look.neon * 0.9) * loose * dimmer
    })

    // The piece takes the next colourway with each section.
    const paint = this.paintLook
    const ways = [
      [this.pink, this.warm, this.blue, this.blue, this.paint],
      [this.blue, this.paint, this.pink, this.pink, this.warm],
      [this.warm, this.pink, this.blue, this.pink, this.paint],
    ] as const
    const [low, high, cloud, block, key] = ways[look.colourway]!
    paint.fillLow.copy(low); paint.fillHigh.copy(high); paint.cloud.copy(cloud).multiplyScalar(0.4); paint.block.copy(block).multiplyScalar(0.1)
    paint.key.copy(key); paint.highlight.copy(this.paint)
    paint.glow = field.letters * look.textGlow * 0.28 * dimmer
    paint.sweep = field.sweep; paint.sweepGain = field.sweepGain * look.textGlow * dimmer
    paint.outlineLeft = field.outlineLeft * look.textGlow * dimmer; paint.outlineRight = field.outlineRight * look.textGlow * dimmer
    paint.climb = field.climb * dimmer; paint.checker = field.checker * look.textGlow * dimmer; paint.checkerPhase = Math.floor(look.beat)
    paint.drop = field.blacklight * look.textGlow * dimmer
    this.wall.set(look.lines, look.textSize, look.textClockSec, look.textTransitions)
    this.wall.apply(paint, look.textClockSec)

    const sky = this.skyLook, signals = look.signals
    sky.timeSec = look.textClockSec; sky.beat = look.beat; sky.dimmer = dimmer; sky.haze = look.haze
    sky.bass = signals.bass * engage; sky.mid = signals.mid * engage; sky.high = signals.high * engage; sky.energy = signals.energy * engage
    sky.downbeat = signals.downbeat * engage; sky.drop = signals.drop * engage
    this.sky.apply(sky)
    this.pavement.apply(look.wet, quality)

    // Blue from the left, pink from the right: they light the facades and spill onto the ends of the wall.
    this.blueLights.forEach((light, i) => { light.color.copy(this.blue); light.intensity = (i ? 1.2 + field.left * 12 * look.neon : 0.3 + field.left * 6 * look.neon) * gain * dimmer })
    this.pinkLights.forEach((light, i) => { light.color.copy(this.pink); light.intensity = (i ? 1.2 + field.right * 12 * look.neon : 0.3 + field.right * 6 * look.neon) * gain * dimmer })
    this.lampLights.forEach(light => { light.color.setRGB(1, 0.8, 0.55); light.intensity = 13 * field.lamps * dimmer })
    for (const { light, base } of this.fills) light.intensity = base * (0.5 + 0.5 * engage) * (0.7 + 0.4 * look.intensity)

    tint(this.fog.color, palette.sky, 0.75)
    this.fog.density = 0.004 + look.haze * 0.02
    // The low tier drops the shadow map.
    this.key.castShadow = quality !== 'low'

    for (const mesh of this.instanced) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }

  get letterCount() { return this.wall.letters }
  get reflectionBytes() { return this.pavement.reflectionBytes }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.fogScene?.fog === this.fog) this.fogScene.fog = this.previousFog
    this.fogScene = null
    this.wall.dispose()
    this.sky.dispose()
    this.pavement.dispose()
    this.key.shadow.map?.dispose()
    this.instanced.forEach(mesh => mesh.dispose())
    this.geometries.forEach(geometry => geometry.dispose())
    this.materials.forEach(material => material.dispose())
    disposeAfterstreetTextures(this.surfaces)
    this.root.removeFromParent()
  }
}
