import { describe, expect, it } from 'vitest'
import { resolveReactInspectorSelection } from '../reactInspectorSelection'

function baseArgs() {
  return {
    activeReactEngineId: 'cinematicPortal' as const,
    activeShaderId: null,
    selectedCanvasLayerId: null,
  }
}

describe('resolveReactInspectorSelection', () => {
  it('does not treat an active preset or engine alone as an inspectable object', () => {
    expect(resolveReactInspectorSelection(baseArgs())).toBeNull()
  })

  it('requires an active Shader scene', () => {
    expect(resolveReactInspectorSelection({
      ...baseArgs(),
      activeReactEngineId: 'shaderPads',
      activeShaderId: null,
    })).toBeNull()
    expect(resolveReactInspectorSelection({
      ...baseArgs(),
      activeReactEngineId: 'shaderPads',
      activeShaderId: 'shader-1',
    })).toEqual({ kind: 'shaderScene', id: 'shader-1' })
  })

  it('routes a concrete CANVAS authored-layer identity into Selection', () => {
    expect(resolveReactInspectorSelection({
      ...baseArgs(),
      activeReactEngineId: 'canvas',
      selectedCanvasLayerId: null,
    })).toBeNull()

    expect(resolveReactInspectorSelection({
      ...baseArgs(),
      activeReactEngineId: 'canvas',
      selectedCanvasLayerId: 'canvas-layer-1',
    })).toEqual({ kind: 'canvasLayer', id: 'canvas-layer-1' })
  })
})
