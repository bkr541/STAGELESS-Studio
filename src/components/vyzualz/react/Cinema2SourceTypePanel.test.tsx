// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cinema2NativePresetRegistry } from '../cinema2/presets/Cinema2PresetRegistry'
import { Cinema2ParameterState } from '../cinema2/parameters/Cinema2ParameterState'
import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import type { Cinema2PresetId } from '../cinema2/contracts/Cinema2NativePresetManifest'
import { useReactStore } from '../../../stores/reactStore'
import { CINEMA2_SOURCE_TYPE_PARAMETERS, Cinema2SourceTypePanel } from './Cinema2SourceTypePanel'
import { resolveCinema2SourcePanels } from './Cinema2ModelSourcePanel'
import { createCinema2SourceInputModel } from '../cinema2/parameters/Cinema2InspectorModel'

let host: HTMLDivElement, root: Root
const originalWorkspace = useReactStore.getState().cinema2Workspace
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); useReactStore.setState({ cinema2Workspace: originalWorkspace }); vi.unstubAllGlobals() })

describe('presets with a Text / Model source choice', () => {
  it.each(Object.entries(CINEMA2_SOURCE_TYPE_PARAMETERS))('%s has the remembered choice, typed lines under Text and a model slot', (presetId, parameterId) => {
    const compiled = cinema2NativePresetRegistry.compile(presetId as Cinema2PresetId)
    if (!compiled.ok) throw new Error(`${presetId} did not compile`)
    const state = new Cinema2ParameterState(compiled.plan.parameters)
    expect(state.setPersistentValues({ [parameterId]: 'model' } as never).ok).toBe(true)
    // Particle Dust's lines are always declared; its Input group is simply not mounted under Model.
    if (presetId !== 'drmvyz.cinema2.particle-dust') expect(createCinema2SourceInputModel(compiled.plan, state.getSnapshot()).filter(control => control.role === 'line')).toHaveLength(0)
    expect(state.setPersistentValues({ [parameterId]: 'text' } as never).ok).toBe(true)
    expect(createCinema2SourceInputModel(compiled.plan, state.getSnapshot()).filter(control => control.role === 'line')).toHaveLength(2)
    expect(resolveCinema2SourcePanels(compiled.plan.manifest).modelParameter).not.toBeNull()
  })
  it('covers the seven scenes', () => { expect(Object.keys(CINEMA2_SOURCE_TYPE_PARAMETERS)).toHaveLength(7) })
})

describe('Particle Dust source type', () => {
  it('starts on Text, swaps the text groups for the model groups and remembers the choice', async () => {
    const compiled = cinema2NativePresetRegistry.compile('drmvyz.cinema2.particle-dust' as Cinema2PresetId)
    if (!compiled.ok) throw new Error('Particle Dust did not compile')
    const state = new Cinema2ParameterState(compiled.plan.parameters), parameterId = CINEMA2_SOURCE_TYPE_PARAMETERS['drmvyz.cinema2.particle-dust']!
    const runtime = { getCompiledPresetPlan: () => compiled.plan, getParameterState: () => state,
      getMediaSlotRuntimeSnapshot: () => ({ slots: [] }), serializeParameterState: () => state.serialize() } as unknown as Cinema2Runtime
    await act(async () => root.render(<Cinema2SourceTypePanel runtime={runtime} parameterId={parameterId} text={<p>text groups</p>} model={<p>model groups</p>} />))
    const [text, model] = [...host.querySelectorAll<HTMLButtonElement>('.rv-sound-source-card')]
    expect([text!.textContent, model!.textContent]).toEqual(['TEXT', 'MODEL'])
    expect(text!.getAttribute('aria-pressed')).toBe('true')
    expect(host.textContent).toContain('text groups')
    await act(async () => model!.click())
    expect(state.getValue(parameterId)).toBe('model')
    expect(model!.getAttribute('aria-pressed')).toBe('true')
    expect(host.textContent).not.toContain('text groups')
    expect(host.textContent).toContain('model groups')
    await act(async () => text!.click())
    expect(host.textContent).toContain('text groups')
  })
})
