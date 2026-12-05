import { describe, expect, it } from 'vitest'
import { describePlaybackRejection } from './useAudioEngine'

describe('describePlaybackRejection', () => {
  const rejected = (name: string) => Object.assign(new Error(name), { name })
  it('tells the user how to recover when the browser blocks playback', () => {
    expect(describePlaybackRejection(rejected('NotAllowedError'), 'Set', false)).toBe('The browser blocked playback of "Set". Press Play to start it.')
  })
  it('reports any other refusal', () => {
    expect(describePlaybackRejection(rejected('NotSupportedError'), 'Set', false)).toBe('"Set" could not be played. Press Play to try again.')
  })
  it('stays quiet for an interrupted play and leaves broken files to the media error handler', () => {
    expect(describePlaybackRejection(rejected('AbortError'), 'Set', false)).toBeNull()
    expect(describePlaybackRejection(rejected('NotSupportedError'), 'Set', true)).toBeNull()
  })
})
