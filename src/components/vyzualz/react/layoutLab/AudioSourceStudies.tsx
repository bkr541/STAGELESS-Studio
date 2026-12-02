import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AppIcon, type AppIconKind } from '../../../shared/icons/AppIcon'
import { UnderlineDropdown } from '../controls/UnderlineDropdown'
import { UnderlineTabs } from '../controls/UnderlineTabs'
import vyzualzStyles from '../../../../styles/vyzualz.css?inline'
import reactViewStyles from '../../../../styles/reactView.css?inline'
import styles from './audioSourceStudies.css?inline'

/**
 * Layout Lab → Audio Source: eight ways to choose the audio source INSIDE the bottom audio dock's left card, with no popover.
 *
 * Each mockup is only that card, exactly as the production dock draws it: the same markup and class names as VyzualzAudioDock's compact
 * layout, styled by the production stylesheets, so the card keeps its real size (338 × 64 px, a title row over a transport row, on the
 * dock's 72px surface). The card never grows: every design fits in the room the card already has (about 310 × 52 px; roughly 150px
 * of the transport row is free beside the load and play keys). Controls are the app's own: the dock's 24px keys, Underline Tabs and the
 * Underline Dropdown. Everything is simulated: nothing reads audio, devices, files or DJ software. STAGELESS Link is a preview of
 * the planned Rekordbox (and later other DJ software) connection.
 */

type Source = 'track' | 'live' | 'link'
type LinkState = 'idle' | 'searching' | 'connected'
type Deck = 'master' | '1' | '2'

const SOURCES: readonly { id: Source; name: string; short: string; blurb: string }[] = [
  { id: 'track', name: 'Track Input', short: 'Track', blurb: 'A file played in STAGELESS' },
  { id: 'live', name: 'Live Input', short: 'Live', blurb: 'Microphone, line in or interface' },
  { id: 'link', name: 'STAGELESS Link', short: 'Link', blurb: 'Follows your DJ software' },
]
const DEVICES = ['MacBook Pro Microphone', 'USB Audio Interface', 'DJ Mixer (USB)']
const SOFTWARE = [
  { id: 'rekordbox', name: 'Rekordbox', available: true },
  { id: 'serato', name: 'Serato', available: false },
  { id: 'traktor', name: 'Traktor', available: false },
] as const
const TRACKS = [{ title: 'Desire (PAPAJAY REMIX)', artist: 'Ian Asher' }, { title: 'Demo Track 02', artist: 'STAGELESS' }, { title: 'Demo Track 03', artist: 'STAGELESS' }]

function LinkGlyph({ size = 14 }: { size?: number }) {
  return <svg className="ll-as-linkglyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
}
function SourceIcon({ id, size = 14 }: { id: Source; size?: number }) {
  return id === 'link' ? <LinkGlyph size={size} /> : <AppIcon kind={(id === 'track' ? 'audioTrack' : 'mic') as AppIconKind} size={size} />
}
function Led({ state }: { state: LinkState }) { return <i className="ll-as-led" data-state={state} aria-hidden="true" /> }

/** One shared, simulated state per mockup. */
function useDock() {
  const [source, setSource] = useState<Source>('track')
  const [device, setDevice] = useState(DEVICES[1]!)
  const [linkState, setLinkState] = useState<LinkState>('idle')
  const [software, setSoftware] = useState('rekordbox')
  const [deck, setDeck] = useState<Deck>('master')
  const [playing, setPlaying] = useState(true)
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
  const deckNow = deck === '2' ? 2 : 1
  const now = source === 'track' ? TRACKS[trackIndex]! : source === 'live' ? { title: 'Live Input', artist: device } : linked ? TRACKS[deckNow - 1]! : { title: 'STAGELESS Link', artist: linkState === 'searching' ? 'Looking for DJ software…' : 'Not connected' }
  const softwareName = SOFTWARE.find(s => s.id === software)?.name ?? 'Rekordbox'
  const linkText = linkState === 'connected' ? `${softwareName} connected` : linkState === 'searching' ? 'Looking…' : 'Not connected'
  return { source, setSource, device, setDevice, linkState, connect, disconnect, software, setSoftware, deck, setDeck, playing, setPlaying, trackIndex, setTrackIndex, now, linkText, linked }
}
type Dock = ReturnType<typeof useDock>
const current = (d: Dock) => SOURCES.find(s => s.id === d.source)!
const next = (d: Dock): Source => SOURCES[(SOURCES.findIndex(s => s.id === d.source) + 1) % SOURCES.length]!.id

/** Link's one action on the title row (it has no room for a key): Connect, then the deck being followed, which cycles Master, Deck 1, Deck 2. */
function LinkAction({ d }: { d: Dock }) {
  const label = d.linkState === 'connected' ? (d.deck === 'master' ? 'Master' : `Deck ${d.deck}`) : d.linkState === 'searching' ? 'Looking…' : 'Connect'
  const title = d.linkState === 'connected' ? 'Following the deck shown. Press to follow the next deck.' : d.linkState === 'searching' ? 'Looking for DJ software' : 'Connect STAGELESS Link'
  return <button type="button" className="ll-as-textlink" data-state={d.linkState} title={title} aria-label={d.linkState === 'connected' ? `Following ${label}. Press to follow the next deck.` : title} disabled={d.linkState === 'searching'}
    onClick={() => d.linkState === 'connected' ? d.setDeck(d.deck === 'master' ? '1' : d.deck === '1' ? '2' : 'master') : d.connect()}>{label}</button>
}

// ── The production left card (compact dock layout) ───────────────────────────────────────────────────────────────────────
interface LeftCardParts {
  /** Replaces the title and artist (a design may use the title row for its own content). */
  titleRow?: ReactNode
  /** Added to the right end of the title row. */
  titleExtra?: ReactNode
  /** Added at the end of the transport row (where today's source button is). */
  slot?: ReactNode
  /** Replaces the transport row's contents (the dock's own keys give way to the design's row). */
  transportRow?: ReactNode
  /** A vertical strip along the card's right edge. */
  rail?: ReactNode
}

/** The left card exactly as production draws it: title over one transport row (load, playlist, previous / play / next, source). */
function LeftCard({ d, parts }: { d: Dock; parts: LeftCardParts }) {
  const track = d.source === 'track', live = d.source === 'live'
  const playable = track || live
  return <div className="vz-dock-region"><div className={`vz-dock-left vz-dock-card${parts.rail ? ' ll-as-left--rail' : ''}`} data-dock-left-card>
    <div className="vz-dock-left-body">
      <div className="vz-dock-track-row">
        {parts.titleRow ?? <>
          <span className="vz-dock-track-title" title={d.now.title}>{d.now.title}</span>
          <span className="vz-dock-track-artist" title={d.now.artist}>{d.now.artist}</span>
          {d.source === 'link' && <LinkAction d={d} />}
        </>}
        {parts.titleExtra}
      </div>
      <div className="vz-dock-transport-row">
        {parts.transportRow ?? <>
          <div className="vz-dock-track-load-tools">
            <label className="vz-dock-addtrack-btn" aria-disabled={!track} aria-label="Add track"><AppIcon kind="plus" size="18" /><span>Add track</span></label>
            <button type="button" className="vz-dock-playlist-trigger" title="Playlist" aria-label="Playlist" disabled={!track}><AppIcon kind="playlist" size="16" /></button>
          </div>
          <div className="vz-dock-play-slot">
            <button type="button" className="vz-dock-track-nav-btn vz-dock-track-nav-btn--previous" title="Previous track" aria-label="Previous track" disabled={!track || d.trackIndex === 0} onClick={() => d.setTrackIndex(d.trackIndex - 1)}><AppIcon kind="previous" size="16" /></button>
            <button type="button" className="az-play-btn" title={d.playing && playable ? 'Pause' : 'Play'} aria-label={d.playing && playable ? 'Pause' : 'Play'} disabled={!playable} onClick={() => d.setPlaying(!d.playing)}><AppIcon kind={d.playing && playable ? 'pause' : 'play'} size="26" /></button>
            <button type="button" className="vz-dock-track-nav-btn vz-dock-track-nav-btn--next" title="Next track" aria-label="Next track" disabled={!track || d.trackIndex >= TRACKS.length - 1} onClick={() => d.setTrackIndex(d.trackIndex + 1)}><AppIcon kind="next" size="16" /></button>
          </div>
          {parts.slot}
        </>}
      </div>
    </div>
    {parts.rail}
  </div></div>
}

// ── Shared source controls (the dock's own 24px keys) ────────────────────────────────────────────────────────────────────
const Key = ({ label, on, expanded, onClick, children, disabled }: { label: string; on?: boolean; expanded?: boolean; onClick?: () => void; children: ReactNode; disabled?: boolean }) =>
  <button type="button" className="vz-dock-track-nav-btn ll-as-key" aria-label={label} title={label} data-on={on || undefined} aria-expanded={expanded} disabled={disabled} onClick={onClick}>{children}</button>

/** Today's source button: same key, now showing the chosen source and Link's light. */
function SourceTrigger({ d, onClick, expanded, label }: { d: Dock; onClick: () => void; expanded?: boolean; label?: string }) {
  return <button type="button" className="vz-dock-source-trigger" aria-label={label ?? `Audio source: ${current(d).name}`} title={label ?? `Audio source: ${current(d).name}`} aria-expanded={expanded} onClick={onClick}>
    <AppIcon kind="sliders" size="16" /><span className="vz-dock-source-trigger-label">{current(d).short}</span>{d.source === 'link' && <Led state={d.linkState} />}
  </button>
}
function SourceKeys({ d }: { d: Dock }) {
  return <div className="ll-as-keys" role="radiogroup" aria-label="Audio source">{SOURCES.map(s => <button key={s.id} type="button" role="radio" aria-checked={d.source === s.id} aria-label={s.name} title={`${s.name} · ${s.id === 'link' ? d.linkText : s.blurb}`} className="vz-dock-track-nav-btn ll-as-key" data-on={d.source === s.id || undefined} onClick={() => d.setSource(s.id)}>
    <SourceIcon id={s.id} />{s.id === 'link' && <Led state={d.linkState} />}</button>)}</div>
}
const CloseKey = ({ onClick }: { onClick: () => void }) => <Key label="Back to the transport" onClick={onClick}><AppIcon kind="close" size={14} /></Key>
const ConnectKey = ({ d }: { d: Dock }) => d.linkState === 'connected'
  ? <Key label="Disconnect STAGELESS Link" onClick={d.disconnect}><AppIcon kind="off" size={14} /></Key>
  : <Key label={d.linkState === 'searching' ? 'Looking for DJ software' : 'Connect STAGELESS Link'} on disabled={d.linkState === 'searching'} onClick={d.connect}><AppIcon kind="cast" size={14} /></Key>
function DeckTabs({ d }: { d: Dock }) {
  const off = d.linkState !== 'connected'
  return <UnderlineTabs className="ll-as-tabs ll-as-tabs--title" ariaLabel="Deck to follow" activeTab={d.deck} onChange={v => d.setDeck(v)} tabs={[{ id: 'master', label: 'Master', title: 'Follow the master deck', disabled: off }, { id: '1', label: '1', title: 'Follow deck 1', disabled: off }, { id: '2', label: '2', title: 'Follow deck 2', disabled: off }]} />
}

// ── The eight designs ────────────────────────────────────────────────────────────────────────────────────────────────────
type Design = (d: Dock, ui: { open: boolean; setOpen: (v: boolean) => void; id: string }) => LeftCardParts

const DESIGNS: readonly { id: string; name: string; description: string; build: Design }[] = [
  { id: 'keys', name: 'Source Keys', description: 'Today’s one source key becomes three dock keys: Track, Live and STAGELESS Link. One press chooses; Link’s key carries its connection light.',
    build: d => ({ slot: <SourceKeys d={d} /> }) },
  { id: 'cycle', name: 'Source Cycle Key', description: 'The same key as today, now showing the chosen source and Link’s light. Each press moves to the next source, so nothing opens.',
    build: d => ({ slot: <SourceTrigger d={d} onClick={() => d.setSource(next(d))} label={`Audio source: ${current(d).name}. Press for ${SOURCES.find(s => s.id === next(d))!.name}.`} /> }) },
  { id: 'dropdown', name: 'Inline Dropdown', description: 'The standard Underline Dropdown (dense) in the transport row, choosing among the three sources. Link’s light takes the title row’s right end.',
    build: (d, { id }) => ({
      slot: <div className="ll-as-slot"><UnderlineDropdown triggerId={`${id}-src`} value={d.source} onChange={v => d.setSource(v as Source)} ariaLabel="Audio source" menuLabel="Audio source" menuClassName="vz-dock-source-menu" size="dense" showDescriptions={false}
        options={SOURCES.map(s => ({ value: s.id, label: s.name }))} /></div>,
      titleExtra: d.source === 'link' ? <span className="ll-as-titlestatus"><Led state={d.linkState} /></span> : undefined }) },
  { id: 'title-tabs', name: 'Title-Row Tabs', description: 'The standard Underline Tabs at the right end of the title row choose the source. The transport row is left exactly as it is.',
    build: d => ({ titleExtra: <UnderlineTabs className="ll-as-tabs ll-as-tabs--title" ariaLabel="Audio source" activeTab={d.source} onChange={v => d.setSource(v)} tabs={SOURCES.map(s => ({ id: s.id, label: s.short, title: s.name }))} /> }) },
  { id: 'picker-row', name: 'Source Row', description: 'The source key swaps the transport row for a row of the three sources, then returns it after a choice. The card keeps its size.',
    build: (d, { open, setOpen }) => ({
      slot: <SourceTrigger d={d} expanded={open} onClick={() => setOpen(!open)} />,
      transportRow: open ? <>
        <div className="ll-as-picker" role="radiogroup" aria-label="Audio source">{SOURCES.map(s => <button key={s.id} type="button" role="radio" aria-checked={d.source === s.id} aria-label={s.name} title={s.name} className="vz-dock-source-trigger ll-as-option" data-on={d.source === s.id || undefined} onClick={() => { d.setSource(s.id); setOpen(false) }}>
          <SourceIcon id={s.id} size={14} /><span className="vz-dock-source-trigger-label">{s.short}</span>{s.id === 'link' && <Led state={d.linkState} />}</button>)}</div>
        <CloseKey onClick={() => setOpen(false)} /></> : undefined }) },
  { id: 'link-hub', name: 'STAGELESS Link Hub', description: 'Link first. Track, Live and Link are keys; the Link key turns the card’s two rows into the Link view: its title and deck on top, DJ software and Connect below.',
    build: (d, { open, setOpen }) => ({
      slot: <div className="ll-as-keys" role="group" aria-label="Audio source">
        {SOURCES.filter(s => s.id !== 'link').map(s => <Key key={s.id} label={s.name} on={d.source === s.id} onClick={() => { d.setSource(s.id); setOpen(false) }}><SourceIcon id={s.id} /></Key>)}
        <Key label="STAGELESS Link" on={d.source === 'link'} expanded={open} onClick={() => { d.setSource('link'); setOpen(!open) }}><LinkGlyph /><Led state={d.linkState} /></Key></div>,
      titleRow: open && d.source === 'link' ? <span className="ll-as-hub-title"><LinkGlyph size={13} />STAGELESS Link<em>Preview</em></span> : undefined,
      titleExtra: open && d.source === 'link' ? <DeckTabs d={d} /> : undefined,
      transportRow: open && d.source === 'link' ? <>
        <Led state={d.linkState} />
        <UnderlineTabs className="ll-as-tabs" ariaLabel="DJ software" activeTab={d.software} onChange={v => d.setSoftware(v)} tabs={SOFTWARE.map(s => ({ id: s.id, label: s.name, disabled: !s.available, title: s.available ? s.name : `${s.name} — planned` }))} />
        <span className="ll-as-spacer" /><ConnectKey d={d} /><CloseKey onClick={() => setOpen(false)} /></> : undefined }) },
  { id: 'detail-row', name: 'Source Detail Row', description: 'A source pill cycles Track, Live and Link; a settings key swaps the transport row for that source’s own settings (the pill stays, so you can still switch): file, device and level, or the Link connection.',
    build: (d, { open, setOpen, id }) => ({
      slot: <><SourceTrigger d={d} onClick={() => d.setSource(next(d))} label={`Audio source: ${current(d).name}. Press for ${SOURCES.find(s => s.id === next(d))!.name}.`} />
        <Key label="Source settings" expanded={open} on={open} onClick={() => setOpen(!open)}><AppIcon kind="settings" size={14} /></Key></>,
      transportRow: open ? <>
        <SourceTrigger d={d} onClick={() => d.setSource(next(d))} label={`Audio source: ${current(d).name}. Press for ${SOURCES.find(s => s.id === next(d))!.name}.`} />
        {d.source === 'track' && <span className="ll-as-detail-text" title={d.now.title}>{d.now.title}</span>}
        {d.source === 'live' && <><div className="ll-as-slot"><UnderlineDropdown triggerId={`${id}-dev`} value={d.device} onChange={v => d.setDevice(v)} options={DEVICES} ariaLabel="Live Input device" menuLabel="Device" menuClassName="vz-dock-source-menu" size="dense" showDescriptions={false} /></div>
          <span className="ll-as-level" role="meter" aria-label="Simulated input level" aria-valuemin={-48} aria-valuemax={0} aria-valuenow={-18}><i style={{ width: '62%' }} /></span></>}
        {d.source === 'link' && <><span className="ll-as-detail-text" title={d.linkText}>{d.linkText}</span><ConnectKey d={d} /></>}
        {d.source !== 'live' && <span className="ll-as-spacer" />}<CloseKey onClick={() => setOpen(false)} /></> : undefined }) },
  { id: 'rail', name: 'Source Rail', description: 'A slim vertical rail of three source keys along the card’s right edge. The title and transport rows are untouched apart from the room the rail takes.',
    build: d => ({ rail: <div className="ll-as-rail" role="radiogroup" aria-label="Audio source">{SOURCES.map(s => <button key={s.id} type="button" role="radio" aria-checked={d.source === s.id} aria-label={s.name} title={`${s.name} · ${s.id === 'link' ? d.linkText : s.blurb}`} className="ll-as-railkey" data-on={d.source === s.id || undefined} onClick={() => d.setSource(s.id)}>
      <SourceIcon id={s.id} size={12} />{s.id === 'link' && <Led state={d.linkState} />}</button>)}</div> }) },
]

function Study({ study, index }: { study: typeof DESIGNS[number]; index: number }) {
  const d = useDock()
  const [open, setOpen] = useState(false)
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const parts = study.build(d, { open, setOpen, id })
  return <section className="ll-as-study" data-audio-source-study={study.id} aria-labelledby={`${id}-t`}>
    <header className="ll-as-heading"><h2 id={`${id}-t`}>{String(index + 1).padStart(2, '0')} · {study.name}</h2><p>{study.description}</p></header>
    <div className="rv-shell ll-as-shell">
      <div className="az-dock vz-transport-dock vz-transport-dock--expandable vz-transport-dock--compact" data-collapsed="false" data-source={d.source}>
        <LeftCard d={d} parts={parts} />
      </div>
    </div>
  </section>
}

export function AudioSourceStudies() {
  return <div className="ll-audio-source" aria-label="Audio source options"><style>{vyzualzStyles + reactViewStyles + styles}</style>
    <p className="ll-as-intro">Eight ways to choose the audio source inside the dock’s left card, with no popover. Each mockup is only that card at its production size (338 × 64 px, on the dock’s 72px surface); the card never grows. Simulated: no audio, devices or DJ software are read. STAGELESS Link is a preview of the planned Rekordbox (and later other DJ software) connection.</p>
    <div className="ll-as-grid">{DESIGNS.map((study, index) => <Study key={study.id} study={study} index={index} />)}</div>
  </div>
}
