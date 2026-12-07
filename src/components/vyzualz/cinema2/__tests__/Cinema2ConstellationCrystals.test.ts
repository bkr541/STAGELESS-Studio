import { describe, expect, it, vi } from 'vitest'
import { createCinemaMockWebGL } from '../../../../test/support/CinemaWebGLTestUtils'
import { Cinema2ConstellationRenderer, type Cinema2ConstellationDrawState } from '../modules/constellation/Cinema2ConstellationRenderer'
import { CINEMA2_CONSTELLATION_CRYSTALS, type Cinema2ConstellationCrystalPack } from '../modules/constellation/Cinema2ConstellationCrystals'
const state = (look = 0) => ({ viewProjection: [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],cameraPosition:[0,0,5],timeSeconds:0,look,primary:[1,.2,.1],secondary:[.5,.1,.4],accent:[1,1,1],highlight:[1,1,1],intensity:1,nodeDensity:1,spread:1,depthSpread:1,nodeScale:.18,scaleVariation:.5,spin:0,drift:0,collapse:0,burst:0,internalGlow:1,edgeGlow:1,starDensity:.1,energy:0,bass:0,kick:0,snare:0,highs:0,downbeat:0,phrase:0,drop:0,quality:'high' }) as Cinema2ConstellationDrawState
const fixture = (): Cinema2ConstellationCrystalPack => ({ crystals: Array.from({ length: 3 }, (_, i) => ({name:`source-${i}`,vertices:new Float32Array([0,1,0,0,0,1,0,0,1,0,0,1,-1,-1,0,0,0,1,0,1,1,0,0,1,1,-1,0,0,0,1,1,1,1,0,0,1]),indices:new Uint16Array([0,1,2]),colorImage:{width:2,height:2} as TexImageSource,normalImage:{width:2,height:2} as TexImageSource,textureBytes:44})),release:vi.fn() })
const flush = async () => { for(let i=0;i<5;i++)await Promise.resolve() }
function gpu(){ const gl=createCinemaMockWebGL();Object.assign(gl,{generateMipmap:vi.fn()});return gl }
describe('Constellation supplied crystals',()=>{
 it('routes all 21 original variants through the twelve looks, three per look',()=>{
  expect(CINEMA2_CONSTELLATION_CRYSTALS[0]).toEqual(['amber','cyan','purple']);expect(CINEMA2_CONSTELLATION_CRYSTALS).toHaveLength(12);expect(new Set(CINEMA2_CONSTELLATION_CRYSTALS.flat()).size).toBe(21)
  expect(CINEMA2_CONSTELLATION_CRYSTALS.every(look=>look.length===3)).toBe(true)
 })
 it('uploads textured geometry, partitions global instance ids, and frees old GPU resources on a look change',async()=>{
  const gl=gpu(),pack=fixture(),next=fixture(),load=vi.fn().mockResolvedValueOnce(pack).mockResolvedValueOnce(next),renderer=new Cinema2ConstellationRenderer(gl,load)
  renderer.draw(state());expect(gl.drawElementsInstanced).toHaveBeenCalledTimes(1);await flush()
  expect(renderer.inspect()).toMatchObject({crystalsReady:true,crystalVariants:3,crystalLook:0,crystalTriangles:3,crystalError:null})
  expect(pack.release).toHaveBeenCalledOnce();vi.mocked(gl.drawElementsInstanced).mockClear();renderer.draw(state())
  expect(vi.mocked(gl.drawElementsInstanced).mock.calls.map(call=>call[4])).toEqual([90,59,59,58])
  const before=renderer.estimateGpuBytes();renderer.draw(state(1));await flush();expect(next.release).toHaveBeenCalledOnce();expect(renderer.estimateGpuBytes()).toBe(before)
  expect(gl.deleteTexture).toHaveBeenCalledTimes(6);expect(load).toHaveBeenCalledTimes(2)
  renderer.dispose();renderer.dispose();expect(gl.deleteTexture).toHaveBeenCalledTimes(14)
  expect(gl.deleteBuffer).toHaveBeenCalledTimes(21);expect(gl.deleteVertexArray).toHaveBeenCalledTimes(7)
 })
 it('releases late loads after disposal without allocating their textures',async()=>{
  const gl=gpu(),pack=fixture();let resolve!:(pack:Cinema2ConstellationCrystalPack)=>void
  const renderer=new Cinema2ConstellationRenderer(gl,()=>new Promise(done=>{resolve=done}));renderer.draw(state());renderer.dispose();resolve(pack);await flush()
  expect(pack.release).toHaveBeenCalledOnce();expect(gl.createTexture).toHaveBeenCalledTimes(2)
 })
 it('reports load failures and preserves the last working crystal set',async()=>{
  const gl=gpu(),pack=fixture(),load=vi.fn().mockResolvedValueOnce(pack).mockRejectedValueOnce(Error('offline')),renderer=new Cinema2ConstellationRenderer(gl,load)
  renderer.draw(state());await flush();renderer.draw(state(1));await flush();expect(renderer.inspect()).toMatchObject({crystalsReady:true,crystalLook:0,crystalError:'offline'})
  renderer.dispose()
 })
})
