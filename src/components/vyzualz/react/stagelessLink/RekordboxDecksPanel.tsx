import { useRekordboxLinkStore, type RekordboxLinkDeck, type RekordboxLinkState } from '../../../../features/stagelessLink/rekordboxLinkStore'
import { Badge } from '../controls/Badge'
import { DrawerNotice } from '../../shared/DrawerNotice'
import { DASH, NO_TIME, clock, signed, level, onOff, linkStatusText } from './linkTelemetryDisplay'
import { LinkTrackVisual } from './LinkTrackVisual'
import { useLinkDeckView } from './useLinkDeckView'
import './rekordboxDecksPanel.css'

const unavailableDeck = (deck: 1 | 2): RekordboxLinkDeck => ({ deck, loaded: false, playing: false, title: '', artist: '', elapsed: null, remaining: null, trackBpm: null, currentBpm: null, key: '', pitchPercent: null, pitchRange: '', beatSync: null })

function DeckColumn({ number, deck }: { number: 1 | 2; deck?: RekordboxLinkDeck }) {
  const shown = deck ?? unavailableDeck(number)
  const view = useLinkDeckView(shown)
  const loaded = shown.loaded
  const artist = loaded ? shown.artist || view.track?.artist || '' : ''
  const fader = shown.mixer?.fader
  return (
    <section className="rb-decks-channel" aria-label={`Deck ${number}`}>
      <header className="rb-decks-line">
        <h3>Deck {number}</h3>
        <span title="Play/pause is inferred from changes in elapsed time.">
          <Badge label={!deck ? 'Unavailable' : !loaded ? 'Empty' : shown.playing ? 'Playing' : 'Paused'} tone={loaded && shown.playing ? '#61d6aa' : '#9ab2bc'} />
        </span>
        <span className="rb-decks-track" title={loaded ? [shown.title, artist].filter(Boolean).join(' · ') : undefined}>
          <strong>{loaded ? shown.title || DASH : deck ? 'No track loaded' : 'Deck data unavailable'}</strong>
          {artist && <span>{artist}</span>}
        </span>
      </header>
      <div className="rb-decks-line rb-decks-readout">
        <b className="rb-decks-time" aria-label="Elapsed">{loaded && shown.elapsed !== null ? clock(shown.elapsed) : NO_TIME}</b>
        <span aria-label="Remaining">{loaded && shown.remaining !== null ? `-${clock(shown.remaining)}` : NO_TIME}</span>
        <span className="rb-decks-barbeat">BAR {view.barBeat?.bar ?? DASH} / BEAT {view.barBeat?.beat ?? DASH}</span>
        <b className="rb-decks-bpm" aria-label="Playing BPM">{loaded && shown.currentBpm !== null ? shown.currentBpm.toFixed(1) : DASH}</b>
      </div>
      <div className="rb-decks-progress" role={view.progress === null ? undefined : 'progressbar'} aria-label={view.progress === null ? undefined : `Deck ${number} track position`} aria-valuemin={view.progress === null ? undefined : 0} aria-valuemax={view.progress === null ? undefined : 100} aria-valuenow={view.progress === null ? undefined : Math.round(view.progress * 100)}>
        {view.progress !== null && <i style={{ width: `${view.progress * 100}%` }} />}
      </div>
      <LinkTrackVisual analysis={view.analysis} positionSec={view.position} message={view.message} />
      <div className="rb-decks-line rb-decks-facts">
        <span>BPM <b>{loaded && shown.trackBpm !== null ? shown.trackBpm.toFixed(1) : DASH}</b></span>
        <span>Key <b>{(loaded && shown.key) || DASH}</b></span>
        <span>Pitch <b>{loaded && shown.pitchPercent !== null ? signed(shown.pitchPercent) : DASH}</b></span>
        <span>{shown.syncMode === 'bpm' ? 'BPM Sync' : 'Beat Sync'} <b>{onOff(shown.beatSync)}</b></span>
        <span>Key Sync <b>{onOff(shown.keySync)}</b></span>
        <span>Cue <b>{onOff(shown.headphoneCue)}</b></span>
      </div>
      <div className="rb-decks-line">
        <span className="rb-decks-fader" title="Channel fader">
          <span className="rb-decks-progress" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, fader ?? 0))}%` }} /></span>
          <b>{level(fader)}</b>
        </span>
        <ul className="rb-decks-cues" aria-label="Hot cues">
          {view.hotCues.map(cue => <li key={cue.slot} data-set={cue.time ? 'true' : undefined}><b>{cue.slot}</b>{cue.time && <span>{cue.time}</span>}</li>)}
        </ul>
      </div>
    </section>
  )
}

function Shared({ label, value }: { label: string; value: string }) {
  return <div className="rb-decks-shared"><dt>{label}</dt><dd>{value}</dd></div>
}

function MasterColumn({ link }: { link: RekordboxLinkState }) {
  const testLogActive = useRekordboxLinkStore(store => store.testLogActive)
  const matches = link.decks.filter(deck => deck.loaded && deck.libraryTrackId).length
  return (
    <section className="rb-decks-channel rb-decks-master" aria-label="Master">
      <span role="status" title={linkStatusText(link)}><Badge label="Rekordbox connected" tone="#61d6aa" /></span>
      <dl aria-label="Shared mixer controls">
        <Shared label="Master volume" value={level(link.master?.volume)} />
        <Shared label="Crossfader" value={level(link.master?.crossfader)} />
        <Shared label="Headphone mix" value={level(link.master?.headphoneMix)} />
        <Shared label="Headphone level" value={level(link.master?.headphoneLevel)} />
      </dl>
      <span className="rb-decks-session">{[link.mode, link.layout].filter(Boolean).join(' · ')}</span>
      <span className="rb-decks-barbeat">Library matches · {matches}</span>
      {testLogActive && <span className="rb-decks-recording">Recording test log</span>}
    </section>
  )
}

/** The React view's condensed copy of the STAGELESS Link window. Read-only: it never starts or stops the reader. */
export function RekordboxDecksPanel() {
  const link = useRekordboxLinkStore(store => store.state)
  const connected = link.status === 'connected'
  return (
    <div className="rb-decks-panel" aria-label="Live Rekordbox decks">
      {!connected ? (
        <>
          <p className="rb-decks-empty" role="status">{linkStatusText(link)}</p>
          <DrawerNotice title="Rekordbox connection" tone={link.status === 'error' || link.status === 'permission-missing' ? 'warning' : 'info'}>
            {linkStatusText(link)}. Deck values will appear when Link receives a supported session.
          </DrawerNotice>
        </>
      ) : !link.layoutSupported ? (
        <>
          <p className="rb-decks-empty" role="status">Unsupported Rekordbox layout</p>
          <DrawerNotice title="Unsupported Rekordbox layout" tone="warning">
            Only 2Deck Horizontal has been tested. Switch to that layout to display deck values here.
          </DrawerNotice>
        </>
      ) : (
        <div className="rb-decks-grid">
          <DeckColumn number={1} deck={link.decks.find(deck => deck.deck === 1)} />
          <MasterColumn link={link} />
          <DeckColumn number={2} deck={link.decks.find(deck => deck.deck === 2)} />
        </div>
      )}
    </div>
  )
}
