import './stagelessLink.css'
import { useRekordboxLinkStore, type RekordboxLinkDeck } from '../../../../features/stagelessLink/rekordboxLinkStore'

/**
 * STAGELESS Link: the mirror of a Rekordbox session. Phase 1 is the layout only. It shows the values the native Swift reader
 * (rbax) was observed to read from Rekordbox 7.2.17 in Performance mode on 2026-12-01, and nothing it could not read:
 *  - read: title, artist, elapsed and remaining time (0.1 s), track BPM, current BPM, key, pitch %, pitch range, Beat Sync;
 *  - inferred: play/pause (time holding still), since the button exposes no state;
 *  - not exposed: master deck, bar counter, phrases (phrases come from the imported Rekordbox library, in a later phase).
 * The values below are SAMPLE data until the reader is connected, and the window says so.
 */

export type LinkDeckState = RekordboxLinkDeck

export const LINK_SAMPLE_DECKS: readonly [LinkDeckState, LinkDeckState] = [
  { deck: 1, loaded: true, playing: true, title: 'Sample Track One', artist: 'Sample Artist', elapsed: 79.2, remaining: 104.1, trackBpm: 91, currentBpm: 95.56, key: '2A', pitchPercent: 5.01, pitchRange: '±10%', beatSync: true },
  { deck: 2, loaded: true, playing: false, title: 'Sample Track Two', artist: 'Sample Artist', elapsed: 54.9, remaining: 187.4, trackBpm: 114.26, currentBpm: 114.26, key: '9A', pitchPercent: 0, pitchRange: '±6%', beatSync: false },
]

const clock = (seconds: number) => {
  const total = Math.max(0, seconds), m = Math.floor(total / 60), s = total - m * 60
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`
}
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}%`

function Metric({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return <div className={`sl-metric${wide ? ' sl-metric--wide' : ''}`}><span className="sl-metric-label">{label}</span><span className="sl-metric-value">{value}</span></div>
}

function Deck({ deck }: { deck: LinkDeckState }) {
  const hasTime = deck.loaded && deck.elapsed !== null && deck.remaining !== null
  const total = hasTime ? deck.elapsed! + deck.remaining! : 0, progress = hasTime && total > 0 ? deck.elapsed! / total : 0
  const state = !deck.loaded ? 'EMPTY' : deck.playing ? 'PLAYING' : 'PAUSED'
  return (
    <section className="sl-deck" aria-label={`Deck ${deck.deck}`} data-state={state.toLowerCase()}>
      <header className="sl-deck-head">
        <h2 className="sl-deck-title">DECK {deck.deck}</h2>
        <span className="sl-pill" data-state={state.toLowerCase()} title="Rekordbox does not expose play state; it is inferred from the time moving.">{state}</span>
      </header>
      <div className="sl-track">
        <span className="sl-track-title">{deck.loaded ? deck.title : 'No track loaded'}</span>
        <span className="sl-track-artist">{deck.loaded ? deck.artist : '—'}</span>
      </div>
      <div className="sl-times" aria-label="Elapsed and remaining">
        <div className="sl-time"><span className="sl-metric-label">ELAPSED</span><span className="sl-time-value">{deck.loaded && deck.elapsed !== null ? clock(deck.elapsed) : '--:--.-'}</span></div>
        <div className="sl-time sl-time--remaining"><span className="sl-metric-label">REMAINING</span><span className="sl-time-value">{deck.loaded && deck.remaining !== null ? `-${clock(deck.remaining)}` : '--:--.-'}</span></div>
      </div>
      <div className="sl-progress" role="progressbar" aria-label={`Deck ${deck.deck} position`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></div>
      <div className="sl-metrics">
        <Metric label="TRACK BPM" value={deck.trackBpm !== null ? deck.trackBpm.toFixed(2) : '—'} />
        <Metric label="CURRENT BPM" value={deck.currentBpm !== null ? deck.currentBpm.toFixed(2) : '—'} />
        <Metric label="KEY" value={deck.key || '—'} />
        <Metric label="PITCH" value={deck.pitchPercent !== null ? signed(deck.pitchPercent) : '—'} />
        <Metric label="PITCH RANGE" value={deck.pitchRange || '—'} />
        <Metric label="BEAT SYNC" value={deck.beatSync === null ? '—' : deck.beatSync ? 'ON' : 'OFF'} />
      </div>
    </section>
  )
}

export function StagelessLinkWindow() {
  const link = useRekordboxLinkStore(store => store.state)
  const testLogActive = useRekordboxLinkStore(store => store.testLogActive)
  const connected = link.status === 'connected' && link.decks.length === 2
  const decks = connected ? (link.decks as unknown as readonly [LinkDeckState, LinkDeckState]) : LINK_SAMPLE_DECKS
  const statusText = connected
    ? `Rekordbox connected${link.mode ? ` · ${link.mode.toLowerCase()} mode` : ''}${link.readMs !== null ? ` · read ${link.readMs} ms` : ''}`
    : `${link.status === 'starting' ? 'Connecting…' : link.message ?? 'Not connected'} · sample values`
  return (
    <div className="sl-root">
      <header className="sl-header">
        <h1 className="sl-title">STAGELESS LINK</h1>
        {testLogActive && <span className="sl-recording" role="status"><i aria-hidden="true" />Recording a test log</span>}
        <span className="sl-status" data-connected={connected ? 'true' : 'false'}>
          <i className="sl-led" aria-hidden="true" />{statusText}
        </span>
      </header>
      {connected && !link.layoutSupported && (
        <p className="sl-warning" role="status">Rekordbox is set to “{link.layout || 'an unknown layout'}”. Only the 2Deck Horizontal layout has been tested, so these values may be wrong.</p>
      )}
      <div className="sl-decks" data-sample={connected ? undefined : 'true'}>{decks.map(deck => <Deck key={deck.deck} deck={deck} />)}</div>
      <footer className="sl-foot">
        Mirrors Rekordbox 7 in Performance mode. Not available from Rekordbox: master deck, bar counter and phrases (phrases come from the imported Rekordbox library).
      </footer>
    </div>
  )
}
