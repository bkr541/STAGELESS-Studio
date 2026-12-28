import { describe, expect, it } from 'vitest'
import { DEFAULT_REACT_PRESETS, type ReactEngineId } from '../ReactTypes'
import {
  getReactDefaultLeftTab,
  getReactLeftTabLabel,
  getReactLeftTabs,
  getReactLowerSurfaces,
  isReactLowerSurfaceAvailable,
  isReactLeftTabAvailable,
  isReactLeftTabDisabled,
  resolveReactWorkspaceComposition,
} from '../reactWorkspaceComposition'

describe('React workspace composition', () => {
  it('appends Rekordbox Decks only when enabled, after Performance Pads on every engine', () => {
    for (const engine of ['cinema2', 'headliner', 'xyScope', 'canvas', 'pixGrid'] as ReactEngineId[]) {
      const composition = resolveReactWorkspaceComposition(engine)
      expect(getReactLowerSurfaces(composition)).toEqual(['trackMap', 'performancePads'])
      expect(getReactLowerSurfaces(composition, true)).toEqual(['trackMap', 'performancePads', 'rekordboxDecks'])
      expect(isReactLowerSurfaceAvailable('rekordboxDecks', composition, true)).toBe(true)
      expect(isReactLowerSurfaceAvailable('rekordboxDecks', composition, false)).toBe(false)
    }
  })

  it('keeps shared Track Map visible for every engine', () => {
    const engines: ReactEngineId[] = [
      'shaderPads',
      'cinematicPortal',
      'cinema',
      'xyScope',
      'canvas',
      'pixGrid',
      'cinema2',
      'headliner',
    ]

    for (const engine of engines) {
      expect(resolveReactWorkspaceComposition(engine).showTrackMap)
        .toBe(true)
    }
  })

  it('shows the performance pads for every selectable engine', () => {
    const engines = ['shaderPads', 'cinema2', 'headliner', 'xyScope', 'canvas', 'pixGrid', 'cinematicPortal'] as ReactEngineId[]
    for (const engine of engines) {
      const composition = resolveReactWorkspaceComposition(engine)
      expect(composition.showPerformancePads, engine).toBe(true)
      expect(getReactLowerSurfaces(composition), engine).toContain('performancePads')
      expect(isReactLowerSurfaceAvailable('performancePads', composition), engine).toBe(true)
    }
  })

  it('keeps the performance pads on every engine, and has no default presets for the retired shader engine', () => {
    expect(DEFAULT_REACT_PRESETS.filter(preset => preset.engine === 'shaderPads')).toHaveLength(0)

    const canvas = resolveReactWorkspaceComposition('canvas')
    expect(DEFAULT_REACT_PRESETS.filter(preset => preset.engine === 'canvas')).toHaveLength(0)
    expect(canvas.showPerformancePads).toBe(true)

    const cinema = resolveReactWorkspaceComposition('cinema')
    expect(cinema.showPerformancePads).toBe(true)

    const cinema2 = resolveReactWorkspaceComposition('cinema2')
    expect(cinema2.showPerformancePads).toBe(true)
    expect(getReactLowerSurfaces(cinema2)).toEqual(['trackMap', 'performancePads'])
    expect(cinema2.showTrackMap).toBe(true)

    for (const engine of ['cinematicPortal', 'xyScope', 'canvas', 'pixGrid'] as ReactEngineId[]) {
      const composition = resolveReactWorkspaceComposition(engine)
      expect(composition.showPerformancePads).toBe(true)
    }
  })

  it('shows only source tools that are relevant to the selected engine', () => {
    const shader = resolveReactWorkspaceComposition('shaderPads')
    expect(getReactLeftTabs(shader)).toEqual(['workspace'])
    expect(getReactLeftTabLabel('workspace', shader)).toBe('SETUP')

    const cinema = resolveReactWorkspaceComposition('cinema')
    expect(getReactLeftTabs(cinema)).toEqual(['workspace', 'layers'])
    expect(getReactLeftTabLabel('workspace', cinema)).toBe('SOURCE')
    expect(getReactLeftTabLabel('layers', cinema)).toBe('LAYERS')

    const cinema2 = resolveReactWorkspaceComposition('cinema2')
    expect(getReactLeftTabs(cinema2)).toEqual(['workspace', 'layers'])
    expect(getReactLeftTabLabel('workspace', cinema2)).toBe('SOURCE')
    expect(getReactLeftTabLabel('layers', cinema2)).toBe('LAYERS')

    const cinematic = resolveReactWorkspaceComposition('cinematicPortal')
    expect(getReactLeftTabs(cinematic)).toEqual(['workspace'])
    expect(getReactDefaultLeftTab(cinematic)).toBe('workspace')
    expect(getReactLeftTabLabel('workspace', cinematic)).toBe('SOURCE')
    expect(isReactLeftTabAvailable('media', cinematic)).toBe(false)

    const xyScope = resolveReactWorkspaceComposition('xyScope')
    expect(getReactLeftTabs(xyScope)).toEqual(['workspace', 'media'])
    expect(getReactLeftTabLabel('workspace', xyScope)).toBe('SOURCE')

    const canvas = resolveReactWorkspaceComposition('canvas')
    expect(getReactLeftTabs(canvas)).toEqual(['workspace', 'layers'])
    expect(getReactLeftTabLabel('workspace', canvas)).toBe('SOURCE')
    expect(getReactLeftTabLabel('layers', canvas)).toBe('LAYERS')

    const pixGrid = resolveReactWorkspaceComposition('pixGrid')
    expect(getReactLeftTabs(pixGrid)).toEqual(['workspace', 'layers', 'media'])
    expect(getReactLeftTabLabel('workspace', pixGrid)).toBe('SOURCE')
    expect(getReactLeftTabLabel('layers', pixGrid)).toBe('LAYERS')
  })

  it('gives Headliner its setup rail and a Media tab for the Virtual Backdrop background, plus the same Track Map and performance pads as every other engine', () => {
    const headliner = resolveReactWorkspaceComposition('headliner')

    expect(getReactLeftTabs(headliner)).toEqual(['workspace', 'media'])
    expect(getReactLeftTabLabel('workspace', headliner)).toBe('SETUP')
    expect(getReactLeftTabLabel('media', headliner)).toBe('MEDIA')
    expect(getReactLowerSurfaces(headliner)).toEqual(['trackMap', 'performancePads'])
    expect(headliner.showTrackMap).toBe(true)
    expect(headliner.showPerformancePads).toBe(true)
  })

  it('never advertises unfinished or unrelated contextual destinations', () => {
    for (const engine of ['shaderPads', 'cinematicPortal', 'cinema', 'xyScope', 'canvas', 'pixGrid', 'headliner'] as ReactEngineId[]) {
      const tabs = getReactLeftTabs(resolveReactWorkspaceComposition(engine))
      expect(tabs).not.toContain('sessions')
      if (engine !== 'xyScope' && engine !== 'pixGrid' && engine !== 'headliner') expect(tabs).not.toContain('media')
    }
  })
})

it('shows Pool only for native Cinema 2.0 text presets', () => {
  for (const preset of ['say-it', 'marquee', 'nightshift']) {
    const composition = resolveReactWorkspaceComposition('cinema2', `drmvyz.cinema2.${preset}`)
    expect(composition.leftTabs).toEqual(['workspace', 'pool'])
    expect(getReactLeftTabLabel('pool', composition)).toBe('POOL')
  }
  expect(resolveReactWorkspaceComposition('cinema2', 'drmvyz.cinema2.inertia').leftTabs).toEqual(['workspace', 'layers'])
})

it('gives Sound Drawing XY Source and a disabled Media tab', () => {
  const composition = resolveReactWorkspaceComposition('xyScope')
  expect(getReactLeftTabs(composition)).toEqual(['workspace', 'media'])
  expect(getReactLeftTabLabel('workspace', composition)).toBe('SOURCE')
  expect(isReactLeftTabDisabled('media', composition)).toBe(true)
  // A disabled tab can never be the open tab, even when it was the last one used on another engine.
  expect(isReactLeftTabAvailable('media', composition)).toBe(false)
  expect(isReactLeftTabAvailable('workspace', composition)).toBe(true)
})
