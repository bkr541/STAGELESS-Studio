import type * as T from 'three'
import type * as OT from 'opentype.js'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { anton, resolveGravitonLayout, type GravitonFont, type Commands, type GravitonGlyph } from './Cinema2GravitonTypography'
import { Cinema2GravitonPerformance } from './Cinema2GravitonPerformance'
import { gravitPose, gravitScatter, gravitSeed, readGravitonFieldControls, type GravitonFieldBounds } from './Cinema2GravitonField'
import fontMetrics from './Cinema2GravitonMetrics.generated.json'
/** Shards use polished silver; letters use the "Metal vent" surface (CC BY 4.0, see licenses/GRAVITON-Metal-Vent.txt). Texture order is the contract of GravitonAssets. */
const SHARD_MAPS = ['base','metallic','roughness','normal'], LETTER_MAPS = ['letter-base','letter-metal-rough','letter-normal']
/** Brings the default Structural tint to about white, so the letter material shows as authored. */
const LETTER_GAIN = 2.4
export interface GravitonAssets { font: OT.Font; textures: T.Texture[] }
export async function loadGravitonAssets(library: Cinema2ThreeLibrary): Promise<GravitonAssets> {
  const owned: T.Texture[] = []
  try {
    const response = await fetch('/cinema2/fonts/graviton.ttf')
    if (!response.ok) throw new Error(`GRAVITON font HTTP ${response.status}`)
    const ot = await import('opentype.js'), font = ot.parse(await response.arrayBuffer())
    // All loads settle before releasing a partial set; a late completion cannot leak a texture.
    const results = await Promise.allSettled([...SHARD_MAPS,...LETTER_MAPS].map(async role => {
      const texture = await new library.THREE.TextureLoader().loadAsync(`/cinema2/materials/graviton/${role}.webp`)
      texture.colorSpace = role.endsWith('base') ? library.THREE.SRGBColorSpace : library.THREE.NoColorSpace
      if (role.startsWith('letter-')) {
        // A 3:1 crop of a non-tiling sheet: mirroring hides its edges, and the repeat keeps its texels square.
        texture.wrapS = texture.wrapT = library.THREE.MirroredRepeatWrapping; texture.repeat.set(1 / 3, 1)
      } else texture.wrapS = texture.wrapT = library.THREE.RepeatWrapping
      owned.push(texture); return texture
    }))
    const failed = results.find(r => r.status === 'rejected')
    if (failed?.status === 'rejected') throw failed.reason
    return {font,textures:results.map(r => (r as PromiseFulfilledResult<T.Texture>).value)}
  } catch (error) { for (const t of owned) t.dispose(); throw error }
}
/** Fixed extrusion: half of the former Text Depth range. */
const TEXT_DEPTH = .16 + .5 * .75
const SHARD_CAPACITY = 480, PARTICLE_CAPACITY = 1200, TRAIL_SAMPLES = 3
const SHARD_BUDGET = { low: 160, medium: 320, high: 480 } as const
const PARTICLE_BUDGET = { low: 300, medium: 700, high: PARTICLE_CAPACITY } as const
interface Letter { root: T.Group; mesh: T.Mesh; shadow: T.Mesh; glyph: GravitonGlyph }
const COLORS = {background:[6/255,9/255,20/255],structural:[52/255,60/255,81/255],primary:[103/255,184/255,1],secondary:[148/255,118/255,1],accent:[224/255,240/255,1]} as const
/** Scene geometry only; native bridge owns the renderer, camera, HDR and output surface. */
export class Cinema2GravitonScene {
  private readonly metal: T.MeshStandardMaterial
  private readonly shardMetal: T.MeshStandardMaterial
  private readonly trailMaterial: T.MeshBasicMaterial
  private readonly particleMaterial: T.MeshBasicMaterial
  private readonly shadowMaterial: T.MeshBasicMaterial
  private readonly shards: T.InstancedMesh
  private readonly trails: T.InstancedMesh
  private readonly particles: T.InstancedMesh
  private readonly textRoot: T.Group
  private readonly spill: { position: [{value:T.Vector3},{value:T.Vector3}]; color: [{value:T.Color},{value:T.Color}]; strength: {value:number}; radius: {value:number} }
  private readonly halos: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  private readonly haloTexture: T.DataTexture
  private readonly letters: Letter[] = []
  private readonly dummy: T.Object3D
  private readonly silver: T.Color
  private readonly instanceColor: T.Color
  private readonly pose = new Float64Array(4)
  private readonly fog: T.FogExp2
  private geometries = new Map<string,T.BufferGeometry>()
  private layout: ReturnType<typeof resolveGravitonLayout> | null = null
  private layoutKey = ''
  private geometryKey = ''
  private pendingKey = ''
  private pendingAt = 0
  private disposed = false
  private bounds: GravitonFieldBounds = {x:2.6,y:.6,z:.4,cy:0}
  rebuilds = 0
  replacementCount = 0
  truncated = false
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D, private readonly assets: GravitonAssets) {
    const {THREE} = library, [map,metalnessMap,roughnessMap,normalMap,letterMap,letterMetalRough,letterNormal] = assets.textures
    // glTF packing: roughness is read from the green channel and metalness from the blue channel of the same map.
    this.metal = new THREE.MeshStandardMaterial({map:letterMap,metalnessMap:letterMetalRough,roughnessMap:letterMetalRough,normalMap:letterNormal,metalness:1,roughness:1})
    this.shardMetal = new THREE.MeshStandardMaterial({map,metalnessMap,roughnessMap,normalMap,metalness:1,roughness:.34,normalScale:new THREE.Vector2(.8,.8),flatShading:true})
    // Light Spill: a coloured wash from each side, added to the metal itself. Scene point lights barely register on flat, fully metallic faces.
    this.spill = {position:[{value:new THREE.Vector3()},{value:new THREE.Vector3()}],color:[{value:new THREE.Color()},{value:new THREE.Color()}],strength:{value:0},radius:{value:3}}
    for (const material of [this.metal,this.shardMetal]) {
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms,{gravitonSpillA:this.spill.position[0],gravitonSpillB:this.spill.position[1],gravitonColorA:this.spill.color[0],gravitonColorB:this.spill.color[1],gravitonStrength:this.spill.strength,gravitonRadius:this.spill.radius})
        shader.vertexShader = 'varying vec3 vGravitonWorld;\n' + shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
          vec4 gravitonWorld = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            gravitonWorld = instanceMatrix * gravitonWorld;
          #endif
          vGravitonWorld = (modelMatrix * gravitonWorld).xyz;`)
        shader.fragmentShader = 'varying vec3 vGravitonWorld;\nuniform vec3 gravitonSpillA, gravitonSpillB, gravitonColorA, gravitonColorB;\nuniform float gravitonStrength, gravitonRadius;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          vec2 gravitonA = (vGravitonWorld.xy - gravitonSpillA.xy) / gravitonRadius, gravitonB = (vGravitonWorld.xy - gravitonSpillB.xy) / gravitonRadius;
          totalEmissiveRadiance += gravitonStrength * (gravitonColorA * exp(-dot(gravitonA, gravitonA)) + gravitonColorB * exp(-dot(gravitonB, gravitonB)));`)
      }
      material.customProgramCacheKey = () => 'graviton-spill'
    }
    this.trailMaterial = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.07})
    this.particleMaterial = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.85,blending:THREE.AdditiveBlending})
    this.shadowMaterial = new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide})
    this.shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),this.shardMetal,SHARD_CAPACITY)
    this.trails = new THREE.InstancedMesh(this.shards.geometry,this.trailMaterial,SHARD_CAPACITY*TRAIL_SAMPLES)
    this.particles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.024,0),this.particleMaterial,PARTICLE_CAPACITY)
    for (const mesh of [this.shards,this.trails,this.particles]) { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled=false; root.add(mesh) }
    this.shards.name='graviton-faceted-orbital-cohorts'
    this.textRoot=new THREE.Group();this.textRoot.name='graviton-editable-hero';root.add(this.textRoot)
    this.dummy=new THREE.Object3D();this.instanceColor=new THREE.Color();this.silver=new THREE.Color(.8,.83,.86);this.fog=new THREE.FogExp2(0x060914,0)
    // Field Glow is a soft radial halo behind the letters, one per energy colour.
    const size=64,pixels=new Uint8Array(size*size*4)
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const falloff=Math.max(0,1-Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1)),o=(y*size+x)*4
      pixels[o]=pixels[o+1]=pixels[o+2]=255;pixels[o+3]=Math.round(falloff*falloff*255)
    }
    this.haloTexture=new THREE.DataTexture(pixels,size,size);this.haloTexture.magFilter=this.haloTexture.minFilter=THREE.LinearFilter;this.haloTexture.needsUpdate=true
    const haloGeometry=new THREE.PlaneGeometry(1,1)
    for(let i=0;i<2;i++){const halo=new THREE.Mesh(haloGeometry,new THREE.MeshBasicMaterial({map:this.haloTexture,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));halo.name='graviton-field-glow';halo.renderOrder=-1;root.add(halo);this.halos.push(halo)}
  }
  private color(target: T.Color, name: keyof typeof COLORS, p: Cinema2GravitonPerformance) {
    const value=p.value(name),c=Array.isArray(value)&&value.length>=3?value:COLORS[name]
    target.setRGB(Number(c[0]),Number(c[1]),Number(c[2]),this.library.THREE.SRGBColorSpace)
  }
  private shapes(key:string) {
    const {THREE}=this.library, split=key.indexOf(':'), font=key.slice(0,split), character=key.slice(split+1)
    const path=new THREE.ShapePath()
    if(font==='anton') {
      const commands:Commands=anton[character]?.commands ?? anton['?']!.commands
      for(const c of commands) {
        const a=c.slice(1) as number[]
        if(c[0]==='M')path.moveTo(a[0]!,a[1]!)
        else if(c[0]==='L')path.lineTo(a[0]!,a[1]!)
        else if(c[0]==='Q')path.quadraticCurveTo(a[0]!,a[1]!,a[2]!,a[3]!)
        else if(c[0]==='C')path.bezierCurveTo(a[0]!,a[1]!,a[2]!,a[3]!,a[4]!,a[5]!)
        else path.currentPath?.closePath()
      }
    } else {
      for(const c of this.assets.font.charToGlyph(character).getPath(0,0,this.assets.font.unitsPerEm*fontMetrics.scale).commands) {
        if(c.type==='M')path.moveTo(c.x,-c.y)
        else if(c.type==='L')path.lineTo(c.x,-c.y)
        else if(c.type==='Q')path.quadraticCurveTo(c.x1,-c.y1,c.x,-c.y)
        else if(c.type==='C')path.bezierCurveTo(c.x1,-c.y1,c.x2,-c.y2,c.x,-c.y)
        else path.currentPath?.closePath()
      }
    }
    // Shared Monument contour nesting preserves counters even when winding varies by font.
    const contains=(points:T.Vector2[],point:T.Vector2)=>{let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[i]!,b=points[j]!;if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside
    }return inside}
    const contours=path.subPaths.map(sub=>{const points=sub.getPoints(3);return {sub,points,area:Math.abs(THREE.ShapeUtils.area(points)),parent:-1,depth:0}}).filter(c=>c.points.length>=3&&c.area>1e-10).sort((a,b)=>b.area-a.area)
    const byIndex=new Map<number,T.Shape>(),shapes:T.Shape[]=[]
    contours.forEach((c,i)=>{for(let j=i-1;j>=0;j--)if(contains(contours[j]!.points,c.points[0]!)){c.parent=j;c.depth=contours[j]!.depth+1;break}
      if(c.depth%2===0){const shape=new THREE.Shape();shape.curves=c.sub.curves.slice();shape.autoClose=true;byIndex.set(i,shape);shapes.push(shape)}else byIndex.get(c.parent)?.holes.push(c.sub)
    });return shapes
  }
  private sync(p: Cinema2GravitonPerformance, quality: Cinema2RenderQualityLevel) {
    const settings={text:typeof p.value('text')==='string'?p.value('text') as string:'GRAVITON',font:(p.value('font')==='anton'?'anton':'metal-vengeance') as GravitonFont,
      tracking:p.n('tracking',.04,-.15,.5),spacing:p.n('wordSpacing',.84,.55,1.2),size:p.n('glyphScale',.65,.35,1.5),layout:p.value('layout')}
    const layoutKey=JSON.stringify(settings), geometryKey=JSON.stringify([settings.font,quality])
    if (layoutKey===this.layoutKey && geometryKey===this.geometryKey) return
    const layout=resolveGravitonLayout(settings),{THREE}=this.library,next=new Map<string,T.BufferGeometry>()
    // Only new geometry waits for typing to settle. Moving or resizing existing letters applies on the next frame, so sliders do not lag.
    if(this.layout && (geometryKey!==this.geometryKey || layout.glyphs.some(glyph=>!this.geometries.has(glyph.key)))) {
      const key=layoutKey+geometryKey
      if(key!==this.pendingKey){this.pendingKey=key;this.pendingAt=performance.now();return}
      if(performance.now()-this.pendingAt<90)return
    }
    try {
      for(const glyph of layout.glyphs) {
        if(next.has(glyph.key))continue
        const reuse=geometryKey===this.geometryKey?this.geometries.get(glyph.key):null
        if(reuse){next.set(glyph.key,reuse);continue}
        const depth=TEXT_DEPTH,bevel=.055
        const g=new THREE.ExtrudeGeometry(this.shapes(glyph.key),{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:quality==='low'?1:2,curveSegments:quality==='high'?5:3,steps:1})
        const b=glyph.metric.bounds;g.translate(-(b[0]!+b[2]!)/2,-(b[1]!+b[3]!)/2,-depth/2)
        const uv=g.getAttribute('uv'),position=g.getAttribute('position')
        for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)*.5,position.getY(i)*.5)
        next.set(glyph.key,g)
      }
    }catch(error){for(const [key,g]of next)if(g!==this.geometries.get(key))g.dispose();throw error}
    // Atomic swap: a failed build leaves the current valid assembly intact.
    const samePieces=geometryKey===this.geometryKey && this.letters.length===layout.glyphs.length && this.letters.every((letter,i)=>letter.glyph.key===layout.glyphs[i]!.key)
    if(samePieces) this.letters.forEach((letter,i)=>{letter.glyph=layout.glyphs[i]!})
    else {
      for(const letter of this.letters){this.textRoot.remove(letter.root);this.root.remove(letter.shadow)}
      this.letters.length=0
      for(const glyph of layout.glyphs){const root=new THREE.Group(),mesh=new THREE.Mesh(next.get(glyph.key)!,this.metal),shadow=new THREE.Mesh(mesh.geometry,this.shadowMaterial)
        root.add(mesh);this.textRoot.add(root);shadow.matrixAutoUpdate=false;this.root.add(shadow);this.letters.push({root,mesh,shadow,glyph})}
    }
    for(const [key,g]of this.geometries)if(next.get(key)!==g)g.dispose()
    this.geometries=next;this.layout=layout;this.layoutKey=layoutKey;this.geometryKey=geometryKey;this.replacementCount=layout.replacementCount;this.truncated=layout.truncated;this.rebuilds++
    const b=layout.bounds
    this.bounds={x:Math.max(.7,(b.max[0]-b.min[0])/2),y:Math.max(.5,(b.max[1]-b.min[1])/2),z:Math.max(.3,(b.max[2]-b.min[2])/2),cy:(b.max[1]+b.min[1])/2}
  }
  apply(p: Cinema2GravitonPerformance, quality: Cinema2RenderQualityLevel) {
    if(this.disposed)return
    this.sync(p,quality)
    const gain=p.n('masterIntensity',.75),glow=p.n('fieldGlow',.26)*gain,reflection=p.n('metallicReflection',.48)
    // Retain each source texture, with an independently editable structural tint.
    this.color(this.shardMetal.color,'structural',p)
    this.shardMetal.color.lerp(this.silver,.62).multiplyScalar(gain)
    this.metal.color.copy(this.shardMetal.color).multiplyScalar(LETTER_GAIN)
    // The letter material's own roughness applies at the default Metallic Reflection (.48).
    this.metal.roughness=1+(.48-reflection)*1.2
    this.shardMetal.roughness=.72-reflection*.6
    this.metal.envMapIntensity=this.shardMetal.envMapIntensity=(.1+reflection*1.5)*p.n('reflection',.25)*4
    const flashes=p.value('flashAccents')!==false,flash=flashes?p.flash:0
    this.color(this.shardMetal.emissive,'accent',p)
    this.metal.emissive.copy(this.shardMetal.color).lerp(this.shardMetal.emissive,flash);this.metal.emissiveIntensity=gain*(.06+flash*.7)
    this.shardMetal.emissiveIntensity=flashes?(p.high*.4+flash*2.2)*gain:0
    this.shadowMaterial.opacity=p.n('shadow',.55)*.24
    const words=this.layout?.words.length??1,mode=this.layout?.mode,selected=Math.floor(p.beat/8)%Math.max(1,words)
    for(const letter of this.letters) {
      const {glyph,root}=letter
      root.position.set(glyph.x,glyph.y,glyph.z);root.rotation.set(0,glyph.yaw,0);root.scale.setScalar(glyph.scale)
      if(mode==='orbit') {const a=Math.sin(p.phase*.4)*.12;root.position.x=glyph.x*Math.cos(a)-glyph.z*Math.sin(a);root.position.z=glyph.x*Math.sin(a)+glyph.z*Math.cos(a);root.rotation.y=glyph.yaw-a}
      root.visible=mode!=='sequential'||glyph.word===selected
      root.updateMatrix();letter.shadow.matrix.copy(root.matrix);letter.shadow.matrix.elements[5]=0;letter.shadow.matrix.elements[13]=-2.39;letter.shadow.visible=root.visible&&this.shadowMaterial.opacity>0
    }
    let scene:T.Object3D|null=this.root;while(scene&&!(scene as T.Scene).isScene)scene=scene.parent
    if(scene){(scene as T.Scene).fog=this.fog;this.color(this.fog.color,'background',p);this.fog.density=p.n('atmosphere',.1)*.06}
    // Squared, so the default leaves the letters silver and the top of the slider is a strong colour wash.
    this.spill.strength.value=p.n('lightSpill',.3)**2*gain*(1+p.build+flash)*1.4
    this.spill.radius.value=Math.max(1.6,this.bounds.x*.85)
    this.root.updateWorldMatrix(true,false)
    this.spill.color.forEach((color,i)=>{this.color(color.value,i?'secondary':'primary',p);this.root.localToWorld(this.spill.position[i]!.value.set((i?1:-1)*this.bounds.x,this.bounds.cy,0))})
    this.halos.forEach((halo,i)=>{
      this.color(halo.material.color,i?'secondary':'primary',p);halo.material.opacity=Math.min(1,glow*(1+p.build+flash*.5)*.9);halo.visible=glow>0
      halo.position.set((i?1:-1)*this.bounds.x*.55,this.bounds.cy,-this.bounds.z-1.2);halo.scale.set(this.bounds.x*1.6+4,this.bounds.y*2+5,1)
    })
    this.shards.count=Math.min(SHARD_BUDGET[quality],Math.round(p.n('shardCount',100,24,SHARD_CAPACITY)))
    this.trails.count=this.shards.count*TRAIL_SAMPLES;this.trails.visible=p.n('shardTrail',.18)>0 && quality!=='low' && p.n('motion',.75)>0
    this.color(this.trailMaterial.color,'primary',p);this.trailMaterial.opacity=p.n('shardTrail',.18)*glow*.24
    this.color(this.particleMaterial.color,'secondary',p)
    const phase=p.phase*Math.PI*2,field=readGravitonFieldControls(p)
    for(let i=0;i<this.shards.count;i++) {
      const seed=gravitSeed(i),sparse=p.weights[9]!>.1 && i%3!==0?1-p.weights[9]!:1
      gravitPose(i,phase,p,this.bounds,this.pose,field)
      this.dummy.position.set(this.pose[0]!,this.pose[1]!,this.pose[2]!)
      this.dummy.rotation.set(phase*.3+seed*6,seed*8+phase*.18+(i%3===1?p.snare*.28:0),seed*3)
      const size=(.045+gravitSeed(i*13+73)*.11)*this.pose[3]!*sparse
      this.dummy.scale.set(size*(1.2+seed*1.6),size*.42,size*.6);this.dummy.updateMatrix();this.shards.setMatrixAt(i,this.dummy.matrix)
      this.color(this.instanceColor,i%3===p.motif?'accent':i%3===1?'secondary':'structural',p)
      this.instanceColor.lerp(this.shardMetal.color,.7);this.shards.setColorAt(i,this.instanceColor)
      if(this.trails.visible)for(let t=0;t<TRAIL_SAMPLES;t++){
        gravitPose(i,phase-(t+1)*.035,p,this.bounds,this.pose,field);this.dummy.position.set(this.pose[0]!,this.pose[1]!,this.pose[2]!);this.dummy.scale.multiplyScalar(.68);this.dummy.updateMatrix();this.trails.setMatrixAt(i*TRAIL_SAMPLES+t,this.dummy.matrix)
      }
    }
    this.shards.instanceMatrix.needsUpdate=true;if(this.shards.instanceColor)this.shards.instanceColor.needsUpdate=true
    if(this.trails.visible)this.trails.instanceMatrix.needsUpdate=true
    this.particles.count=Math.floor(PARTICLE_BUDGET[quality]*p.n('particleDensity',.2))
    for(let i=0;i<this.particles.count;i++){
      // Particles use the shard routes, spread wider so they read as a separate dust layer.
      const wide=1+gravitScatter(i,3)*.7
      gravitPose(i+500,phase*.6,p,this.bounds,this.pose,field);this.dummy.position.set(this.pose[0]!*wide,this.pose[1]!*wide,this.pose[2]!-1+(gravitScatter(i,4)-.5)*2);this.dummy.rotation.set(0,0,0);this.dummy.scale.setScalar(.6+gravitSeed(i)*.9);this.dummy.updateMatrix();this.particles.setMatrixAt(i,this.dummy.matrix)
    }
    if(this.particles.count)this.particles.instanceMatrix.needsUpdate=true
  }
  estimateGpuBytes(){let bytes=0;for(const g of [this.shards.geometry,this.particles.geometry,...this.geometries.values()]){for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;bytes+=g.index?.array.byteLength??0}return bytes+(SHARD_CAPACITY*(1+TRAIL_SAMPLES)+PARTICLE_CAPACITY)*64+SHARD_CAPACITY*12+64*64*4+(4*1024*1024+LETTER_MAPS.length*768*256)*4*4/3}
  inspect(){return {glyphCount:this.letters.length,geometryCount:this.geometries.size,rebuilds:this.rebuilds,replacementCount:this.replacementCount,truncated:this.truncated,shardCount:this.shards.count,particleCount:this.particles.count,fieldBounds:this.bounds}}
  dispose(){
    if(this.disposed)return;this.disposed=true
    for(const letter of this.letters)this.root.remove(letter.shadow)
    for(const g of this.geometries.values())g.dispose();this.geometries.clear()
    this.shards.geometry.dispose();this.particles.geometry.dispose()
    for(const m of [this.metal,this.shardMetal,this.trailMaterial,this.particleMaterial,this.shadowMaterial])m.dispose()
    for(const mesh of [this.shards,this.trails,this.particles]){mesh.dispose();this.root.remove(mesh)}
    this.halos[0]?.geometry.dispose()
    for(const halo of this.halos){halo.material.dispose();this.root.remove(halo)}
    this.haloTexture.dispose()
    this.root.remove(this.textRoot);this.letters.length=0
    // Texture ownership belongs to the native module, including late async loads.
  }
}
