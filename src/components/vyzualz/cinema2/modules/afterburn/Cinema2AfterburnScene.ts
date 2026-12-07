import type * as T from 'three'
import type * as OT from 'opentype.js'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import type { Cinema2RenderQualityLevel } from '../../contracts/Cinema2NativePresetManifest'
import { applyAfterburnMaterial, type AfterburnUniforms } from './Cinema2AfterburnMaterial'
import { AFTERBURN_FLOOR_Y as FLOOR, anton, resolveAfterburnLayout, type AfterburnFont, type Commands, type AfterburnGlyph } from './Cinema2AfterburnTypography'
import { Cinema2AfterburnPerformance } from './Cinema2AfterburnPerformance'
import fontMetrics from './Cinema2AfterburnMetrics.generated.json'
interface Letter { root: T.Group; mesh: T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>; contact: T.Mesh; u: AfterburnUniforms; glyph: AfterburnGlyph }
interface Vent { root: T.Group; shutter: T.Mesh; lamp: T.Mesh; index: number }
const PALETTE = { background: [17/255,13/255,14/255], structural: [52/255,55/255,59/255], primary: [1,118/255,45/255], secondary: [179/255,44/255,38/255], accent: [1,225/255,162/255] } as const
export async function loadAfterburnFont(): Promise<OT.Font> {
  const [opentype, response] = await Promise.all([import('opentype.js'), fetch('/cinema2/fonts/afterburn.ttf')])
  if (!response.ok) throw new Error(`AFTERBURN font: HTTP ${response.status}`)
  return opentype.parse(await response.arrayBuffer())
}
/** Scene content only. The native Three bridge owns renderer, camera, targets and shader preparation. */
export class Cinema2AfterburnScene {
  private readonly box: T.BoxGeometry
  private readonly steel: T.MeshStandardMaterial
  private readonly dark: T.MeshStandardMaterial
  private readonly lamp: T.MeshStandardMaterial
  private readonly hazeMaterial: T.MeshBasicMaterial
  private readonly shadow: T.MeshBasicMaterial
  private readonly textRoot: T.Group
  private readonly stage: T.Group
  private readonly vents: Vent[] = []
  private readonly troughs: T.Mesh[] = []
  private readonly letters: Letter[] = []
  private readonly ribbons: T.Mesh[] = []
  private readonly spill: T.PointLight[] = []
  private readonly sparks: T.InstancedMesh
  private readonly dummy: T.Object3D
  private readonly projection: T.Matrix4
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
  constructor(private readonly library: Cinema2ThreeLibrary, private readonly root: T.Object3D, private readonly font: OT.Font) {
    const { THREE } = library
    this.box = new THREE.BoxGeometry(1,1,1)
    this.steel = new THREE.MeshStandardMaterial({ metalness:.78,roughness:.46 })
    this.dark = new THREE.MeshStandardMaterial({ color:0x080607,metalness:1,roughness:.62 })
    this.lamp = new THREE.MeshStandardMaterial({ color:0x080202,roughness:.4,emissive:0xff762d })
    this.shadow = new THREE.MeshBasicMaterial({ color:0x000000,transparent:true,depthWrite:false,opacity:.55,polygonOffset:true,polygonOffsetFactor:-1 })
    this.hazeMaterial = new THREE.MeshBasicMaterial({ color:0xff762d,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending })
    this.textRoot = new THREE.Group(); this.textRoot.name='afterburn-editable-metal'; root.add(this.textRoot)
    this.stage = new THREE.Group(); this.stage.name='afterburn-furnace'; root.add(this.stage)
    const block=(material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,parent:T.Object3D=this.stage)=>{
      const mesh=new THREE.Mesh(this.box,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh
    }
    block(this.dark,0,FLOOR-.14,-.9,11,.25,8)
    // Recessed sidewalls and furnace teeth frame the word without crossing its silhouette.
    block(this.dark,0,.2,-3.6,12,3,.5)
    for (const sign of [-1,1]) {
      block(this.steel,sign*4.1,.15,-2.5,.8,2.12,1.4)
      block(this.steel,sign*3.75,FLOOR+.08,-.4,.4,.16,5.5)
      for(let i=0;i<5;i++) block(this.steel,sign*(4.7+i*.32),FLOOR+.65,-3.1,.12,1.3,.22)
      const light=new THREE.PointLight(0xff762d,0,5,2);light.position.set(sign*2,FLOOR+.25,.8);root.add(light);this.spill.push(light)
    }
    for(let i=0;i<12;i++) {
      const x=(i-5.5)*.55, vent=new THREE.Group();vent.position.set(x,FLOOR+.32,-3.22);this.stage.add(vent)
      block(this.steel,0,0,0,.49,.63,.23,vent)
      block(this.dark,0,0,.14,.38,.48,.04,vent)
      const lamp=block(this.lamp,0,0,.17,.31,.42,.025,vent)
      const shutter=block(this.steel,0,0,.22,.4,.46,.08,vent)
      this.vents.push({root:vent,shutter,lamp,index:i})
    }
    for(let i=0;i<3;i++) this.troughs.push(block(this.lamp,0,FLOOR+.004,1.9+i*.23,6.9,.018,.028))
    this.sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.012,0),new THREE.MeshBasicMaterial({color:0xffd78a,toneMapped:false}),192)
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.sparks.frustumCulled=false;root.add(this.sparks)
    for(let i=0;i<4;i++) {
      const ribbon=new THREE.Mesh(new THREE.PlaneGeometry(1,1,1,1),this.hazeMaterial);ribbon.rotation.x=-.18;root.add(ribbon);this.ribbons.push(ribbon)
    }
    this.dummy=new THREE.Object3D()
    this.projection=new THREE.Matrix4().set(1,.10,0,0, 0,0,0,FLOOR+.006, 0,-.22,1,0, 0,0,0,1)
    this.fog=new THREE.FogExp2(0x110d0e,0)
  }
  private color(target:T.Color,key:keyof typeof PALETTE,p:Cinema2AfterburnPerformance) {
    const value=p.value(key), base=PALETTE[key]
    const c=Array.isArray(value) && value.length>=3 && value.slice(0,3).every(v=>typeof v==='number'&&Number.isFinite(v)) ? value : base
    target.setRGB(c[0]!,c[1]!,c[2]!,this.library.THREE.SRGBColorSpace)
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
    const settings={text:typeof p.value('text')==='string'?p.value('text') as string:'AFTERBURN',font:(p.value('font')==='anton'?'anton':'progress') as AfterburnFont,
      tracking:p.n('tracking',.04,-.15,.5),spacing:p.n('wordSpacing',.84,.55,1.2),size:p.n('glyphScale',.42,.35,1.5),layout:p.value('layout')}
    // Dense distressed contours keep all characters at lower tessellation for long text.
    const count=Array.from(settings.text).filter(c=>c.trim()).length
    quality=count>24?'low':count>12&&quality==='high'?'medium':quality
    const nextLayoutKey=JSON.stringify(settings), geometryKey=JSON.stringify([settings.font,p.n('thickness',.45),p.n('bevel',.14),quality])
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
        const depth=.12+p.n('thickness',.45)*.7, bevel=.001+p.n('bevel',.14)*.025
        const geometry=new THREE.ExtrudeGeometry(this.shapes(glyph.key),{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:quality==='high'?2:1,curveSegments:quality==='low'?2:3,steps:1})
        const b=glyph.metric.bounds;geometry.translate(-(b[0]!+b[2]!)/2,-(b[1]!+b[3]!)/2,-depth/2)
        next.set(glyph.key,geometry)
      }
    }catch(error){for(const [key,g]of next)if(g!==this.geometries.get(key))g.dispose();throw error}
    for(const letter of this.letters){this.textRoot.remove(letter.root);this.root.remove(letter.contact);letter.mesh.material.dispose()}
    this.letters.length=0
    for(const glyph of layout.glyphs) {
      const material=new THREE.MeshStandardMaterial({metalness:.8,roughness:.42})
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
    const gain=p.n('masterIntensity',.75),emission=p.n('emission',.62)*gain,heat=p.stored
    this.color(this.steel.color,'structural',p);this.steel.color.multiplyScalar(.32);this.color(this.lamp.emissive,'primary',p);this.color(this.hazeMaterial.color,'primary',p)
    this.lamp.emissiveIntensity=emission*(.4+heat*2.3+p.drop*.6)
    this.shadow.opacity=p.n('shadow',.55)*.7
    let scene:T.Object3D|null=this.root
    while(scene && !(scene as T.Scene).isScene)scene=scene.parent
    if(scene && (scene as T.Scene).isScene) {(scene as T.Scene).fog=this.fog}
    this.color(this.fog.color,'background',p);this.fog.density=p.n('atmosphere',.1)*.11
    const mode=this.layout?.mode,words=this.layout?.words.length ?? 1
    const selected=Math.floor(p.beat/8)%Math.max(1,words)
    for(const letter of this.letters) {
      const {glyph,root,u}=letter
      root.position.set(glyph.x,glyph.y,glyph.z);root.rotation.set(0,glyph.yaw,0);root.scale.setScalar(glyph.scale)
      root.visible=mode!=='sequential'||glyph.word===selected
      root.updateMatrix();letter.contact.matrix.multiplyMatrices(this.projection,root.matrix);letter.contact.visible=root.visible && this.shadow.opacity>0
      this.color(letter.mesh.material.color,'structural',p)
      u.abPhase.value=p.phase;u.abHeat.value=heat;u.abWidth.value=p.n('hotZoneWidth',.35);u.abConduction.value=Math.min(1,p.n('conductivity',.5)+p.mid*.25)
      u.abEmission.value=emission*8;u.abOxide.value=p.n('oxide',.48);u.abKick.value=p.kick;u.abSnare.value=p.snare;u.abDrop.value=p.drop
      this.color(u.abPrimary.value,'primary',p);this.color(u.abSecondary.value,'secondary',p);this.color(u.abAccent.value,'accent',p)
    }
    const sink=p.weights[7]!,forge=p.weights[6]!,residual=p.weights[9]!,melt=p.weights[4]!
    for(const vent of this.vents) {
      const bank=.5+.5*Math.sin(p.phase*3.14+vent.index*.6)
      const aperture=Math.min(1,p.n('ventAperture',.42)*(.45+heat*.55+melt*.3+sink*.25+forge*bank*.25+p.drop*.25))*(1-residual*.8)
      vent.shutter.rotation.x=-aperture*1.18;vent.lamp.scale.y=.1+aperture*.42
      vent.root.position.y=FLOOR+.32
    }
    this.troughs.forEach((trough,i)=>{trough.scale.x=6.9*(.8+.2*Math.sin(p.phase+i*.6));trough.visible=emission>0})
    for(const light of this.spill){this.color(light.color,'primary',p);light.intensity=p.n('lightSpill',.3)*emission*(3+heat*16+p.drop*5)}
    const limit=quality==='low'?32:quality==='medium'?80:192
    this.sparks.count=Math.floor(limit*p.n('embers',.22)*(.3+heat+p.high*.65))
    this.sparks.visible=emission>0 && this.sparks.count>0
    this.color((this.sparks.material as T.MeshBasicMaterial).color,'accent',p)
    for(let i=0;i<this.sparks.count;i++) {
      const seed=((i+1)*.61803398875)%1,age=(p.phase*(.27+seed*.18)+seed)%1
      this.dummy.position.set((seed-.5)*6.2+Math.sin(age*8+i)*.04,FLOOR+age*(.8+seed*1.8),-1.9+((i*.3819)%1)*2.4)
      this.dummy.scale.setScalar(Math.sin(age*Math.PI)*(.35+seed*.6));this.dummy.updateMatrix();this.sparks.setMatrixAt(i,this.dummy.matrix)
    }
    if(this.sparks.count)this.sparks.instanceMatrix.needsUpdate=true
    this.hazeMaterial.opacity=p.n('haze',.18)*emission*(.025+heat*.06)
    this.ribbons.forEach((r,i)=>{r.visible=this.hazeMaterial.opacity>0 && quality!=='low';r.position.set((i-1.5)*1.3+Math.sin(p.phase*2+i)*.13,FLOOR+.8,-1.4);r.scale.set(.018+heat*.03,1.4+Math.sin(p.phase+i)*.1,1)})
  }
  estimateGpuBytes() { let bytes=0;for(const g of [this.box,this.sparks.geometry,...this.geometries.values()]){for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;bytes+=g.index?.array.byteLength??0}return bytes+192*64 }
  inspect(){return {glyphCount:this.letters.length,geometryCount:this.geometries.size,rebuilds:this.rebuilds,replacementCount:this.replacementCount,truncated:this.truncated,emberCount:this.sparks.count}}
  dispose() {
    if(this.disposed)return;this.disposed=true
    for(const letter of this.letters){letter.mesh.material.dispose();this.root.remove(letter.contact)}
    for(const g of this.geometries.values())g.dispose();this.geometries.clear();this.box.dispose();this.sparks.geometry.dispose();this.sparks.dispose();(this.sparks.material as T.Material).dispose()
    for(const r of this.ribbons){r.geometry.dispose();this.root.remove(r)}
    for(const m of [this.steel,this.dark,this.lamp,this.shadow,this.hazeMaterial])m.dispose()
    for(const light of this.spill)this.root.remove(light)
    this.root.remove(this.sparks,this.stage,this.textRoot);this.letters.length=0
  }
}
