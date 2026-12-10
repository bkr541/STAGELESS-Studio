// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LyricManagerTrack } from '../lyrics/lyricManagerTypes'
import {
  collapseDuplicateTracks,
  expandBeatGrid,
  isRekordboxOnlyTrack,
  matchRekordboxTracks,
  pwv3ToPeaks,
  rekordboxTrackToManagerTrack,
  type RekordboxLibraryTrack,
} from './rekordboxLibraryTracks'
import { TrackInfoPanel } from './TrackInfoPanel'
import { TrackOverviewWorkstation, barBeatAt, toOverviewCues } from './TrackOverviewWorkstation'

const rb = (patch: Partial<RekordboxLibraryTrack>): RekordboxLibraryTrack => ({
  id: 'rb-1', identityKey: 'm:1:2', title: 'Black Ice', artist: 'Deezy', album: null, genre: null, musicalKey: '9A', bpm: 114.26,
  durationSec: 189, fileName: '01 Black Ice.wav', createdAt: '2026-11-30', sources: ['REVERIE'], ...patch,
})

describe('Rekordbox library in Track Manager', () => {
  it('links uploaded tracks by file name, then title and artist, and leaves ambiguous names unlinked', () => {
    const library = [rb({}), rb({ id: 'rb-2', identityKey: 'm:1:3', title: 'Ahora', artist: 'Joncasey', fileName: 'ahora.mp3' }), rb({ id: 'rb-3', identityKey: 'm:1:4', title: 'Twin', artist: null, fileName: 'x.wav' }), rb({ id: 'rb-4', identityKey: 'm:1:5', title: 'Twin', artist: null, fileName: 'y.wav' })]
    const matches = matchRekordboxTracks([
      { dbId: 'a', fileName: '01 Black Ice.WAV', title: 'Something else', artist: null },
      { dbId: 'b', fileName: 'upload-123.mp3', title: 'Ahora', artist: 'JONCASEY' },
      { dbId: 'c', fileName: 'twin.mp3', title: 'Twin', artist: null },
    ], library)
    expect(matches.get('a')?.id).toBe('rb-1')
    expect(matches.get('b')?.id).toBe('rb-2')
    expect(matches.has('c')).toBe(false)
  })

  it('lists identical tracks once, counting the copies on one USB and showing the copy with cues', () => {
    const copy = (patch: Partial<RekordboxLibraryTrack>) => rb({ fileSize: 100, sourceIds: ['usb-a'], ...patch })
    const listed = collapseDuplicateTracks([
      copy({ id: 'short-name', fileName: 'Black I.wav' }),
      copy({ id: 'cued', cueCount: 3, title: 'black ice', durationSec: 189.3 }),
      copy({ id: 'other-usb', sourceIds: ['usb-b'], sources: ['SPARE'] }),
      copy({ id: 'other-format', fileSize: 40 }),
      copy({ id: 'unknown-size', fileSize: null }),
    ])
    expect(listed.map(track => [track.id, track.copies])).toEqual([['cued', 2], ['other-format', undefined], ['unknown-size', undefined]])
    expect(listed[0]!.sources).toEqual(['REVERIE', 'SPARE'])
    expect(rekordboxTrackToManagerTrack(listed[0]!).copyTracks?.map(item => item.dbId)).toEqual(['rekordbox:short-name'])
    expect(rekordboxTrackToManagerTrack(listed[0]!).copyCount).toBe(2)
    // An uploaded file named like a hidden copy still links to the one entry.
    expect(matchRekordboxTracks([{ dbId: 'up', fileName: 'Black I.wav', title: 'x', artist: null }], listed).get('up')?.id).toBe('cued')
    // The same track once on each of two USBs is one row with no count to show.
    expect(collapseDuplicateTracks([copy({ id: '1' }), copy({ id: '2', sourceIds: ['usb-b'] })])[0]!.copies).toBe(1)
  })

  it('lists an unmatched Rekordbox track under its own id with no lyric or upload state', () => {
    const track = rekordboxTrackToManagerTrack(rb({}))
    expect(track).toMatchObject({ dbId: 'rekordbox:rb-1', isRekordbox: true, storagePath: null, lyricVersionCount: 0, bpm: 114.26 })
    expect(isRekordboxOnlyTrack(track)).toBe(true)
    expect(isRekordboxOnlyTrack({ dbId: '8f1c' })).toBe(false)
  })

  it('expands the compact beat grid and reduces the plain waveform to 0..1 peaks', () => {
    expect(expandBeatGrid({ timesMs: [100, 569, 1038], downbeats: [0], tempo: [[0, 128], [2, 130]] })).toEqual([
      { timeSec: 0.1, confidence: 0.98, isDownbeat: true, bpm: 128 },
      { timeSec: 0.569, confidence: 0.98, isDownbeat: false, bpm: 128 },
      { timeSec: 1.038, confidence: 0.98, isDownbeat: false, bpm: 130 },
    ])
    expect(expandBeatGrid(null)).toEqual([])
    // Height lives in the low 5 bits; the high 3 bits (whiteness) are ignored.
    expect(pwv3ToPeaks(new Uint8Array([0b11100000 | 31, 0, 15, 31]), 2)).toEqual([1, 1])
    expect(pwv3ToPeaks(new Uint8Array([0, 31]), 4)).toEqual([0, 1])
  })

  it('orders cues by time and names unnamed ones by type', () => {
    const cues = toOverviewCues([
      { kind: 'memory_cue', startSec: 52, color: null },
      { kind: 'hot_cue', slot: 'A', name: 'Intro', startSec: 0.13, color: '#3ad6c5' },
      { kind: 'loop', startSec: 10, endSec: 14 },
    ])
    expect(cues.map(cue => [cue.kind, cue.name])).toEqual([['hot', 'Intro'], ['loop', 'Loop'], ['memory', 'Memory Cue']])
    expect(barBeatAt([{ timeSec: 0, confidence: 1, isDownbeat: true }, { timeSec: 0.5, confidence: 1, isDownbeat: false }, { timeSec: 1, confidence: 1, isDownbeat: false },
      { timeSec: 1.5, confidence: 1, isDownbeat: false }, { timeSec: 2, confidence: 1, isDownbeat: true }], 2.1)).toBe('Bar 2 · Beat 1')
  })
})

describe('TrackOverviewWorkstation', () => {
  let root: Root
  let host: HTMLDivElement
  const track = { ...rekordboxTrackToManagerTrack(rb({})), dbId: 'uploaded-1', id: 'audio-uploaded-1', isRekordbox: true } as LyricManagerTrack
  const onSeek = vi.fn()
  const onPlayFromCue = vi.fn()
  const onSaveDetails = vi.fn(async () => true)

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    onSeek.mockClear(); onPlayFromCue.mockClear(); onSaveDetails.mockClear()
  })
  afterEach(async () => { await act(async () => root.unmount()); host.remove() })

  const renderStation = (patch: Partial<React.ComponentProps<typeof TrackOverviewWorkstation>> = {}) => act(async () => root.render(
    <TrackOverviewWorkstation track={track} durationMs={189000} currentTimeMs={null} sections={[]} beatGrid={[]} peaks={null} peaksLoading={false}
      cues={toOverviewCues([{ kind: 'hot_cue', slot: 'A', name: 'Intro', startSec: 0.13, color: '#3ad6c5' }, { kind: 'memory_cue', name: 'Mix in', startSec: 15 }])}
      lyricCues={[]} zoom={1} onZoomChange={vi.fn()} laneIconsExpanded
      onSeek={onSeek} onPlayFromCue={onPlayFromCue} {...patch} />,
  ))

  it('is one group: the overview strip, then the lanes with no Track Timeline group around them, and no facts or form', async () => {
    await renderStation()
    expect(host.querySelector('.tmv-facts')).toBeNull()
    expect(host.querySelector('.tmv-overview-strip')).not.toBeNull()
    expect(host.querySelector('.lmv-track-timeline-window')).toBeNull()
    expect(host.textContent).not.toContain('Track Timeline')
    expect([...host.querySelectorAll('.rv-timeline-lane-icon')].map(lane => lane.textContent)).toEqual(expect.arrayContaining(['Hot Cues', 'Memory', 'Lyrics']))
    expect(host.querySelectorAll('.tmv-hot-cue')).toHaveLength(1)
    expect(host.querySelectorAll('.tmv-memory-cue')).toHaveLength(1)
    expect(host.querySelector('.tmv-workstation input')).toBeNull()
    // No filler copy: with no sections there is no Sections group at all.
    expect(host.querySelector('.tmv-section-list')).toBeNull()
    expect(host.querySelector('.tmv-empty-note')).toBeNull()
  })

  it('lists the sections in a Sections group; choosing one moves the timeline there', async () => {
    await renderStation({ currentTimeMs: 0, sections: [
      { id: 's1', type: 'intro', label: 'Intro', startSec: 0, endSec: 30, confidence: 1 },
      { id: 's2', type: 'drop', label: 'Drop 1', startSec: 30, endSec: 60, confidence: 1 },
    ] as never })
    const rows = host.querySelectorAll<HTMLButtonElement>('.tmv-section-row')
    expect(rows).toHaveLength(2)
    await act(async () => rows[1]!.click())
    expect(onSeek).toHaveBeenCalledWith(30000)
    expect(rows[1]!.getAttribute('aria-selected')).toBe('true')
  })

  it('opens a cue popover from a hot cue and plays from it; without the deck, clicks never seek', async () => {
    await renderStation()
    await act(async () => host.querySelector<HTMLButtonElement>('.tmv-hot-cue')!.click())
    expect(onSeek).not.toHaveBeenCalled()
    const popover = document.body.querySelector('.drm-info-popover, [role="dialog"]')
    expect(popover?.textContent).toContain('A · Intro')
    expect(popover?.textContent).toContain('Hot cue · from Rekordbox')
    const play = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes('Play from Cue'))!
    await act(async () => play.click())
    expect(onPlayFromCue).toHaveBeenCalledWith(130)
  })

  it('zooms from a vertical plus / minus pair inside the overview waveform, with no zoom row', async () => {
    const onZoomChange = vi.fn()
    await renderStation({ zoom: 2, onZoomChange })
    expect(host.querySelector('.tmv-zoom-row')).toBeNull()
    const pair = host.querySelector('.tmv-overview > .vz-dock-zoom-btns')!
    const [zoomIn, zoomOut] = [...pair.querySelectorAll<HTMLButtonElement>('button')]
    expect(zoomIn!.title).toBe('Zoom in')
    expect(zoomOut!.title).toBe('Zoom out')
    await act(async () => zoomIn!.click())
    expect(onZoomChange).toHaveBeenLastCalledWith(4)
    await act(async () => zoomOut!.click())
    expect(onZoomChange).toHaveBeenLastCalledWith(1)
  })

  it('seeks the deck when the track is loaded', async () => {
    await renderStation({ currentTimeMs: 0 })
    await act(async () => host.querySelector<HTMLButtonElement>('.tmv-memory-cue')!.click())
    expect(onSeek).toHaveBeenCalledWith(15000)
  })
})

describe('TrackInfoPanel', () => {
  let root: Root
  let host: HTMLDivElement
  const track = { ...rekordboxTrackToManagerTrack(rb({})), dbId: 'uploaded-1', id: 'audio-uploaded-1', isRekordbox: true } as LyricManagerTrack
  const onChange = vi.fn()
  const draft = { title: 'Reverie', artist: '', genre: '', bpm: '114.26', musicalKey: '' }
  const fields = [{ label: 'Title', value: 'Reverie', wide: true, edit: 'title' as const }, { label: 'BPM', value: 114.26, edit: 'bpm' as const }, { label: 'Uploaded', value: false }, { label: 'Key', value: null }]

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    onChange.mockClear()
  })
  afterEach(async () => { await act(async () => root.unmount()); host.remove() })

  const renderInfo = (patch: Partial<React.ComponentProps<typeof TrackInfoPanel>> = {}) => act(async () => root.render(
    <TrackInfoPanel track={track} fields={fields} {...patch} />,
  ))

  it('lays the facts out as a Track Info group of read-only fields, like Scene Info, and renders nothing with no track', async () => {
    await renderInfo()
    expect(host.querySelector('.pmv-info-panel .rv-ctrl-group .drc-group')?.textContent).toContain('Track Info')
    const values = new Map([...host.querySelectorAll('.pmv-info-grid .rv-ctrl-row')].map(row => [row.querySelector('label')?.textContent, row.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')]))
    expect(values.get('Title')?.value).toBe('Reverie')
    expect(values.get('BPM')?.value).toBe('114.26')
    expect(values.get('Uploaded')?.value).toBe('No')
    expect(values.get('Key')?.value).toBe('None')
    expect(values.get('Title')?.readOnly).toBe(true)
    expect(host.querySelector('.tmv-facts')).toBeNull()
    await renderInfo({ track: null, fields: [] })
    expect(host.textContent).toBe('')
  })

  it('edits the saved details in place, with no Edit Details button, and keeps Rekordbox-only tracks read-only', async () => {
    await renderInfo({ details: { draft, onChange } })
    expect([...host.querySelectorAll('button')].some(button => button.textContent === 'Edit Details')).toBe(false)
    const title = host.querySelector<HTMLInputElement>('#tmv-info-title')!
    expect(title.readOnly).toBe(false)
    expect(title.value).toBe('Reverie')
    expect(host.querySelector<HTMLInputElement>('#tmv-info-bpm')?.value).toBe('114.26')
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(title, 'Reverie II')
      title.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(onChange).toHaveBeenCalledWith('title', 'Reverie II')
    // Source, Length, Uploaded and the cue counts are not editable.
    const values = new Map([...host.querySelectorAll('.pmv-info-grid .rv-ctrl-row')].map(row => [row.querySelector('label')?.textContent, row.querySelector<HTMLInputElement>('input')]))
    expect(values.get('Uploaded')?.readOnly).toBe(true)
    await renderInfo()
    expect(host.querySelector('#tmv-info-title')).toBeNull()
  })
})
