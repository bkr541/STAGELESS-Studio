import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { useEffect, useRef, useState } from 'react'
import { presetArtworkBackdrop } from '../../../components/vyzualz/presetManager/PresetLibraryCard'
import type { PresetManagerRecord } from '../../../components/vyzualz/presetManager/presetManagerCatalog'
import { ReactPresetArtwork, ReactPresetCard } from '../../../components/vyzualz/react/ReactPresetCard'
import { STATUS_LABELS, type AdminPreset } from './presetAdmin'

/** The status as a small chip, in the status's own colour (and always in words, never colour alone). */
export function StatusBadge({ status }: { status: AdminPreset['status'] }) {
  const key = status ?? 'unset'
  return <span className="adm-status" data-status={key}>{STATUS_LABELS[key]}</span>
}

/** Shown beside the status while the preset's off switch is on. */
export function SwitchedOffBadge() {
  return <span className="adm-status" data-status="off" title="Switched off: no user can see or use this scene">Off</span>
}

/** The preset as users will see it once the admin's edits are saved: the stored record with the name, description, category and tags of the edit applied. */
export interface ShownPreset { record: PresetManagerRecord; name: string; description: string }

interface CardProps {
  preset: AdminPreset
  shown: ShownPreset
  active: boolean
  checked: boolean
  /** The admin has changes to this preset that are not saved yet. */
  changed: boolean
  onSelect: () => void
  onToggleChecked: () => void
}

/**
 * A preset as a poster tile: the same card the app's preset grids use, with its artwork, its name, the status as the card's chip, "Modified" while it has
 * unsaved changes, and a round button at the top right that adds it to (or removes it from) the bulk selection.
 */
export function AdminPresetTile({ preset, shown, active, checked, changed, onSelect, onToggleChecked }: CardProps) {
  return (
    <div className="adm-tile" data-checked={checked || undefined} data-status={preset.status ?? 'unset'} data-preset-id={preset.record.id}>
      <ReactPresetCard
        id={shown.record.sourceId}
        title={shown.name}
        description={shown.description}
        backdrop={presetArtworkBackdrop(shown.record)}
        chips={[{ label: STATUS_LABELS[preset.status ?? 'unset'] }, ...(preset.disabled ? [{ label: 'Off' }] : [])]}
        isActive={active}
        isModified={changed}
        activateLabel={`Select ${shown.name}`}
        onActivate={onSelect}
        secondaryActions={[{
          id: 'select', iconOnly: true, pressed: checked, label: `${checked ? 'Deselect' : 'Select'} ${shown.name} for bulk actions`, title: checked ? 'Remove from the selection' : 'Add to the selection',
          onSelect: onToggleChecked,
        }]}
      />
    </div>
  )
}

/**
 * How long a row must stay on screen before its thumbnail is drawn, so rows that only pass by during a fast scroll never start drawing theirs. A shipped image is cheap
 * and appears quickly; a live thumbnail (PixGrid scenes) is drawn by a WebGL renderer that can hold the page for a second or more per scene, so it waits until the scroll rests.
 */
const IMAGE_THUMBNAIL_DELAY_MS = 200
const LIVE_THUMBNAIL_DELAY_MS = 700

/**
 * The row's thumbnail, drawn once the row has been showing in the viewport for a moment; until then an empty frame of the same size holds the place. The wait only runs
 * while the row is actually visible (the list keeps a few rows above and below the screen mounted, and those must not draw theirs).
 */
function RowThumbnail({ record }: { record: PresetManagerRecord }) {
  const [drawn, setDrawn] = useState(false)
  const holder = useRef<HTMLSpanElement | null>(null)
  const backdrop = presetArtworkBackdrop(record)
  const delay = backdrop ? LIVE_THUMBNAIL_DELAY_MS : IMAGE_THUMBNAIL_DELAY_MS
  useEffect(() => {
    const element = holder.current
    if (!element) return
    let timer = 0
    const start = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setDrawn(true), delay) }
    if (typeof IntersectionObserver !== 'function') { start(); return () => window.clearTimeout(timer) }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) start(); else window.clearTimeout(timer) }, { threshold: 0 })
    observer.observe(element)
    return () => { observer.disconnect(); window.clearTimeout(timer) }
  }, [delay])
  return drawn
    ? <ReactPresetArtwork appearance="frame" id={record.sourceId} backdrop={backdrop} className="adm-thumb" />
    : <span ref={holder} className="rv-preset-spotlight-thumb rv-preset-spotlight-thumb--frame adm-thumb" aria-hidden="true" />
}

/** The id of the scene drawer, which the details button in each row opens. */
export const CATALOG_DETAILS_ID = 'adm-catalog-details'

/**
 * A preset as a table row, like a user in the User Accounts table: the bulk-selection checkbox, the preset's artwork with its name and "engine · category"
 * ("Modified" while it has unsaved changes), then engine, category, status and traits. Clicking anywhere on the row, or its details button, opens it in the drawer.
 */
export function AdminPresetTableRow({ preset, shown, active, checked, changed, traitLabels, detailsShown, onSelect, onToggleChecked }: CardProps & { traitLabels: readonly string[]; detailsShown: boolean }) {
  const record = shown.record
  const traits = traitLabels.join(', ')
  return (
    <tr className={active ? 'is-selected' : undefined} data-checked={checked || undefined} data-status={preset.status ?? 'unset'} data-preset-id={preset.record.id} onClick={onSelect}>
      <td className="adm-cell-check" onClick={event => event.stopPropagation()}>
        <input className="adm-checkbox" type="checkbox" checked={checked} onChange={onToggleChecked} aria-label={`Select ${shown.name} for bulk actions`} />
      </td>
      <td className="adm-cell-scene">
        <button type="button" className="adm-row-button adm-identity" aria-pressed={active} aria-label={`Select ${shown.name}`} onClick={event => { event.stopPropagation(); onSelect() }}>
          <RowThumbnail record={record} />
          <span className="adm-identity-text">
            <strong className="adm-row-name" title={shown.name}>{shown.name}</strong>
            <small>{record.engineName} · {record.category}{changed && <span className="adm-modified" title="Has changes that are not saved yet">Modified</span>}</small>
          </span>
        </button>
      </td>
      <td>{record.engineName}</td>
      <td className="adm-ellipsis" title={record.category}>{record.category}</td>
      <td><span className="adm-status-cell"><StatusBadge status={preset.status} />{preset.disabled && <SwitchedOffBadge />}</span></td>
      <td className="adm-cell-traits" title={traits || undefined}>{traitLabels.length > 0 ? <span className="adm-trait-tags">{traitLabels.map(label => <span key={label} className="adm-trait-tag">{label}</span>)}</span> : <span className="adm-cell-empty">—</span>}</td>
      <td className="adm-cell-actions" onClick={event => event.stopPropagation()}>
        <button type="button" className="adm-row-action" aria-expanded={detailsShown} aria-controls={detailsShown ? CATALOG_DETAILS_ID : undefined}
          aria-label={`Show details for ${shown.name}`} title="Show details" onClick={onSelect}>
          <AppIcon kind="more" size={16} color="currentColor" aria-hidden="true" />
        </button>
      </td>
    </tr>
  )
}
