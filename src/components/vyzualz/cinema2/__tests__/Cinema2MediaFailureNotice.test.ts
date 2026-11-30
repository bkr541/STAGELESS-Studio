import { describe, expect, it } from 'vitest'
import { describeCinema2MediaFailure } from '../runtime/Cinema2Runtime'

const slot = (label: string, error: string | null, source: { label: string } | null = null) =>
  ({ label, error, source: source as never })

describe('Cinema 2.0 media failure notice', () => {
  it('names the failed media by its library title or file name', () => {
    expect(describeCinema2MediaFailure([slot('Core Media', 'Failed', { label: 'Night Drive' }), slot('Pool', null, { label: 'Fine' })]))
      .toBe('Cinema 2.0 is still running while “Night Drive” failed to load or is unavailable.')
  })
  it('falls back to the slot label and lists every failure', () => {
    expect(describeCinema2MediaFailure([slot('Core Media', 'Failed'), slot('Screen', 'Failed', { label: 'clip.mp4' })]))
      .toBe('Cinema 2.0 is still running while 2 media sources failed to load or are unavailable: “Core Media”, “clip.mp4”.')
  })
})
