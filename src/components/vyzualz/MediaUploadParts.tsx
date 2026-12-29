import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AppIcon } from '../shared/icons/AppIcon'
import { IconChipButton } from './react/controls/IconChipButton'

// The upload dialog's fixed furniture: the empty drop target, the read-only file panel and the strip of queued files.

/** What a queued file looks like, in the preview and in the strip. */
export type UploadArtSource =
  | { kind: 'image'; url: string | null }
  | { kind: 'video'; url: string | null }
  | { kind: 'audio'; peaks?: readonly number[] }
  | { kind: 'font'; family?: string }
  | { kind: 'model'; url: string | null }

/**
 * Object URLs the dialog owns for the given files. The upload queue releases its own URL as each file finishes,
 * while the dialog is still showing that file.
 */
export function useFileUrls(files: readonly File[]): ReadonlyMap<File, string> {
  const cache = useRef(new Map<File, string>())
  const [urls, setUrls] = useState<ReadonlyMap<File, string>>(() => new Map())
  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return
    const map = cache.current
    let changed = false
    for (const file of files) if (!map.has(file)) { map.set(file, URL.createObjectURL(file)); changed = true }
    for (const [file, url] of map) if (!files.includes(file)) { URL.revokeObjectURL(url); map.delete(file); changed = true }
    if (changed) setUrls(new Map(map))
  }, [files])
  useEffect(() => () => {
    cache.current.forEach(url => URL.revokeObjectURL(url))
    cache.current.clear()
  }, [])
  return urls
}

function Waveform({ peaks }: { peaks: readonly number[] }) {
  const gradient = useId()
  return (
    <svg className="mum-upload-art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="160" y2="100">
          <stop offset="0" stopColor="#1fd6ff" />
          <stop offset="1" stopColor="#8b3ff0" />
        </linearGradient>
      </defs>
      {peaks.map((peak, index) => {
        const height = 4 + peak * 66
        return <rect key={index} x={9 + index * (142 / peaks.length)} y={50 - height / 2} width="2.4" height={height} rx="1.2" fill={`url(#${gradient})`} />
      })}
    </svg>
  )
}

export function UploadArt({ art }: { art: UploadArtSource }) {
  if (art.kind === 'audio') {
    return art.peaks?.length
      ? <Waveform peaks={art.peaks} />
      : <span className="mum-upload-glyph"><AppIcon kind="music" size={22} color="currentColor" /></span>
  }
  if (art.kind === 'font') {
    return <span className="mum-upload-glyph mum-upload-glyph--font" style={art.family ? { fontFamily: `"${art.family}", sans-serif` } : undefined}>Aa</span>
  }
  if (!art.url) {
    return <span className="mum-upload-glyph"><AppIcon kind={art.kind === 'model' ? 'layers' : art.kind === 'video' ? 'play' : 'image'} size={22} color="currentColor" /></span>
  }
  return (
    <>
      <img className="mum-upload-art" src={art.url} alt="" />
      {art.kind === 'video' && <span className="mum-upload-play" aria-hidden="true"><AppIcon kind="play" size={14} color="currentColor" /></span>}
    </>
  )
}

/** The model's drawn thumbnail, with a placeholder while the file is being checked or when nothing could be drawn. */
export function ModelUploadPreview({ name, thumbnailUrl, checking }: { name: string; thumbnailUrl: string | null; checking: boolean }) {
  const [imageStatus, setImageStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const loading = checking || (thumbnailUrl !== null && imageStatus === 'loading')
  const showImage = thumbnailUrl !== null && imageStatus === 'ready'

  return (
    <div className="mum-upload-preview mum-model-preview-frame" role="group" aria-label="Model preview" aria-busy={loading}>
      {thumbnailUrl && (
        <img
          className="mum-model-thumb"
          src={thumbnailUrl}
          alt={`Preview of ${name}`}
          hidden={!showImage}
          onLoad={() => setImageStatus('ready')}
          onError={() => setImageStatus('failed')}
        />
      )}
      {!loading && !showImage && (
        <div className="mum-model-preview-placeholder mum-font-note">
          <AppIcon kind="layers" size={20} />
          Preview unavailable
        </div>
      )}
    </div>
  )
}

/** The left side: what the file is. Nothing here can be edited. */
export function UploadFilePanel({ fileName, preview, facts, children }: {
  fileName: string
  preview: ReactNode
  facts: ReadonlyArray<readonly [label: string, value: string]>
  /** Problems and warnings about this file. */
  children?: ReactNode
}) {
  return (
    <aside className="mum-upload-file" aria-label="File">
      {preview}
      <div className="mum-upload-filename" title={fileName}>{fileName}</div>
      <dl className="mum-upload-facts">
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd title={value}>{value}</dd></div>)}
      </dl>
      {children}
    </aside>
  )
}

export interface UploadStripFile {
  id: string
  name: string
  art: UploadArtSource
  status?: 'ready' | 'uploading' | 'done' | 'error'
  /** Read out with the file's name, for example "Uploading original…". */
  statusLabel?: string
}

export function UploadFileStrip({ files, selectedId, uploading, onSelect, onAdd, onRemove, onClear }: {
  files: readonly UploadStripFile[]
  selectedId: string | undefined
  uploading: boolean
  onSelect: (id: string) => void
  onAdd: () => void
  onRemove: () => void
  onClear: () => void
}) {
  return (
    <div className="mum-upload-strip" aria-label="Files to upload">
      <span className="mum-upload-count">{files.length} file{files.length === 1 ? '' : 's'}</span>
      <div className="mum-upload-thumbs">
        {files.map(file => (
          <button
            key={file.id}
            type="button"
            className="mum-upload-thumb"
            aria-pressed={file.id === selectedId}
            aria-label={`Edit details for ${file.name}${file.statusLabel ? `, ${file.statusLabel}` : ''}`}
            title={file.statusLabel ? `${file.name} — ${file.statusLabel}` : file.name}
            data-status={file.status}
            onClick={() => onSelect(file.id)}
          >
            <UploadArt art={file.art} />
            {file.status === 'done' && <span className="mum-upload-mark"><AppIcon kind="check" size={12} color="currentColor" /></span>}
            {file.status === 'error' && <span className="mum-upload-mark mum-upload-mark--error"><AppIcon kind="close" size={10} color="currentColor" /></span>}
          </button>
        ))}
        <button type="button" className="mum-upload-thumb mum-upload-thumb--add" aria-label="Add more media" title="Add more media" disabled={uploading} onClick={onAdd}>
          <AppIcon kind="plus" size={16} color="currentColor" />
        </button>
      </div>
      <IconChipButton icon={<AppIcon kind="delete" size={16} color="currentColor" />} disabled={uploading} onClick={onRemove}>Remove this file</IconChipButton>
      <IconChipButton icon={<AppIcon kind="clearAll" size={16} color="currentColor" />} disabled={uploading} onClick={onClear}>Clear all files</IconChipButton>
    </div>
  )
}

const FORMATS = [
  { icon: 'image', name: 'Images', types: 'PNG · JPG · WEBP · GIF · SVG', limit: 'up to 5 GB' },
  { icon: 'play', name: 'Video', types: 'MP4 · MOV · WEBM', limit: 'up to 5 GB' },
  { icon: 'music', name: 'Audio', types: 'MP3 · WAV · AIFF · FLAC · OGG · M4A', limit: 'up to 5 GB' },
  { icon: 'font', name: 'Fonts', types: 'TTF · OTF', limit: 'up to 2 MB' },
  { icon: 'layers', name: '3D Models', types: 'GLB · glTF · FBX · OBJ · STL · PLY', limit: 'up to 64 MB' },
] as const

/** Before any file: a drop target and what it takes. */
export function UploadEmptyState({ audioOnly, dragOver, onBrowse }: { audioOnly: boolean; dragOver: boolean; onBrowse: () => void }) {
  const formats = audioOnly ? FORMATS.filter(format => format.name === 'Audio') : FORMATS
  return (
    <div className={`mum-dropzone mum-upload-drop${dragOver ? ' mum-dropzone--over' : ''}`}>
      <div className="mum-dropzone-full">
        <span className="mum-upload-drop-glyph"><AppIcon kind="cloudUpload" size={46} color="currentColor" /></span>
        <div className="mum-drop-label">Drag &amp; Drop Media Here</div>
        <div className="mum-drop-or">or</div>
        <button type="button" className="mum-browse-btn" onClick={onBrowse}>Browse Files</button>
        <ul className="mum-upload-formats" data-count={formats.length}>
          {formats.map(format => (
            <li key={format.name}>
              <AppIcon kind={format.icon} size={18} color="currentColor" />
              <strong>{format.name}</strong>
              <span>{format.types}</span>
              <em>{format.limit}</em>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
