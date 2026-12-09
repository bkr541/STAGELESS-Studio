import { describe, expect, it } from 'vitest'
import { describeCinema2MediaFailure, describeCinema2MediaFailureDetails } from '../runtime/Cinema2Runtime'

const slot = (label: string, error: string | null, source: { label: string } | null = null) =>
  ({ label, error, source: source as never })

describe('Cinema 2.0 media failure notice', () => {
  it('names the failed media by its library title or file name', () => {
    expect(describeCinema2MediaFailure([slot('Core Media', 'Failed', { label: 'Night Drive' }), slot('Pool', null, { label: 'Fine' })]))
      .toBe('Cinema is still running while “Night Drive” failed to load or is unavailable.')
  })
  it('falls back to the slot label and lists every failure', () => {
    expect(describeCinema2MediaFailure([slot('Core Media', 'Failed'), slot('Screen', 'Failed', { label: 'clip.mp4' })]))
      .toBe('Cinema is still running while 2 media sources failed to load or are unavailable: “Core Media”, “clip.mp4”.')
  })
  it('lists, for each failed slot, the media, what is showing instead and the recorded error, then the scene', () => {
    const slots = [
      { label: 'Core Media', status: 'error', error: 'Request failed (404)', source: { id: 'm-1', label: 'Night Drive', kind: 'image' } },
      { label: 'Screen', status: 'ready', error: 'Replacement failed: timed out', source: { id: 'm-2', label: 'clip.mp4', kind: 'video' } },
      { label: 'Fine', status: 'ready', error: null, source: { id: 'm-3', label: 'ok.png', kind: 'image' } },
    ] as never[]
    const groups = describeCinema2MediaFailureDetails(slots, 'cinema2.spectrum')
    expect(groups.map(group => group.heading)).toEqual(['“Night Drive”', '“clip.mp4”', 'Scene'])
    expect(groups[0]!.rows).toEqual([
      { label: 'Slot', value: 'Core Media' }, { label: 'Media', value: 'Night Drive' }, { label: 'Type', value: 'image' }, { label: 'Media ID', value: 'm-1' },
      { label: 'Showing', value: 'Nothing: the media did not load' }, { label: 'Error', value: 'Request failed (404)' },
    ])
    expect(groups[1]!.rows.find(row => row.label === 'Showing')?.value).toBe('The previous media, because the replacement failed')
    expect(groups[2]!.rows).toEqual([{ label: 'Preset ID', value: 'cinema2.spectrum' }])
  })
})
