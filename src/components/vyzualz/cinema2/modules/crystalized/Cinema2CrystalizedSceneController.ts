import type * as Three from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts'
import { Cinema2CrystalizedPerformance } from './Cinema2CrystalizedPerformance'
import { Cinema2CrystalizedField, CRYSTALIZED_FIELD_FLOOR, CRYSTALIZED_FIELD_PREFIX } from './Cinema2CrystalizedField'
import { createPressureShell, PRESSURE_SITES, type PressureShell } from './Cinema2PressureGeometry'
import { pressureClamp, pressureProgram } from './Cinema2PressureState'

const ROLES = ['crystal', 'left', 'violet', 'right', 'back']
const HERO_SITES_GLSL = PRESSURE_SITES.map(site => `vec3(${site.map(v => v.toFixed(3)).join(',')})`)
  .map(site => `d = dot(p - ${site}, p - ${site}); if (d < first) { second = first; first = d; } else { second = min(second, d); }`).join('\n')

type Part = { name: string; pivot: Three.Group; origin: Three.Vector3; mesh: Three.Mesh; shell: PressureShell | null; coreMaterial: Three.MeshStandardMaterial | null }

/** Only preset-owned meshes, geometry and uniforms live here. The native bridge
 * still owns loaded assets, live material overrides, camera, render graph and quality. */
export class Cinema2CrystalizedSceneController {
  readonly afterVisibility = true
  readonly performance = new Cinema2CrystalizedPerformance()
  private readonly field: Cinema2CrystalizedField
  private readonly master = { value: 1 }
  private readonly width = { value: .002 }
  private readonly phase = { value: 0 }
  private readonly spatial = { value: 0 }
  private readonly heroGlow = { value: 1 }
  private readonly heroColor: { value: Three.Color }
  private readonly heroCenter: { value: Three.Vector3 }
  private readonly heroHalf: { value: Three.Vector3 }
  private readonly heroWidth = { value: .035 }
  private readonly decorated = new WeakSet<Three.MeshStandardMaterial>()
  private readonly parts: Part[] = []
  private terrain: Three.Mesh<Three.BufferGeometry, Three.MeshStandardMaterial> | null = null
  private terrainBytes = 0
  private parameters: Cinema2ModuleUpdateContext['parameters'] | null = null
  private levels = [1, 1, 1, 1, 1]
  constructor(private readonly library: Cinema2ThreeLibrary) {
    this.field = new Cinema2CrystalizedField(library)
    this.heroColor = { value: new library.THREE.Color(1, .55, .08) }
    this.heroCenter = { value: new library.THREE.Vector3() }
    this.heroHalf = { value: new library.THREE.Vector3(1, 1, 1) }
  }

  inspect(): Readonly<Record<string, unknown>> {
    const { charge, release, pattern, phase } = this.performance.state
    return { fieldCrystalCount: this.field.count, fieldRadius: 33, pressurePanelCount: this.parts.reduce((n, p) => n + (p.shell?.panels.length ?? 0), 0),
      pressureCharge: charge, pressureRelease: release, activePattern: pattern, phase, ...this.performance.controls.inspect() }
  }
  estimateAdditionalGpuBytes(): number { return this.field.gpuBytes + this.terrainBytes + this.parts.reduce((n, p) => n + (p.shell?.bytes ?? 0), 0) }

  update(context: Cinema2ModuleUpdateContext): void {
    this.parameters = context.parameters
    this.performance.update(context)
    this.updateLevels()
  }

  attach(root: Three.Object3D): void {
    this.field.attach(root)
    const { THREE: T } = this.library
    const meshes: Three.Mesh[] = []
    root.traverse(object => { if ((object as Three.Mesh).isMesh && !object.name.startsWith(CRYSTALIZED_FIELD_PREFIX)) meshes.push(object as Three.Mesh) })
    for (const mesh of meshes) {
      const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Three.MeshStandardMaterial[]
      const name = materials[0].name || mesh.name
      if (!ROLES.includes(name) || !mesh.parent) continue
      mesh.geometry.computeBoundingBox()
      const center = mesh.geometry.boundingBox!.getCenter(new T.Vector3())
      const origin = new T.Vector3(center.x, CRYSTALIZED_FIELD_FLOOR, center.z)
      const pivot = new T.Group(); pivot.name = `crystalized.${name}.pivot`; pivot.position.copy(origin)
      mesh.parent.add(pivot); pivot.add(mesh); mesh.position.sub(origin)
      // Fracture only the focal and amber supporting monoliths. The other 223
      // formations retain their supplied silhouettes and inexpensive live maps.
      let coreMaterial: Three.MeshStandardMaterial | null = null, shell: PressureShell | null = null
      if (name === 'crystal' || name === 'back') {
        coreMaterial = new T.MeshStandardMaterial({ color: 0x201109, roughness: .72, metalness: 0, emissive: 0xffa126, emissiveIntensity: .3 })
        coreMaterial.name = 'pressure-core'
        shell = createPressureShell(this.library, mesh, coreMaterial)
        if (shell) {
          pivot.add(shell.core, ...shell.panels.map(panel => panel.mesh))
          if (name === 'crystal') { this.heroCenter.value.copy(shell.center); this.heroHalf.value.copy(shell.half) }
        } else { coreMaterial.dispose(); coreMaterial = null }
      }
      this.parts.push({ name, pivot, origin, mesh, shell, coreMaterial })
      if (name === 'crystal' && !this.terrain) this.createTerrain(root)
    }
  }

  private createTerrain(root: Three.Object3D): void {
    const { THREE: T } = this.library
    const geometry = new T.PlaneGeometry(84, 84, 112, 112)
    geometry.rotateX(-Math.PI / 2)
    const pos = geometry.getAttribute('position'), colors = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i)
      const grain = .5 + .5 * Math.sin(x * 8.12 + Math.cos(z * 5.1) * 2.3) * Math.cos(z * 6.2 - x * 2.4)
      const relief = Math.sin(x * 1.8 + z * 1.2) * Math.sin(z * 2.3 - x * 1.1)
      pos.setY(i, CRYSTALIZED_FIELD_FLOOR + .008 + relief * .025)
      const v = .045 + grain * .045 + relief * .012
      colors.set([v * .89, v * .94, v], i * 3)
    }
    pos.needsUpdate = true; geometry.computeVertexNormals()
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: .02 })
    material.name = 'pressure-terrain'
    this.terrain = new T.Mesh(geometry, material); this.terrain.name = 'pressure-mineral-terrain'
    this.terrain.receiveShadow = true; root.add(this.terrain)
    this.terrainBytes = Object.values(geometry.attributes).reduce((n, a) => n + a.array.byteLength, 0) + (geometry.index?.array.byteLength ?? 0)
    this.decorate(material)
  }

  private decorate(material: Three.MeshStandardMaterial, hero = false): void {
    if (this.decorated.has(material)) return
    this.decorated.add(material)
    const terrain = material.name === 'pressure-terrain'
    const prior = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material)
    material.onBeforeCompile = (shader, renderer) => {
      prior.call(material, shader, renderer)
      shader.uniforms.uCrystalizedMaster = this.master
      shader.uniforms.uPressureWidth = this.width
      shader.uniforms.uPressurePhase = this.phase
      shader.uniforms.uPressureSpatial = this.spatial
      shader.uniforms.uPressureGlow = this.heroGlow
      shader.uniforms.uPressureColor = this.heroColor
      shader.uniforms.uPressureCenter = this.heroCenter
      shader.uniforms.uPressureHalf = this.heroHalf
      shader.uniforms.uPressureHeroWidth = this.heroWidth
      if (typeof shader.vertexShader === 'string') shader.vertexShader = 'varying vec3 vPressurePosition;\nvarying vec3 vPressureWorld;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vPressurePosition = position;
        vec4 pressureWorld = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          pressureWorld = instanceMatrix * pressureWorld;
        #endif
        vPressureWorld = (modelMatrix * pressureWorld).xyz;`)
      const declarations = `uniform float uCrystalizedMaster, uPressureWidth, uPressurePhase, uPressureSpatial, uPressureGlow, uPressureHeroWidth;
        uniform vec3 uPressureColor, uPressureCenter, uPressureHalf;
        varying vec3 vPressurePosition; varying vec3 vPressureWorld;`
      let fragment = shader.fragmentShader
      if (hero) {
        // Preserve the imported surface maps and geometry, but convert their
        // cool diffuse tint to dark mineral and put amber inside actual cell seams.
        fragment = fragment.replace('#include <map_fragment>', `#include <map_fragment>
          float stone = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
          diffuseColor.rgb = mix(diffuseColor.rgb * .24, vec3(stone * .38), .8);`)
        fragment = fragment.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 p = (vPressurePosition - uPressureCenter) / max(uPressureHalf, vec3(.001));
          float first = 100.0; float second = 100.0; float d;
          ${HERO_SITES_GLSL}
          float seam = 1.0 - smoothstep(uPressureHeroWidth * .22, uPressureHeroWidth, second - first);
          float mineralMask = min(.2, dot(totalEmissiveRadiance, vec3(.2126,.7152,.0722)) * .15);
          totalEmissiveRadiance = uPressureColor * uPressureGlow * (seam + mineralMask);`)
      } else if (terrain) {
        fragment = fragment.replace('#include <color_fragment>', `#include <color_fragment>
          float grain = sin(vPressureWorld.x * 32.0 + sin(vPressureWorld.z * 13.0)) * sin(vPressureWorld.z * 28.0);
          float veins = abs(sin(vPressureWorld.x * 1.9 + vPressureWorld.z * 2.1 + sin(vPressureWorld.z * 3.0)));
          diffuseColor.rgb *= (0.72 + 0.28 * grain) * mix(.48, 1.0, smoothstep(.015,.075,veins));`)
      } else {
        // Dilation samples only the supplied emissive crack mask, never the whole rock.
        fragment = fragment.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          #ifdef USE_EMISSIVEMAP
            vec2 w = vec2(uPressureWidth, 0.0);
            vec3 widened = max(max(texture2D(emissiveMap, vEmissiveMapUv + w).rgb, texture2D(emissiveMap, vEmissiveMapUv - w).rgb), max(texture2D(emissiveMap, vEmissiveMapUv + w.yx).rgb, texture2D(emissiveMap, vEmissiveMapUv - w.yx).rgb));
            totalEmissiveRadiance = max(totalEmissiveRadiance, emissive * widened * .75);
            float bank = .55 + .45 * sin(uPressurePhase * .785398 - vPressureWorld.x * .65 - vPressureWorld.z * .46);
            totalEmissiveRadiance *= mix(1.0, bank, uPressureSpatial);
          #endif`)
      }
      shader.fragmentShader = declarations + '\n' + fragment.replace('#include <opaque_fragment>', 'outgoingLight *= uCrystalizedMaster;\n#include <opaque_fragment>')
    }
    material.customProgramCacheKey = () => `${key()}:pressure-v1:${hero ? 'hero' : terrain ? 'terrain' : 'stone'}`
    material.needsUpdate = true
  }

  private updateLevels(): void {
    const c = this.performance.state
    this.levels = ROLES.map((name, index) => {
      const level = pressureProgram(c.pattern, c.phase, c.charge, c.release, c.pressureAmount, index)
      const warm = name === 'crystal' || name === 'back'
      const accent = warm ? .38 + level * 2.1 + c.release * .65 + c.kick * .15 + c.beat * .06 : .24 + level * .42 + c.snare * .12
      const target = pressureClamp(accent * c.significance * (1 - (warm ? .04 : .15) * c.vocal), .06, 3.4)
      return target
    })
  }

  beforeDraw(): void {
    const c = this.performance.state
    this.master.value = c.master
    this.phase.value = c.phase
    this.spatial.value = c.pattern === 'fault-shift' ? .85 : c.pattern === 'cascade' ? .45 : 0
    const primary = pressureProgram(c.pattern, c.phase, c.charge, c.release, c.pressureAmount, 0)
    this.width.value = .00015 + c.fractureWidth * (.001 + .004 * primary)
    this.heroWidth.value = .004 + c.fractureWidth * (.025 + .07 * primary)
    const amber = this.parts.find(part => part.name === 'back')?.mesh.material
    const amberMaterial = (Array.isArray(amber) ? amber[0] : amber) as Three.MeshStandardMaterial | undefined
    if (amberMaterial?.emissive) this.heroColor.value.copy(amberMaterial.emissive)
    const crack = this.parameters?.get('back.emissiveIntensity')
    const baseCrack = typeof crack === 'number' ? crack : 3.2
    this.heroGlow.value = baseCrack * this.levels[0]! * (1 + .12 * c.high + .15 * c.impact)
    this.field.beforeDraw(material => this.decorate(material))
    for (const { name, pivot, origin, mesh, shell, coreMaterial } of this.parts) {
      const crystal = name === 'crystal', index = ROLES.indexOf(name)
      pivot.position.copy(origin)
      if (crystal) pivot.scale.setScalar(c.crystalScale)
      else pivot.scale.set(1, c.monolithHeight, 1)
      const authored = this.parameters?.get(`${name}.emissiveIntensity`)
      const base = typeof authored === 'number' ? authored : crystal ? 1 : 3.2
      const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Three.MeshStandardMaterial[]
      for (const material of materials) {
        this.decorate(material, crystal && !!shell)
        material.emissiveIntensity = base * this.levels[index]! * (crystal ? 1 + .12 * c.high + .15 * c.impact : 1)
      }
      if (!shell || !coreMaterial) continue
      // The bridge may swap to a Physical material on the first draw. The source
      // remains its owner; every panel follows that live reference each frame.
      const isVisible = mesh.visible
      mesh.visible = false
      const opening = pressureClamp(pressureProgram(c.pattern, c.phase, c.charge, c.release, c.pressureAmount, index) + c.kick * .08 * c.pressureAmount)
      const displacement = opening * (.31 + c.release * .18) * c.fractureSpread * Math.min(1.6, c.motion / .35)
      shell.panels.forEach((panel, i) => {
        const stagger = c.pattern === 'fault-shift' ? .35 + .65 * (.5 + .5 * Math.sin(c.phase * Math.PI / 4 - i * .9)) : 1
        panel.mesh.visible = isVisible
        panel.mesh.material = mesh.material
        panel.mesh.position.copy(mesh.position).addScaledVector(panel.direction, displacement * stagger * (crystal ? 1 : .63))
      })
      shell.core.visible = isVisible && displacement > .001
      coreMaterial.emissive.copy(this.heroColor.value)
      coreMaterial.emissiveIntensity = baseCrack * (.06 + opening * .32 + c.release * .28)
      coreMaterial.color.setRGB(.04, .025, .015)
      this.decorate(coreMaterial)
    }
  }

  dispose(): void {
    this.field.dispose()
    for (const { shell, coreMaterial, mesh } of this.parts) {
      if (!shell) continue
      for (const panel of shell.panels) { panel.mesh.removeFromParent(); panel.mesh.geometry.dispose() }
      shell.core.removeFromParent(); coreMaterial?.dispose(); mesh.visible = true
    }
    if (this.terrain) { this.terrain.removeFromParent(); this.terrain.geometry.dispose(); this.terrain.material.dispose(); this.terrain = null }
    this.terrainBytes = 0; this.parts.length = 0; this.parameters = null
  }
}
