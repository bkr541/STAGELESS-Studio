import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AppIcon, type AppIconKind } from '../../../shared/icons/AppIcon'
import styles from './audioDockStudies.css?inline'

const STUDIES = [
  { id: 'unified', name: 'Unified Performance Dock', description: 'Audio source and tempo on the left; track and transport on the right.' },
  { id: 'matrix', name: 'Source Matrix', description: 'Direct Track / Live selection, with a separate Rekordbox data switch.' },
  { id: 'signal', name: 'Signal Intelligence Dock', description: 'Compact signal health readouts alongside tempo, without changing the central display.' },
  { id: 'deck', name: 'Digital Deck Dock', description: 'DJ-oriented track and tempo controls together on the right.' },
  { id: 'dual', name: 'Dual-Channel Dock', description: 'Independent audio acquisition and track-data providers.' },
] as const

type Study = typeof STUDIES[number]
type Mode = 'track' | 'live'
const TRACKS = ['Ian Asher - Desire (PAPAJAY REMIX)', 'STAGELESS - Demo Track 02', 'STAGELESS - Demo Track 03']
const BANDS = [
  { label: 'Low', samples: [.22, .26, .35, .52, .77, .94, .88, .63, .48, .39, .21, .14] },
  { label: 'Mid', samples: [.38, .45, .54, .42, .31, .47, .58, .49, .32, .28, .21, .15] },
  { label: 'High', samples: [.18, .24, .31, .25, .19, .27, .21, .16, .22, .14, .12, .08] },
]
// A shared, deterministic sample envelope, never read from the real audio engine.
const WAVE = Array.from({ length: 172 }, (_, i) => {
  const envelope = i < 3 ? .24 : i < 42 ? .75 : i < 63 ? .94 : i < 89 ? .58 : i < 110 ? .73 : i < 126 ? .67 : i < 150 ? .95 : i < 164 ? .61 : Math.max(.035, (172 - i) / 14 * .63)
  return envelope * (.91 + .09 * Math.cos(i * 2.11) ** 2)
})
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function Key({ icon, label, active, disabled, onClick }: { icon: AppIconKind; label: string; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return <button type="button" className="ll-do-key" aria-label={label} title={label} data-active={active || undefined} disabled={disabled} onClick={onClick}><AppIcon kind={icon} size={16} /></button>
}

function Slider({ label, value, min, max, step = 1, onChange, disabled }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void; disabled?: boolean }) {
  return <input type="range" className="ll-do-range" aria-label={label} title={label} min={min} max={max} step={step} value={value} disabled={disabled} onChange={event => onChange(Number(event.target.value))} style={{ '--ll-do-fill': `${(value - min) / (max - min) * 100}%` } as CSSProperties} />
}

function Waveform({ position, zoom, onSeek, onZoom, cue }: { position: number; zoom: number; onSeek: (n: number) => void; onZoom: (n: number) => void; cue: number | null }) {
  // Same drawing, footprint and zoom affordances in every option. Only the side regions differ.
  const start = clamp(position - 0.5 / zoom, 0, 1 - 1 / zoom)
  const end = start + 1 / zoom
  const playhead = (position - start) * zoom * 1000
  return <div className="ll-do-wave" data-dock-waveform>
    <svg viewBox="0 0 1000 76" preserveAspectRatio="none" role="img" aria-label="Example track waveform with playhead">
      {WAVE.map((amplitude, i) => {
        const x = (i / (WAVE.length - 1) - start) * zoom * 1000
        return x >= 0 && x <= 1000 ? <line key={i} x1={x} x2={x} y1={38 - 27 * amplitude} y2={38 + 27 * amplitude} stroke={i / (WAVE.length - 1) <= position ? '#67f7ff' : '#249eb6'} strokeWidth={Math.min(4, 2.8 * zoom)} /> : null
      })}
      {cue !== null && cue >= start && cue <= end && <line x1={(cue - start) * zoom * 1000} x2={(cue - start) * zoom * 1000} y1="8" y2="68" stroke="#4ac7db" strokeDasharray="3 2" />}
      <line x1={playhead} x2={playhead} y1="4" y2="74" stroke="#e6eef1" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
    <span className="ll-do-playhead-tip" style={{ left: `${playhead / 10}%` }} />
    <input className="ll-do-seek" aria-label="Seek example track" type="range" min="0" max="1000" value={Math.round(position * 1000)} onChange={event => onSeek(Number(event.target.value) / 1000)} />
    <div className="ll-do-zoom"><Key icon="plus" label="Zoom in" disabled={zoom >= 16} onClick={() => onZoom(zoom * 2)} /><Key icon="minus" label="Zoom out" disabled={zoom <= 1} onClick={() => onZoom(zoom / 2)} /></div>
  </div>
}

function LiveMeters({ active }: { active: boolean }) {
  return <div className="ll-do-live-meters" data-dock-live-meters>
    <div className="ll-do-spectrum" role="img" aria-label="Simulated live spectrum: Low, Mid, High">
      {BANDS.map(band => <div className="ll-do-band" key={band.label}><div aria-hidden="true">{band.samples.map((level, index) => <i key={index} style={{ '--ll-do-level': active ? level : 0 } as CSSProperties} />)}</div><span>{band.label}</span></div>)}
    </div>
    <div className="ll-do-meter" role="meter" aria-label="Simulated input level in dBFS" aria-valuemin={-48} aria-valuemax={0} aria-valuenow={active ? -18 : -48}>
      <div className="ll-do-meter-track"><i style={{ width: active ? '62.5%' : '0%' }} />{active && <b style={{ left: '75%' }} />}</div>
      <div className="ll-do-meter-scale" aria-hidden="true"><span>−48</span><span>−24</span><span>−12</span><span>0 dBFS</span></div>
    </div>
  </div>
}

function Identity({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="ll-do-identity"><span className="ll-do-label">{label}</span><div className="ll-do-identity-value"><strong title={value}>{value}</strong>{detail && <small>{detail}</small>}</div></div>
}

function DockStudy({ study, index }: { study: Study; index: number }) {
  const id = useId()
  const [mode, setMode] = useState<Mode>('track')
  const [external, setExternal] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [capturing, setCapturing] = useState(true)
  const [bpm, setBpm] = useState(140)
  const [volume, setVolume] = useState(80)
  const [position, setPosition] = useState(.058)
  const [zoom, setZoom] = useState(1)
  const [trackIndex, setTrackIndex] = useState(0)
  const [trackCount, setTrackCount] = useState(1)
  const [cue, setCue] = useState<number | null>(null)
  const [sync, setSync] = useState(false)
  const [queue, setQueue] = useState(false)
  const [settings, setSettings] = useState(false)
  const [device, setDevice] = useState('Default - MacBook Pro Microphone')
  const lastTap = useRef<number | null>(null)
  const live = mode === 'live'
  const local = !live && !external
  const signalActive = live ? capturing : playing
  const trackName = local ? TRACKS[trackIndex] : external ? TRACKS[0] : 'No track data'
  const changeMode = (next: Mode) => { setMode(next); setQueue(false); lastTap.current = null }
  const selectTrack = (n: number) => { setTrackIndex(n); setPosition(.058); setCue(null); setZoom(1) }
  const toggleExternal = () => { setExternal(value => !value); setQueue(false); lastTap.current = null }
  const tap = () => {
    const now = Date.now()
    if (lastTap.current !== null) {
      const delta = now - lastTap.current
      if (delta > 0 && delta <= 1500) setBpm(Math.round(clamp(60000 / delta, 60, 220) * 100) / 100)
    }
    lastTap.current = now
  }
  const modeSwitch = <div className="ll-do-switch" role="group" aria-label="Audio input mode">
    <button type="button" aria-pressed={!live} onClick={() => changeMode('track')}>Track Input</button>
    <button type="button" aria-pressed={live} onClick={() => changeMode('live')}>Live Input</button>
  </div>
  const rbSwitch = <button className="ll-do-rb" type="button" aria-pressed={external} onClick={toggleExternal}><AppIcon kind="rekordbox" size={13} />Rekordbox</button>
  const settingsKey = <Key icon="sliders" label="Audio source settings" active={settings} onClick={() => setSettings(v => !v)} />
  const sourceIdentity = <Identity label="Audio source" value={live ? device : 'Audio Track'} detail={live ? undefined : 'FILE'} />
  const capture = live && <><Key icon={capturing ? 'stop' : 'play'} label={capturing ? 'Stop live input' : 'Start live input'} active={capturing} onClick={() => setCapturing(v => !v)} /><span className="ll-do-status" data-live={capturing}>{capturing ? 'Live' : 'Stopped'}</span></>
  const tempo = <div className="ll-do-tempo"><span className="ll-do-label">BPM</span><strong>{external ? '140.00' : live ? '—' : bpm.toFixed(2)}</strong><Slider label="BPM" min={60} max={220} step={.01} value={external ? 140 : bpm} onChange={setBpm} disabled={!local} /><Key icon="tap" label="Tap tempo" disabled={!local} onClick={tap} /><Key icon="sync" label="Reset BPM" disabled={!local} onClick={() => { setBpm(140); lastTap.current = null }} /></div>
  const syncKey = <Key icon="sync" label="Toggle tempo sync" active={sync} onClick={() => setSync(v => !v)} />
  const miniSignal = <div className="ll-do-mini-signal" aria-label="Example signal health">{['L', 'M', 'H'].map((label, n) => <span key={label}>{label}<i><b style={{ width: signalActive ? `${[76, 52, 28][n]}%` : '0%' }} /></i></span>)}<strong>{signalActive ? '−18' : '−48'} dBFS</strong></div>
  const trackIdentity = <Identity label={external ? 'Track data · Rekordbox' : local ? 'Track input' : 'Track data'} value={trackName} detail={external ? 'DECK 1' : local ? 'FILE' : undefined} />
  const transport = <div className="ll-do-transport">
    <Key icon="plus" label="Add demo track" active={local} disabled={!local || trackCount >= TRACKS.length} onClick={() => { setTrackCount(n => n + 1); setQueue(true) }} />
    <Key icon="playlist" label="Toggle demo playlist" active={queue} disabled={!local} onClick={() => setQueue(v => !v)} />
    <Key icon="previous" label="Previous track" disabled={!local || trackIndex === 0} onClick={() => selectTrack(trackIndex - 1)} />
    <Key icon={playing ? 'pause' : 'play'} label={playing ? 'Pause track' : 'Play track'} active={local && playing} disabled={!local} onClick={() => setPlaying(v => !v)} />
    <Key icon="next" label="Next track" disabled={!local || trackIndex >= trackCount - 1} onClick={() => selectTrack(trackIndex + 1)} />
    <Slider label="Volume" min={0} max={100} value={volume} onChange={setVolume} disabled={!local} />
    <Key icon="cue" label="Toggle cue marker" active={cue !== null} disabled={!local} onClick={() => setCue(v => v === null ? position : null)} />
  </div>
  const externalStatus = <span className="ll-do-external-state">{external ? 'External deck · Preview' : live ? 'Awaiting track data' : 'Local playback'}</span>
  let left: ReactNode
  let right: ReactNode
  switch (study.id) {
    case 'matrix':
      left = <><div className="ll-do-row">{modeSwitch}{rbSwitch}{settingsKey}</div><div className="ll-do-row">{capture}{sourceIdentity}</div><div className="ll-do-row">{tempo}</div></>
      right = <>{trackIdentity}{transport}<div className="ll-do-row">{externalStatus}{syncKey}</div></>
      break
    case 'signal':
      left = <><div className="ll-do-row">{capture}{sourceIdentity}{settingsKey}</div><div className="ll-do-row">{tempo}{syncKey}</div>{miniSignal}</>
      right = <>{trackIdentity}{transport}<div className="ll-do-row">{rbSwitch}{externalStatus}</div></>
      break
    case 'deck':
      left = <><div className="ll-do-row">{capture}{sourceIdentity}{settingsKey}</div><div className="ll-do-row">{modeSwitch}{rbSwitch}</div><div className="ll-do-row">{miniSignal}{syncKey}</div></>
      right = <>{trackIdentity}<div className="ll-do-row">{tempo}</div>{transport}</>
      break
    case 'dual':
      left = <><div className="ll-do-row">{capture}{sourceIdentity}{settingsKey}</div><div className="ll-do-row">{tempo}</div><div className="ll-do-row">{modeSwitch}{syncKey}</div></>
      right = <><div className="ll-do-row"><span className="ll-do-label">Track data provider</span><button type="button" className="ll-do-rb" aria-pressed={!external} onClick={() => setExternal(false)}>Local</button>{rbSwitch}</div>{trackIdentity}{transport}</>
      break
    default:
      left = <><div className="ll-do-row">{capture}{sourceIdentity}{settingsKey}</div><div className="ll-do-row">{tempo}{syncKey}</div><div className="ll-do-row">{modeSwitch}</div></>
      right = <>{trackIdentity}{transport}<div className="ll-do-row">{rbSwitch}{externalStatus}</div></>
  }
  return <section className="ll-do-study" data-audio-dock-study={study.id} aria-labelledby={`${id}-title`}>
    <header className="ll-do-heading"><div><h2 id={`${id}-title`}>{String(index + 1).padStart(2, '0')} · {study.name}</h2><p>{study.description}</p></div><div className="ll-do-heading-tools"><span>92 px</span>{study.id === 'signal' && modeSwitch}</div></header>
    <div className="ll-do-scroll"><div className="ll-do-preview" data-dock-mode={mode} data-track-provider={external ? 'rekordbox' : 'local'}>
      <div className="ll-do-region ll-do-left" data-dock-region="left">{left}</div>
      <div className="ll-do-region ll-do-center" data-dock-region="center">{live ? <LiveMeters active={capturing} /> : <Waveform position={position} zoom={zoom} onSeek={setPosition} onZoom={setZoom} cue={cue} />}</div>
      <div className="ll-do-region ll-do-right" data-dock-region="right">{right}</div>
    </div></div>
    {settings && <div className="ll-do-detail"><label>Preview device <select value={device} onChange={e => setDevice(e.target.value)}><option>Default - MacBook Pro Microphone</option><option>USB Audio Interface</option><option>DJ Mixer</option></select></label><span>Simulated settings; no device is opened.</span></div>}
    {queue && <div className="ll-do-detail" role="group" aria-label="Demo playlist">{TRACKS.slice(0, trackCount).map((name, n) => <button type="button" key={name} aria-pressed={n === trackIndex} onClick={() => selectTrack(n)}>{name}</button>)}</div>}
  </section>
}

export function AudioDockStudies() {
  return <div className="ll-dock-options" aria-label="Audio dock layout options"><style>{styles}</style><p className="ll-do-intro">Five full-width dock studies · Independent preview controls · Simulated audio and Rekordbox data</p>{STUDIES.map((study, index) => <DockStudy key={study.id} study={study} index={index} />)}</div>
}
