import type * as T from 'three'
import type { Cinema2ThreeLibrary } from '../three/Cinema2ThreeLibrary'
import { clipFaultlinePolygon } from './Cinema2FaultlineGeometry'
export type FaultlinePoint = readonly [number, number]
export const FAULTLINE_GROUND_PATH: readonly FaultlinePoint[] = [[0,-8],[0,-2.1],[-.14,.5],[-.66,1.65],[.38,3.15],[-.54,5.3],[.18,7.7],[-.32,11.5]]
export function faultlinePathX(path: readonly FaultlinePoint[], z: number) {
  for(let i=1;i<path.length;i++){const a=path[i-1]!,b=path[i]!;if(z<=b[1])return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])}
  return path[path.length-1]![0]
}
export function faultlineBoundarySection(path: readonly FaultlinePoint[], min: number, max: number): FaultlinePoint[] {
  return [[faultlinePathX(path,min),min],...path.filter(p=>p[1]>min&&p[1]<max),[faultlinePathX(path,max),max]]
}
export interface FaultlineFloorPlate {
  geometry: T.BufferGeometry; polygon: FaultlinePoint[]; sign: number; band: number; row: number
  center: FaultlinePoint; top: Float32Array; distance: number; support: boolean
}
/** Closed, independently owned plates. The same fault clips both structural masses;
 * short diagonal half-plane cuts add physical secondary breaks, never decals. */
export function buildFaultlineFloor(THREE: Cinema2ThreeLibrary['THREE'], half: number, back: number, supportMin: number, supportMax: number): FaultlineFloorPlate[] {
  const rows=[back,-.78,.82,2.9,5.45,11.5], plates: FaultlineFloorPlate[]=[]
  for(const sign of [-1,1])for(let row=0;row<rows.length-1;row++)for(let band=0;band<3;band++){
    const low=rows[row]!+.009,high=rows[row+1]!-.009
    const border=(b: number,z: number)=>sign*(b===1?1.72+.11*Math.sin(row*1.7):b===2?3.65+.15*Math.cos(row):half+2)+.03*z
    const inner=band===0?faultlineBoundarySection(FAULTLINE_GROUND_PATH,low,high):[[border(band,low),low],[border(band,high),high]] as FaultlinePoint[]
    // Angled panel joints meet the fault; farther joints are offset at band boundaries.
    const offset=sign*band*.12
    const polygon: FaultlinePoint[]=[...inner.map(([x,z])=>[x+(band?sign*.008:0),z+offset] as FaultlinePoint),[border(band+1,high)-sign*.008,high+offset+sign*.12],[border(band+1,low)-sign*.008,low+offset+sign*.12]]
    const pieces=band===0&&(row===2||row===3)?[clipFaultlinePolygon(polygon,.24*sign,1,(low+high)/2-.007),clipFaultlinePolygon(polygon,-.24*sign,-1,-(low+high)/2-.007)]:[polygon]
    for(const contour of pieces){if(contour.length<3)continue
      const cx=contour.reduce((n,p)=>n+p[0],0)/contour.length,cz=contour.reduce((n,p)=>n+p[1],0)/contour.length
      const shape=new THREE.Shape(contour.map(([x,z])=>new THREE.Vector2(x,-z)))
      const depth=.24+(row%2)*.035
      const geometry=new THREE.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:false,curveSegments:1})
      geometry.translate(0,0,-depth);geometry.rotateX(-Math.PI/2)
      const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),groups:number[][]=[[],[],[]]
      const isSupport=high>=supportMin&&low<=supportMax
      for(let i=0;i<p.count;i+=3){
        const mx=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,mz=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3
        const material=n.getY(i)>.9?0:Math.abs(mx-faultlinePathX(FAULTLINE_GROUND_PATH,mz))<.035?2:1
        for(let j=0;j<3;j++){
          const x=p.getX(i+j),z=p.getZ(i+j),distance=Math.abs(x-faultlinePathX(FAULTLINE_GROUND_PATH,z))
          const falloff=Math.max(0,1-distance/3.6)
          const outside=Math.min(1,Math.max(0,supportMin-z,z-supportMax)*2)
          const height=falloff*outside*(.025*Math.sin(row*2.4+sign)+.035*Math.cos(z*1.1))
          groups[material]!.push(x,p.getY(i+j)+height,z)
        }
      }
      geometry.dispose()
      const result=new THREE.BufferGeometry(),positions=groups.flat()
      result.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
      result.setAttribute('faultRest',new THREE.Float32BufferAttribute(positions,3))
      let start=0;for(let m=0;m<3;m++){result.addGroup(start,groups[m]!.length/3,m);start+=groups[m]!.length/3}
      result.translate(-cx,0,-cz);result.computeVertexNormals();result.computeBoundingBox()
      const top=new Float32Array(groups[0]!)
      for(let i=0;i<top.length;i+=3){top[i]-=cx;top[i+2]-=cz}
      plates.push({geometry:result,polygon:contour,sign,band,row,center:[cx,cz],top,distance:band===0?.45:band===1?2.65:5.1,support:isSupport})
    }
  }
  return plates
}
