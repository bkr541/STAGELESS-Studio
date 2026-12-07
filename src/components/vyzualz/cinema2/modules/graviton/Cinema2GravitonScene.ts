import type * as T from 'three'
import type * as OT from 'opentype.js'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { anton, resolveGravitonLayout, type GravitonFont, type Commands, type GravitonGlyph } from './Cinema2GravitonTypography'
import { Cinema2GravitonPerformance } from './Cinema2GravitonPerformance'
import { gravitPose, gravitSeed, type GravitonFieldBounds } from './Cinema2GravitonField'
import fontMetrics from './Cinema2GravitonMetrics.generated.json'
export interface GravitonAssets { font: OT.Font; textures: T.Texture[] }
export async function loadGravitonAssets(library: Cinema2ThreeLibrary): Promise<GravitonAssets> {
  const owned: T.Texture[] = []
  try {
    const response = await fetch('/cinema2/fonts/graviton.ttf')
    if (!response.ok) throw new Error(`GRAVITON font HTTP ${response.status}`)
    const ot = await import('opentype.js'), font = ot.parse(await response.arrayBuffer())
    // All loads settle before releasing a partial set; a late completion cannot leak a texture.
    const results = await Promise.allSettled(['base','metallic','roughness','normal'].map(async role => {
      const texture = await new library.THREE.TextureLoader().loadAsync(`/cinema2/materials/graviton/${role}.webp`)
      texture.colorSpace = role === 'base' ? library.THREE.SRGBColorSpace : library.THREE.NoColorSpace
      texture.wrapS = texture.wrapT = library.THREE.RepeatWrapping; owned.push(texture); return texture
    }))
    const failed = results.find(r => r.status === 'rejected')
    if (failed?.status === 'rejected') throw failed.reason
    return {font,textures:results.map(r => (r as PromiseFulfilledResult<T.Texture>).value)}
  } catch (error) { for (const t of owned) t.dispose(); throw error }
}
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
  private readonly lights: T.PointLight[] = []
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
    const {THREE} = library, [map,metalnessMap,roughnessMap,normalMap] = assets.textures
    this.metal = new THREE.MeshStandardMaterial({map,metalnessMap,roughnessMap,normalMap,metalness:1,roughness:.34,normalScale:new THREE.Vector2(.8,.8)})
    this.shardMetal = this.metal.clone(); this.shardMetal.flatShading = true
    this.trailMaterial = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.07})
    this.particleMaterial = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.4})
    this.shadowMaterial = new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide})
    this.shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),this.shardMetal,180)
    this.trails = new THREE.InstancedMesh(this.shards.geometry,this.trailMaterial,540)
    this.particles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.009,0),this.particleMaterial,360)
    for (const mesh of [this.shards,this.trails,this.particles]) { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled=false; root.add(mesh) }
    this.shards.name='graviton-faceted-orbital-cohorts'
    this.textRoot=new THREE.Group();this.textRoot.name='graviton-editable-hero';root.add(this.textRoot)
    this.dummy=new THREE.Object3D();this.instanceColor=new THREE.Color();this.silver=new THREE.Color(.8,.83,.86);this.fog=new THREE.FogExp2(0x060914,0)
    for (const x of [-3.3,3.3]) {const light=new THREE.PointLight(0x67b8ff,0,9,2);light.position.set(x,1.2,1.2);root.add(light);this.lights.push(light)}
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
    const layoutKey=JSON.stringify(settings), geometryKey=JSON.stringify([settings.font,p.n('textDepth',.36),quality])
    if (layoutKey===this.layoutKey && geometryKey===this.geometryKey) return
    const key=layoutKey+geometryKey
    if(this.layout && key!==this.pendingKey){this.pendingKey=key;this.pendingAt=performance.now();return}
    if(this.layout && performance.now()-this.pendingAt<90)return
    const layout=resolveGravitonLayout(settings),{THREE}=this.library,next=new Map<string,T.BufferGeometry>()
    try {
      for(const glyph of layout.glyphs) {
        if(next.has(glyph.key))continue
        const reuse=geometryKey===this.geometryKey?this.geometries.get(glyph.key):null
        if(reuse){next.set(glyph.key,reuse);continue}
        const depth=.16+p.n('textDepth',.36)*.75,bevel=.055
        const g=new THREE.ExtrudeGeometry(this.shapes(glyph.key),{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:quality==='low'?1:2,curveSegments:quality==='high'?5:3,steps:1})
        const b=glyph.metric.bounds;g.translate(-(b[0]!+b[2]!)/2,-(b[1]!+b[3]!)/2,-depth/2)
        const uv=g.getAttribute('uv'),position=g.getAttribute('position')
        for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)*.5,position.getY(i)*.5)
        next.set(glyph.key,g)
      }
    }catch(error){for(const [key,g]of next)if(g!==this.geometries.get(key))g.dispose();throw error}
    // Atomic swap: a failed build leaves the current valid assembly intact.
    for(const letter of this.letters){this.textRoot.remove(letter.root);this.root.remove(letter.shadow)}
    this.letters.length=0
    for(const glyph of layout.glyphs){const root=new THREE.Group(),mesh=new THREE.Mesh(next.get(glyph.key)!,this.metal),shadow=new THREE.Mesh(mesh.geometry,this.shadowMaterial)
      root.add(mesh);this.textRoot.add(root);shadow.matrixAutoUpdate=false;this.root.add(shadow);this.letters.push({root,mesh,shadow,glyph})}
    for(const [key,g]of this.geometries)if(next.get(key)!==g)g.dispose()
    this.geometries=next;this.layout=layout;this.layoutKey=layoutKey;this.geometryKey=geometryKey;this.replacementCount=layout.replacementCount;this.truncated=layout.truncated;this.rebuilds++
    const b=layout.bounds
    this.bounds={x:Math.max(.7,(b.max[0]-b.min[0])/2),y:Math.max(.5,(b.max[1]-b.min[1])/2),z:Math.max(.3,(b.max[2]-b.min[2])/2),cy:(b.max[1]+b.min[1])/2}
  }
  apply(p: Cinema2GravitonPerformance, quality: Cinema2RenderQualityLevel) {
    if(this.disposed)return
    this.sync(p,quality)
    const gain=p.n('masterIntensity',.75),glow=p.n('fieldGlow',.26)*gain,reflection=p.n('metallicReflection',.48)
    this.color(this.metal.color,'structural',p)
    // Retain the silver source texture, with an independently editable structural tint.
    this.metal.color.lerp(this.silver,.62).multiplyScalar(gain)
    this.shardMetal.color.copy(this.metal.color)
    this.metal.roughness=this.shardMetal.roughness=.72-reflection*.6
    this.metal.envMapIntensity=this.shardMetal.envMapIntensity=(.1+reflection*1.5)*p.n('reflection',.25)*4
    this.metal.emissive.copy(this.metal.color);this.metal.emissiveIntensity=gain*.06
    this.color(this.shardMetal.emissive,'accent',p)
    this.shardMetal.emissiveIntensity=p.value('flashAccents')===false?0:p.high*.22*gain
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
    this.lights.forEach((light,i)=>{this.color(light.color,i?'secondary':'primary',p);light.intensity=glow*(2+p.build*3)*p.n('lightSpill',.3)*5})
    const budget=quality==='low'?60:quality==='medium'?120:180
    this.shards.count=Math.min(budget,Math.round(p.n('shardCount',100,24,180)))
    this.trails.count=this.shards.count*3;this.trails.visible=p.n('shardTrail',.18)>0 && quality!=='low' && p.n('motion',.75)>0
    this.color(this.trailMaterial.color,'primary',p);this.trailMaterial.opacity=p.n('shardTrail',.18)*glow*.24
    this.color(this.particleMaterial.color,'secondary',p)
    const phase=p.phase*Math.PI*2
    for(let i=0;i<this.shards.count;i++) {
      const seed=gravitSeed(i),sparse=p.weights[9]!>.1 && i%3!==0?1-p.weights[9]!:1
      gravitPose(i,phase,p,this.bounds,this.pose)
      this.dummy.position.set(this.pose[0]!,this.pose[1]!,this.pose[2]!)
      this.dummy.rotation.set(phase*.3+seed*6,seed*8+phase*.18+(i%3===1?p.snare*.28:0),seed*3)
      const size=(.045+gravitSeed(i*13+73)*.11)*this.pose[3]!*sparse
      this.dummy.scale.set(size*(1.2+seed*1.6),size*.42,size*.6);this.dummy.updateMatrix();this.shards.setMatrixAt(i,this.dummy.matrix)
      this.color(this.instanceColor,i%3===p.motif?'accent':i%3===1?'secondary':'structural',p)
      this.instanceColor.lerp(this.metal.color,.7);this.shards.setColorAt(i,this.instanceColor)
      if(this.trails.visible)for(let t=0;t<3;t++){
        gravitPose(i,phase-(t+1)*.035,p,this.bounds,this.pose);this.dummy.position.set(this.pose[0]!,this.pose[1]!,this.pose[2]!);this.dummy.scale.multiplyScalar(.68);this.dummy.updateMatrix();this.trails.setMatrixAt(i*3+t,this.dummy.matrix)
      }
    }
    this.shards.instanceMatrix.needsUpdate=true;if(this.shards.instanceColor)this.shards.instanceColor.needsUpdate=true
    if(this.trails.visible)this.trails.instanceMatrix.needsUpdate=true
    this.particles.count=Math.floor((quality==='low'?60:quality==='medium'?160:360)*p.n('particleDensity',.2))
    for(let i=0;i<this.particles.count;i++){
      gravitPose(i+500,phase*.6,p,this.bounds,this.pose);this.dummy.position.set(this.pose[0]!*1.12,this.pose[1]!*1.18,this.pose[2]!-1);this.dummy.scale.setScalar(.6+gravitSeed(i)*.7);this.dummy.updateMatrix();this.particles.setMatrixAt(i,this.dummy.matrix)
    }
    if(this.particles.count)this.particles.instanceMatrix.needsUpdate=true
  }
  estimateGpuBytes(){let bytes=0;for(const g of [this.shards.geometry,this.particles.geometry,...this.geometries.values()]){for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;bytes+=g.index?.array.byteLength??0}return bytes+1080*64+4*1024*1024*4*4/3}
  inspect(){return {glyphCount:this.letters.length,geometryCount:this.geometries.size,rebuilds:this.rebuilds,replacementCount:this.replacementCount,truncated:this.truncated,shardCount:this.shards.count,particleCount:this.particles.count,fieldBounds:this.bounds}}
  dispose(){
    if(this.disposed)return;this.disposed=true
    for(const letter of this.letters)this.root.remove(letter.shadow)
    for(const g of this.geometries.values())g.dispose();this.geometries.clear()
    this.shards.geometry.dispose();this.particles.geometry.dispose()
    for(const m of [this.metal,this.shardMetal,this.trailMaterial,this.particleMaterial,this.shadowMaterial])m.dispose()
    for(const mesh of [this.shards,this.trails,this.particles]){mesh.dispose();this.root.remove(mesh)}
    for(const light of this.lights)this.root.remove(light)
    this.root.remove(this.textRoot);this.letters.length=0
    // Texture ownership belongs to the native module, including late async loads.
  }
}
