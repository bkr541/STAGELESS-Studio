import { useEffect, useState } from 'react'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import type { Cinema2PresetId } from '../../../components/vyzualz/cinema2'
import { presetArtworkBackdrop, PresetLibraryCard } from '../../../components/vyzualz/presetManager/PresetLibraryCard'
import { Cinema2Stage } from '../../../components/vyzualz/react/Cinema2Stage'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { ReactPresetArtwork, ReactPresetCard } from '../../../components/vyzualz/react/ReactPresetCard'
import { StatusBadge, SwitchedOffBadge, type ShownPreset } from './PresetCatalogCards'
import type { AdminPreset } from './presetAdmin'

const CAN_HOST_CINEMA2_STAGE = typeof window !== 'undefined' && 'WebGL2RenderingContext' in window
const NOOP = () => undefined

interface SummaryProps {
  preset: AdminPreset
  shown: ShownPreset
  /** The admin has unsaved changes to this preset. */
  changed: boolean
  active?: boolean
}

/**
 * The top of the scene drawer's Overview: what the preset looks like (its artwork, or, for a Cinema 2.0 preset, the real preset running once the admin starts
 * it, never on its own, so moving down 150 presets stays quiet), with its status. Mount it with the preset's id as its key so the live preview stops when the
 * selection moves.
 */
export function PresetCatalogSummary({ preset, shown, changed, active = true }: SummaryProps) {
  const [live, setLive] = useState(false)
  useEffect(() => { if (!active) setLive(false) }, [active])
  const record = shown.record
  const canPlay = record.activation === 'cinema2' && CAN_HOST_CINEMA2_STAGE

  return (
    <div className="adm-summary" role="group" aria-label={`${shown.name} preview`}>
      <div className="adm-preview-visual">
        {active && live && canPlay
          ? <div className="pmv-preview-live"><Cinema2Stage presetId={record.sourceId as Cinema2PresetId} /></div>
          : <ReactPresetArtwork appearance="frame" id={record.sourceId} backdrop={presetArtworkBackdrop(record)} className="adm-preview-art" />}
        {canPlay && (
          <IconChipButton className="adm-preview-play" tone={live ? 'primary' : 'default'} aria-pressed={live} onClick={() => setLive(value => !value)}
            icon={<AppIcon kind={live ? 'pause' : 'play'} size={12} color="currentColor" />}>{live ? 'Stop live preview' : 'Play live preview'}</IconChipButton>
        )}
      </div>
      <div className="adm-preview-title">
        <StatusBadge status={preset.status} />
        {preset.disabled && <SwitchedOffBadge />}
        {changed && <span className="adm-modified" title="Has changes that are not saved yet">Modified</span>}
      </div>
    </div>
  )
}

/**
 * The same two cards users see in their preset lists, with the admin's unsaved name and description applied, so an edit can be judged before it is saved.
 */
export function PresetInAppCards({ shown }: { shown: ShownPreset }) {
  const record = shown.record
  return (
    <div className="adm-inapp" role="group" aria-label={`${shown.name} as users see it`}>
      <section aria-label="In the scene library">
        <h3 className="adm-inapp-title">In the scene library</h3>
        <div className="adm-inapp-list"><PresetLibraryCard preset={record} active={false} favorite={false} onSelect={NOOP} onToggleFavorite={NOOP} /></div>
      </section>
      <section aria-label="In the scene grid">
        <h3 className="adm-inapp-title">In the scene grid</h3>
        <div className="adm-inapp-grid">
          <ReactPresetCard id={record.sourceId} title={shown.name} description={shown.description} backdrop={presetArtworkBackdrop(record)} activateLabel={`${shown.name} as shown in the grid`} onActivate={NOOP} />
        </div>
      </section>
      <p className="adm-muted">Shown with your unsaved name and description. Category and tags are not shown on these cards.</p>
    </div>
  )
}
