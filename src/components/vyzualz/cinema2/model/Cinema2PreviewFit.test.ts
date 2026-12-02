import { describe, expect, it } from 'vitest'
import { CINEMA2_PREVIEW_FILL, CINEMA2_PREVIEW_REFERENCE_DISTANCE, cinema2PreviewFitForRoot, cinema2PreviewFitScale, cinema2PreviewVisibleSize } from './Cinema2PreviewFit'

/** The fraction of the visible rectangle (at the model's nearest face) that a model of this size fills once scaled by the fit. */
function fill(size: { x: number; y: number; z: number }, aspect: number) {
  const scale = cinema2PreviewFitScale(size, aspect), visible = cinema2PreviewVisibleSize(aspect, CINEMA2_PREVIEW_REFERENCE_DISTANCE - size.z * scale / 2)
  return { scale, width: size.x * scale / visible.width, height: size.y * scale / visible.height }
}

describe('model preview auto-fit', () => {
  it('scales a small square logo up until it fills the height of a wide Stage', () => {
    const { scale, height } = fill({ x: .5, y: .5, z: .1 }, 16 / 9)
    expect(scale).toBeGreaterThan(3.5)
    expect(height).toBeGreaterThan(CINEMA2_PREVIEW_FILL - .03); expect(height).toBeLessThanOrEqual(CINEMA2_PREVIEW_FILL + .01)
  })

  it('fills the width for a wide logo, and the height for a tall one', () => {
    const wide = fill({ x: 2, y: .4, z: .2 }, 16 / 9)
    expect(wide.width).toBeGreaterThan(CINEMA2_PREVIEW_FILL - .03); expect(wide.height).toBeLessThan(wide.width)
    const tall = fill({ x: .4, y: 2, z: .2 }, 16 / 9)
    expect(tall.height).toBeGreaterThan(CINEMA2_PREVIEW_FILL - .03); expect(tall.width).toBeLessThan(tall.height)
  })

  it('follows the Stage shape: the same logo is bigger on a wider Stage only when width is the limit', () => {
    expect(cinema2PreviewFitScale({ x: 2, y: 2, z: .2 }, 21 / 9)).toBeCloseTo(cinema2PreviewFitScale({ x: 2, y: 2, z: .2 }, 16 / 9), 3)
    expect(cinema2PreviewFitScale({ x: 2, y: 2, z: .2 }, 1)).toBeLessThan(cinema2PreviewFitScale({ x: 2, y: 2, z: .2 }, 16 / 9))
  })

  it('scales an oversized model down so it is never cropped, and keeps deep models inside the frame as they turn', () => {
    expect(cinema2PreviewFitScale({ x: 30, y: 30, z: 1 }, 16 / 9)).toBeLessThan(1)
    expect(cinema2PreviewFitScale({ x: 2, y: 1, z: 2 }, 16 / 9)).toBeLessThan(cinema2PreviewFitScale({ x: 2, y: 1, z: .1 }, 16 / 9))
  })

  it('stays finite and bounded for degenerate sizes and aspects', () => {
    for (const size of [{ x: 0, y: 0, z: 0 }, { x: 1e-9, y: 1e-9, z: 0 }, { x: 4, y: 0, z: 0 }, { x: 0, y: 3, z: 0 }, { x: NaN, y: 1, z: 1 }]) {
      for (const aspect of [0, NaN, .2, 16 / 9, 40]) {
        const scale = cinema2PreviewFitScale(size, aspect)
        expect(Number.isFinite(scale)).toBe(true); expect(scale).toBeGreaterThanOrEqual(.25); expect(scale).toBeLessThanOrEqual(8)
      }
    }
  })

  it('gives the same fit however the model file was scaled (units), so a huge or tiny file never over- or under-fills', () => {
    const wordmark = { x: 2, y: .5, z: .3 }
    const reference = cinema2PreviewFitForRoot(wordmark, 1, 16 / 9)
    for (const k of [.001, .02, .5, 1, 40, 1000]) {
      // The same model authored k times larger, its root scaled by 1 / k to normalise it.
      expect(cinema2PreviewFitForRoot({ x: wordmark.x * k, y: wordmark.y * k, z: wordmark.z * k }, 1 / k, 16 / 9)).toBeCloseTo(reference, 6)
    }
    // And the model ends up filling the Stage, not many times its size.
    const k = .02, fit = cinema2PreviewFitForRoot({ x: 2 / k, y: .5 / k, z: .3 / k }, k, 16 / 9)
    expect(2 * fit / cinema2PreviewVisibleSize(16 / 9).width).toBeLessThan(.9)
  })
})
