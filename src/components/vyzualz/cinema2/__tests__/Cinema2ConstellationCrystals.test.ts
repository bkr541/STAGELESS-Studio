import { describe, expect, it, vi } from 'vitest'
import { createCinemaMockWebGL } from '../../../../test/support/CinemaWebGLTestUtils'
import { Cinema2ConstellationRenderer, type Cinema2ConstellationDrawState } from '../modules/constellation/Cinema2ConstellationRenderer'
import { CINEMA2_CONSTELLATION_CRYSTALS } from '../modules/constellation/Cinema2ConstellationCrystals'
import { buildRelayGeometry, RELAY_NODES, RELAY_BYPASSES, RELAY_VERTEX_FLOATS } from '../modules/constellation/Cinema2ConstellationRelayGeometry'
import { migrateCinema2PresetDefaults } from '../parameters/Cinema2PresetDefaultsMigration'
const state = (look = 0):Cinema2ConstellationDrawState => ({ viewProjection: [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],cameraPosition:[0,0,5],timeSeconds:0,look,primary:[.23,.58,.94],secondary:[.38,.28,.82],accent:[1,.43,.1],highlight:[1,.88,.65],intensity:1,nodeDensity:1,spread:1.58,depthSpread:1.42,nodeScale:.18,scaleVariation:.56,spin:.42,drift:.1,collapse:0,burst:.12,internalGlow:1.42,edgeGlow:1.78,starDensity:.85,energy:0,bass:0,kick:0,snare:0,highs:0,downbeat:0,phrase:0,drop:0,quality:'low' })
describe('Constellation RELAY',()=>{
  it('retains the original asset inventory without loading crystal meshes in RELAY',()=>{
    expect(new Set(CINEMA2_CONSTELLATION_CRYSTALS.flat()).size).toBe(21)
    const gl=createCinemaMockWebGL(),renderer=new Cinema2ConstellationRenderer(gl)
    renderer.draw(state());expect(gl.createTexture).not.toHaveBeenCalled();renderer.dispose()
  })
  it('keeps seven persistent junctions and five bypass edges on all three quality tiers',()=>{
    expect(RELAY_NODES).toHaveLength(7);expect(RELAY_BYPASSES).toHaveLength(5)
    const sizes=[]
    for(const tier of ['low','medium','high'] as const){
      const g=buildRelayGeometry(tier),count=g.vertices.length/RELAY_VERTEX_FLOATS
      expect(g.vertices.every(Number.isFinite)).toBe(true);expect(g.indices.every(i=>i<count)).toBe(true)
      expect(g.indices.length%3).toBe(0);sizes.push(g.indices.length)
      const routes=new Set<number>();for(let i=0;i<g.vertices.length;i+=RELAY_VERTEX_FLOATS)if(g.vertices[i+10]===3)routes.add(g.vertices[i+9]!)
      expect([...routes]).toEqual([0,1,2,3,4,5,6])
    }
    expect(sizes[0]).toBeLessThan(sizes[1]!);expect(sizes[1]).toBeLessThan(sizes[2]!)
  })
  it('updates energy programs and beat phase without reallocating the persistent graph; releases buffers on teardown',()=>{
    const gl=createCinemaMockWebGL(),renderer=new Cinema2ConstellationRenderer(gl)
    renderer.draw(state());const bytes=renderer.estimateGpuBytes();expect(bytes).toBeGreaterThan(0)
    const uploads=vi.mocked(gl.bufferData).mock.calls.length
    for(let look=0;look<12;look++)renderer.draw({...state(look),performing:true,beatPosition:look+1,dropAgeBeats:look})
    expect(gl.drawElements).toHaveBeenCalledTimes(13);expect(gl.bufferData).toHaveBeenCalledTimes(uploads)
    expect(renderer.inspect()).toMatchObject({relayReady:true,relayJunctions:7,relayTrunkEdges:6,relayBypassEdges:5})
    expect(renderer.estimateGpuBytes()).toBe(bytes);renderer.dispose();renderer.dispose();expect(renderer.estimateGpuBytes()).toBe(0);expect(gl.deleteBuffer).toHaveBeenCalledTimes(2)
  })
  it('upgrades old stock palette values once while retaining custom values and stable pattern IDs',()=>{
    const saved={'constellation-primary':[.9,.06,.22,1],'constellation-secondary':[.1,.2,.3,1],'constellation-look':'trapwire','constellation-stars':.12}
    const migrated=migrateCinema2PresetDefaults('drmvyz.cinema2.constellation',1,saved,undefined)
    expect(migrated).toEqual({...saved,'constellation-primary':[.23,.58,.94,1],'constellation-stars':.85})
    expect(migrateCinema2PresetDefaults('drmvyz.cinema2.constellation',1,saved,1)).toBe(saved)
  })
})
