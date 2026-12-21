import { describe, expect, it } from 'vitest'
import { compileCinema2NativePreset } from '../presets/Cinema2PresetCompiler'
import { Cinema2ParameterState } from '../parameters/Cinema2ParameterState'
import { createCinema2DesignParentGroupModel } from '../parameters/Cinema2InspectorModel'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'

const isPattern = (label: string | null) => /^(performance )?pattern$/i.test(label ?? '')
const isCamera = (label: string | null) => /^camera$/i.test(label ?? '')

describe('Design group order', () => {
  it('puts the Camera group directly after Pattern (or first, with no Pattern group) in every scene that has one', () => {
    const wrong: string[] = []
    let withCamera = 0
    for (const declaration of CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS) {
      const compiled = compileCinema2NativePreset(declaration.manifest)
      if (!compiled.ok) continue
      const state = new Cinema2ParameterState(compiled.plan.parameters)
      const design = createCinema2DesignParentGroupModel(compiled.plan, state.getSnapshot()).find(parent => parent.label === 'Design')
      const labels = (design?.groups ?? []).map(group => group.label)
      const camera = labels.findIndex(isCamera)
      if (camera < 0) continue
      withCamera += 1
      const pattern = labels.findIndex(isPattern)
      if (camera !== (pattern >= 0 ? pattern + 1 : 0) || pattern > 0) wrong.push(`${String(declaration.manifest.id)}: ${labels.join(' > ')}`)
    }
    expect(withCamera).toBeGreaterThan(30)
    expect(wrong).toEqual([])
  })
})
