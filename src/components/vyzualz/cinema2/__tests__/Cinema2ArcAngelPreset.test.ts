import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { ARC_ANGEL_PATTERNS, arcAngelPatternWeights, arcAngelPose, blendArcAngelPose } from '../modules/arcAngel/ArcAngelDomain'
import { arcAngelStageCue, blendArcAngelStage } from '../modules/arcAngel/ArcAngelPatterns'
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
  it('declares all six shared camera modes and keeps close paths in front of the figure', () => {
    const camera=manifest.cameras![0]!
    expect(camera.rig?.kind).toBe('path')
    expect(Object.keys(camera.rigVariants??{})).toHaveLength(6)
    for(const rig of Object.values(camera.rigVariants??{}))if(rig.kind==='path')for(const point of rig.points){
      expect(Math.hypot(point.position[0],point.position[2])).toBeLessThan(12.6)
      expect(point.position[2]).toBeGreaterThan(9)
      expect(point.fovDegrees).toBeLessThanOrEqual(50)
      expect(point.position[1]).toBeGreaterThan(-4)
      expect(point.position[1]).toBeLessThan(9)
    }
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
  it('can run the shared mood harness without changing the authored manifest', () => {
    const before=JSON.stringify(manifest)
    const twin=moodTwin(manifest,'arc-angel-auto-performance' as Cinema2ParameterId)
    twin.play(6,{energy:.85,build:.9,section:'build'})
    twin.play(6,{energy:.95,section:'drop'})
    expect(JSON.stringify(manifest)).toBe(before)
  })
  it('ships original geometry without a model loader, private asset route or development gate', () => {
    expect(manifest.modules![0]!.config).toEqual({ geometry: 'original-automaton' })
    const native = readFileSync('src/components/vyzualz/cinema2/modules/Cinema2ArcAngelNativeModule.ts', 'utf8')
    expect(native).not.toMatch(/AssetCache|cloneCinema2AssetScene|Sketchfab|__stageless_arc_angel|import\.meta\.env\.DEV/)
    expect(readFileSync('vite.config.ts', 'utf8')).not.toContain('arcAngelPreviewPlugin')
    expect(manifest.parameters!.find(p => p.id === 'arc-angel-wing-spread')).toMatchObject({ min: 0, max: 1, defaultValue: .82 })
    expect(manifest.parameters!.find(p => p.id === 'arc-angel-wing-motion')).toMatchObject({ min: 0, max: 1, defaultValue: .85 })
  })
})
