import { expect,it } from 'vitest'
import { BoxGeometry,IcosahedronGeometry } from 'three'
import { smoothBrainDrainSurfaceNormals } from '../modules/brainDrain/BrainDrainSurface'

it('smooths curved UV seams while preserving geometry, UVs and sharp armor edges',()=>{
 const sphere=new IcosahedronGeometry(1,1),before=Array.from(sphere.getAttribute('position').array)
 smoothBrainDrainSurfaceNormals(sphere)
 const p=sphere.getAttribute('position'),n=sphere.getAttribute('normal')
 for(let i=0;i<p.count;i++){const length=Math.hypot(n.getX(i),n.getY(i),n.getZ(i));expect(length).toBeCloseTo(1,5);expect(n.getX(i)*p.getX(i)+n.getY(i)*p.getY(i)+n.getZ(i)*p.getZ(i)).toBeGreaterThan(.98)}
 expect(Array.from(p.array)).toEqual(before)
 const box=new BoxGeometry(),uv=Array.from(box.getAttribute('uv').array),normals=Array.from(box.getAttribute('normal').array)
 smoothBrainDrainSurfaceNormals(box)
 expect(Array.from(box.getAttribute('normal').array)).toEqual(normals)
 expect(Array.from(box.getAttribute('uv').array)).toEqual(uv)
 sphere.dispose();box.dispose()
})
