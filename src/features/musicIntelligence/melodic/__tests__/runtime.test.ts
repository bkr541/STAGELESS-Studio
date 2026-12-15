import { afterEach, describe, expect, it } from 'vitest'
import { AudioFeatureBus } from '../../AudioFeatureBus'
import { DEFAULT_MI_FRAME } from '../../constants'
import { MusicIntelligenceEngine } from '../../MusicIntelligenceEngine'
import { Cinema2AudioIntelligenceBridge } from '../../../../components/vyzualz/cinema2/audio/Cinema2AudioIntelligenceBridge'
import { bindMelodicArtifact, clearMelodicBinding, melodicCursor, queryMelodicRange, readMelodicBetween, resetMelodicContinuity, sampleMelodicAt } from '../runtime'
import { melodicNoteRect } from '../../../../components/vyzualz/react/trackTimeline/trackTimelineMelodicCanvas'
import { melodicFixture, note } from './fixtures'
import { melodicBeatCoordinate } from '../selectors'
afterEach(() => { clearMelodicBinding(); AudioFeatureBus.reset() })
describe('melodic shared runtime', () => {
  it('preserves octave, exact duration, interval overlap and retrigger boundaries', async () => {
    bindMelodicArtifact(await melodicFixture(), 'track', 'source')
    expect(queryMelodicRange('track', 'source', 1, 1.5).map(n => n.id)).toEqual(['bass'])
    const frame = sampleMelodicAt('track', 'source', .35, true)!
    expect(frame.active.map(n => n.midi)).toEqual([45, 64]); expect(frame.events).toEqual([])
    const end = sampleMelodicAt('track', 'source', 1.6, true)!
    expect(end.active.map(n => n.id)).toEqual(['retrigger'])
    expect(end.events.filter(e => e.timeSec === 1.6).map(e => e.type)).toEqual(['release', 'onset'])
    const spec = { viewport: { startSec: 0, endSec: 2 }, minMidi: 24, maxMidi: 88, width: 200, height: 650 }
    expect(melodicNoteRect(frame.active[0], spec).width).toBe(160)
    expect(melodicNoteRect(frame.active[1], spec).width).toBeCloseTo(10)
    expect(melodicNoteRect(frame.active[0], spec).y - melodicNoteRect(frame.active[1], spec).y).toBe(190)
  })
  for (const fps of [30, 60, 144]) it(`delivers each short edge once at ${fps} fps`, async () => {
    bindMelodicArtifact(await melodicFixture([note('short', 64, .101, .111)]), 't', 's')
    const events: string[] = []
    for (let i = 0; i < fps; i++) events.push(...sampleMelodicAt('t', 's', i / fps, true)!.events.map(e => e.type))
    expect(events).toEqual(['onset', 'release'])
  })
  it('reconstructs seek, loop, pause and resume, including start at zero', async () => {
    bindMelodicArtifact(await melodicFixture(), 't', 's')
    expect(sampleMelodicAt('t', 's', 0, false)!.events).toHaveLength(0)
    expect(sampleMelodicAt('t', 's', 0, true)!.events).toHaveLength(1)
    expect(sampleMelodicAt('t', 's', 0, false)!.events).toHaveLength(0)
    expect(sampleMelodicAt('t', 's', 0, true)!.events).toHaveLength(0)
    resetMelodicContinuity()
    const sought = sampleMelodicAt('t', 's', .35, false)!
    expect(sought.active).toHaveLength(2); expect(sought.events).toHaveLength(0)
    expect(sampleMelodicAt('t', 's', .35, true)!.events).toHaveLength(0)
    expect(sampleMelodicAt('t', 's', .41, true)!.events.map(e => e.type)).toEqual(['release'])
    const loop = sampleMelodicAt('t', 's', .1, true)!
    expect(loop.epoch).toBeGreaterThan(sought.epoch); expect(loop.events).toHaveLength(0)
    expect(sampleMelodicAt('wrong', 's', 0, true)).toBeNull()
    expect(sampleMelodicAt('t', 'mic', 0, true)).toBeNull()
  })
  it('caps bursts, exposes overflow, freezes snapshots and replaces revisions', async () => {
    const notes = Array.from({ length: 100 }, (_, i) => note(String(i), 45, .1 + i * .001, .3 + i * .001))
    bindMelodicArtifact(await melodicFixture(notes), 't', 's')
    const from = sampleMelodicAt('t', 's', 0, true)!
    const dense = readMelodicBetween('t', 's', melodicCursor(from), .5, true)!
    expect(dense.events).toHaveLength(0); expect(dense.window.overflow).toBe(true)
    expect(Object.isFrozen(dense)).toBe(true); expect(Object.isFrozen(dense.upcoming)).toBe(true)
    bindMelodicArtifact({ ...await melodicFixture(), revision: 'b'.repeat(64) }, 't', 's')
    const replaced = readMelodicBetween('t', 's', melodicCursor(from), .35, true)!
    expect(replaced.discontinuity).toBe(true); expect(replaced.events).toHaveLength(0)
  })
  it('Cinema queries missed boundaries independently of bus publication frequency and deduplicates capture', async () => {
    bindMelodicArtifact(await melodicFixture([note('short', 64, .1, .11)]), 't', 's')
    const bridge = new Cinema2AudioIntelligenceBridge()
    const publish = (t: number) => AudioFeatureBus.setFrame({ ...DEFAULT_MI_FRAME, trackId: 't', sourceId: 's', timeSec: t, melodic: sampleMelodicAt('t', 's', t, true), capabilities: { ...DEFAULT_MI_FRAME.capabilities!, melodicNotes: true } })
    publish(0); bridge.capture(1)
    // Several MI updates occur without a visual capture; latest bus events are empty.
    publish(.105); publish(.12); publish(.2)
    const frame = bridge.capture(2)
    expect(frame.melodic?.value?.events.map(e => e.type)).toEqual(['onset', 'release'])
    expect(bridge.capture(2)).toBe(frame); expect(bridge.capture(3).melodic?.value?.events).toHaveLength(0)
    const populated = AudioFeatureBus.getFrame()
    AudioFeatureBus.setFrame({ ...populated, sourceId: 'mic' })
    expect(AudioFeatureBus.getFrame().melodic).toBeNull(); expect(AudioFeatureBus.getFrame().capabilities?.melodicNotes).toBe(false)
    AudioFeatureBus.setFrame(populated)
    AudioFeatureBus.updatePartial({ trackId: 'other' })
    expect(AudioFeatureBus.getFrame().melodic).toBeNull(); expect(bridge.capture(4).melodic?.available).toBe(false)
  })
  it('engine refresh and paused native seeks publish current state without acquiring frame authority', async () => {
    const engine = new MusicIntelligenceEngine(); engine.setSourceId('t', 't')
    bindMelodicArtifact(await melodicFixture(), 't', 't'); engine.resolveLyricsAt(.35, 'discontinuous')
    const authority = AudioFeatureBus.getAuthoritativeFramePublisherId()
    engine.refreshMelodicAtCurrentTime()
    expect(AudioFeatureBus.getFrame().melodic?.active).toHaveLength(2)
    expect(AudioFeatureBus.getFrame().melodic?.events).toHaveLength(0)
    expect(AudioFeatureBus.getAuthoritativeFramePublisherId()).toBe(authority)
    engine.setSourceId('mic'); expect(AudioFeatureBus.getFrame().melodic).toBeNull()
  })
  it('keeps file seconds unchanged across display grid edits and distinguishes forward advance from explicit seek', async () => {
    const artifact = await melodicFixture([note('held', 45, .2, 3), note('short', 64, .8, .9)])
    const original = JSON.stringify(artifact.notes)
    expect(melodicBeatCoordinate(.8, [{ time: 0 }, { time: .5 }, { time: 1 }])).toBeCloseTo(1.6)
    expect(melodicBeatCoordinate(.8, [{ time: 0 }, { time: .4 }, { time: .8 }])).toBe(2)
    bindMelodicArtifact(artifact, 't', 's'); sampleMelodicAt('t', 's', 0, true)
    const advanced = sampleMelodicAt('t', 's', 2, true)!
    expect(advanced.discontinuity).toBe(false)
    expect(advanced.events.map(e => `${e.noteId}:${e.type}`)).toEqual(['held:onset', 'short:onset', 'short:release'])
    resetMelodicContinuity()
    const sought = sampleMelodicAt('t', 's', 2, true)!
    expect(sought.events).toEqual([]); expect(sought.active.map(n => n.id)).toEqual(['held'])
    expect(JSON.stringify(artifact.notes)).toBe(original)
  })
})
