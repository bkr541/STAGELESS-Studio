import './stagelessLink.css'
import type { ReactNode } from 'react'
import { useRekordboxLinkStore, type RekordboxLinkDeck, type RekordboxLinkState } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { useLinkDeckView } from './useLinkDeckView'
import { LinkTrackTimeline } from './LinkTrackTimeline'
import { HOT_FALLBACK } from '../../../../features/trackManager/TrackOverviewWorkstation'

/**
 * STAGELESS Link: a live mirror of a Rekordbox session (Rekordbox 7, Performance mode, 2Deck Horizontal), with each deck's track looked up in
 * the user's imported library. Live values come from the reader and are updated as it updates; waveform, grid, phrases, cues and lyrics come
 * from the library, and the bar counter is worked out from the library's beat grid. Nothing is sampled or filled in: a value that is not known
 * is shown as a dash. Play/pause is inferred from the time moving. Rekordbox does not show which deck is master.
 */

import { DASH, NO_TIME, clock, signed, fixed, level, onOff, linkStatusText } from './linkTelemetryDisplay'

function Bar({ value }: { value: number | null | undefined }) {
  return <span className="sl-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} /></span>
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="sl-fact"><dt>{label}</dt><dd>{children}</dd></div>
}

const emptyDeck = (deck: 1 | 2): RekordboxLinkDeck => ({ deck, loaded: false, playing: false, title: '', artist: '', elapsed: null, remaining: null, trackBpm: null, currentBpm: null, key: '', pitchPercent: null, pitchRange: '', beatSync: null })

function Deck({ deck }: { deck: RekordboxLinkDeck }) {
  const { analysis, track, position, barBeat, progress: liveProgress, hotCues, message } = useLinkDeckView(deck)
  const progress = liveProgress ?? 0
  const state = !deck.loaded ? 'EMPTY' : deck.playing ? 'PLAYING' : 'PAUSED'
  const mixer = deck.mixer
  const kills = mixer ? ([['HIGH', mixer.killHigh], ['MID', mixer.killMid], ['LOW', mixer.killLow]] as const).filter(([, on]) => on).map(([band]) => band) : []
  return (
    <section className="sl-panel sl-deck" aria-label={`Deck ${deck.deck}`} data-state={state.toLowerCase()}>
      <header className="sl-panel-head"><h2 className="sl-panel-title">DECK {deck.deck}</h2></header>
      <div className="sl-panel-body">
        <span className="sl-track-title" title={deck.loaded ? deck.title : undefined}>{deck.loaded ? deck.title : 'No track loaded'}</span>
        <div className="sl-readout">
          <span className="sl-time-value" aria-label="Elapsed">{deck.loaded && deck.elapsed !== null ? clock(deck.elapsed) : NO_TIME}</span>
          <span className="sl-bpm-value" aria-label="Playing BPM">{deck.loaded && deck.currentBpm !== null ? deck.currentBpm.toFixed(1) : DASH}</span>
        </div>
        <div className="sl-progress" role="progressbar" aria-label={`Deck ${deck.deck} position`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></div>
        <LinkTrackTimeline analysis={analysis} positionSec={position} message={message} />
        <span className="sl-barbeat">BAR {barBeat?.bar ?? DASH} / BEAT {barBeat?.beat ?? DASH}</span>
        <span className="sl-metric-label">MIXER CHANNEL</span>
        <Bar value={mixer?.fader} />
        <ul className="sl-cues" aria-label="Hot cues">
          {hotCues.map(cue => {
            // Rekordbox's own colour for the slot, from the imported library; an empty slot has an outlined swatch.
            const color = analysis?.detail.cues.find(item => item.kind === 'hot_cue' && item.slot === cue.slot)?.color || HOT_FALLBACK
            return (
              <li key={cue.slot} className="tmv-cue-chip" data-set={cue.time ? 'true' : undefined}>
                <span className="tmv-swatch" style={cue.time ? { background: color } : undefined} aria-hidden="true" />
                <span className="tmv-cue-chip-slot">{cue.slot}</span>
                {cue.time && <span className="tmv-cue-chip-time">{cue.time}</span>}
              </li>
            )
          })}
        </ul>
        <details className="sl-metadata">
          <summary>TRACK METADATA</summary>
          <dl>
            <Fact label="State"><span title="Rekordbox does not show play state; it is inferred from the time moving.">{state}</span></Fact>
            <Fact label="Artist">{(deck.loaded && (deck.artist || track?.artist)) || DASH}</Fact>
            <Fact label="Remaining">{deck.loaded && deck.remaining !== null ? `-${clock(deck.remaining)}` : NO_TIME}</Fact>
            <Fact label="Track BPM">{fixed(deck.loaded ? deck.trackBpm : null)}</Fact>
            <Fact label="Key">{(deck.loaded && deck.key) || DASH}</Fact>
            <Fact label="Pitch">{deck.loaded && deck.pitchPercent !== null ? signed(deck.pitchPercent) : DASH}</Fact>
            <Fact label="Pitch range">{deck.pitchRange || DASH}</Fact>
            <Fact label={deck.syncMode === 'bpm' ? 'BPM sync' : 'Beat sync'}>{onOff(deck.beatSync)}</Fact>
            <Fact label="Key sync">{onOff(deck.keySync)}</Fact>
            <Fact label="Slip">{onOff(deck.slip)}</Fact>
            <Fact label="Headphone cue">{onOff(deck.headphoneCue)}</Fact>
            <Fact label="Channel fader">{level(mixer?.fader)}</Fact>
            <Fact label="Trim">{level(mixer?.trim)}</Fact>
            <Fact label="EQ high">{level(mixer?.eqHigh)}</Fact>
            <Fact label="EQ mid">{level(mixer?.eqMid)}</Fact>
            <Fact label="EQ low">{level(mixer?.eqLow)}</Fact>
            <Fact label="Kill switches">{mixer ? (kills.length ? kills.join(' · ') : 'NONE') : DASH}</Fact>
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
    </section>
  )
}

/** One shared mixer control: its number, and a bar for the volumes (which read 0 to 100). */
function Control({ label, value, bar }: { label: string; value: number | null | undefined; bar?: boolean }) {
  return (
    <div className="sl-control">
      <div className="sl-control-row"><span className="sl-metric-label">{label}</span><span className="sl-metric-value">{level(value)}</span></div>
      {bar && <Bar value={value} />}
    </div>
  )
}

function Master({ link }: { link: RekordboxLinkState }) {
  const master = link.master
  const matches = link.status === 'connected' ? link.decks.filter(deck => deck.loaded && deck.libraryTrackId).length : 0
  return (
    <section className="sl-panel sl-master" aria-label="Master">
      <header className="sl-panel-head"><h2 className="sl-panel-title">MASTER</h2></header>
      <div className="sl-panel-body">
        <Control label="MASTER VOLUME" value={master?.volume} bar />
        <Control label="CROSSFADER" value={master?.crossfader} />
        <Control label="HEADPHONE MIX" value={master?.headphoneMix} />
        <Control label="HEADPHONE LEVEL" value={master?.headphoneLevel} bar />
        <h3 className="sl-subhead">SESSION</h3>
        <span className="sl-session">{link.layout || DASH}</span>
        <span className="sl-session">{link.mode || DASH}</span>
        <span className="sl-matches">LIBRARY MATCHES · {matches}</span>
      </div>
    </section>
  )
}

export function StagelessLinkWindow() {
  const link = useRekordboxLinkStore(store => store.state)
  const testLogActive = useRekordboxLinkStore(store => store.testLogActive)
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
        <Deck deck={one!} />
        <Deck deck={two!} />
        <Master link={connected ? link : { ...link, master: null, layout: '', mode: '' }} />
      </div>
    </div>
  )
}
