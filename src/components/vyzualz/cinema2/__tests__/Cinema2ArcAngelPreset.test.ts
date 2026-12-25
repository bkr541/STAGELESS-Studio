import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { ARC_ANGEL_PATTERNS, arcAngelPatternWeights, arcAngelPose, blendArcAngelPose } from '../modules/arcAngel/ArcAngelDomain'
import { arcAngelStageCue, blendArcAngelStage, blendArcAngelAscension } from '../modules/arcAngel/ArcAngelPatterns'
import { CINEMA2_ARC_ANGEL_PRESET_MANIFEST as manifest } from '../presets/Cinema2ArcAngelPreset'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { MOOD_CAPABILITIES, moodTwin } from './support/MoodMigrationHarness'
import { CINEMA2_AFTERHOURS_TRIGGER_OPTIONS } from '../presets/Cinema2AfterhoursPreset'
import type { Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'

describe('ARC ANGEL native authoring', () => {
  it('compiles with shared facilities and uses the four standard Design groups', () => {
    const result = compileCinema2NativePreset(manifest, { availableCapabilities: MOOD_CAPABILITIES })
    expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true)
    expect(new Set(manifest.parameters!.filter(p => p.section === 'Design').map(p => p.designParentGroup))).toEqual(new Set(['master-controls','design','effects','palette']))
    const parameter = (key: string) => manifest.parameters!.find(p => p.id === `arc-angel-${key}`)!
    expect(parameter('auto-performance').defaultValue).toBe(false)
    expect(parameter('pattern-change').defaultValue).toBe(false)
    expect(parameter('bpm-sync').defaultValue).toBe(true)
    expect(parameter('trigger')).toMatchObject({ options: CINEMA2_AFTERHOURS_TRIGGER_OPTIONS })
  })
  it('authors twelve distinct, bounded beat-space programs', () => {
    const signatures = ARC_ANGEL_PATTERNS.map(({value}) => JSON.stringify(Array.from({length:64},(_,i)=>arcAngelPose(value,i/4,i%10,i%7))))
    expect(new Set(signatures).size).toBe(12)
    for(const {value} of ARC_ANGEL_PATTERNS) for(let i=0;i<64;i++) {
      const pose=arcAngelPose(value,i/4,i%10,i%7)
      expect(Object.values(pose).every(Number.isFinite)).toBe(true)
    }
  })
  it('authors distinct spatial programs and keeps spatial crossfades bounded', () => {
    const signatures = ARC_ANGEL_PATTERNS.map(({value})=>JSON.stringify(Array.from({length:48},(_,i)=>arcAngelStageCue(value,i/4,i%12,i%4))))
    expect(new Set(signatures).size).toBe(12)
    for(const {value} of ARC_ANGEL_PATTERNS)for(let i=0;i<96;i++){
      const cue=blendArcAngelStage(arcAngelPatternWeights(value,'awakening',i/96),i/4,i%12,i%4)
      expect(Object.values(cue).every(v=>Number.isFinite(v)&&v>=-1e-8&&v<=1+1e-8)).toBe(true)
    }
  })
  it('declares all six shared camera modes as orbits that stay in front of the figure and inside the camera safety box', () => {
    const camera=manifest.cameras![0]!
    expect(camera.rig?.kind).toBe('path')
    expect(Object.keys(camera.rigVariants??{})).toHaveLength(6)
    const focus=camera.target!,safety=camera.safety!
    for(const [mode,rig] of Object.entries(camera.rigVariants??{}))if(rig.kind==='path'){
      const azimuths=rig.points.map(point=>Math.atan2(point.position[0]-focus[0],point.position[2]-focus[2])*180/Math.PI)
      const distances=rig.points.map(point=>Math.hypot(point.position[0]-focus[0],point.position[1]-focus[1],point.position[2]-focus[2]))
      // Close enough to push in, far enough that the wings and halo stay framed.
      expect(Math.min(...distances),mode).toBeGreaterThan(8.2);expect(Math.max(...distances),mode).toBeLessThan(13.6)
      // Orbiting: the camera circles well to both sides of front and varies its distance (toward and away), but never goes behind.
      expect(Math.max(...azimuths)-Math.min(...azimuths),mode).toBeGreaterThan(mode==='cinematic-impact'||mode==='divine-approach'?40:70)
      expect(Math.max(...distances)-Math.min(...distances),mode).toBeGreaterThan(2)
      for(const point of rig.points){
        point.position.forEach((value,axis)=>{expect(value,mode).toBeGreaterThanOrEqual(safety.minPosition![axis]!);expect(value,mode).toBeLessThanOrEqual(safety.maxPosition![axis]!)})
        expect(point.fovDegrees).toBeLessThanOrEqual(52)
      }
    }
    // The default route also looks away from the figure toward the diagram and satellites before returning to it.
    const orbitRig=camera.rigVariants!['celestial-orbit']!
    if(orbitRig.kind==='path'){const aims=orbitRig.points.map(point=>Math.abs(point.target![0]-focus[0]));expect(Math.min(...aims)).toBeLessThan(.01);expect(Math.max(...aims)).toBeGreaterThan(2)}
  })
  it('preserves normalized weights through interrupted transitions', () => {
    const old=arcAngelPatternWeights('judgment','awakening',.42)
    expect(arcAngelPatternWeights('eclipse','judgment',0,old)).toEqual(old)
    for(let i=0;i<=10;i++) {
      const weights=arcAngelPatternWeights('eclipse','judgment',i/10,old)
      expect(weights.reduce((a,b)=>a+b,0)).toBeCloseTo(1)
      expect(Object.values(blendArcAngelPose(weights,4,2,3)).every(Number.isFinite)).toBe(true)
    }
  })
  it('blends the raised-wing pose through musical patterns, accents and vocal restraint', () => {
    const ascension=arcAngelPatternWeights('ascension','ascension',1)
    expect(blendArcAngelAscension(ascension,0,{energy:1})).toBe(0)
    expect(blendArcAngelAscension(ascension,8,{energy:1})).toBe(1)
    expect(blendArcAngelAscension(ascension,8,{energy:0})).toBe(0)
    expect(blendArcAngelAscension(ascension,8,{energy:1,vocal:1})).toBeCloseTo(.55)
    const awakening=arcAngelPatternWeights('awakening','awakening',1)
    expect(blendArcAngelAscension(awakening,8,{drop:1})).toBe(1)
    const samples=Array.from({length:101},(_,i)=>blendArcAngelAscension(arcAngelPatternWeights('ascension','awakening',i/100),8,{energy:1}))
    expect(samples[0]).toBe(0);expect(samples.at(-1)).toBe(1)
    for(let i=1;i<samples.length;i++)expect(samples[i]!-samples[i-1]!).toBeLessThan(.016)
  })
  it('authors a deduplicated shared drop pose and matching bounded effect envelopes', () => {
    const pose=manifest.choreography!.rules!.find(r=>r.id==='arc-angel-drop-pose-rule')!
    expect(pose.source.signal).toBe('drop');expect(pose.conditions).toContainEqual({kind:'once-per-event'})
    expect(pose.strengthParameter?.$ref).toBe('arc-angel-reactivity')
    expect(pose.actions[0]).toMatchObject({target:{property:'drop-pose'},envelope:{attack:.28,hold:.55,release:1.65}})
    const effects=manifest.choreography!.rules!.find(r=>r.id==='arc-angel-drop-celestial')!
    expect(effects.enabledWhen).toContainEqual({kind:'parameter-not-equals',parameterId:'arc-angel-flash-accents',value:0})
    expect(effects.actions).toHaveLength(2)
    for(const action of effects.actions)expect(action).toMatchObject({composition:'multiply',envelope:{attack:.28,hold:.55,release:1.65}})
    expect(manifest.modules![0]!.parameters!['drop-pose']).toBe(0)
  })
  it('can run the shared mood harness without changing the authored manifest', () => {
    const before=JSON.stringify(manifest)
    const twin=moodTwin(manifest,'arc-angel-auto-performance' as Cinema2ParameterId)
    twin.play(6,{energy:.85,build:.9,section:'build'})
    twin.play(6,{energy:.95,section:'drop'})
    expect(JSON.stringify(manifest)).toBe(before)
  })
  it('ships a registered supplied body with original scene geometry and no private/development route', () => {
    expect(manifest.modules![0]!.config).toEqual({ geometry: 'original-automaton' })
    const native = readFileSync('src/components/vyzualz/cinema2/modules/Cinema2ArcAngelNativeModule.ts', 'utf8')
    for (const id of ['body', 'wings', 'orb-of-chi', 'time-orb']) expect(native).toContain(`'cinema2-arc-angel-${id}'`)
    expect(native).not.toMatch(/cloneCinema2AssetScene|__stageless_arc_angel|import\.meta\.env\.DEV/)
    expect(readFileSync('vite.config.ts', 'utf8')).not.toContain('arcAngelPreviewPlugin')
    expect(manifest.parameters!.find(p => p.id === 'arc-angel-wing-spread')).toMatchObject({ min: 0, max: 1, defaultValue: .82 })
    expect(manifest.parameters!.find(p => p.id === 'arc-angel-wing-motion')).toMatchObject({ min: 0, max: 1, defaultValue: .85 })
  })
})
