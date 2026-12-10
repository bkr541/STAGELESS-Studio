import type * as T from 'three'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { Cinema2TextChangeTracker } from '../Cinema2TextChangeTransition'
import { wordSaladMotion, wordSaladWaveFit, type WordSaladPattern } from './WordSaladGeometry'
import { createWordSaladAtlas, type WordSaladAtlas, type WordSaladFonts } from './WordSaladTypography'
import type { WordSaladPerformance } from './WordSaladPerformance'

const SURFACE_VERTEX = `
uniform float kind, phase, motion, spread, twist, band, radius, bandWidth, kick, snare, bass, high, build, drop, energy;
varying vec2 vUv; varying float vDepth;
const float PI=3.14159265359;
void main(){
  vUv=uv;
  float theta=uv.x*2.0*PI;
  float m=motion;
  float r=radius*(1.0+m*(-.055*kick-.045*bass+.085*drop));
  vec3 p;
  if(kind<.5){
    float phi=uv.y*PI;phi+=sin(phi*2.0)*.12*spread;
    theta+=m*twist*(.35*sin(phi*3.0+phase*.6)+.3*sin(phase)*pow(abs(cos(phi)),3.0));
    float rr=r*(1.0+m*(.022*sin(phase+phi*5.0)+.012*high*sin(theta*9.0+phase)-.05*build));
    p=vec3(rr*sin(phi)*sin(theta),-rr*cos(phi),rr*sin(phi)*cos(theta));
  }else if(kind<2.5){
    float ripple=m*(.025*high*sin(theta*8.0-phase)+.035*snare*sin(theta*3.0+band));
    float rr=r+ripple+(kind<1.5?(uv.y-.5)*bandWidth:0.0);
    p=vec3(rr*cos(theta),rr*sin(theta),kind<1.5?0.0:(uv.y-.5)*bandWidth);
    p.z+=m*twist*.13*sin(theta*2.0+phase+band);
  }else if(kind<3.5){
    theta=uv.x*4.0*PI+band*PI+phase*.35*(band<.5?1.0:-1.0);
    float h=(.65+spread*.65)*(1.0-.25*m*build);
    p=vec3((uv.x-.5)*5.8,h*sin(theta),h*cos(theta));
    vec2 tangent=normalize(vec2(5.8,h*cos(theta)*4.0*PI));
    p.xy+=vec2(-tangent.y,tangent.x)*(uv.y-.5)*bandWidth;
    p.y+=m*twist*.25*sin(uv.x*PI+phase);
  }else{
    theta=uv.x*6.0*PI+band*2.0*PI/3.0+phase*.45+m*twist*.45*sin(uv.x*PI+phase);
    float rr=.32+uv.x*2.6+(uv.y-.5)*bandWidth;
    rr*=1.0+.07*m*sin(phase+uv.x*6.0)*(1.0-.3*build);
    p=vec3(rr*cos(theta),rr*sin(theta),-.5-uv.x*(1.1+spread*2.2));
  }
  vec4 world=modelMatrix*vec4(p,1.0);
  vDepth=dot(world.xyz,normalize(cameraPosition));
  gl_Position=projectionMatrix*viewMatrix*world;
}`

const SURFACE_FRAGMENT = `
uniform sampler2D atlas0,atlas1,atlas2;
uniform vec3 primary,secondary,accent,background;
uniform float kind,lineCount,band,phase,repeats,textScale,lineSpacing,intensity,rearDimming,longestLine;
varying vec2 vUv;varying float vDepth;
vec4 ink(float line,vec2 q,vec2 dx,vec2 dy){if(line<.5)return textureGrad(atlas0,q,dx,dy);if(line<1.5)return textureGrad(atlas1,q,dx,dy);return textureGrad(atlas2,q,dx,dy);}
vec3 role(float n){float k=mod(n,3.0);return k<.5?primary:k<1.5?secondary:accent;}
void main(){
 float row=kind<.5?floor(vUv.y*8.0):band;
 float repeatCount=kind>3.5?repeats*2.0:(kind>.5&&kind<1.5?repeats*clamp(floor(54.0/max(1.0,longestLine)),1.0,6.0):repeats);
 float x=vUv.x*repeatCount+phase*(kind<.5?.025:.04)+row*.075;
 float y=kind<.5?fract(vUv.y*8.0):vUv.y;
 y=(y-.5)/max(.1,textScale/(kind<.5?lineSpacing:1.0))+.5;
 vec2 continuousUv=vec2(vUv.x*repeatCount,vUv.y*(kind<.5?8.0:1.0)/max(.1,textScale/(kind<.5?lineSpacing:1.0)));
 float a=(y<0.0||y>1.0)?0.0:ink(mod(row,lineCount),vec2(x,y),dFdx(continuousUv),dFdy(continuousUv)).a;
 bool backed=kind<.5||(kind>1.5&&kind<2.5);
 if(a<.015&&!backed)discard;
 float shade=mix(1.0-rearDimming,1.0,smoothstep(-.5,1.5,vDepth));
 vec3 color=role(row)*intensity*shade;
 float edge=(kind>1.5&&kind<2.5)?(.08*(1.0-smoothstep(.003,.012,min(vUv.y,1.0-vUv.y)))):0.0;
 gl_FragColor=vec4(mix(background,color,max(a,edge)),1.0);
}`

const WAVE_VERTEX = `
attribute vec4 glyph;attribute vec3 placement;
uniform float phase,motion,spread,twist,textScale,lineSpacing,laneCount,aspect,kick,snare,energy,vocal,repeats;
varying vec2 vUv;varying float vDepth;varying float vRole;
void main(){
 vUv=vec2(mix(glyph.x,glyph.y,uv.x),uv.y);vRole=placement.z;
 float h=min(.9,6.4/aspect),w=h*aspect;
 float theta=glyph.z*6.2831853*(1.0+twist*.6)-phase*.65+placement.x*6.2831853/max(1.0,repeats*2.0-1.0);
 float a=(1.2+spread)*motion;
 float centerY=((laneCount-1.0)*.5-placement.y)*1.3*lineSpacing;
 vec3 p=vec3((glyph.z-.5)*w,centerY+a*sin(theta),a*cos(theta));
 p.y+=motion*.08*snare*sin(theta*3.0)+motion*.08*kick;
 // Glyph vertices share one path sample: letters remain upright instead of shearing with the wave.
 float perspectiveScale=.18+.82*(.5+.5*cos(theta));
 p.xy+=vec2(position.x*glyph.w*w,position.y*h)*textScale*perspectiveScale;
 vec4 world=modelMatrix*vec4(p,1.0);vDepth=dot(world.xyz,normalize(cameraPosition));
 gl_Position=projectionMatrix*viewMatrix*world;
}`
const WAVE_FRAGMENT = `
uniform sampler2D atlas0;uniform vec3 primary,secondary,accent,background;uniform float intensity,rearDimming;
varying vec2 vUv;varying float vDepth;varying float vRole;
void main(){float a=texture2D(atlas0,vUv).a;if(a<.015)discard;
float k=mod(vRole,3.0);vec3 c=k<.5?primary:k<1.5?secondary:accent;
float shade=mix(1.0-rearDimming,1.0,smoothstep(-.9,.8,vDepth));
gl_FragColor=vec4(mix(background,c*intensity*shade,a),1.0);}`

/** Scene content only. Camera, renderer, framebuffer, shader warmup and disposal authority stay in the shared bridge. */
export class WordSaladScene {
  private readonly sculpture: T.Group
  private readonly surface: T.PlaneGeometry
  private readonly quad: T.PlaneGeometry
  private readonly materials: T.ShaderMaterial[] = []
  private readonly parts: { mesh: T.Mesh; material: T.ShaderMaterial; band: number }[] = []
  private readonly waves: T.Mesh[] = []
  private atlases: WordSaladAtlas[] = []
  private atlasKey = ''
  private builtPattern: WordSaladPattern | null = null
  private lineRoles: number[] = []
  private readonly changes = new Cinema2TextChangeTracker<readonly { text: string; index: number }[]>(.65)
  private resetGeneration = -1
  private materialKey = ''
  private repeatCount = 2
  constructor(private readonly library: Cinema2ThreeLibrary, root: T.Object3D, private readonly fonts: WordSaladFonts) {
    const { THREE } = library
    this.sculpture = new THREE.Group(); root.add(this.sculpture)
    this.surface = new THREE.PlaneGeometry(1, 1, 256, 16)
    this.quad = new THREE.PlaneGeometry(1, 1)
  }
  private clearParts(): void {
    for (const { mesh } of this.parts) this.sculpture.remove(mesh)
    for (const mesh of this.waves) { this.sculpture.remove(mesh); mesh.geometry.dispose() }
    for (const m of this.materials) m.dispose()
    this.parts.length = 0; this.waves.length = 0; this.materials.length = 0
  }
  private material(wave = false): T.ShaderMaterial {
    const { THREE } = this.library
    const uniforms: Record<string, T.IUniform> = {}
    for (const key of ['kind','phase','motion','spread','twist','band','radius','bandWidth','kick','snare','bass','high','build','drop','energy','repeats','textScale','lineSpacing','intensity','rearDimming','lineCount','laneCount','aspect','vocal','longestLine']) uniforms[key] = { value: 0 }
    for (const key of ['primary','secondary','accent','background']) uniforms[key] = { value: new THREE.Color() }
    for (let i = 0; i < 3; i++) uniforms[`atlas${i}`] = { value: this.atlases[i % this.atlases.length]?.texture ?? null }
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader: wave ? WAVE_VERTEX : SURFACE_VERTEX,
      fragmentShader: wave ? WAVE_FRAGMENT : SURFACE_FRAGMENT, side: THREE.DoubleSide, toneMapped: false })
    this.materials.push(m); return m
  }
  private build(pattern: WordSaladPattern): void {
    this.clearParts(); this.builtPattern = pattern
    if (!this.atlases.length) return
    const { THREE } = this.library
    if (pattern === 'wave') {
      this.atlases.forEach((atlas, line) => {
        const geometry = new THREE.InstancedBufferGeometry()
        geometry.setIndex(this.quad.index!.clone())
        for (const [name, attr] of Object.entries(this.quad.attributes)) geometry.setAttribute(name, attr.clone())
        const glyphs: number[] = [], placements: number[] = []
        for (let copy = 0; copy < this.repeatCount * 2 - 1; copy++) atlas.glyphs.forEach((g, index) => {
          glyphs.push(g.u0, g.u1, g.x + g.width * .5, g.width)
          placements.push(copy, line, index + this.lineRoles[line])
        })
        geometry.setAttribute('glyph', new THREE.InstancedBufferAttribute(new Float32Array(glyphs), 4))
        geometry.setAttribute('placement', new THREE.InstancedBufferAttribute(new Float32Array(placements), 3))
        geometry.instanceCount = glyphs.length / 4
        const material = this.material(true)
        material.uniforms.atlas0.value = atlas.texture; material.uniforms.aspect.value = atlas.aspect
        const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false
        this.sculpture.add(mesh); this.waves.push(mesh)
      })
    } else {
      const count = pattern === 'globe' ? 1 : pattern === 'helix' ? 2 : pattern === 'vortex' ? 3 : 6
      for (let band = 0; band < count; band++) {
        const material = this.material(), mesh = new THREE.Mesh(this.surface, material)
        mesh.frustumCulled = false
        material.uniforms.band.value = band
        material.uniforms.kind.value = pattern === 'globe' ? 0 : pattern === 'halo' ? 1 : pattern === 'ribbons' ? 2 : pattern === 'helix' ? 3 : 4
        this.sculpture.add(mesh); this.parts.push({ mesh, material, band })
      }
    }
  }
  apply(p: WordSaladPerformance, quality: Cinema2RenderQualityLevel): void {
    if (p.resetGeneration !== this.resetGeneration) { this.changes.reset(); this.resetGeneration = p.resetGeneration }
    const desired = p.lines
    const change = this.changes.update(JSON.stringify(desired), desired, p.textClockSec, p.animateText)
    const lines = change && change.progress < .5 ? change.from : desired
    const fontChoice = p.text('font', 'pattern')
    const font = fontChoice === 'light' || (fontChoice === 'pattern' && (p.pattern === 'halo' || p.pattern === 'wave')) ? 'light' : 'bold'
    const spacing = p.n('letter-spacing', .025, 0, .2)
    const width = quality === 'low' ? 1024 : quality === 'medium' ? 2048 : 4096
    const key = JSON.stringify([lines, font, spacing, width])
    if (key !== this.atlasKey) {
      this.clearParts()
      for (const a of this.atlases) a.texture.dispose()
      this.atlases = lines.map(line => createWordSaladAtlas(this.library, this.fonts[font], Array.from(line.text).slice(0, 48).join(''), spacing, width))
      this.lineRoles = lines.map(line => line.index)
      this.atlasKey = key; this.builtPattern = null
    }
    // Match a graphic on the surface: a narrow contraction hides the topology swap without ghosted overlapping text.
    const transition = p.patternBlend < .5 ? p.previousPattern : p.pattern
    const repetitions = Math.round(p.n('repetitions', 2, 1, 6))
    if (repetitions !== this.repeatCount) { this.repeatCount = repetitions; if (transition === 'wave') this.builtPattern = null }
    if (this.builtPattern !== transition) this.build(transition)
    const motion = wordSaladMotion(p.n('motion', .65), p.n('energy', 0), p.n('vocal', 0))
    const spread = p.n('spread', .55), phase = p.phase
    const textEnvelope = change ? .15 + .85 * Math.abs(change.progress * 2 - 1) : 1
    const patternEnvelope = p.patternBlend < 1 ? .72 + .28 * Math.abs(p.patternBlend * 2 - 1) : 1
    let size = p.n('size', 1, .5, 1.15)
    if (transition === 'wave' && this.atlases.length) {
      const textScale = p.n('text-scale', 1, .5, 1.3)
      let xBound = 0, glyphHeight = 0
      for (const atlas of this.atlases) {
        const h = Math.min(.9, 6.4 / atlas.aspect), w = h * atlas.aspect
        glyphHeight = Math.max(glyphHeight, h)
        for (const g of atlas.glyphs) xBound = Math.max(xBound, Math.abs((g.x + g.width * .5 - .5) * w) + g.width * w * .5 * textScale)
      }
      size = wordSaladWaveFit(size, xBound, glyphHeight, this.atlases.length, p.n('line-spacing', 1, .65, 1.25), motion, spread, textScale)
    }
    this.sculpture.scale.setScalar(size * textEnvelope * patternEnvelope)
    this.sculpture.rotation.set(transition === 'globe' ? .35 : 0, transition === 'globe' ? -.3 + phase * .09 : 0, transition === 'globe' ? -.2 : 0)
    for (const m of this.materials) {
      const u = m.uniforms
      for (const k of ['kick','snare','bass','high','build','drop','energy','vocal']) u[k].value = p.n(k, 0)
      u.kick.value += .2 * p.n('downbeat', 0)
      u.snare.value += .15 * p.n('phrase', 0)
      u.drop.value *= .75 + .25 * p.n('impact', 0)
      Object.assign(u.phase, { value: phase }); u.motion.value = motion; u.spread.value = spread; u.twist.value = p.n('twist', .35)
      u.lineCount.value = this.atlases.length; u.laneCount.value = this.atlases.length
      u.longestLine.value = Math.max(1, ...lines.map(line => Array.from(line.text).length))
      u.repeats.value = Math.round(p.n('repetitions', 2, 1, 6)); u.textScale.value = p.n('text-scale', 1, .5, 1.3)
      u.lineSpacing.value = p.n('line-spacing', 1, .65, 1.25); u.intensity.value = p.n('intensity', 1, 0, 2)
      u.rearDimming.value = p.n('rear-dimming', .72)
      for (const k of ['primary','secondary','accent','background'] as const) {
        const c = p.color(k); u[k].value.setRGB(c[0], c[1], c[2], this.library.THREE.SRGBColorSpace)
      }
    }
    for (const { mesh, material, band } of this.parts) {
      const u = material.uniforms
      mesh.rotation.set(0, 0, 0)
      u.radius.value = transition === 'ribbons' ? 2.85 - band * (.24 + spread * .10) : 2.75
      u.bandWidth.value = (transition === 'halo' ? .26 : transition === 'ribbons' ? .57 : transition === 'helix' ? .58 : .4) / p.n('line-spacing', 1, .65, 1.25)
      if (transition === 'halo') {
        const fan = (.08 + spread * .92) * (.5 + .5 * Math.sin(phase * .42)) * (1 - motion * .55 * p.n('build', 0))
        mesh.rotation.set(.7 + motion * .08 * Math.sin(phase), (band - 2.5) * Math.PI / 5 * fan, -.4 + band * .035)
      } else if (transition === 'ribbons') {
        mesh.rotation.set(.75 + motion * Math.sin(phase * .35 + band * .27) * .6,
          .25 + motion * Math.cos(phase * .28 + band * .5) * spread, band * .08 + phase * .07 * (band % 2 ? 1 : -1))
      }
    }
    this.materialKey = key
  }
  estimateGpuBytes(): number {
    const attrs = Object.values(this.surface.attributes).reduce((n, a) => n + a.array.byteLength, 0) + (this.surface.index?.array.byteLength ?? 0)
    const waves = this.waves.reduce((n, m) => n + Object.values(m.geometry.attributes).reduce((sum, a) => sum + a.array.byteLength, 0), 0)
    return attrs + waves + this.atlases.reduce((n, a) => n + a.bytes, 0)
  }
  inspect() { return { atlasCount: this.atlases.length, surfaceCount: this.parts.length, waveCount: this.waves.length,
    glyphInstances: this.waves.reduce((n, mesh) => n + (mesh.geometry as T.InstancedBufferGeometry).instanceCount, 0),
    renderedPattern: this.builtPattern, typographyKey: this.materialKey, gpuBytes: this.estimateGpuBytes() } }
  dispose(): void { this.clearParts(); for (const a of this.atlases) a.texture.dispose(); this.atlases = []; this.surface.dispose(); this.quad.dispose(); this.sculpture.removeFromParent() }
}
