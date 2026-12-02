import './stagelessLink.css'
import { useRekordboxLinkStore, type RekordboxLinkDeck, type RekordboxLinkState } from '../../../../features/stagelessLink/rekordboxLinkStore'

/**
 * STAGELESS Link: a live mirror of a Rekordbox session. It shows only what the reader reads from Rekordbox's own window (Rekordbox 7,
 * Performance mode, 2Deck Horizontal), updated as the reader updates. Nothing is sampled or filled in: a value that has not been read is
 * shown as a dash. Play/pause is inferred from the time moving. Which deck is master, bar counter and phrases are not shown by Rekordbox.
 */

const DASH = '—'
const NO_TIME = '--:--.-'
const clock = (seconds: number) => {
  const total = Math.max(0, seconds), m = Math.floor(total / 60), s = total - m * 60
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`
}
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}%`
const fixed = (value: number | null | undefined) => (value === null || value === undefined ? DASH : value.toFixed(2))
const level = (value: number | null | undefined) => (value === null || value === undefined ? DASH : String(Math.round(value * 10) / 10))
const onOff = (value: boolean | null | undefined) => (value === null || value === undefined ? DASH : value ? 'ON' : 'OFF')

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="sl-metric"><span className="sl-metric-label">{label}</span><span className="sl-metric-value">{value}</span></div>
}

/** One mixer control: its number, and a bar when the control's range is known (faders and volumes read 0 to 100). */
function Control({ label, value, percent }: { label: string; value: number | null | undefined; percent?: boolean }) {
  return (
    <div className="sl-control">
      <span className="sl-metric-label">{label}</span>
      {percent && <span className="sl-control-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} /></span>}
      <span className="sl-metric-value">{level(value)}</span>
    </div>
  )
}

const emptyDeck = (deck: 1 | 2): RekordboxLinkDeck => ({ deck, loaded: false, playing: false, title: '', artist: '', elapsed: null, remaining: null, trackBpm: null, currentBpm: null, key: '', pitchPercent: null, pitchRange: '', beatSync: null })

function Deck({ deck }: { deck: RekordboxLinkDeck }) {
  const hasTime = deck.loaded && deck.elapsed !== null && deck.remaining !== null
  const total = hasTime ? deck.elapsed! + deck.remaining! : 0, progress = hasTime && total > 0 ? deck.elapsed! / total : 0
  const state = !deck.loaded ? 'EMPTY' : deck.playing ? 'PLAYING' : 'PAUSED'
  const mixer = deck.mixer
  const kills = mixer ? ([['HIGH', mixer.killHigh], ['MID', mixer.killMid], ['LOW', mixer.killLow]] as const).filter(([, on]) => on).map(([band]) => band) : []
  return (
    <section className="sl-deck" aria-label={`Deck ${deck.deck}`} data-state={state.toLowerCase()}>
      <header className="sl-deck-head">
        <h2 className="sl-deck-title">DECK {deck.deck}</h2>
        <span className="sl-pill" data-state={state.toLowerCase()} title="Rekordbox does not show play state; it is inferred from the time moving.">{state}</span>
      </header>
      <div className="sl-track">
        <span className="sl-track-title">{deck.loaded ? deck.title : 'No track loaded'}</span>
        <span className="sl-track-artist">{deck.artist || DASH}</span>
      </div>
      <div className="sl-times" aria-label="Elapsed and remaining">
        <div className="sl-time"><span className="sl-metric-label">ELAPSED</span><span className="sl-time-value">{deck.loaded && deck.elapsed !== null ? clock(deck.elapsed) : NO_TIME}</span></div>
        <div className="sl-time sl-time--remaining"><span className="sl-metric-label">REMAINING</span><span className="sl-time-value">{deck.loaded && deck.remaining !== null ? `-${clock(deck.remaining)}` : NO_TIME}</span></div>
      </div>
      <div className="sl-progress" role="progressbar" aria-label={`Deck ${deck.deck} position`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></div>
      <div className="sl-metrics">
        <Metric label="BPM" value={fixed(deck.currentBpm)} />
        <Metric label="TRACK BPM" value={fixed(deck.trackBpm)} />
        <Metric label="KEY" value={deck.key || DASH} />
        <Metric label="PITCH" value={deck.pitchPercent !== null ? signed(deck.pitchPercent) : DASH} />
        <Metric label="PITCH RANGE" value={deck.pitchRange || DASH} />
        <Metric label={deck.syncMode === 'bpm' ? 'BPM SYNC' : 'BEAT SYNC'} value={onOff(deck.beatSync)} />
        <Metric label="KEY SYNC" value={onOff(deck.keySync)} />
        <Metric label="SLIP" value={onOff(deck.slip)} />
        <Metric label="HEADPHONE CUE" value={onOff(deck.headphoneCue)} />
      </div>
      <h3 className="sl-subhead">MIXER CHANNEL</h3>
      <div className="sl-controls">
        <Control label="CHANNEL FADER" value={mixer?.fader} percent />
        <Control label="TRIM" value={mixer?.trim} />
        <Control label="EQ HIGH" value={mixer?.eqHigh} />
        <Control label="EQ MID" value={mixer?.eqMid} />
        <Control label="EQ LOW" value={mixer?.eqLow} />
        <div className="sl-control"><span className="sl-metric-label">KILL SWITCHES</span><span className="sl-metric-value">{mixer ? (kills.length ? kills.join(' · ') : 'NONE') : DASH}</span></div>
      </div>
      <h3 className="sl-subhead">HOT CUES</h3>
      {deck.hotCues?.length
        ? <ul className="sl-cues">{deck.hotCues.map(cue => <li key={cue.slot}><b>{cue.slot}</b><span>{cue.time}</span></li>)}</ul>
        : <p className="sl-none">None shown</p>}
    </section>
  )
}

function Master({ link }: { link: RekordboxLinkState }) {
  const master = link.master
  return (
    <section className="sl-master" aria-label="Master">
      <header className="sl-deck-head"><h2 className="sl-deck-title">MASTER</h2></header>
      <div className="sl-controls sl-controls--stacked">
        <Control label="MASTER VOLUME" value={master?.volume} percent />
        <Control label="CROSSFADER" value={master?.crossfader} />
        <Control label="HEADPHONE MIX" value={master?.headphoneMix} />
        <Control label="HEADPHONE LEVEL" value={master?.headphoneLevel} percent />
      </div>
      <h3 className="sl-subhead">SESSION</h3>
      <div className="sl-controls sl-controls--stacked">
        <div className="sl-control"><span className="sl-metric-label">LAYOUT</span><span className="sl-metric-value">{link.layout || DASH}</span></div>
        <div className="sl-control"><span className="sl-metric-label">MODE</span><span className="sl-metric-value">{link.mode || DASH}</span></div>
      </div>
      <p className="sl-none">Rekordbox does not show which deck is master.</p>
    </section>
  )
}

export function StagelessLinkWindow() {
  const link = useRekordboxLinkStore(store => store.state)
  const testLogActive = useRekordboxLinkStore(store => store.testLogActive)
  const connected = link.status === 'connected'
  const [one, two] = connected && link.decks.length === 2 ? link.decks : [emptyDeck(1), emptyDeck(2)]
  const statusText = connected
    ? `Rekordbox connected${link.readMs !== null ? ` · read ${link.readMs} ms` : ''}`
    : link.status === 'starting' ? 'Connecting…' : link.message ?? 'Not connected'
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
      <div className="sl-decks">
        <Deck deck={one!} />
        <Master link={connected ? link : { ...link, master: null, layout: '', mode: '' }} />
        <Deck deck={two!} />
      </div>
    </div>
  )
}
