import { describe, expect, it } from 'vitest'
import { fitStagePanel } from './useStagePanelFit'

const ratio = (panel: { width: number; height: number }) => (panel.width - 2) / (panel.height - 2)

describe('fitStagePanel', () => {
  it('uses the full width when the column has height to spare', () => {
    const panel = fitStagePanel({ width: 730, height: 742 }, 172, 2)
    expect(panel.width).toBeCloseTo(730)
    expect(ratio(panel)).toBeCloseTo(16 / 9)
  })

  it('narrows, staying 16:9, to leave the reserved height in a short column', () => {
    const panel = fitStagePanel({ width: 969, height: 552 }, 172, 2)
    expect(panel.height).toBeCloseTo(380)
    expect(panel.width).toBeLessThan(969)
    expect(ratio(panel)).toBeCloseTo(16 / 9)
  })
})
