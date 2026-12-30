// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PIX_GRID_PRESETS } from '../../pixGrid/PixGridPresets'
import { createPixGridStateForPreset, disposePixGridBaselineRenderer, renderPixGridBaseline } from '../pixGrid/PixGridBaselineRenderer'
import { createSilentPixGridAudioFrame } from '../../pixGrid/PixGridAudioRouting'

/** Records, for every draw, which canvas it went to and whether a blur filter was active. */
function recorder(draws: { op: string; filter: string }[]) {
  const context = {
    canvas: { width: 480, height: 270 } as HTMLCanvasElement, filter: 'none',
    fill: () => draws.push({ op: 'fill', filter: context.filter }),
    fillRect: () => draws.push({ op: 'fillRect', filter: context.filter }),
    drawImage: () => draws.push({ op: 'drawImage', filter: context.filter }),
    getTransform: () => new DOMMatrix(), setTransform() {}, save() {}, restore() {}, clearRect() {}, beginPath() {}, rect() {}, roundRect() {}, strokeRect() {},
  }
  return context as typeof context & CanvasRenderingContext2D
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); disposePixGridBaselineRenderer() })

describe('PixGrid Canvas2D diffusion', () => {
  it('blurs the finished cells once, never each cell (a filter per draw exhausts graphics memory)', () => {
    vi.stubGlobal('DOMMatrix', class {})
    const output: { op: string; filter: string }[] = [], layer: { op: string; filter: string }[] = []
    const layerContext = recorder(layer)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(layerContext as never)
    let cellsDrawn = 0
    for (const preset of PIX_GRID_PRESETS) {
      output.length = 0; layer.length = 0
      const state = createPixGridStateForPreset(preset)
      renderPixGridBaseline(recorder(output), {
        ...createSilentPixGridAudioFrame({ audioTime: 4, bass: .8, mid: .6, high: .5, volume: .7, beatHit: true, beatPhase: 0, isPlaying: true, sectionType: 'drop' }),
        width: 480, height: 270, motion: 1, intensity: 1, glow: 1, bassReactivity: 1,
      }, preset, state)
      cellsDrawn += layer.filter(draw => draw.op === 'fill').length
      expect([...output, ...layer].filter(draw => draw.op === 'fill' && draw.filter !== 'none'), preset.id).toEqual([])
      expect(output.filter(draw => draw.filter !== 'none').length, preset.id).toBeLessThanOrEqual(1)
    }
    expect(cellsDrawn).toBeGreaterThan(100)
  })
})
