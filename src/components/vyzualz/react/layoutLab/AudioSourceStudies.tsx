import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AppIcon, type AppIconKind } from '../../../shared/icons/AppIcon'
import styles from './audioSourceStudies.css?inline'

/**
 * Layout Lab: eight inline replacements for the bottom audio dock's Audio Source popover. Each mockup is the dock's left card as it is
 * today, beside the redesigned source control and a slim centre display, so the whole dock reads as it would in use. Everything here
 * is simulated: nothing reads audio, devices, files or DJ software. STAGELESS Link is a preview of the planned connection to
 * Rekordbox (and later other DJ software).
 */

type Source = 'track' | 'live' | 'link'
type LinkState = 'idle' | 'searching' | 'connected'
type Deck = 'master' | 1 | 2

const SOURCES: readonly { id: Source; name: string; short: string; blurb: string }[] = [
  { id: 'track', name: 'Track Input', short: 'Track', blurb: 'Play a file in STAGELESS' },
  { id: 'live', name: 'Live Input', short: 'Live', blurb: 'Microphone, line in or interface' },
  { id: 'link', name: 'STAGELESS Link', short: 'Link', blurb: 'Follow your DJ software' },
]
const DEVICES = ['MacBook Pro Microphone', 'USB Audio Interface', 'DJ Mixer (USB)']
const SOFTWARE: readonly { id: string; name: string; available: boolean }[] = [
  { id: 'rekordbox', name: 'Rekordbox', available: true },
  { id: 'serato', name: 'Serato DJ', available: false },
  { id: 'traktor', name: 'Traktor Pro', available: false },
  { id: 'engine', name: 'Engine DJ', available: false },
]
const TRACKS = [
  { title: 'Desire (PAPAJAY REMIX)', artist: 'Ian Asher' },
  { title: 'Demo Track 02', artist: 'STAGELESS' },
  { title: 'Demo Track 03', artist: 'STAGELESS' },
]
const DECK_TRACKS = { 1: TRACKS[0]!, 2: TRACKS[1]! }
const WAVE = Array.from({ length: 140 }, (_, i) => (i < 4 ? .2 : .35 + .6 * Math.abs(Math.sin(i * .21) * Math.cos(i * .07 + 1)) ) * (.9 + .1 * Math.cos(i * 2.3) ** 2))
const BANDS = [[.5, .8, .7, .55, .75, .6], [.4, .55, .45, .6, .5, .35], [.25, .35, .3, .2, .3, .22]]

function LinkGlyph({ size = 16 }: { size?: number }) {
  return <svg className="ll-as-linkglyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
}
function SourceIcon({ id, size = 16 }: { id: Source; size?: number }) {
  const kind: AppIconKind = id === 'track' ? 'audioTrack' : 'mic'
  return id === 'link' ? <LinkGlyph size={size} /> : <AppIcon kind={kind} size={size} />
}
function Led({ state }: { state: LinkState }) { return <i className="ll-as-led" data-state={state} aria-hidden="true" /> }

/** One shared, simulated dock state per mockup. */
function useDock() {
  const [source, setSource] = useState<Source>('track')
  const [device, setDevice] = useState(DEVICES[1]!)
  const [linkState, setLinkState] = useState<LinkState>('idle')
  const [software, setSoftware] = useState('rekordbox')
  const [deck, setDeck] = useState<Deck>('master')
  const [playing, setPlaying] = useState(true)
  const [volume, setVolume] = useState(80)
  const [trackIndex, setTrackIndex] = useState(0)
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current) }, [])
  const connect = () => {
    setLinkState('searching')
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { setLinkState('connected'); timer.current = null }, 1100)
  }
  const disconnect = () => { if (timer.current !== null) window.clearTimeout(timer.current); timer.current = null; setLinkState('idle') }
  const linked = source === 'link' && linkState === 'connected'
  const deckNow: 1 | 2 = deck === 2 ? 2 : 1
  const now = source === 'track' ? TRACKS[trackIndex]! : source === 'live' ? { title: 'Live Input', artist: device } : linked ? DECK_TRACKS[deckNow] : { title: 'STAGELESS Link', artist: linkState === 'searching' ? 'Looking for DJ software…' : 'Not connected' }
  const softwareName = SOFTWARE.find(s => s.id === software)?.name ?? 'Rekordbox'
  const linkText = linkState === 'connected' ? `${softwareName} connected` : linkState === 'searching' ? 'Looking for DJ software…' : 'Not connected'
  const active = source === 'track' ? playing : source === 'live' ? true : linked
  return { source, setSource, device, setDevice, linkState, connect, disconnect, software, setSoftware, deck, setDeck, playing, setPlaying, volume, setVolume, trackIndex, setTrackIndex, now, linkText, softwareName, linked, active }
}
type Dock = ReturnType<typeof useDock>

function Key({ icon, label, active, disabled, onClick }: { icon: AppIconKind; label: string; active?: boolean; disabled?: boolean; onClick?: () => void }) {
  return <button type="button" className="ll-as-key" aria-label={label} title={label} data-active={active || undefined} disabled={disabled} onClick={onClick}><AppIcon kind={icon} size={16} /></button>
}

/** The dock's left card as it is today: title and artist over one strip of load keys, prev / play / next, and the volume slider. */
function LeftCard({ d }: { d: Dock }) {
  const track = d.source === 'track', live = d.source === 'live'
  return <div className="ll-as-card ll-as-left" data-dock-left-card>
    <div className="ll-as-trackrow"><span className="ll-as-title" title={d.now.title}>{d.now.title}</span><span className="ll-as-artist" title={d.now.artist}>{d.now.artist}</span></div>
    <div className="ll-as-load">
      <button type="button" className="ll-as-k ll-as-k--add" aria-label="Add track" disabled={!track}><AppIcon kind="plus" size={18} /></button>
      <button type="button" className="ll-as-k" aria-label="Playlist" disabled={!track}><AppIcon kind="playlist" size={16} /></button>
    </div>
    <div className="ll-as-play">
      <button type="button" className="ll-as-k" aria-label="Previous track" disabled={!track || d.trackIndex === 0} onClick={() => d.setTrackIndex(d.trackIndex - 1)}><AppIcon kind="previous" size={16} /></button>
      <button type="button" className="ll-as-k ll-as-k--play" aria-label={d.playing && (track || live) ? 'Pause' : 'Play'} disabled={!track && !live} onClick={() => d.setPlaying(!d.playing)}><AppIcon kind={d.playing && (track || live) ? 'pause' : 'play'} size={18} /></button>
      <button type="button" className="ll-as-k" aria-label="Next track" disabled={!track || d.trackIndex >= TRACKS.length - 1} onClick={() => d.setTrackIndex(d.trackIndex + 1)}><AppIcon kind="next" size={16} /></button>
    </div>
    <div className="ll-as-volrow"><AppIcon kind="volume" size={14} />
      <input type="range" className="ll-as-range" aria-label="Volume" title={`Volume ${d.volume}%`} min={0} max={100} value={d.volume} disabled={!track} onChange={e => d.setVolume(Number(e.target.value))} style={{ '--pct': `${d.volume}%` } as CSSProperties} /></div>
  </div>
}

/** A slim centre display so each mockup shows what the chosen source does to the dock. */
function Center({ d }: { d: Dock }) {
  if (d.source === 'live') return <div className="ll-as-card ll-as-center" data-dock-center="live">
    <div className="ll-as-spectrum" role="img" aria-label="Simulated live spectrum">{BANDS.map((band, n) => <div key={n} className="ll-as-band">{band.map((v, i) => <i key={i} style={{ '--lv': v } as CSSProperties} />)}<span>{['Low', 'Mid', 'High'][n]}</span></div>)}</div></div>
  if (d.source === 'link' && !d.linked) return <div className="ll-as-card ll-as-center ll-as-waiting" data-dock-center="waiting"><LinkGlyph size={18} /><span>{d.linkState === 'searching' ? 'Looking for DJ software…' : 'Connect STAGELESS Link to follow your DJ software'}</span></div>
  return <div className="ll-as-card ll-as-center" data-dock-center={d.source}>
    <svg className="ll-as-wave" viewBox="0 0 1000 60" preserveAspectRatio="none" role="img" aria-label="Example waveform">{WAVE.map((a, i) => <line key={i} x1={i * 7.2} x2={i * 7.2} y1={30 - 24 * a} y2={30 + 24 * a} stroke={i < 44 ? '#67f7ff' : '#249eb6'} strokeWidth="3.4" />)}<line x1="316" x2="316" y1="2" y2="58" stroke="#e6eef1" strokeWidth="1.4" /></svg>
    {d.source === 'link' && <span className="ll-as-center-tag"><LinkGlyph size={11} />{d.softwareName} · Deck {d.deck === 'master' ? '1 (master)' : d.deck}</span>}
  </div>
}

// ── Shared controls ──────────────────────────────────────────────────────────────────────────────────────────────────────
function DeviceSelect({ d, id }: { d: Dock; id: string }) {
  return <select id={id} className="ll-as-select" aria-label="Live input device" value={d.device} onChange={e => d.setDevice(e.target.value)}>{DEVICES.map(x => <option key={x}>{x}</option>)}</select>
}
function LevelBar({ on }: { on: boolean }) { return <span className="ll-as-level" role="meter" aria-label="Simulated input level" aria-valuemin={-48} aria-valuemax={0} aria-valuenow={on ? -18 : -48}><i style={{ width: on ? '62%' : '0%' }} /></span> }
function LinkButton({ d }: { d: Dock }) {
  return d.linkState === 'connected'
    ? <button type="button" className="ll-as-btn" onClick={d.disconnect}>Disconnect</button>
    : <button type="button" className="ll-as-btn ll-as-btn--primary" disabled={d.linkState === 'searching'} onClick={d.connect}>{d.linkState === 'searching' ? 'Searching…' : 'Connect'}</button>
}
function DeckChoice({ d }: { d: Dock }) {
  return <div className="ll-as-seg ll-as-seg--sm" role="group" aria-label="Deck to follow">{(['master', 1, 2] as const).map(v => <button key={v} type="button" aria-pressed={d.deck === v} disabled={d.linkState !== 'connected'} onClick={() => d.setDeck(v)}>{v === 'master' ? 'Master' : `Deck ${v}`}</button>)}</div>
}
function SoftwareChips({ d }: { d: Dock }) {
  return <div className="ll-as-chips" role="group" aria-label="DJ software">{SOFTWARE.map(s => <button key={s.id} type="button" className="ll-as-chip" aria-pressed={d.software === s.id} disabled={!s.available} title={s.available ? s.name : `${s.name} — planned`} onClick={() => d.setSoftware(s.id)}>{s.id === 'rekordbox' && <AppIcon kind="rekordbox" size={12} />}{s.name}{!s.available && <small>Soon</small>}</button>)}</div>
}
function Segmented({ d, labels = 'name' }: { d: Dock; labels?: 'name' | 'short' }) {
  return <div className="ll-as-seg" role="radiogroup" aria-label="Audio source">{SOURCES.map(s => <button key={s.id} type="button" role="radio" aria-label={s.name} title={s.name} aria-checked={d.source === s.id} aria-pressed={d.source === s.id} onClick={() => d.setSource(s.id)}><SourceIcon id={s.id} size={14} />{labels === 'name' ? s.name : s.short}{s.id === 'link' && <Led state={d.linkState} />}</button>)}</div>
}
/** What belongs to the chosen source: file, device and level, or the DJ software connection. */
function Detail({ d }: { d: Dock }) {
  const id = useId()
  if (d.source === 'track') return <div className="ll-as-detail"><span className="ll-as-cap">Track input</span><strong className="ll-as-line" title={d.now.title}>{d.now.title}</strong><span className="ll-as-sub">File · plays inside STAGELESS</span></div>
  if (d.source === 'live') return <div className="ll-as-detail"><label className="ll-as-cap" htmlFor={id}>Input device</label><DeviceSelect d={d} id={id} /><LevelBar on /></div>
  return <div className="ll-as-detail"><span className="ll-as-cap">STAGELESS Link <em>Preview</em></span>
    <div className="ll-as-linkrow"><Led state={d.linkState} /><strong className="ll-as-line">{d.linkText}</strong><LinkButton d={d} /></div>
    <div className="ll-as-linkrow"><DeckChoice d={d} /></div></div>
}

// ── The eight designs ────────────────────────────────────────────────────────────────────────────────────────────────────
function Rail({ d }: { d: Dock }) {
  return <div className="ll-as-card ll-as-region ll-as-rail-wrap">
    <div className="ll-as-rail" role="radiogroup" aria-label="Audio source">{SOURCES.map(s => <button key={s.id} type="button" role="radio" aria-label={s.name} title={s.name} aria-checked={d.source === s.id} data-on={d.source === s.id || undefined} onClick={() => d.setSource(s.id)}><SourceIcon id={s.id} size={18} /><span>{s.short}</span>{s.id === 'link' && <Led state={d.linkState} />}</button>)}</div>
    <Detail d={d} /></div>
}
function Switch({ d }: { d: Dock }) {
  return <div className="ll-as-card ll-as-region ll-as-stack"><Segmented d={d} /><Detail d={d} /></div>
}
function Cards({ d }: { d: Dock }) {
  const status = (id: Source) => id === 'track' ? 'File' : id === 'live' ? d.device : d.linkText
  return <div className="ll-as-card ll-as-region ll-as-cards" role="radiogroup" aria-label="Audio source">{SOURCES.map(s => <div key={s.id} role="radio" tabIndex={0} aria-checked={d.source === s.id} className="ll-as-srccard" data-on={d.source === s.id || undefined}
    onClick={() => d.setSource(s.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); d.setSource(s.id) } }}>
    <span className="ll-as-srccard-head"><SourceIcon id={s.id} size={16} /><strong>{s.name}</strong>{s.id === 'link' && <Led state={d.linkState} />}</span>
    <span className="ll-as-sub">{status(s.id)}</span>
    {s.id === 'link' && d.source === 'link' && <span className="ll-as-srccard-act" onClick={e => e.stopPropagation()}><LinkButton d={d} /></span>}
  </div>)}</div>
}
function Selector({ d }: { d: Dock }) {
  const [open, setOpen] = useState(false)
  const current = SOURCES.find(s => s.id === d.source)!
  return <div className="ll-as-card ll-as-region ll-as-stack">
    <button type="button" className="ll-as-field" aria-expanded={open} onClick={() => setOpen(v => !v)}><SourceIcon id={current.id} size={16} /><span><strong>{current.name}</strong><small>{current.blurb}</small></span><AppIcon kind="chevronDown" size={14} /></button>
    {open ? <div className="ll-as-options" role="listbox" aria-label="Audio source">{SOURCES.map(s => <button key={s.id} type="button" role="option" aria-selected={d.source === s.id} onClick={() => { d.setSource(s.id); setOpen(false) }}><SourceIcon id={s.id} size={14} />{s.name}{s.id === 'link' && <Led state={d.linkState} />}</button>)}</div> : <Detail d={d} />}
  </div>
}
function Drawer({ d, open, setOpen }: { d: Dock; open: boolean; setOpen: (v: boolean) => void }) {
  const current = SOURCES.find(s => s.id === d.source)!
  return <div className="ll-as-card ll-as-region ll-as-drawer" data-open={open || undefined}>
    <div className="ll-as-drawer-bar"><SourceIcon id={current.id} size={16} /><span><strong>{current.name}</strong><small>{d.source === 'link' ? d.linkText : d.source === 'live' ? d.device : 'File'}</small></span>
      <button type="button" className="ll-as-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Change source'}<AppIcon kind={open ? 'chevronDown' : 'chevronUp'} size={12} /></button></div>
    {open && <div className="ll-as-drawer-body">{SOURCES.map(s => <div key={s.id} className="ll-as-panel" data-on={d.source === s.id || undefined}>
      <button type="button" className="ll-as-panel-head" aria-pressed={d.source === s.id} onClick={() => d.setSource(s.id)}><SourceIcon id={s.id} size={15} />{s.name}{s.id === 'link' && <Led state={d.linkState} />}</button>
      <span className="ll-as-sub">{s.blurb}</span>
      {s.id === 'track' && <span className="ll-as-sub">Add or choose a file in the left card.</span>}
      {s.id === 'live' && <><DeviceSelect d={d} id={`drawer-dev`} /><LevelBar on={d.source === 'live'} /></>}
      {s.id === 'link' && <><SoftwareChips d={d} /><div className="ll-as-linkrow"><LinkButton d={d} /><DeckChoice d={d} /></div></>}
    </div>)}</div>}
  </div>
}
function Chain({ d }: { d: Dock }) {
  return <div className="ll-as-card ll-as-region ll-as-chain">
    <div className="ll-as-node ll-as-node--source"><span className="ll-as-cap">Source</span><Segmented d={d} labels="short" /><span className="ll-as-sub">{d.source === 'link' ? d.linkText : d.source === 'live' ? d.device : d.now.title}</span></div>
    <span className="ll-as-arrow" aria-hidden="true">→</span>
    <div className="ll-as-node"><span className="ll-as-cap">Analysis</span><strong className="ll-as-big">{d.active ? (d.source === 'live' ? '—' : '140.00') : '—'}<small>BPM</small></strong><span className="ll-as-sub">{d.active ? 'Beat, key, sections' : 'Waiting for audio'}</span></div>
    <span className="ll-as-arrow" aria-hidden="true">→</span>
    <div className="ll-as-node"><span className="ll-as-cap">Visuals</span><strong className="ll-as-big"><Led state={d.active ? 'connected' : 'idle'} />{d.active ? 'Live' : 'Idle'}</strong><span className="ll-as-sub">Cinema 2.0</span></div>
  </div>
}
function LinkHub({ d }: { d: Dock }) {
  useEffect(() => { if (d.source !== 'link') d.setSource('link') }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="ll-as-card ll-as-region ll-as-hub">
    <div className="ll-as-hub-head"><LinkGlyph size={16} /><strong>STAGELESS Link</strong><em>Preview</em><Led state={d.linkState} /><span className="ll-as-sub">{d.linkText}</span><LinkButton d={d} /></div>
    <SoftwareChips d={d} />
    <div className="ll-as-hub-foot"><DeckChoice d={d} /><span className="ll-as-sep" /><span className="ll-as-cap">Or use</span>
      <div className="ll-as-seg ll-as-seg--sm" role="group" aria-label="Other audio source">{(['track', 'live'] as const).map(s => <button key={s} type="button" aria-pressed={d.source === s} onClick={() => d.setSource(s)}>{s === 'track' ? 'Track' : 'Live'}</button>)}
        <button type="button" aria-pressed={d.source === 'link'} onClick={() => d.setSource('link')}>Link</button></div></div>
  </div>
}
function Tabs({ d }: { d: Dock }) {
  const id = useId()
  return <div className="ll-as-card ll-as-region ll-as-tabbed">
    <div className="ll-as-tabs" role="tablist" aria-label="Audio source">{SOURCES.map(s => <button key={s.id} type="button" role="tab" aria-selected={d.source === s.id} onClick={() => d.setSource(s.id)}>{s.name}{s.id === 'link' && <Led state={d.linkState} />}</button>)}</div>
    <div className="ll-as-tabpanel" role="tabpanel">
      {d.source === 'track' && <><strong className="ll-as-line" title={d.now.title}>{d.now.title}</strong><span className="ll-as-sub">File · replace it with the add-track key in the left card</span></>}
      {d.source === 'live' && <div className="ll-as-linkrow"><label className="ll-as-cap" htmlFor={id}>Device</label><DeviceSelect d={d} id={id} /><LevelBar on /></div>}
      {d.source === 'link' && <><div className="ll-as-linkrow"><Led state={d.linkState} /><strong className="ll-as-line">{d.linkText}</strong><LinkButton d={d} /></div><div className="ll-as-linkrow"><SoftwareChips d={d} /></div><div className="ll-as-linkrow"><DeckChoice d={d} /></div></>}
    </div></div>
}

const STUDIES: readonly { id: string; name: string; description: string; render: (d: Dock, extra: { open: boolean; setOpen: (v: boolean) => void }) => ReactNode }[] = [
  { id: 'rail', name: 'Source Rail', description: 'A vertical icon rail beside a detail panel for the chosen source.', render: d => <Rail d={d} /> },
  { id: 'switch', name: 'Segmented Switch', description: 'One switch for the three sources, with the source’s own settings underneath.', render: d => <Switch d={d} /> },
  { id: 'cards', name: 'Source Cards', description: 'Three live status cards; the chosen one is lit, and STAGELESS Link connects from its card.', render: d => <Cards d={d} /> },
  { id: 'selector', name: 'Inline Selector', description: 'A source field that opens its list inside the dock instead of floating over it.', render: d => <Selector d={d} /> },
  { id: 'drawer', name: 'Drawer', description: 'A summary bar that grows the dock upward into a full panel for every source.', render: (d, { open, setOpen }) => <Drawer d={d} open={open} setOpen={setOpen} /> },
  { id: 'chain', name: 'Signal Chain', description: 'The source shown as the first step of Source → Analysis → Visuals.', render: d => <Chain d={d} /> },
  { id: 'hub', name: 'STAGELESS Link Hub', description: 'Link first: DJ software tiles and a deck to follow, with Track and Live as the alternatives.', render: d => <LinkHub d={d} /> },
  { id: 'tabs', name: 'Source Tabs', description: 'Underline tabs, each with a panel of that source’s settings.', render: d => <Tabs d={d} /> },
]

function Study({ study, index }: { study: typeof STUDIES[number]; index: number }) {
  const d = useDock()
  const [open, setOpen] = useState(false)
  const id = useId()
  return <section className="ll-as-study" data-audio-source-study={study.id} aria-labelledby={`${id}-t`}>
    <header className="ll-as-heading"><h2 id={`${id}-t`}>{String(index + 1).padStart(2, '0')} · {study.name}</h2><p>{study.description}</p></header>
    <div className="ll-as-scroll"><div className="ll-as-dock" data-source={d.source} data-open={open || undefined}>
      <LeftCard d={d} />{study.render(d, { open, setOpen })}<Center d={d} />
    </div></div>
  </section>
}

export function AudioSourceStudies() {
  return <div className="ll-audio-source" aria-label="Audio source options"><style>{styles}</style>
    <p className="ll-as-intro">Eight inline replacements for the Audio Source popover · each shows the dock’s left card as it is now · simulated: no audio, devices or DJ software are read · STAGELESS Link is a preview of the planned Rekordbox (and later other DJ software) connection.</p>
    {STUDIES.map((study, index) => <Study key={study.id} study={study} index={index} />)}
  </div>
}
