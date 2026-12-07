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

let host: HTMLDivElement, root: Root
const originalWorkspace = useReactStore.getState().cinema2Workspace
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); useReactStore.setState({ cinema2Workspace: originalWorkspace }); vi.unstubAllGlobals() })

describe('Particle Dust source type', () => {
  it('starts on Text, swaps the text groups for the model groups and remembers the choice', async () => {
    const compiled = cinema2NativePresetRegistry.compile('drmvyz.cinema2.particle-dust' as Cinema2PresetId)
    if (!compiled.ok) throw new Error('Particle Dust did not compile')
    const state = new Cinema2ParameterState(compiled.plan.parameters), parameterId = CINEMA2_SOURCE_TYPE_PARAMETERS['drmvyz.cinema2.particle-dust']!
    const runtime = { getCompiledPresetPlan: () => compiled.plan, getParameterState: () => state,
      getMediaSlotRuntimeSnapshot: () => ({ slots: [] }), serializeParameterState: () => state.serialize() } as unknown as Cinema2Runtime
    await act(async () => root.render(<Cinema2SourceTypePanel runtime={runtime} parameterId={parameterId} text={<p>text groups</p>} model={<p>model groups</p>} />))
    const [text, model] = [...host.querySelectorAll<HTMLButtonElement>('.rv-sound-source-card')]
    expect([text!.textContent, model!.textContent]).toEqual(['TEXT', '3D MODEL'])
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
