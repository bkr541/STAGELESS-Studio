import type * as T from 'three'
import type * as OT from 'opentype.js'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { applyAfterburnMaterial, type AfterburnUniforms } from './Cinema2AfterburnMaterial'
import { AFTERBURN_CAP_HEIGHT, AFTERBURN_FLOOR_Y as FLOOR, anton, moka, readAfterburnFont, resolveAfterburnLayout, type Commands, type AfterburnGlyph } from './Cinema2AfterburnTypography'
import { Cinema2AfterburnPerformance } from './Cinema2AfterburnPerformance'
import fontMetrics from './Cinema2AfterburnMetrics.generated.json'
import { Cinema2AfterburnForge, geometryBytes } from './Cinema2AfterburnForge'
interface Letter { root: T.Group; mesh: T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>; contact: T.Mesh; u: AfterburnUniforms; glyph: AfterburnGlyph }
const PALETTE = { background: [3/255,2/255,2/255], structural: [52/255,55/255,59/255], primary: [1,118/255,45/255], secondary: [179/255,44/255,38/255], accent: [1,225/255,162/255] } as const
export async function loadAfterburnFont(): Promise<OT.Font> {
  const [opentype, response] = await Promise.all([import('opentype.js'), fetch('/cinema2/fonts/afterburn.ttf')])
  if (!response.ok) throw new Error(`AFTERBURN font: HTTP ${response.status}`)
  return opentype.parse(await response.arrayBuffer())
}
/** Scene content only. The native Three bridge owns renderer, camera, targets and shader preparation. */
export class Cinema2AfterburnScene {
  private readonly forge: Cinema2AfterburnForge
  private readonly hazeMaterial: T.MeshBasicMaterial
  private readonly shadow: T.MeshBasicMaterial
  private readonly textRoot: T.Group
  private readonly letters: Letter[] = []
  private readonly ribbons: T.Mesh[] = []
  private readonly spill: T.PointLight[] = []
  private readonly sparks: T.InstancedMesh
  private readonly dummy: T.Object3D
  private readonly projection: T.Matrix4
  private readonly structural: T.Color
  private readonly colors: [T.Color,T.Color,T.Color]
  private readonly fog: T.FogExp2
  private geometries = new Map<string,T.BufferGeometry>()
  private layoutKey = ''
  private geometryKey = ''
  private pendingKey = ''
  private pendingAt = 0
  private layout: ReturnType<typeof resolveAfterburnLayout> | null = null
  private disposed = false
  rebuilds = 0
  replacementCount = 0
  truncated = false
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D, private readonly font: OT.Font, lava: T.Object3D) {
    const { THREE } = library
    this.forge = new Cinema2AfterburnForge(library, lava); root.add(this.forge.root)
    this.shadow = new THREE.MeshBasicMaterial({ color:0x000000,transparent:true,depthWrite:false,opacity:.55,polygonOffset:true,polygonOffsetFactor:-1 })
    this.hazeMaterial = new THREE.MeshBasicMaterial({ color:0xff762d,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending })
    this.textRoot = new THREE.Group(); this.textRoot.name='afterburn-editable-metal'; root.add(this.textRoot)
    for (const sign of [-1,1]) {
      const light = new THREE.PointLight(0xff762d,0,6,2);light.position.set(sign*2.3,FLOOR+.3,.65);root.add(light);this.spill.push(light)
    }
    this.sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.012,0),new THREE.MeshBasicMaterial({color:0xffd78a,toneMapped:false}),192)
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.sparks.frustumCulled=false;root.add(this.sparks)
    for(let i=0;i<4;i++) {
      const ribbon=new THREE.Mesh(new THREE.PlaneGeometry(1,1,1,1),this.hazeMaterial);ribbon.rotation.x=-.18;root.add(ribbon);this.ribbons.push(ribbon)
    }
    this.dummy=new THREE.Object3D()
    this.projection=new THREE.Matrix4().set(1,.10,0,0, 0,0,0,FLOOR+.006, 0,-.22,1,0, 0,0,0,1)
    this.structural=new THREE.Color()
    this.colors=[new THREE.Color(),new THREE.Color(),new THREE.Color()]
    this.fog=new THREE.FogExp2(0x030202,0)
  }
  private color(target:T.Color,key:keyof typeof PALETTE,p:Cinema2AfterburnPerformance) {
    const value=p.value(key), base=PALETTE[key]
    const c=Array.isArray(value) && value.length>=3 && value.slice(0,3).every(v=>typeof v==='number'&&Number.isFinite(v)) ? value : base
    target.setRGB(c[0]!,c[1]!,c[2]!,this.library.THREE.SRGBColorSpace)
  }
  private shapes(key:string) {
    const {THREE}=this.library, split=key.indexOf(':'), font=key.slice(0,split), character=key.slice(split+1)
    const path=new THREE.ShapePath()
    if(font==='anton' || font==='moka') {
      const glyphs=font==='moka'?moka:anton
      const commands:Commands=glyphs[character]?.commands ?? glyphs['?']!.commands
      for(const c of commands) {
        const a=c.slice(1) as number[], command=String(c[0]).toUpperCase()
        if(command==='M')path.moveTo(a[0]!,a[1]!)
        else if(command==='L')path.lineTo(a[0]!,a[1]!)
        else if(command==='Q')path.quadraticCurveTo(a[0]!,a[1]!,a[2]!,a[3]!)
        else if(command==='C')path.bezierCurveTo(a[0]!,a[1]!,a[2]!,a[3]!,a[4]!,a[5]!)
        else path.currentPath?.closePath()
      }
    } else {
      for(const c of this.font.charToGlyph(character).getPath(0,0,this.font.unitsPerEm*fontMetrics.scale).commands) {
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
  private sync(p:Cinema2AfterburnPerformance,quality:Cinema2RenderQualityLevel) {
    const settings={text:typeof p.value('text')==='string'?p.value('text') as string:'AFTERBURN',font:readAfterburnFont(p.value('font')),
      tracking:p.n('tracking',.02,-.15,.5),spacing:p.n('wordSpacing',.84,.55,1.2),size:p.n('glyphScale',.85,.35,1.5),layout:p.value('layout')}
    // Dense distressed contours keep all characters at lower tessellation for long text.
    const count=Array.from(settings.text).filter(c=>c.trim()).length
    quality=count>24?'low':count>12&&quality==='high'?'medium':quality
    const nextLayoutKey=JSON.stringify(settings), geometryKey=JSON.stringify([settings.font,p.n('thickness',.72),p.n('bevel',.32),quality])
    if(nextLayoutKey===this.layoutKey && geometryKey===this.geometryKey)return
    const key=nextLayoutKey+geometryKey
    if(this.layout && key!==this.pendingKey){this.pendingKey=key;this.pendingAt=performance.now();return}
    if(this.layout && performance.now()-this.pendingAt<90)return
    const layout=resolveAfterburnLayout(settings),{THREE}=this.library, next=new Map<string,T.BufferGeometry>()
    // Construct every needed glyph before replacing the currently valid assembly.
    try {
      for(const glyph of layout.glyphs) {
        if(next.has(glyph.key))continue
        const reuse=geometryKey===this.geometryKey ? this.geometries.get(glyph.key) : null
        if(reuse){next.set(glyph.key,reuse);continue}
        const depth=.12+p.n('thickness',.72)*.7, bevel=.0005+p.n('bevel',.32)*.006
        const geometry=new THREE.ExtrudeGeometry(this.shapes(glyph.key),{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:quality==='high'?2:1,curveSegments:quality==='low'?2:3,steps:1})
        const b=glyph.metric.bounds;geometry.translate(-(b[0]!+b[2]!)/2,-(b[1]!+b[3]!)/2,-depth/2)
        next.set(glyph.key,geometry)
      }
    }catch(error){for(const [key,g]of next)if(g!==this.geometries.get(key))g.dispose();throw error}
    for(const letter of this.letters){this.textRoot.remove(letter.root);this.root.remove(letter.contact);letter.mesh.material.dispose()}
    this.letters.length=0
    for(const glyph of layout.glyphs) {
      const material=new THREE.MeshStandardMaterial({metalness:.66,roughness:.44})
      const b=glyph.metric.bounds
      const u:AfterburnUniforms={abWeights:{value:p.weights},abPhase:{value:p.phase},abHeat:{value:0},abWidth:{value:.35},abMotion:{value:1},abConduction:{value:.5},abEmission:{value:0},abOxide:{value:.48},abKick:{value:0},abSnare:{value:0},abDrop:{value:0},abPrimary:{value:new THREE.Color()},abSecondary:{value:new THREE.Color()},abAccent:{value:new THREE.Color()},abRank:{value:glyph.index/Math.max(1,layout.glyphs.at(-1)?.index??1)},abSize:{value:new THREE.Vector2(b[2]!-b[0]!,b[3]!-b[1]!)}}
      applyAfterburnMaterial(material,u)
      const mesh=new THREE.Mesh(next.get(glyph.key)!,material),root=new THREE.Group(),contact=new THREE.Mesh(mesh.geometry,this.shadow)
      root.add(mesh);this.textRoot.add(root);contact.matrixAutoUpdate=false;this.root.add(contact)
      this.letters.push({root,mesh,contact,u,glyph})
    }
    for(const [key,g]of this.geometries)if(next.get(key)!==g)g.dispose()
    this.geometries=next;this.layout=layout;this.layoutKey=nextLayoutKey;this.geometryKey=geometryKey;this.replacementCount=layout.replacementCount;this.truncated=layout.truncated;this.rebuilds++
  }
  apply(p:Cinema2AfterburnPerformance,quality:Cinema2RenderQualityLevel) {
    if(this.disposed)return
    this.sync(p,quality)
    const gain=p.n('masterIntensity',.75),emission=p.n('emission',.72)*gain,heat=p.stored
    this.color(this.hazeMaterial.color,'primary',p)
    this.color(this.structural,'structural',p)
    this.color(this.colors[0]!,'primary',p);this.color(this.colors[1]!,'secondary',p);this.color(this.colors[2]!,'accent',p)
    this.forge.apply(p,quality,this.structural,...this.colors)
    this.shadow.opacity=p.n('shadow',.62)*.7
    let scene:T.Object3D|null=this.root
    while(scene && !(scene as T.Scene).isScene)scene=scene.parent
    if(scene && (scene as T.Scene).isScene) {(scene as T.Scene).fog=this.fog}
    this.color(this.fog.color,'background',p);this.fog.density=p.n('atmosphere',.5)*.11
    const mode=this.layout?.mode,words=this.layout?.words.length ?? 1
    const selected=Math.floor(p.beat/8)%Math.max(1,words)
    for(const letter of this.letters) {
      const {glyph,root,u}=letter
      root.position.set(glyph.x,glyph.y,glyph.z);root.rotation.set(0,glyph.yaw,0);root.scale.set(glyph.scale,glyph.scale*AFTERBURN_CAP_HEIGHT,glyph.scale)
      root.visible=mode!=='sequential'||glyph.word===selected
      root.updateMatrix();letter.contact.matrix.multiplyMatrices(this.projection,root.matrix);letter.contact.visible=root.visible && this.shadow.opacity>0
      this.color(letter.mesh.material.color,'structural',p);letter.mesh.material.color.multiplyScalar(1.7)
      u.abMotion.value=1;u.abPhase.value=p.phase;u.abHeat.value=heat;u.abWidth.value=p.n('hotZoneWidth',.42);u.abConduction.value=Math.min(1,p.n('conductivity',.5)+p.mid*.25)
      u.abEmission.value=emission*8;u.abOxide.value=p.n('oxide',.32);u.abKick.value=p.kick;u.abSnare.value=p.snare;u.abDrop.value=p.drop
      this.color(u.abPrimary.value,'primary',p);this.color(u.abSecondary.value,'secondary',p);this.color(u.abAccent.value,'accent',p)
    }
    for(const light of this.spill){this.color(light.color,'primary',p);light.intensity=p.n('lightSpill',.6)*emission*(.8+heat*10+p.kick*9+p.snare*5+p.drop*9)}
    const limit=quality==='low'?32:quality==='medium'?80:192
    this.sparks.count=Math.min(limit,Math.floor(limit*p.n('embers',.20)*(.3+heat+p.high*.65)))
    this.sparks.visible=emission>0 && this.sparks.count>0
    this.color((this.sparks.material as T.MeshBasicMaterial).color,'accent',p)
    for(let i=0;i<this.sparks.count;i++) {
      const seed=((i+1)*.61803398875)%1,age=(p.phase*(.27+seed*.18)+seed)%1
      this.dummy.position.set((seed-.5)*6.2+Math.sin(age*8+i)*.04,FLOOR+age*(.8+seed*1.8),-1.9+((i*.3819)%1)*2.4)
      this.dummy.scale.setScalar(Math.sin(age*Math.PI)*(.35+seed*.6));this.dummy.updateMatrix();this.sparks.setMatrixAt(i,this.dummy.matrix)
    }
    if(this.sparks.count)this.sparks.instanceMatrix.needsUpdate=true
    this.hazeMaterial.opacity=p.n('haze',.16)*emission*(.025+heat*.06)
    this.ribbons.forEach((r,i)=>{r.visible=this.hazeMaterial.opacity>0 && quality!=='low';r.position.set((i-1.5)*1.3+Math.sin(p.phase*2+i)*.13,FLOOR+.8,-1.4);r.scale.set(.018+heat*.03,1.4+Math.sin(p.phase+i)*.1,1)})
  }
  estimateAdditionalGpuBytes() { return this.forge.additionalGpuBytes()+this.sparks.instanceMatrix.array.byteLength }
  estimateGpuBytes() {
    const geometries=new Set([...this.forge.geometries(),...this.forge.lavaGeometries(),this.sparks.geometry,...this.ribbons.map(r=>r.geometry),...this.geometries.values()])
    return [...geometries].reduce((sum,g)=>sum+geometryBytes(g),0)+this.sparks.instanceMatrix.array.byteLength+this.forgeInstanceBytes()
  }
  private forgeInstanceBytes() { let bytes=0;this.forge.root.traverse(o=>{const m=o as T.InstancedMesh;if(m.isInstancedMesh)bytes+=m.instanceMatrix.array.byteLength});return bytes }
  inspect(){return {...this.forge.inspect(),glyphCount:this.letters.length,glyphVertices:[...this.geometries.values()].reduce((sum,g)=>sum+(g.getAttribute('position')?.count??0),0),geometryCount:this.geometries.size,rebuilds:this.rebuilds,replacementCount:this.replacementCount,truncated:this.truncated,emberCount:this.sparks.count}}
  dispose() {
    if(this.disposed)return;this.disposed=true
    for(const letter of this.letters){letter.mesh.material.dispose();this.root.remove(letter.contact)}
    for(const g of this.geometries.values())g.dispose();this.geometries.clear();this.forge.dispose();this.sparks.geometry.dispose();this.sparks.dispose();(this.sparks.material as T.Material).dispose()
    for(const r of this.ribbons){r.geometry.dispose();this.root.remove(r)}
    for(const m of [this.shadow,this.hazeMaterial])m.dispose()
    for(const light of this.spill)this.root.remove(light)
    this.root.remove(this.sparks,this.textRoot);this.letters.length=0
  }
}
