import { useId, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { Dropdown } from '../../../shared/Dropdown/Dropdown'
import { DreamVizTextInput } from '../controls/DreamVizTextInput'
import { IconChipButton } from '../controls/IconChipButton'
import { IconMorphCheckbox } from '../controls/IconMorphToggle'
import { TagPill } from '../controls/TagPill'
import { UnderlineDropdown } from '../controls/UnderlineDropdown'
import { UnderlineTabs } from '../controls/UnderlineTabs'
import appearance from '../../../../styles/appearance.css?inline'
import modalStyles from '../../../../styles/mediaUploadModal.css?inline'
import dropdownStyles from '../../../shared/Dropdown/Dropdown.css?inline'
import styles from './mediaUploadStudies.css?inline'

type Kind = 'image' | 'gif' | 'video' | 'svg' | 'audio' | 'font' | 'model'
type Scene = 'empty' | Kind | 'batch' | 'uploading'
type Status = 'done' | 'uploading' | 'waiting'

interface KindSpec {
  label: string
  settingsTitle: string
  roles: readonly string[]
  fileName: string
  title: string
  facts: ReadonlyArray<readonly [string, string]>
}

const KINDS: Record<Kind, KindSpec> = {
  image: {
    label: 'Image', settingsTitle: 'IMAGE SETTINGS', roles: ['Background Image', 'Logo', 'Overlay', 'Character Art', 'Texture', 'Reference'],
    fileName: 'portal-still.png', title: 'Portal Still',
    facts: [['FORMAT', 'PNG'], ['FILE SIZE', '2.4 MB'], ['RESOLUTION', '1920 × 1080'], ['ALPHA CHANNEL', 'Yes']],
  },
  gif: {
    label: 'GIF', settingsTitle: 'GIF SETTINGS', roles: ['Loop', 'Overlay', 'Transparent Element', 'Reference'],
    fileName: 'neon-rings.gif', title: 'Neon Rings',
    facts: [['FORMAT', 'GIF'], ['FILE SIZE', '6.1 MB'], ['RESOLUTION', '800 × 800'], ['ALPHA CHANNEL', 'Yes']],
  },
  video: {
    label: 'Video', settingsTitle: 'VIDEO SETTINGS', roles: ['Background Video', 'Loop', 'Transition', 'Overlay', 'Reference'],
    fileName: 'tunnel-drive.mp4', title: 'Tunnel Drive',
    facts: [['FORMAT', 'MP4'], ['FILE SIZE', '48.2 MB'], ['RESOLUTION', '1920 × 1080'], ['DURATION', '0:32']],
  },
  svg: {
    label: 'SVG', settingsTitle: 'SVG SETTINGS', roles: ['SVG', 'Logo', 'Overlay'],
    fileName: 'stageless-mark.svg', title: 'Stageless Mark',
    facts: [['FORMAT', 'SVG'], ['FILE SIZE', '14 KB']],
  },
  audio: {
    label: 'Audio', settingsTitle: 'TRACK SETTINGS', roles: ['Audio Track'],
    fileName: 'afterglow-master.wav', title: 'Afterglow',
    facts: [['FORMAT', 'WAV'], ['FILE SIZE', '52.7 MB'], ['DURATION', '4:58'], ['SAMPLE RATE', '44.1 kHz'], ['CHANNELS', 'Stereo']],
  },
  font: {
    label: 'Font', settingsTitle: 'FONT SETTINGS', roles: ['Font'],
    fileName: 'marquee-bold.otf', title: 'Marquee Bold',
    facts: [['FORMAT', 'OTF'], ['FILE SIZE', '86 KB'], ['FAMILY', 'Marquee'], ['STYLE', 'Bold'], ['GLYPHS', '642']],
  },
  model: {
    label: '3D Model', settingsTitle: 'MODEL SETTINGS', roles: ['3D Model'],
    fileName: 'crystal.glb', title: 'Crystal',
    facts: [['FORMAT', 'GLB'], ['FILE SIZE', '8.9 MB'], ['TRIANGLES', '48,210'], ['VERTICES', '24,902'], ['MESHES', '3'], ['MATERIALS', '2'], ['TEXTURES', '4'], ['DIMENSIONS', '2.0 × 3.4 × 2.0'], ['GPU ESTIMATE', '42 MB'], ['QUALITY', 'High']],
  },
}

const SCENES: ReadonlyArray<{ id: Scene; label: string }> = [
  { id: 'empty', label: 'Empty' },
  ...(Object.keys(KINDS) as Kind[]).map(id => ({ id, label: KINDS[id].label })),
  { id: 'batch', label: 'Batch' },
  { id: 'uploading', label: 'Uploading' },
]

const BATCH: readonly Kind[] = ['image', 'video', 'svg']
const filesFor = (scene: Scene): readonly Kind[] => scene === 'empty' ? [] : scene === 'batch' || scene === 'uploading' ? BATCH : [scene]
const UPLOAD_STATUS: Partial<Record<Kind, Status>> = { image: 'done', video: 'uploading', svg: 'waiting' }

const FORMATS = [
  { icon: 'image', name: 'Images', types: 'PNG · JPG · WEBP · GIF · SVG', limit: 'up to 5 GB' },
  { icon: 'play', name: 'Video', types: 'MP4 · MOV · WEBM', limit: 'up to 5 GB' },
  { icon: 'music', name: 'Audio', types: 'MP3 · WAV · AIFF · FLAC · OGG · M4A', limit: 'up to 5 GB' },
  { icon: 'font', name: 'Fonts', types: 'TTF · OTF', limit: 'up to 2 MB' },
  { icon: 'layers', name: '3D Models', types: 'GLB · glTF · FBX · OBJ · STL · PLY', limit: 'up to 64 MB' },
] as const

const KEYS = ['—', 'A minor', 'C major', 'D minor', 'E minor', 'F# minor', 'G major']
const COLLECTIONS = ['Festival Set', 'Warehouse', 'Brand Assets', 'Loops']

interface Draft {
  title: string
  role: string
  description: string
  tags: string[]
  collections: string[]
  energy: string
  alpha: boolean
  loop: boolean
  fps: string
  bpm: string
  musicalKey: string
  artist: string
  genre: string
  previewText: string
}

function draftFor(kind: Kind): Draft {
  return {
    title: KINDS[kind].title, role: KINDS[kind].roles[0], description: '', tags: [], collections: [],
    energy: 'Medium', alpha: kind === 'image' || kind === 'gif', loop: kind === 'gif',
    fps: kind === 'video' ? '30' : '', bpm: kind === 'audio' ? '128' : '', musicalKey: kind === 'audio' ? 'A minor' : '—',
    artist: '', genre: '', previewText: 'THE NIGHT IS YOURS 0123',
  }
}

function sceneForFile(name: string): Kind {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  if (extension === 'gif') return 'gif'
  if (extension === 'svg') return 'svg'
  if (['mp4', 'mov', 'webm'].includes(extension)) return 'video'
  if (['mp3', 'wav', 'aif', 'aiff', 'flac', 'ogg', 'm4a'].includes(extension)) return 'audio'
  if (['ttf', 'otf'].includes(extension)) return 'font'
  if (['glb', 'gltf', 'fbx', 'obj', 'stl', 'ply'].includes(extension)) return 'model'
  return 'image'
}

/** Placeholder artwork drawn for the mockup; no user media is read. */
function Art({ kind }: { kind: Kind }) {
  const id = useId()
  return (
    <svg className="ll-mu-art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1fd6ff" />
          <stop offset="1" stopColor="#8b3ff0" />
        </linearGradient>
      </defs>
      {(kind === 'image' || kind === 'gif' || kind === 'video') && <>
        <rect width="160" height="100" fill="#070d18" />
        {[44, 33, 22, 12].map((radius, index) => <circle key={radius} cx="80" cy="50" r={radius} fill="none" stroke={`url(#${id})`} strokeWidth={kind === 'gif' ? 4 : 2} strokeDasharray={kind === 'gif' ? '18 8' : undefined} opacity={0.35 + index * 0.2} />)}
        {kind === 'video' && <><circle cx="80" cy="50" r="13" fill="rgba(4,8,14,0.75)" /><path d="M76 43 L88 50 L76 57 Z" fill="#e8f4f8" /></>}
      </>}
      {kind === 'svg' && <path d="M80 16 L110 33 V67 L80 84 L50 67 V33 Z M80 33 L65 59 H95 Z" fill={`url(#${id})`} fillRule="evenodd" />}
      {kind === 'audio' && Array.from({ length: 36 }, (_, index) => {
        const height = 8 + Math.abs(Math.sin(index * 0.7) * Math.cos(index * 0.23)) * 62
        return <rect key={index} x={9 + index * 4} y={50 - height / 2} width="2.4" height={height} rx="1.2" fill={`url(#${id})`} />
      })}
      {kind === 'font' && <text x="80" y="66" textAnchor="middle" fontSize="48" fontWeight="700" fill="#e8f4f8">Aa</text>}
      {kind === 'model' && <g fill="none" stroke={`url(#${id})`} strokeWidth="1.5" strokeLinejoin="round">
        <path d="M80 10 L112 38 L80 90 L48 38 Z M48 38 L80 52 L112 38 M80 10 V52 V90" />
      </g>}
    </svg>
  )
}

function Field({ label, htmlFor, required, children }: { label: string; htmlFor?: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="mum-field">
      <label className="mum-field-label" htmlFor={htmlFor}>{label}{required && <span className="mum-req">*</span>}</label>
      {children}
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="mum-addinfo-item">
      <div className="mum-field-label">{label}</div>
      <label className="mum-toggle"><IconMorphCheckbox checked={checked} onChange={event => onChange(event.target.checked)} aria-label={label} /></label>
    </div>
  )
}

/** The fields only this media type has. It always sits in the same place, under the shared fields. */
function TypeSettings({ kind, draft, patch }: { kind: Kind; draft: Draft; patch: (next: Partial<Draft>) => void }) {
  const energy = <Field label="ENERGY">
    <UnderlineDropdown value={draft.energy} onChange={value => patch({ energy: value })} options={['Low', 'Medium', 'High']} ariaLabel="Energy" menuLabel="Energy" size="compact" showDescriptions={false} />
  </Field>
  const musicalKey = <Field label="KEY">
    <UnderlineDropdown value={draft.musicalKey} onChange={value => patch({ musicalKey: value })} options={KEYS} ariaLabel="Key" menuLabel="Key" size="compact" showDescriptions={false} />
  </Field>
  const alpha = <Toggle label="HAS ALPHA" checked={draft.alpha} onChange={value => patch({ alpha: value })} />
  const loop = <Toggle label="LOOPABLE" checked={draft.loop} onChange={value => patch({ loop: value })} />
  const number = (id: string, label: string, value: string, key: 'bpm' | 'fps') => <Field label={label} htmlFor={id}>
    <DreamVizTextInput id={id} className="mum-input" type="number" placeholder="—" value={value} onChange={event => patch({ [key]: event.target.value })} />
  </Field>

  if (kind === 'svg' || kind === 'model') return <p className="ll-mu-none">{kind === 'svg' ? 'SVG files need no extra settings.' : '3D models need no extra settings. Their measurements are listed beside the preview.'}</p>
  if (kind === 'font') return <>
    <Field label="PREVIEW TEXT" htmlFor="mum-font-preview-text">
      <DreamVizTextInput id="mum-font-preview-text" className="mum-input" value={draft.previewText} onChange={event => patch({ previewText: event.target.value })} />
    </Field>
    <div className="mum-font-preview">{draft.previewText || 'Aa'}</div>
  </>
  return (
    <div className="mum-upload-grid mum-upload-metadata">
      {kind === 'audio' && <>
        <Field label="ARTIST" htmlFor="mum-track-artist"><DreamVizTextInput id="mum-track-artist" className="mum-input" placeholder="e.g. Artist Name" value={draft.artist} onChange={event => patch({ artist: event.target.value })} /></Field>
        <Field label="GENRE" htmlFor="mum-track-genre"><DreamVizTextInput id="mum-track-genre" className="mum-input" placeholder="e.g. Electronic" value={draft.genre} onChange={event => patch({ genre: event.target.value })} /></Field>
        {number('mum-track-bpm', 'BPM', draft.bpm, 'bpm')}
        {musicalKey}
      </>}
      {kind === 'video' && <>
        {number('mum-bpm', 'BPM', draft.bpm, 'bpm')}
        {musicalKey}
        {number('mum-fps', 'FPS', draft.fps, 'fps')}
        {energy}{loop}{alpha}
      </>}
      {kind === 'image' && <>{energy}{alpha}</>}
      {kind === 'gif' && <>{energy}{loop}{alpha}</>}
    </div>
  )
}

export function MediaUploadStudies() {
  // The popup does not inherit the app's root tokens (corner radius, fonts, colors).
  const [productionTokens] = useState(() => {
    const source = document.querySelector<HTMLElement>("[data-workspace-layout='floating']") ?? document.querySelector<HTMLElement>('.az-root') ?? document.documentElement
    const computed = getComputedStyle(source)
    return Object.fromEntries(Array.from(computed).filter(name => name.startsWith('--')).map(name => [name, computed.getPropertyValue(name)])) as CSSProperties
  })
  const [scene, setScene] = useState<Scene>('empty')
  const [selected, setSelected] = useState<Kind>('image')
  const [removed, setRemoved] = useState<ReadonlySet<Kind>>(() => new Set())
  const [drafts, setDrafts] = useState<Partial<Record<Kind, Draft>>>({})
  const [tagInput, setTagInput] = useState('')
  const [collectionSearch, setCollectionSearch] = useState('')
  const [dragOver, setDragOver] = useState(false)

  const show = (next: Scene) => {
    setScene(next)
    setSelected(next === 'uploading' ? 'video' : filesFor(next)[0] ?? 'image')
    setRemoved(new Set())
    setTagInput('')
  }
  const files = filesFor(scene).filter(kind => !removed.has(kind))
  const kind = files.includes(selected) ? selected : files[0]
  const spec = kind ? KINDS[kind] : null
  const draft = kind ? drafts[kind] ?? draftFor(kind) : null
  const uploading = scene === 'uploading'
  const patch = (next: Partial<Draft>) => { if (kind) setDrafts(current => ({ ...current, [kind]: { ...(current[kind] ?? draftFor(kind)), ...next } })) }
  const addTag = () => {
    const tag = tagInput.trim().toLowerCase()
    if (tag && draft && !draft.tags.includes(tag)) patch({ tags: [...draft.tags, tag] })
    setTagInput('')
  }
  const applyToAll = () => {
    if (!draft) return
    setDrafts(current => Object.fromEntries(files.map(file => [file, { ...(current[file] ?? draftFor(file)), tags: [...draft.tags], collections: [...draft.collections] }])))
  }
  const remove = () => {
    if (!kind) return
    if (files.length === 1) show('empty')
    else setRemoved(current => new Set(current).add(kind))
  }
  const drop = (event: DragEvent) => {
    event.preventDefault()
    setDragOver(false)
    const file = event.dataTransfer?.files[0]
    show(file ? sceneForFile(file.name) : 'image')
  }

  return (
    <div className="ll-mu" style={productionTokens} data-theme="dark" aria-label="Media upload popover redesign">
      <style>{appearance.replaceAll(':root', ':scope') + modalStyles + dropdownStyles + styles}</style>
      <header className="ll-mu-intro">
        <h2>Media upload popover — redesign</h2>
        <p>Pick a state, or start on Empty and use Browse Files. Sample data: nothing is read or uploaded.</p>
      </header>
      <UnderlineTabs tabs={SCENES} activeTab={scene} onChange={show} ariaLabel="Popover state" className="ll-mu-states" />

      <div className="mum-modal mum-modal--upload ll-mu-dialog" role="dialog" aria-label="Media Upload mockup">
        <div className="mum-header">
          <div className="ll-mu-heading">
            <div className="mum-title"><AppIcon kind="upload" className="mum-title-icon" />MEDIA UPLOAD</div>
            {spec && <span className="ll-mu-type">{spec.label}</span>}
          </div>
          <button type="button" className="mum-close" aria-label="Close" onClick={() => show('empty')}><AppIcon kind="close" size={14} /></button>
        </div>

        <div className="ll-mu-body">
          {!kind || !spec || !draft ? (
            <div
              className={`mum-dropzone ll-mu-drop${dragOver ? ' mum-dropzone--over' : ''}`}
              onDragOver={event => { event.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={drop}
            >
              <div className="mum-dropzone-full">
                <span className="ll-mu-drop-glyph"><AppIcon kind="cloudUpload" size={46} color="currentColor" /></span>
                <div className="mum-drop-label">Drag &amp; Drop Media Here</div>
                <div className="mum-drop-or">or</div>
                <button type="button" className="mum-browse-btn" onClick={() => show('image')}>Browse Files</button>
                <ul className="ll-mu-formats">
                  {FORMATS.map(format => <li key={format.name}>
                    <AppIcon kind={format.icon} size={18} color="currentColor" />
                    <strong>{format.name}</strong>
                    <span>{format.types}</span>
                    <em>{format.limit}</em>
                  </li>)}
                </ul>
              </div>
            </div>
          ) : (
            <div className="ll-mu-loaded" key={scene}>
              <div className="ll-mu-main">
                <aside className="ll-mu-file" key={kind} aria-label="File">
                  <div className="ll-mu-preview"><Art kind={kind} /></div>
                  <div className="ll-mu-filename" title={spec.fileName}>{spec.fileName}</div>
                  <dl className="ll-mu-facts">
                    {spec.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                  </dl>
                </aside>

                <div className="mum-right ll-mu-form">
                  <div className="ll-mu-row ll-mu-row--identity">
                    <Field label="TITLE" htmlFor="mum-title">
                      <DreamVizTextInput id="mum-title" className="mum-input" value={draft.title} onChange={event => patch({ title: event.target.value })} />
                    </Field>
                    <Field label="MEDIA ROLE" required>
                      <UnderlineDropdown value={draft.role} disabled={spec.roles.length === 1} onChange={value => patch({ role: value })} options={spec.roles} ariaLabel="Media role" menuLabel="Media role" size="compact" showDescriptions={false} />
                    </Field>
                  </div>

                  <Field label="DESCRIPTION" htmlFor="mum-description">
                    <textarea id="mum-description" className="dv-text-input mum-textarea" rows={2} placeholder="Describe this media…" value={draft.description} onChange={event => patch({ description: event.target.value })} />
                  </Field>

                  <div className="ll-mu-row">
                    <Field label="TAGS" htmlFor="mum-tags-input">
                      <DreamVizTextInput
                        id="mum-tags-input"
                        className="mum-chip-input"
                        placeholder="Type to add tags…"
                        value={tagInput}
                        onChange={event => setTagInput(event.target.value)}
                        onKeyDown={event => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addTag() } }}
                        onBlur={addTag}
                      />
                      <div className="ll-mu-chips">
                        {draft.tags.map(tag => <TagPill key={tag} label={tag} removeLabel="Remove tag" onRemove={() => patch({ tags: draft.tags.filter(item => item !== tag) })} />)}
                      </div>
                    </Field>
                    <Field label="COLLECTIONS">
                      <Dropdown
                        searchable
                        searchValue={collectionSearch}
                        onSearchChange={setCollectionSearch}
                        value={null}
                        onChange={value => { if (value && !draft.collections.includes(value)) patch({ collections: [...draft.collections, value] }); setCollectionSearch('') }}
                        options={COLLECTIONS.filter(name => !draft.collections.includes(name) && name.toLowerCase().includes(collectionSearch.toLowerCase())).map(name => ({ value: name, label: name }))}
                        placeholder="Add to a collection…"
                        ariaLabel="Collections"
                        className="mum-collections-dropdown dv-underline-dropdown"
                        showDescriptions={false}
                      />
                      <div className="ll-mu-chips">
                        {draft.collections.map(name => <TagPill key={name} label={name} removeLabel="Remove collection" onRemove={() => patch({ collections: draft.collections.filter(item => item !== name) })} />)}
                      </div>
                    </Field>
                  </div>

                  <section className="ll-mu-settings" key={kind} aria-label={spec.settingsTitle}>
                    <div className="mum-field-label ll-mu-section">
                      {spec.settingsTitle}
                      {kind === 'audio' && <span className="mum-analyzing"> — BPM and key detected from the file</span>}
                    </div>
                    <TypeSettings kind={kind} draft={draft} patch={patch} />
                  </section>
                </div>
              </div>

              <div className="ll-mu-strip" aria-label="Files to upload">
                <span className="ll-mu-count">{files.length} file{files.length === 1 ? '' : 's'}</span>
                <div className="ll-mu-thumbs">
                  {files.map(file => <button
                    key={file}
                    type="button"
                    className="ll-mu-thumb"
                    aria-pressed={file === kind}
                    aria-label={`Edit details for ${KINDS[file].fileName}${uploading ? `, ${UPLOAD_STATUS[file]}` : ''}`}
                    title={KINDS[file].fileName}
                    data-status={uploading ? UPLOAD_STATUS[file] : undefined}
                    onClick={() => { setSelected(file); setTagInput('') }}
                  >
                    <Art kind={file} />
                    {uploading && UPLOAD_STATUS[file] === 'done' && <span className="ll-mu-done"><AppIcon kind="check" size={12} color="currentColor" /></span>}
                  </button>)}
                  <button type="button" className="ll-mu-thumb ll-mu-thumb--add" aria-label="Add more media" title="Add more media" disabled={uploading} onClick={() => show('batch')}>
                    <AppIcon kind="plus" size={16} color="currentColor" />
                  </button>
                </div>
                <IconChipButton icon={<AppIcon kind="delete" size={16} color="currentColor" />} disabled={uploading} onClick={remove}>Remove this file</IconChipButton>
                <IconChipButton icon={<AppIcon kind="clearAll" size={16} color="currentColor" />} disabled={uploading} onClick={() => show('empty')}>Clear all files</IconChipButton>
              </div>
            </div>
          )}
        </div>

        <div className="mum-footer ll-mu-footer">
          <div className="ll-mu-footer-lead">
            {uploading ? (
              <div className="mum-progress" aria-label="Uploaded 1 of 3 files">
                <div className="mum-progress-bar" style={{ width: '33%' }} />
                <span>1 / 3</span>
              </div>
            ) : files.length > 1 && <IconChipButton labeled onClick={applyToAll}>Apply tags &amp; collections to all</IconChipButton>}
          </div>
          <IconChipButton labeled onClick={() => show('empty')}>{uploading ? 'Cancel Upload' : 'Cancel'}</IconChipButton>
          <IconChipButton labeled tone="primary" disabled={files.length === 0 || uploading} onClick={() => show('uploading')}>
            {uploading ? 'Uploading…' : files.length === 0 ? 'Upload' : `Upload ${files.length} file${files.length === 1 ? '' : 's'}`}
          </IconChipButton>
        </div>
      </div>

      <dl className="ll-mu-notes">
        <div><dt>One place for every input</dt><dd>Left is what the file is (read-only). Right is what you say about it: Title, Media Role, Description, Tags, Collections in that order for every type, then the type's own settings.</dd></div>
        <div><dt>Nothing before a file</dt><dd>The popover opens as a drop target. Fields animate in once a file is added.</dd></div>
        <div><dt>One size</dt><dd>880 × 600 in every state. Extra files go in the strip along the bottom.</dd></div>
        <div><dt>Needs new data work</dt><dd>Description, Tags and Collections on audio, and Description on fonts, are not saved by today's upload.</dd></div>
      </dl>
    </div>
  )
}
