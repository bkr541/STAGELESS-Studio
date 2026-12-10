// Offline production-domain checks; not a substitute for production WebGL acceptance.
// node --experimental-strip-types --test scripts/cinema2-mosaic-domain.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { MOSAIC_PATTERNS, MOSAIC_CAPACITY, mosaicBand, mosaicChannel, mosaicReferenceUv, mosaicPose, mosaicTileTilt, mosaicBlend, mosaicPattern } from '../src/components/vyzualz/cinema2/modules/mosaic/MosaicDomain.ts'
const defaults={pattern:'uncoil',phase:1.8,extrusion:.45,rotation:33,scatter:1,intensity:.75,safe:true,locked:false,readability:true,vocal:0,kick:0,snare:0,drop:0,bass:0,mid:0,build:0,downbeat:0,phrase:0,impact:0,high:0,energy:0,beat:0,frameEmission:.35,groups:16,bands:3,radius:4.6,opening:.28,gap:.1,frameWidth:.055,helix:11,height:0,vertical:.65,torsion:.7,structuralRotation:.75,pendulum:.7,depthSeparation:3.1,motionRange:.85,momentum:0,bar:0,section:0,transitionProgress:.6,reactivity:.75}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`)
const area=points=>points.reduce((sum,[x,y],i)=>{const [nx,ny]=points[(i+1)%points.length];return sum+x*ny-y*nx},0)/2

test('all 68 topology combinations have positive, consistently wound wedges and bounded reference UVs at geometry extremes',()=>{
  for(let groups=8;groups<=24;groups++)for(let bands=1;bands<=4;bands++){
    assert.ok(groups*bands<=MOSAIC_CAPACITY)
    for(const radius of [3.2,4.6,5.1])for(const opening of [.2,.28,.42])for(const gap of [.005,.1,.16])for(let j=0;j<bands;j++){
      const b=mosaicBand({...defaults,groups,bands,radius,opening,gap,frameWidth:.1},j)
      assert.ok(b.ri>0&&b.ro>b.ri&&b.border>0);assert.ok(area(b.points)>area(b.face)&&area(b.face)>0)
      for(const [x,y] of b.face)for(let g=0;g<groups;g++)assert.ok(mosaicReferenceUv(x,y,b.center,2*Math.PI*(g+.5)/groups,radius).every(v=>v>=0&&v<=1))
    }
  }
})
test('default reference-space deployment and band articulation match authored dimensions',()=>{
  const pose={...defaults,intensity:0,reactivity:0};const first=mosaicPose(0,pose),last=mosaicPose(15,pose)
  near(first.z,4.1);near(last.z,-6.9);near(first.z-last.z,11)
  for(let j=0;j<3;j++)near(mosaicTileTilt(j,3,first,pose),(19+7*j)*Math.PI/180)
  assert.ok(mosaicPose(0,{...pose,extrusion:1}).extrude>mosaicPose(0,{...pose,extrusion:0}).extrude)
  near(mosaicTileTilt(2,3,first,{...pose,rotation:0}),0)
})
test('eight patterns produce different poses and finite bounded transforms across musical and parameter extremes',()=>{
  assert.equal(new Set(MOSAIC_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:16},(_,g)=>mosaicPose(g,{...defaults,pattern:value}))))).size,8)
  for(const {value} of MOSAIC_PATTERNS)for(const locked of [false,true])for(const safe of [false,true])for(const phase of [0,.8,2.3,5.5,100])for(let g=0;g<24;g++){
    const p=mosaicPose(g,{...defaults,pattern:value,groups:24,phase,locked,safe,helix:12,radius:5.1,height:.35,rotation:60,extrusion:1,scatter:1,kick:1,snare:1,drop:1,bass:1,mid:1,build:1,impact:1,intensity:1})
    assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.z>=-9.4&&p.z<=5.1&&p.light>=0&&p.light<=1)
  }
})
test('collapse completes, paused blending holds, interruptions interpolate from current pose',()=>{
  for(let g=0;g<16;g++)near(mosaicPose(g,{...defaults,pattern:'collapse',transitionProgress:1,intensity:0}).z,0)
  assert.equal(mosaicBlend(.1,1,true,false),0);assert.equal(mosaicBlend(.1,1,false,true),1)
  const blend=mosaicBlend(.1,1,false,false);assert.ok(blend>0&&blend<1);assert.ok(blend>mosaicBlend(.1,4,false,false))
})
test('continuous and grouped media retain valid channel indices and legacy pattern aliases',()=>{
  for(let g=0;g<24;g++)for(let j=0;j<4;j++)for(const mode of ['rows','columns','blocks'])for(let channels=1;channels<=3;channels++){
    const channel=mosaicChannel(g,j,24,mode,true,channels,7);assert.ok(channel>=0&&channel<channels);assert.equal(mosaicChannel(g,j,24,mode,false,channels,7),7%channels)
  }
  assert.deepEqual(['mosaic','extrusion','fragmentation','wave','reconstruction','pixel-relay'].map(mosaicPattern),['aperture','uncoil','corkscrew','vortex','collapse','pendulum'])
})
