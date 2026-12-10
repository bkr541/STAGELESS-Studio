import { describe, expect, it } from 'vitest'
import { cinema2StableId, type Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { cinema2FinalBossNativeModuleDefinition, FINAL_BOSS_MODULE_PARAMETERS } from '../modules/Cinema2FinalBossNativeModule'
import { FINAL_BOSS_FRAGMENT_SOURCE } from '../modules/finalBoss/FinalBossRenderer'
import { createCinema2DesignParentGroupModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_FINAL_BOSS_PRESET_ID, CINEMA2_FINAL_BOSS_PRESET_MANIFEST as manifest, finalBossParameterId } from '../presets/Cinema2FinalBossPreset'
import { validateCinema2PresetAuthoringConventions } from '../presets/Cinema2PresetAuthoring'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'

describe('FINAL BOSS preset', () => {
  it('has the approved identity and registers once in the first-party catalog as a reference entry', () => {
    expect(String(CINEMA2_FINAL_BOSS_PRESET_ID)).toBe('drmvyz.cinema2.final-boss')
    expect(manifest.metadata.name).toBe('FINAL BOSS')
    const entries = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.filter(declaration => declaration.manifest.id === CINEMA2_FINAL_BOSS_PRESET_ID)
    expect(entries).toHaveLength(1)
    expect(entries[0]!.role).toBe('reference')
    expect(manifest.modules?.[0]?.id).toBe('final-boss-arena')
    expect(manifest.modules?.[0]?.typeId).toBe('final-boss-native')
  })

  it('compiles through the shared registry and passes the first-party authoring gate', () => {
    const gate = validateCinema2PresetAuthoringConventions({ role: 'reference', manifest })
    expect(gate.ok, JSON.stringify(gate.diagnostics)).toBe(true)
    expect(cinema2FinalBossNativeModuleDefinition.validate!(manifest.modules![0]!)).toEqual([])
    const compiled = cinema2NativePresetRegistry.compile(CINEMA2_FINAL_BOSS_PRESET_ID)
    expect(compiled.ok, JSON.stringify(compiled)).toBe(true)
  })

  it('is a native screen-space scene with no audio, media, 3D or choreography', () => {
    expect(manifest.scene?.nodes?.[0]).toMatchObject({ kind: 'group', coordinateSpace: 'normalized-screen' })
    expect(manifest.layers?.[0]).toMatchObject({ depthPolicy: 'disabled', blendMode: 'normal', opacity: 1 })
    expect(manifest.capabilities?.map(capability => capability.id)).toEqual(['render.webgl2'])
    expect(manifest.choreography).toBeUndefined()
    expect(manifest.mediaSlots).toBeUndefined()
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toMatch(/audio|Math\.random/i)
  })

  it('binds every parameter the module reads, with stable final-boss- ids', () => {
    const bindings = manifest.modules![0]!.parameterBindings!
    expect(Object.keys(bindings).sort()).toEqual([...FINAL_BOSS_MODULE_PARAMETERS].sort())
    for (const name of FINAL_BOSS_MODULE_PARAMETERS) {
      expect(String(finalBossParameterId(name)), name).toMatch(/^final-boss-[a-z-]+$/)
      expect(manifest.parameters!.some(parameter => parameter.id === finalBossParameterId(name)), name).toBe(true)
      expect(bindings[name]).toEqual({ $ref: finalBossParameterId(name) })
    }
    const ids = manifest.parameters!.map(parameter => parameter.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(String(finalBossParameterId('previewCombat'))).toBe('final-boss-preview-combat')
    expect(String(finalBossParameterId('bpmSync'))).toBe('final-boss-bpm-sync')
  })

  it('exposes the four standard Design groups with the phase 1 controls in nested groups and the permissions last', () => {
    const compiled = cinema2NativePresetRegistry.compile(CINEMA2_FINAL_BOSS_PRESET_ID)
    if (!compiled.ok) throw new Error('FINAL BOSS did not compile')
    const model = createCinema2DesignParentGroupModel(compiled.plan, new Cinema2ParameterState(compiled.plan.parameters).getSnapshot())
    const labels = (id: string) => model.find(group => group.id === id)!.controls.map(control => control.definition.label)
    expect(model.map(group => group.id)).toEqual(['master-controls', 'design', 'effects', 'palette'])
    expect(labels('master-controls')).toEqual(['Master Intensity', 'Motion', 'Preview Combat', 'BPM Sync', 'Auto Performance'])
    const design = model.find(group => group.id === 'design')!
    expect(design.controls).toEqual([])
    expect(design.groups.map(group => group.label)).toEqual(['Characters', 'Arena', 'Preview'])
    expect(design.groups.flatMap(group => group.controls.map(control => control.definition.label))).toEqual([
      'Player Scale', 'Boss Scale', 'Platform Detail', 'Background Detail', 'Preview Move', 'Beam Width', 'Projectile Amount',
    ])
    expect(labels('effects')).toEqual(expect.arrayContaining(['Glow', 'Impact Strength', 'Screen Shake', 'Scanlines']))
    expect(labels('palette')).toEqual(['Background', 'Panel', 'Player', 'Boss', 'Platform', 'Impact'])
  })

  it('authors the proposed defaults and safe bounds', () => {
    const parameter = (name: string) => manifest.parameters!.find(item => item.id === finalBossParameterId(name))!
    expect(parameter('intensity').defaultValue).toBe(0.75)
    expect(parameter('motion').defaultValue).toBe(0.65)
    expect(parameter('previewCombat').defaultValue).toBe(true)
    expect(parameter('bpmSync').defaultValue).toBe(true)
    expect(parameter('autoPerformance').defaultValue).toBe(false)
    expect([parameter('playerScale').min, parameter('playerScale').max]).toEqual([0.75, 1.25])
    expect([parameter('bossScale').min, parameter('bossScale').max]).toEqual([0.75, 1.2])
    expect(parameter('previewMove').options!.map(option => option.value)).toEqual(['cycle', 'idle', 'beam', 'projectile', 'counter', 'impact', 'defeat'])
    const reserved = ['bpmSync', 'autoPerformance'].map(name => parameter(name).description)
    for (const description of reserved) expect(description).toMatch(/no effect yet/)
    expect(cinema2StableId<Cinema2ParameterId>('final-boss-motion')).toBe(parameter('motion').id)
  })

  it('keeps Auto Performance silent: no mood drive is attached to any FINAL BOSS control', () => {
    const declared = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(declaration => declaration.manifest.id === CINEMA2_FINAL_BOSS_PRESET_ID)!.manifest
    expect(declared.choreography?.rules ?? []).toEqual([])
  })
})
