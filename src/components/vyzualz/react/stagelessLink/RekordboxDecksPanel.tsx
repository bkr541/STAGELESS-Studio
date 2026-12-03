import type { ReactNode } from 'react'
import { useRekordboxLinkStore, type RekordboxLinkDeck } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { Badge } from '../controls/Badge'
import { NoticeCard } from '../controls/NoticeCard'
import { DASH, NO_TIME, clock, signed, fixed, level, onOff, linkStatusText } from './linkTelemetryDisplay'
import './rekordboxDecksPanel.css'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="rb-decks-fact"><dt>{label}</dt><dd>{children}</dd></div>
}

function DeckSummary({ number, deck }: { number: 1 | 2; deck?: RekordboxLinkDeck }) {
  const loaded = deck?.loaded === true
  const elapsed = loaded ? deck.elapsed : null
  const remaining = loaded ? deck.remaining : null
  const total = elapsed !== null && remaining !== null ? elapsed + remaining : 0
  const progress = elapsed !== null && total > 0 ? Math.max(0, Math.min(100, elapsed / total * 100)) : null
  const mixer = deck?.mixer
  return (
    <section className="rb-decks-channel" aria-label={`Deck ${number}`}>
      <header className="rb-decks-channel-heading">
        <h3>Deck {number}</h3>
        <span title="Play/pause is inferred from changes in elapsed time.">
          <Badge label={!deck ? 'Unavailable' : !loaded ? 'Empty' : deck.playing ? 'Playing' : 'Paused'} tone={loaded && deck?.playing ? '#61d6aa' : '#9ab2bc'} />
        </span>
      </header>
      <div className="rb-decks-track-row">
        <div className="rb-decks-track">
          <strong title={loaded ? deck.title : undefined}>{loaded ? deck.title || DASH : deck ? 'No track loaded' : 'Deck data unavailable'}</strong>
          <span title={loaded ? deck.artist : undefined}>{loaded ? deck.artist || DASH : DASH}</span>
        </div>
        <div className="rb-decks-tempo"><strong>{fixed(loaded ? deck.currentBpm : null)}</strong><span>Playing BPM</span></div>
      </div>
      <div className="rb-decks-transport">
        <span>Elapsed <b>{elapsed !== null ? clock(elapsed) : NO_TIME}</b></span>
        <span>Remaining <b>{remaining !== null ? `-${clock(remaining)}` : NO_TIME}</b></span>
      </div>
      <div className="rb-decks-progress" role={progress === null ? undefined : 'progressbar'} aria-label={progress === null ? undefined : `Deck ${number} track position`} aria-valuemin={progress === null ? undefined : 0} aria-valuemax={progress === null ? undefined : 100} aria-valuenow={progress === null ? undefined : Math.round(progress)}>
        {progress !== null && <i style={{ width: `${progress}%` }} />}
      </div>
      <dl className="rb-decks-facts">
        <Fact label="Track BPM">{fixed(loaded ? deck.trackBpm : null)}</Fact>
        <Fact label="Original key">{loaded ? deck.key || DASH : DASH}</Fact>
        <Fact label="Pitch">{loaded && deck.pitchPercent !== null ? signed(deck.pitchPercent) : DASH}</Fact>
        <Fact label={deck?.syncMode === 'bpm' ? 'BPM Sync' : 'Beat Sync'}>{onOff(deck?.beatSync)}</Fact>
        <Fact label="Key Sync">{onOff(deck?.keySync)}</Fact>
        <Fact label="Channel fader">{level(mixer?.fader)}</Fact>
        <Fact label="Headphone cue">{onOff(deck?.headphoneCue)}</Fact>
        <Fact label="Library match">{loaded ? deck.libraryTrackId ? 'Matched' : 'Unresolved' : DASH}</Fact>
      </dl>
    </section>
  )
}

/** Read-only view of the app-root Link runtime. Never starts or stops the reader. */
export function RekordboxDecksPanel() {
  const link = useRekordboxLinkStore(store => store.state)
  const testLogActive = useRekordboxLinkStore(store => store.testLogActive)
  const connected = link.status === 'connected'
  const supported = connected && link.layoutSupported
  return (
    <div className="rb-decks-panel" aria-label="Live Rekordbox decks">
      <div className="rb-decks-session">
        <span role="status"><Badge label={connected ? 'Rekordbox connected' : linkStatusText(link)} tone={connected ? '#61d6aa' : '#9ab2bc'} /></span>
        {connected && link.readMs !== null && <span>Read {link.readMs} ms</span>}
        {connected && <span>{[link.mode, link.layout].filter(Boolean).join(' · ')}</span>}
        {testLogActive && <span className="rb-decks-recording">Recording test log</span>}
      </div>
      {!connected ? (
        <NoticeCard title="Rekordbox connection" tone={link.status === 'error' || link.status === 'permission-missing' ? 'warning' : 'info'}>
          {linkStatusText(link)}. Deck values will appear when Link receives a supported session.
        </NoticeCard>
      ) : !supported ? (
        <NoticeCard title="Unsupported Rekordbox layout" tone="warning">
          Only 2Deck Horizontal has been tested. Switch to that layout to display deck values here.
        </NoticeCard>
      ) : (
        <>
          <div className="rb-decks-grid">
            <DeckSummary number={1} deck={link.decks.find(deck => deck.deck === 1)} />
            <DeckSummary number={2} deck={link.decks.find(deck => deck.deck === 2)} />
          </div>
          <dl className="rb-decks-master" aria-label="Shared mixer controls">
            <Fact label="Master volume">{level(link.master?.volume)}</Fact>
            <Fact label="Crossfader">{level(link.master?.crossfader)}</Fact>
            <Fact label="Headphone mix">{level(link.master?.headphoneMix)}</Fact>
            <Fact label="Headphone level">{level(link.master?.headphoneLevel)}</Fact>
          </dl>
        </>
      )}
    </div>
  )
}
