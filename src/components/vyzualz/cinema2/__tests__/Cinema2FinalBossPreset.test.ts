import { describe, expect, it } from 'vitest'
import { cinema2StableId, type Cinema2ParameterId } from '../contracts/Cinema2NativePresetManifest'
import { cinema2FinalBossNativeModuleDefinition, FINAL_BOSS_INTENT_ACTION, FINAL_BOSS_MODULE_PARAMETERS } from '../modules/Cinema2FinalBossNativeModule'
import { FINAL_BOSS_CHANNELS } from '../modules/finalBoss/FinalBossAudio'
import { FINAL_BOSS_EVENT_ROUTES } from '../presets/Cinema2FinalBossChoreography'
import { FINAL_BOSS_FRAGMENT_SOURCE } from '../modules/finalBoss/FinalBossRenderer'
import { createCinema2DesignParentGroupModel } from '../parameters/Cinema2InspectorModel'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID, CINEMA2_FINAL_BOSS_PRESET_ID, CINEMA2_FINAL_BOSS_PRESET_MANIFEST as manifest, finalBossParameterId } from '../presets/Cinema2FinalBossPreset'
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

  it('is a native screen-space scene with optional music capabilities, no media and no 3D', () => {
    expect(manifest.scene?.nodes?.[0]).toMatchObject({ kind: 'group', coordinateSpace: 'normalized-screen' })
    expect(manifest.layers?.[0]).toMatchObject({ depthPolicy: 'disabled', blendMode: 'normal', opacity: 1 })
    // Only the GPU is required: every music capability is optional, so the scene compiles and renders neutral with no source.
    expect(manifest.capabilities?.filter(capability => capability.requirement === 'required').map(capability => capability.id)).toEqual(['render.webgl2'])
    expect(manifest.capabilities?.filter(capability => capability.requirement === 'optional').map(capability => capability.id).sort()).toEqual([
      'audio.bands', 'audio.features', 'audio.transport', 'music.bar', 'music.beat', 'music.build', 'music.downbeat', 'music.drop', 'music.phrase', 'music.rhythm-events', 'music.section', 'visual-director.significance',
    ])
    expect(manifest.mediaSlots).toBeUndefined()
    expect(FINAL_BOSS_FRAGMENT_SOURCE).not.toMatch(/audio|Math\.random/i)
  })

  it('routes every music event through one hidden trigger and the continuous values through hidden module channels', () => {
    const rules = manifest.choreography!.rules
    const events = rules.filter(rule => rule.actions[0]!.operation === 'spawn')
    expect(events.map(rule => rule.source.signal)).toEqual(['kick', 'snare', 'transient', 'beat', 'downbeat', 'bar', 'phrase', 'section-change', 'drop'])
    for (const rule of events) {
      expect(rule.actions).toHaveLength(1)
      expect(rule.actions[0]!.target).toEqual({ kind: 'parameter', ref: { $ref: CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID } })
      expect(rule.conditions).toContainEqual({ kind: 'once-per-event' })
    }
    for (const rule of events.filter(entry => ['kick', 'snare', 'transient', 'beat', 'downbeat', 'bar', 'phrase'].includes(entry.source.signal))) expect(rule.conditions).toContainEqual({ kind: 'not-silent' })
    const continuous = rules.filter(rule => String(rule.id).startsWith('final-boss-signal-'))
    expect(continuous.map(rule => (rule.actions[0]!.target as { property: string }).property)).toEqual([...FINAL_BOSS_CHANNELS])
    expect(continuous.every(rule => rule.actions[0]!.operation === 'replace')).toBe(true)
    // No event is routed twice: one rule per signal, one action per rule, one shared target.
    expect(new Set(events.map(rule => rule.source.signal)).size).toBe(events.length)
    const trigger = manifest.parameters!.find(parameter => parameter.id === CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID)!
    expect(trigger).toMatchObject({ type: 'trigger', exposure: 'hidden', persistence: 'runtime-only' })
    expect(manifest.modules![0]!.actionBindings).toEqual({ [FINAL_BOSS_INTENT_ACTION]: { $ref: CINEMA2_FINAL_BOSS_COMBAT_INTENT_ID } })
    for (const channel of FINAL_BOSS_CHANNELS) expect(manifest.modules![0]!.parameters![channel], channel).toBe(0)
    expect(FINAL_BOSS_EVENT_ROUTES.map(route => route[0])).toEqual(['kick', 'snare', 'transient', 'beat', 'downbeat', 'bar', 'phrase', 'section', 'drop'])
    expect(manifest.revision).toBe(5)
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

  it('exposes the four standard Design groups with the real controls in nested groups, the dev fixtures hidden and the permissions last', () => {
    const compiled = cinema2NativePresetRegistry.compile(CINEMA2_FINAL_BOSS_PRESET_ID)
    if (!compiled.ok) throw new Error('FINAL BOSS did not compile')
    const model = createCinema2DesignParentGroupModel(compiled.plan, new Cinema2ParameterState(compiled.plan.parameters).getSnapshot())
    const labels = (id: string) => model.find(group => group.id === id)!.controls.map(control => control.definition.label)
    expect(model.map(group => group.id)).toEqual(['master-controls', 'design', 'effects', 'palette'])
    expect(labels('master-controls')).toEqual(['Master Intensity', 'Music Reactivity', 'Motion', 'Motion Safety', 'BPM Sync', 'Auto Performance'])
    const design = model.find(group => group.id === 'design')!
    expect(design.controls).toEqual([])
    expect(design.groups.map(group => group.label)).toEqual(['Combat', 'Characters', 'Arena', 'HUD'])
    expect(design.groups.flatMap(group => group.controls.map(control => control.definition.label))).toEqual([
      'Pattern', 'Pattern Change', 'Beam Width', 'Projectile Amount', 'Player Scale', 'Boss Scale', 'Platform Detail', 'Background Detail',
      'HUD Visibility', 'HUD Detail', 'Impact Text Visibility',
    ])
    // The Phase 1 Preview Move and the development preview switch are fixtures: no inspector control shows them.
    const everyLabel = model.flatMap(group => [...group.controls, ...group.groups.flatMap(nested => nested.controls)]).map(control => control.definition.label)
    expect(everyLabel).not.toContain('Development Preview'); expect(everyLabel).not.toContain('Development Preview Move'); expect(everyLabel).not.toContain('Preview Move'); expect(everyLabel).not.toContain('Combat Intent')
    expect(labels('effects')).toEqual(expect.arrayContaining(['Glow', 'Impact Strength', 'Screen Shake', 'Impact Flash', 'Trail Amount', 'Scanlines']))
    expect(labels('palette')).toEqual(['Background', 'Panel', 'Player', 'Boss', 'Platform', 'Impact'])
  })

  it('authors the proposed defaults and safe bounds', () => {
    const parameter = (name: string) => manifest.parameters!.find(item => item.id === finalBossParameterId(name))!
    expect(parameter('intensity').defaultValue).toBe(0.75)
    expect(parameter('motion').defaultValue).toBe(0.65)
    expect(parameter('previewCombat').defaultValue).toBe(false)
    expect(parameter('musicReactivity').defaultValue).toBe(0.75)
    expect(parameter('pattern').defaultValue).toBe('lock-on')
    expect(parameter('pattern').options!.map(option => option.value)).toEqual(['lock-on', 'crossfire', 'counterattack', 'barrage', 'critical', 'knockout'])
    expect(parameter('bpmSync').defaultValue).toBe(true)
    expect(parameter('autoPerformance').defaultValue).toBe(false)
    expect([parameter('playerScale').min, parameter('playerScale').max]).toEqual([0.75, 1.25])
    expect([parameter('bossScale').min, parameter('bossScale').max]).toEqual([0.75, 1.2])
    expect(parameter('previewMove').options!.map(option => option.value)).toEqual(['cycle', 'idle', 'beam', 'projectile', 'counter', 'impact', 'defeat'])
    // Phase 4: both permissions are live. Pattern Change is off and the Trigger defaults to the 4-bar boundary, visible only with Pattern Change on.
    expect(parameter('autoPerformance').description).not.toMatch(/no effect yet/)
    expect(parameter('bpmSync').description).not.toMatch(/no effect yet/)
    expect(parameter('patternChange').defaultValue).toBe(false)
    expect(parameter('trigger').defaultValue).toBe('bar4')
    expect(parameter('trigger').options!.map(option => option.value)).toEqual(['beat', 'kick', 'snare', 'downbeat', 'beat2', 'beat4', 'bar', 'bar4', 'bar8', 'phrase', 'drop'])
    expect(parameter('trigger').visibleWhen).toEqual([{ kind: 'parameter-equals', parameterId: finalBossParameterId('patternChange'), value: true }])
    expect(cinema2StableId<Cinema2ParameterId>('final-boss-motion')).toBe(parameter('motion').id)
  })

  it('authors Auto Performance as shared mood drives behind the toggle, never writing a saved value', () => {
    const declared = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.find(declaration => declaration.manifest.id === CINEMA2_FINAL_BOSS_PRESET_ID)!.manifest
    const moodRules = declared.choreography!.rules.filter(rule => rule.source.signal === 'continuous' && String(rule.source.path ?? '').startsWith('mood.'))
    expect(moodRules.length).toBeGreaterThan(0)
    for (const rule of moodRules) {
      expect(rule.enabledParameter).toEqual({ $ref: finalBossParameterId('autoPerformance') })
      expect(rule.strengthParameter).toEqual({ $ref: finalBossParameterId('musicReactivity') })
      for (const action of rule.actions) expect(['add', 'multiply']).toContain(action.operation)
    }
    // The music routes are not mood drives and are not gated by the toggle (Auto Performance off keeps the deliberate audio reactivity).
    for (const rule of declared.choreography!.rules.filter(rule => String(rule.id).startsWith('final-boss-signal-') || String(rule.id).startsWith('final-boss-event-'))) expect(rule.enabledParameter).toBeUndefined()
    const tagged = (name: string) => (declared.parameters!.find(parameter => parameter.id === finalBossParameterId(name))!.metadata as { moodPolicy?: string } | undefined)?.moodPolicy
    expect([tagged('autoPerformance'), tagged('patternChange'), tagged('trigger')]).toEqual(['autoPerformance', 'patternChange', 'trigger'])
    expect(declared.parameters!.find(parameter => parameter.id === finalBossParameterId('autoPerformance'))!.defaultValue).toBe(false)
  })
})
