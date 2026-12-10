import { describe, expect, it } from 'vitest'
import { noticeMessage, noticeObject, noticeObjects } from './noticeIdentity'

describe('notice object identity', () => {
  it('prefers a visible name and falls back to a persisted identifier', () => {
    expect(noticeObject('Media', '  Night Drive.mp4  ', 'media-1')).toBe('Media “Night Drive.mp4”')
    expect(noticeObject('Media', '  ', 'media-1')).toBe('Media media-1')
    expect(noticeObject('Layer', null, 0)).toBe('Layer 0')
    expect(noticeObject('Output')).toBe('Output')
  })
  it('keeps individual filenames and missing-item IDs in bulk messages', () => {
    expect(noticeObjects('File', [{ name: 'cover.png' }, { fileName: 'notes.txt' }, { id: 'deleted-1' }]))
      .toBe('File “cover.png”, File “notes.txt”, File deleted-1')
    expect(noticeMessage('Model “Torus”', 'Storage is offline.')).toBe('Model “Torus”: Storage is offline.')
    expect(noticeMessage(undefined, 'Storage is offline.')).toBe('Storage is offline.')
  })
})
