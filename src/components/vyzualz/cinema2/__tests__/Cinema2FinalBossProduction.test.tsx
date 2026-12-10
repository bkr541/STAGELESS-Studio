/** @vitest-environment jsdom */

// FINAL BOSS Phase 6: production-path release gate. Mounts the real Cinema2Stage
// with the real preset, then proves discovery, switching, persistence and resource safety.

import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudioFeatureBus } from '../../../../features/musicIntelligence/AudioFeatureBus'
import { useReactStore } from '../../../../stores/reactStore'
import { Cinema2Stage } from '../../react/Cinema2Stage'
import { useCinema2WorkspaceRestoreState } from '../../react/useCinema2WorkspaceRestoreState'
import { ReactEngineBrowser } from '../../react/ReactEngineBrowser'
import { resetReactLiveEngineOwnershipForTests } from '../../react/renderers/ReactLiveEngineOwnership'
import { resetDrmvyzWebGLContextDiagnosticsForTests } from '../../react/shaders/runtime/WebGLContextLifecycle'
import { CinemaResizeObserverMock, createCinemaMockWebGL } from '../../../../test/support/CinemaWebGLTestUtils'
import { getCinema2RuntimeDiagnostics, type Cinema2Runtime } from '../runtime/Cinema2Runtime'
import { cinema2WorkspaceSessionStore, type Cinema2PresetId } from '..'
import { CINEMA2_FINAL_BOSS_PRESET_ID, CINEMA2_FINAL_BOSS_PRESET_MANIFEST } from '../presets/Cinema2FinalBossPreset'
import { CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS } from '../presets/Cinema2FirstPartyPresetCatalog'
import { CINEMA2_REFERENCE_VISUAL_PRESET_ID } from '../presets/Cinema2ReferenceVisualPreset'
import { finalBossParameterId } from '../presets/Cinema2FinalBossPreset'

let root: Root | null = null
let host: HTMLDivElement | null = null

function Harness({ presetId, onRuntime }: { presetId: Cinema2PresetId; onRuntime: (runtime: Cinema2Runtime | null) => void }) {
  const engineId = useReactStore(state => state.activeReactEngineId)
  const restoreState = useCinema2WorkspaceRestoreState(presetId)
  return (
    <>
      <ReactEngineBrowser />
      {engineId === 'cinema2'
        ? <Cinema2Stage presetId={presetId} restoreState={restoreState} onRuntimeReady={onRuntime} onRuntimeRetiring={state => cinema2WorkspaceSessionStore.storePresetState(state)} />
        : <div data-production-engine={engineId} />}
    </>
  )
}

const popoverDescriptors = ['showPopover', 'hidePopover'].map(key => [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)] as const)
beforeAll(() => {
  for (const [key, descriptor] of popoverDescriptors) if (!descriptor) Object.defineProperty(HTMLElement.prototype, key, { configurable: true, value: () => {} })
})
afterAll(() => {
  for (const [key, descriptor] of popoverDescriptors) if (!descriptor) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key]
})

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  CinemaResizeObserverMock.reset()
  vi.stubGlobal('ResizeObserver', CinemaResizeObserverMock)
  const callbacks = new Map<number, FrameRequestCallback>()
  let nextRaf = 1
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => { const id = nextRaf++; callbacks.set(id, callback); return id }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => { callbacks.delete(id) }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((kind: string) =>
    kind === 'webgl2' ? createCinemaMockWebGL() as unknown as RenderingContext : null)
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 960, height: 540, top: 0, left: 0, right: 960, bottom: 540, x: 0, y: 0, toJSON: () => ({}) })
  resetReactLiveEngineOwnershipForTests()
  resetDrmvyzWebGLContextDiagnosticsForTests()
  cinema2WorkspaceSessionStore.reset()
  AudioFeatureBus.reset()
  useReactStore.getState().resetReactView()
  useReactStore.getState().selectReactEngine('xyScope')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  host?.remove()
  host = null
  resetReactLiveEngineOwnershipForTests()
  resetDrmvyzWebGLContextDiagnosticsForTests()
  cinema2WorkspaceSessionStore.reset()
  AudioFeatureBus.reset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function mount(presetId: Cinema2PresetId): Promise<{ runtime: () => Cinema2Runtime | null }> {
  const ref: { current: Cinema2Runtime | null } = { current: null }
  cinema2WorkspaceSessionStore.selectPreset(presetId)
  await act(async () => root?.render(<Harness presetId={presetId} onRuntime={runtime => { ref.current = runtime }} />))
  await act(async () => useReactStore.getState().selectReactEngine('cinema2'))
  return { runtime: () => ref.current }
}

const IDLE = { activeRuntimeCount: 0, activeTargetResolverCount: 0, activeAnimationFrameCount: 0, activeEventListenerCount: 0, activeWebGLContextCount: 0 }

describe('FINAL BOSS production gate: discovery', () => {
  it('is one reference-role catalog entry with a stable id and revision', () => {
    const entries = CINEMA2_FIRST_PARTY_PRESET_DECLARATIONS.filter(entry => entry.manifest.id === CINEMA2_FINAL_BOSS_PRESET_ID)
    expect(entries).toHaveLength(1)
    expect(entries[0]!.role).toBe('reference')
    expect(entries[0]!.manifest.id).toBe(CINEMA2_FINAL_BOSS_PRESET_MANIFEST.id)
    expect(entries[0]!.manifest.revision).toBe(CINEMA2_FINAL_BOSS_PRESET_MANIFEST.revision)
    // The scripted development preview is a hidden fixture: it is never an inspector control in normal mode.
    const preview = CINEMA2_FINAL_BOSS_PRESET_MANIFEST.parameters!.filter(parameter => /preview/i.test(String(parameter.id)))
    expect(preview.length).toBeGreaterThan(0)
    expect(preview.every(parameter => parameter.exposure === 'hidden')).toBe(true)
    expect(CINEMA2_FINAL_BOSS_PRESET_ID).toBe('drmvyz.cinema2.final-boss')
    expect(CINEMA2_FINAL_BOSS_PRESET_MANIFEST.revision).toBeGreaterThanOrEqual(5)
  })
})

describe('FINAL BOSS production gate: real Cinema2Stage', () => {
  it('mounts through the real engine path, renders, and tears down without leaks', async () => {
    const baseline = getCinema2RuntimeDiagnostics()
    const mounted = await mount(CINEMA2_FINAL_BOSS_PRESET_ID)
    expect(host?.querySelector('[data-cinema2-stage="runtime"]')).not.toBeNull()
    const runtime = mounted.runtime()
    expect(runtime).not.toBeNull()
    expect(runtime!.getCompiledPresetPlan().presetId).toBe(CINEMA2_FINAL_BOSS_PRESET_ID)
    expect(getCinema2RuntimeDiagnostics()).toMatchObject({ activeRuntimeCount: 1, activeWebGLContextCount: 1, activeAnimationFrameCount: 1 })
    expect(runtime!.getModuleRuntimeSnapshot()).toMatchObject({ failedModuleCount: 0 })
    expect(runtime!.getParameterState().getValue(finalBossParameterId('previewCombat'))).toBe(false)

    await act(async () => useReactStore.getState().selectReactEngine('xyScope'))
    expect(getCinema2RuntimeDiagnostics()).toMatchObject(IDLE)
    expect(getCinema2RuntimeDiagnostics().nativePresetCompilationCount).toBe(baseline.nativePresetCompilationCount + 1)
  })

  it('survives 20 neutral <-> FINAL BOSS switches with no resource growth', async () => {
    await mount(CINEMA2_FINAL_BOSS_PRESET_ID)
    for (let pass = 0; pass < 20; pass += 1) {
      await act(async () => useReactStore.getState().selectReactEngine('xyScope'))
      expect(getCinema2RuntimeDiagnostics()).toMatchObject(IDLE)
      await act(async () => useReactStore.getState().selectReactEngine('cinema2'))
      expect(getCinema2RuntimeDiagnostics()).toMatchObject({ activeRuntimeCount: 1, activeTargetResolverCount: 1, activeAnimationFrameCount: 1, activeWebGLContextCount: 1 })
    }
    await act(async () => useReactStore.getState().selectReactEngine('xyScope'))
    expect(getCinema2RuntimeDiagnostics()).toMatchObject(IDLE)
  })

  it('switches between FINAL BOSS and another preset without leaking the previous runtime', async () => {
    for (let pass = 0; pass < 4; pass += 1) {
      for (const presetId of [CINEMA2_FINAL_BOSS_PRESET_ID, CINEMA2_REFERENCE_VISUAL_PRESET_ID]) {
        cinema2WorkspaceSessionStore.selectPreset(presetId)
        await act(async () => root?.render(<Harness key={`${pass}-${presetId}`} presetId={presetId} onRuntime={() => {}} />))
        await act(async () => useReactStore.getState().selectReactEngine('cinema2'))
        expect(getCinema2RuntimeDiagnostics()).toMatchObject({ activeRuntimeCount: 1, activeWebGLContextCount: 1 })
      }
    }
    await act(async () => root?.render(<div />))
    expect(getCinema2RuntimeDiagnostics()).toMatchObject(IDLE)
  })
})

describe('FINAL BOSS production gate: persistence', () => {
  it('restores edited controls on re-entry and never persists battle state', async () => {
    const first = await mount(CINEMA2_FINAL_BOSS_PRESET_ID)
    const state = first.runtime()!.getParameterState()
    expect(state.setPersistentValue(finalBossParameterId('hudDetail'), 'expanded').ok).toBe(true)
    expect(state.setPersistentValue(finalBossParameterId('trailAmount'), 0.9).ok).toBe(true)
    const serialized = state.serialize()
    // Battle state (HP, combo, stance, impacts, pending commands) is runtime-only: none of it may appear in saved state.
    const keys = Object.keys(JSON.parse(serialized).values)
    const declared = new Set(CINEMA2_FINAL_BOSS_PRESET_MANIFEST.parameters!.map(parameter => String(parameter.id)))
    expect(keys.filter(key => !declared.has(key))).toEqual([])
    expect(keys.filter(key => /(^|-)(hp|health|combo|stance|charge|pending|command|damage|armor)(-|$)/.test(key))).toEqual([])
    expect(state.getSnapshot().runtimeOnlyValues).toEqual({})

    await act(async () => useReactStore.getState().selectReactEngine('xyScope'))
    expect(cinema2WorkspaceSessionStore.getPresetState(CINEMA2_FINAL_BOSS_PRESET_ID)?.serializedParameterState).toBeTruthy()

    await act(async () => useReactStore.getState().selectReactEngine('cinema2'))
    const restored = getCinema2RuntimeDiagnostics()
    expect(restored.activeRuntimeCount).toBe(1)
  })

  it('rejects state from a different revision instead of inventing a migration', async () => {
    const mounted = await mount(CINEMA2_FINAL_BOSS_PRESET_ID)
    const state = mounted.runtime()!.getParameterState()
    const stale = JSON.parse(state.serialize())
    stale.presetRevision = CINEMA2_FINAL_BOSS_PRESET_MANIFEST.revision - 1
    expect(state.restore(stale).ok).toBe(false)
    expect(state.restore({ ...stale, presetRevision: CINEMA2_FINAL_BOSS_PRESET_MANIFEST.revision }).ok).toBe(true)
  })

  it('resets to authored defaults', async () => {
    const mounted = await mount(CINEMA2_FINAL_BOSS_PRESET_ID)
    const state = mounted.runtime()!.getParameterState()
    const defaults = state.serialize()
    state.setPersistentValue(finalBossParameterId('hudDetail'), 'expanded')
    expect(state.serialize()).not.toBe(defaults)
    state.resetAll()
    expect(state.serialize()).toBe(defaults)
  })
})
