import './stagelessLink.css'
import { useState, type ReactNode } from 'react'
import { useRekordboxLinkStore, type RekordboxLinkDeck, type RekordboxLinkState } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { useLinkDeckView } from './useLinkDeckView'
import { LinkDeckLanes } from './LinkDeckLanes'
import { HOT_FALLBACK } from '../../../../features/trackManager/TrackOverviewWorkstation'
import { DASH, NO_TIME, clock, signed, fixed, level, onOff, linkStatusText } from './linkTelemetryDisplay'

/**
 * STAGELESS Link: a live mirror of a Rekordbox session (Rekordbox 7, Performance mode, 2Deck Horizontal), with each deck's track looked up in
 * the user's imported library. The deck the user is monitoring is focused and takes most of the window; the other stays in a compact state.
 * The user picks the focused deck: Rekordbox does not show which deck is master or on air, so nothing follows it automatically.
 * Live values come from the reader and are updated as it updates; waveform, grid, sections, cues and lyrics come from the library, and the
 * bar counter is worked out from the library's beat grid. Nothing is sampled or filled in: a value that is not known is shown as a dash.
 * Play/pause is inferred from the time moving.
 */

type DeckNumber = 1 | 2
const FOCUSED_DECK_KEY = 'stageless.link.focusedDeck'

function rememberedFocus(): DeckNumber {
  try { return localStorage.getItem(FOCUSED_DECK_KEY) === '2' ? 2 : 1 } catch { return 1 }
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="sl-fact"><dt>{label}</dt><dd>{children}</dd></div>
}

const emptyDeck = (deck: DeckNumber): RekordboxLinkDeck => ({ deck, loaded: false, playing: false, title: '', artist: '', elapsed: null, remaining: null, trackBpm: null, currentBpm: null, key: '', pitchPercent: null, pitchRange: '', beatSync: null })

function Deck({ deck, focused, onFocus }: { deck: RekordboxLinkDeck; focused: boolean; onFocus: () => void }) {
  const { analysis, track, position, barBeat, progress, hotCues, message } = useLinkDeckView(deck)
  const state = !deck.loaded ? 'EMPTY' : deck.playing ? 'PLAYING' : 'PAUSED'
  const mixer = deck.mixer
  const kills = mixer ? ([['HIGH', mixer.killHigh], ['MID', mixer.killMid], ['LOW', mixer.killLow]] as const).filter(([, on]) => on).map(([band]) => band) : []
  const title = deck.loaded ? deck.title : 'No track loaded'
  const artist = deck.loaded ? deck.artist || track?.artist || '' : ''
  const elapsed = deck.loaded && deck.elapsed !== null ? clock(deck.elapsed) : NO_TIME
  const remaining = deck.loaded && deck.remaining !== null ? `-${clock(deck.remaining)}` : NO_TIME
  const bpm = deck.loaded && deck.currentBpm !== null ? deck.currentBpm.toFixed(1) : DASH
  const counter = `BAR ${barBeat?.bar ?? DASH} / BEAT ${barBeat?.beat ?? DASH}`
  const litBeat = barBeat ? (barBeat.beat - 1) % 4 : -1
  const syncLabel = deck.syncMode === 'bpm' ? 'BPM sync' : 'Beat sync'
  const lanes = <LinkDeckLanes analysis={analysis} positionSec={position} progress={progress} message={message} deckNumber={deck.deck} compact={!focused} />
  const playState = <span className="sl-state" title="Rekordbox does not show play state; it is inferred from the time moving.">{state}</span>

  return (
    <section className="sl-deck" aria-label={`Deck ${deck.deck}`} data-state={state.toLowerCase()} data-focused={focused ? 'true' : 'false'}>
      {focused ? (
        <div className="sl-deck-body" key="focused">
          <header className="sl-deck-head">
            <h2 className="sl-deck-chip">DECK {deck.deck}</h2>
            <span className="sl-selected">Selected</span>
            {playState}
            <span className="sl-bpm"><span>BPM</span><b aria-label="Playing BPM">{bpm}</b></span>
          </header>
          <div className="sl-deck-name">
            <span className="sl-track-title" title={deck.loaded ? deck.title : undefined}>{title}</span>
            {artist && <span className="sl-artist">{artist}</span>}
            <span className="sl-track-bpm">Track BPM {fixed(deck.loaded ? deck.trackBpm : null)}</span>
          </div>
          <div className="sl-readout">
            <span className="sl-time-value" aria-label="Elapsed">{elapsed}</span>
            <span className="sl-remaining" aria-label="Remaining">{remaining}</span>
            <span className="sl-barbeat">{counter}</span>
            <span className="sl-beats" aria-hidden="true">{[0, 1, 2, 3].map(beat => <i key={beat} data-on={beat === litBeat || undefined} />)}</span>
          </div>
          {lanes}
          <ul className="sl-cues" aria-label="Hot cues">
            {hotCues.map(cue => {
              // Rekordbox's own colour for the slot, from the imported library.
              const color = analysis?.detail.cues.find(item => item.kind === 'hot_cue' && item.slot === cue.slot)?.color || HOT_FALLBACK
              return (
                <li key={cue.slot} data-set={cue.time ? 'true' : undefined}>
                  <b style={cue.time ? { color } : undefined}>{cue.slot}</b>
                  <span>{cue.time ?? DASH}</span>
                </li>
              )
            })}
          </ul>
          <dl className="sl-facts">
            <Fact label="Key">{(deck.loaded && deck.key) || DASH}</Fact>
            <Fact label="Pitch">{deck.loaded && deck.pitchPercent !== null ? signed(deck.pitchPercent) : DASH}</Fact>
            <Fact label="Pitch range">{deck.pitchRange || DASH}</Fact>
            <Fact label={syncLabel}>{onOff(deck.beatSync)}</Fact>
            <Fact label="Key sync">{onOff(deck.keySync)}</Fact>
            <Fact label="Slip">{onOff(deck.slip)}</Fact>
            <Fact label="Headphone cue">{onOff(deck.headphoneCue)}</Fact>
            <Fact label="Channel fader">{level(mixer?.fader)}<span className="sl-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, mixer?.fader ?? 0))}%` }} /></span></Fact>
            <Fact label="Trim">{level(mixer?.trim)}</Fact>
            <Fact label="EQ high">{level(mixer?.eqHigh)}</Fact>
            <Fact label="EQ mid">{level(mixer?.eqMid)}</Fact>
            <Fact label="EQ low">{level(mixer?.eqLow)}</Fact>
            <Fact label="Kill switches">{mixer ? (kills.length ? kills.join(' · ') : 'NONE') : DASH}</Fact>
          </dl>
          <details className="sl-metadata">
            <summary>TRACK METADATA</summary>
            <dl className="sl-facts">
              <Fact label="Album">{track?.album || DASH}</Fact>
              <Fact label="Genre">{track?.genre || DASH}</Fact>
              <Fact label="Library key">{track?.musicalKey || DASH}</Fact>
              <Fact label="Memory cues">{analysis ? analysis.detail.cues.filter(cue => cue.kind === 'memory_cue').length : DASH}</Fact>
              <Fact label="Loops">{analysis ? analysis.detail.cues.filter(cue => cue.kind === 'loop').length : DASH}</Fact>
              <Fact label="Lyric cues">{analysis ? analysis.lyrics.length : DASH}</Fact>
              <Fact label="USB">{track?.sources.join(', ') || DASH}</Fact>
              <Fact label="File">{track?.fileName || DASH}</Fact>
            </dl>
          </details>
        </div>
      ) : (
        <div className="sl-deck-body" key="compact">
          <header className="sl-deck-head">
            <h2 className="sl-deck-label">DECK {deck.deck}</h2>
            <span className="sl-track-title">{title}</span>
            {artist && <span className="sl-artist">{artist}</span>}
            {playState}
            <span className="sl-time-value" aria-label="Elapsed">{elapsed}</span>
            <b className="sl-bpm-value" aria-label="Playing BPM">{bpm}</b>
          </header>
          {lanes}
          <p className="sl-compact-facts">
            <span aria-label="Remaining">{remaining}</span>
            <span>Key <b>{(deck.loaded && deck.key) || DASH}</b></span>
            <span>Pitch <b>{deck.loaded && deck.pitchPercent !== null ? signed(deck.pitchPercent) : DASH}</b></span>
            <span>{syncLabel} <b>{onOff(deck.beatSync)}</b></span>
            <span>Cue <b>{onOff(deck.headphoneCue)}</b></span>
            <span>Fader <b>{level(mixer?.fader)}</b></span>
            <span className="sl-barbeat">{counter}</span>
          </p>
        </div>
      )}
      {!focused && <button type="button" className="sl-focus-target" aria-label={`Focus Deck ${deck.deck}`} title={`Focus Deck ${deck.deck}`} onClick={onFocus} />}
    </section>
  )
}

function Master({ link }: { link: RekordboxLinkState }) {
  const master = link.master
  const matches = link.status === 'connected' ? link.decks.filter(deck => deck.loaded && deck.libraryTrackId).length : 0
  return (
    <section className="sl-master" aria-label="Master">
      <span>MASTER <b>{level(master?.volume)}</b></span>
      <span>CROSSFADER <b>{level(master?.crossfader)}</b></span>
      <span>HEADPHONE MIX <b>{level(master?.headphoneMix)}</b></span>
      <span>HP LEVEL <b>{level(master?.headphoneLevel)}</b></span>
      <span className="sl-session">{[link.layout || DASH, link.mode || DASH].join(' · ')}</span>
      <span className="sl-matches">LIBRARY MATCHES · {matches}</span>
    </section>
  )
}

export function StagelessLinkWindow() {
  const link = useRekordboxLinkStore(store => store.state)
  const testLogActive = useRekordboxLinkStore(store => store.testLogActive)
  const [focused, setFocused] = useState<DeckNumber>(rememberedFocus)
  const focus = (deck: DeckNumber) => {
    setFocused(deck)
    try { localStorage.setItem(FOCUSED_DECK_KEY, String(deck)) } catch { /* The choice then lasts only while the window is open. */ }
  }
  const connected = link.status === 'connected'
  const [one, two] = connected && link.decks.length === 2 ? link.decks : [emptyDeck(1), emptyDeck(2)]
  const statusText = connected ? 'Connected' : linkStatusText(link)
  return (
    <div className="sl-root">
      <header className="sl-header">
        <h1 className="sl-title">STAGELESS LINK</h1>
        {testLogActive && <span className="sl-recording" role="status"><i aria-hidden="true" />Recording a test log</span>}
        <span className="sl-status" data-connected={connected ? 'true' : 'false'} title={connected ? linkStatusText(link) : undefined}>
          <i className="sl-led" aria-hidden="true" />{statusText}
        </span>
      </header>
      {connected && !link.layoutSupported && (
        <p className="sl-warning" role="status">Rekordbox is set to “{link.layout || 'an unknown layout'}”. Only the 2Deck Horizontal layout has been tested, so these values may be wrong.</p>
      )}
      <div className="sl-decks">
        <Deck deck={one!} focused={focused === 1} onFocus={() => focus(1)} />
        <Deck deck={two!} focused={focused === 2} onFocus={() => focus(2)} />
      </div>
      <Master link={connected ? link : { ...link, master: null, layout: '', mode: '' }} />
    </div>
  )
}
