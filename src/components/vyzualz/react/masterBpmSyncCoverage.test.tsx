/** @vitest-environment jsdom */
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { useReactStore } from '../../../stores/reactStore'
import { cinema2NativePresetRegistry } from '../cinema2/presets/Cinema2PresetRegistry'
import { CanvasV2DesignPanel } from './canvasV2/CanvasV2Workspace'
import { HEADLINER_PRESETS } from './headliner/HeadlinerEffectCatalog'
import { HeadlinerDesignPanel } from './headliner/HeadlinerWorkspace'
import { PixGridDesignPanel } from './pixGrid/PixGridDesignPanel'
import { CanvasEngineFxPanel } from './ReactCanvasEngineShell'
import { REACT_ENGINE_IDS, type ReactLiveEngineId } from './reactEngineCatalog'
import { CANVAS_VISIBLE_PRESETS } from './ReactTypes'
import { applyXyScopePreset, XY_SCOPE_PRESETS } from './xyScope/XyScopeSettings'
import { XyScopeDesignPanel } from './xyScope/XyScopeWorkspace'

/** The BPM Sync switch inside the panel's top-level Master Controls group, or why there is none. */
function findBpmSync(panel: ReactElement): 'on' | 'off' | 'disabled' | 'no Master Controls group' | 'no BPM Sync toggle' {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  act(() => root.render(panel))
  try {
    const group = [...host.querySelectorAll('.drc-group[data-drc-depth="0"]')].find(candidate => {
      const header = candidate.querySelector(':scope > .drc-header > span')
      return (header?.querySelector(':scope > span:not(.drc-header-icon)') ?? header)?.textContent?.trim() === 'Master Controls'
    })
    if (!group) return 'no Master Controls group'
    const label = [...group.querySelectorAll('.rv-ctrl-label')].find(node => node.textContent?.trim() === 'BPM Sync')
    const toggle = label?.closest('.rv-ctrl-toggle-line')?.querySelector('button')
    if (!toggle) return 'no BPM Sync toggle'
    if (toggle.disabled) return 'disabled'
    return toggle.classList.contains('rv-ctrl-toggle--on') ? 'on' : 'off'
  } finally {
    act(() => root.unmount())
    host.remove()
  }
}

/** Selects a scene. The braces matter: the persisted store's setState returns a promise, which would make `act` asynchronous. */
type ReactStore = ReturnType<typeof useReactStore.getState>
function show(patch: (state: ReactStore) => Partial<ReactStore>) {
  act(() => { useReactStore.setState(patch) })
}

const missing = (results: Record<string, string>) => Object.entries(results).filter(([, result]) => result.startsWith('no '))

/** The only scenes with nothing that moves to a tempo. Anything else showing a greyed toggle is a bug. */
const NOTHING_TO_SYNC: Partial<Record<ReactLiveEngineId, readonly string[]>> = {
  canvas: ['canvas-clean-playback'],
  canvasV2: ['Clean'],
  headliner: ['clean playback'],
}

/** One check per engine: every scene it offers, mapped to what its Design tab shows. A new engine must be added here. */
const ENGINE_SCENES: Record<ReactLiveEngineId, () => Record<string, string>> = {
  // Cinema's Design tab is built from the preset's parameters, so the manifests are checked rather than rendered.
  cinema2: () => Object.fromEntries(cinema2NativePresetRegistry.list()
    .filter(manifest => !manifest.metadata.tags?.includes('internal'))
    .map(manifest => [manifest.metadata.name, manifest.parameters?.some(parameter => (
      parameter.designParentGroup === 'master-controls' && parameter.type === 'boolean' && parameter.label === 'BPM Sync'
    )) ? 'present' : 'no BPM Sync toggle'])),
  xyScope: () => Object.fromEntries(XY_SCOPE_PRESETS.map(preset => {
    show(state => ({ xyScopeSettings: applyXyScopePreset(state.xyScopeSettings, preset.id) }))
    return [preset.name, findBpmSync(<XyScopeDesignPanel />)]
  })),
  canvas: () => Object.fromEntries(CANVAS_VISIBLE_PRESETS.map(preset => {
    show(() => ({ selectedCanvasPresetId: preset.id }))
    return [preset.id, findBpmSync(<CanvasEngineFxPanel />)]
  })),
  canvasV2: () => ({ Clean: findBpmSync(<CanvasV2DesignPanel />) }),
  // One Design panel serves every PIX GRID scene, built-in and Deck.
  pixGrid: () => ({ 'every scene': findBpmSync(<PixGridDesignPanel />) }),
  headliner: () => Object.fromEntries([null, ...HEADLINER_PRESETS.map(preset => preset.id)].map(presetId => {
    show(state => ({ headlinerSettings: { ...state.headlinerSettings, presetId } }))
    return [presetId ?? 'clean playback', findBpmSync(<HeadlinerDesignPanel />)]
  })),
}

describe('every scene has a Master Controls group with a BPM Sync toggle', () => {
  it.each(REACT_ENGINE_IDS)('%s', engineId => {
    const results = ENGINE_SCENES[engineId]()
    expect(Object.keys(results).length).toBeGreaterThan(0)
    expect(missing(results)).toEqual([])
    expect(Object.keys(results).filter(scene => results[scene] === 'disabled')).toEqual(NOTHING_TO_SYNC[engineId] ?? [])
  })
})
