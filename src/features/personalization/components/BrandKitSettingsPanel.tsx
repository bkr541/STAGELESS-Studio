import { ToggleRow, TextInputRow, SelectRow } from '../../../components/vyzualz/react/ReactControlRows'
import { DualRailCollapsible, DualRailNestedScope } from '../../../components/vyzualz/react/DualRailCollapsible'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { UnderlineTabs } from '../../../components/vyzualz/react/controls/UnderlineTabs'
import { ContextActionMenu, type ContextActionMenuItem } from '../../../components/vyzualz/context-menu/ContextActionMenu'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { getProfile } from '../../../lib/profileDb'
import { createSignedMediaUrl } from '../../../lib/mediaDb'
import { useMediaStore } from '../../../stores/mediaStore'
import type {
  BrandKit,
  BrandKitAssetWithMedia,
  BrandPaletteAnalysis,
  BrandPaletteCandidateId,
} from '../BrandKitTypes'
import { BRAND_PALETTE_CANDIDATE_IDS } from '../BrandKitTypes'
import { DEFAULT_BRAND_PALETTE } from '../brandKitNormalization'
import { serializeBrandKitExport, useBrandKitStore } from '../brandKitStore'
import {
  PALETTE_EXTRACTION_ALGORITHM_VERSION,
  extractPaletteFromImageFile,
} from '../paletteExtraction'
import { BRAND_ASSET_ROLE_LABELS, BrandKitAssetsEditor } from './BrandKitAssetsEditor'
import { BrandPersonalizationDiagnostics } from './BrandPersonalizationDiagnostics'
import { BRAND_KIT_ENGINES, BRAND_KIT_MODE_LABELS, BrandKitEngineControls, effectiveBrandKitEngineRule } from './BrandKitEngineControls'
import { BrandKitPaletteEditor } from './BrandKitPaletteEditor'

const CANDIDATE_LABELS: Record<BrandPaletteCandidateId, string> = {
  faithful: 'Faithful',
  stageVibrant: 'Stage-vibrant',
  highContrast: 'High-contrast',
}

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return 'Not yet'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString()
}


function ExtractedPalettePanel({
  analysis,
  selectedCandidate,
  analysisState,
  sourceName,
  onSelectCandidate,
  onRestore,
  onReanalyze,
}: {
  analysis: BrandPaletteAnalysis | null
  selectedCandidate: BrandPaletteCandidateId
  analysisState: 'idle' | 'analyzing' | 'error'
  sourceName: string | null
  onSelectCandidate: (id: BrandPaletteCandidateId) => void
  onRestore: () => void
  onReanalyze: () => void
}) {
  return (
    <div className="bk-analysis-panel">
      <div className="bk-section-heading">
        <div>
          <h3>Palette extraction</h3>
          <p>{sourceName ? `Source: ${sourceName}` : 'Choose a palette-source asset to extract colors.'}</p>
        </div>
        <IconChipButton type="button" onClick={onReanalyze} disabled={!sourceName || analysisState === 'analyzing'}>
          {analysisState === 'analyzing' ? 'Analyzing…' : 'Re-run analysis'}
        </IconChipButton>
      </div>
      {analysisState === 'error' && (
        <div className="bk-inline-warning" role="alert">
          Palette analysis failed. Your manual palette remains available and unchanged.
        </div>
      )}
      {analysis ? (
        <>
          <div className="bk-analysis-meta">
            <span>Algorithm {analysis.metadata.algorithmVersion}</span>
            <span>Analyzed {formatTimestamp(analysis.metadata.analyzedAt)}</span>
            <span>{analysis.metadata.sampledPixels.toLocaleString()} sampled pixels</span>
          </div>
          <div className="bk-extracted-swatches" aria-label="Extracted color swatches">
            {analysis.swatches.map(swatch => (
              <div key={`${swatch.hex}-${swatch.population}`} className="bk-extracted-swatch">
                <span style={{ background: swatch.hex }} aria-hidden="true" />
                <strong>{swatch.hex}</strong>
                <small>{Math.round(swatch.weight * 100)}%</small>
              </div>
            ))}
          </div>
          <div className="bk-candidate-grid">
            {BRAND_PALETTE_CANDIDATE_IDS.map(id => {
              const palette = analysis.candidates[id]
              const selected = selectedCandidate === id
              return (
                <IconChipButton
                  key={id}
                  type="button"
                  className={`bk-candidate${selected ? ' bk-candidate--selected' : ''}`}
                  tone={selected ? 'primary' : 'default'}
                  aria-pressed={selected}
                  onClick={() => onSelectCandidate(id)}
                >
                  <strong>{CANDIDATE_LABELS[id]}</strong>
                  <span className="bk-candidate-swatches" aria-hidden="true">
                    {Object.values(palette).map((color, index) => <i key={index} style={{ background: color }} />)}
                  </span>
                </IconChipButton>
              )
            })}
          </div>
          {analysis.metadata.warnings.map(warning => <div key={warning} className="bk-inline-warning">{warning}</div>)}
          <IconChipButton type="button" onClick={onRestore}>Restore colors from {CANDIDATE_LABELS[selectedCandidate]}</IconChipButton>
        </>
      ) : (
        <div className="bk-state">No extraction snapshot yet. You can still create and save a manual semantic palette.</div>
      )}
    </div>
  )
}


type BrandKitTab = 'overview' | 'assets' | 'palette' | 'engines'
const BRAND_KIT_TABS: ReadonlyArray<{ id: BrandKitTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'assets', label: 'Assets' },
  { id: 'palette', label: 'Palette' },
  { id: 'engines', label: 'Engines' },
]

/** This kit's own cloud state; the library cards and the detail footer read it independently of every other kit. */
function KitSyncStatus({ kit, isActive }: { kit: BrandKit; isActive: boolean }) {
  const { entry, loading, error, usingCachedActiveKit, refresh, clearError } = useBrandKitStore(useShallow(state => ({
    entry: state.kitSync[kit.id],
    loading: state.loading,
    error: state.error,
    usingCachedActiveKit: state.usingCachedActiveKit,
    refresh: state.refresh,
    clearError: state.clearError,
  })))
  const failed = entry?.status === 'error' || Boolean(error && !entry)
  const label = loading ? 'Loading from cloud'
    : entry?.status === 'syncing' ? 'Syncing changes'
      : entry?.status === 'error' ? 'Sync failed'
        : usingCachedActiveKit && isActive ? 'Using cached Brand Kit'
          : entry?.status === 'synced' ? 'Cloud synced'
            : 'Not synced'
  const detail = entry?.error ?? (failed ? error : null)
  // The routine states (Cloud synced, Last synced, Syncing, Not synced) are not shown; a failure still is, with its Retry.
  if (!failed) return null
  return (
    <div className={`bk-sync-status vsm-settings-detail${failed ? ' vsm-settings-detail--error' : ''}`} role="status" aria-live="polite">
      <span className={`bk-sync-dot bk-sync-dot--${failed ? 'error' : entry?.status === 'syncing' || loading ? 'syncing' : entry?.status === 'synced' ? 'synced' : 'idle'}`} aria-hidden="true" />
      <span>{label}</span>
      {(detail || entry?.lastSyncedAt) && <span>{detail ?? `Last synced ${formatTimestamp(entry?.lastSyncedAt)}`}</span>}
      {failed && (
        <IconChipButton type="button" onClick={() => { clearError(); void refresh() }}>
          Retry
        </IconChipButton>
      )}
    </div>
  )
}

/** Renders the selected kit's identity from its own palette, so edits show here before (or without) the kit driving the performance. */
function BrandPreview({ kit, isActive }: { kit: BrandKit; isActive: boolean }) {
  const { palette } = kit
  return (
    <div
      className="bk-preview"
      style={{ background: `color-mix(in srgb, ${palette.background} 78%, ${palette.primary} 10%)`, color: palette.text }}
      aria-label={`${kit.name} brand preview`}
    >
      <h2 id="bk-detail-heading" className="bk-preview-name" style={{ color: palette.primary }}>{kit.name}</h2>
      <span className="bk-preview-bars" aria-hidden="true">
        {[palette.primary, palette.secondary, palette.accent, palette.highlight].map((color, index) => <i key={index} style={{ background: color }} />)}
      </span>
      <span className="bk-preview-caption">{isActive ? 'Live Brand Preview' : 'Brand Preview · not active in your performance'}</span>
    </div>
  )
}

function OverviewSummaryRow({ label, value }: { label: string; value: string }) {
  return <div className="bk-summary-row"><dt>{label}</dt><dd>{value}</dd></div>
}

function downloadKitExport(kit: BrandKit, assets: BrandKitAssetWithMedia[]) {
  const blob = new Blob([JSON.stringify(serializeBrandKitExport(kit, assets), null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${kit.name.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'brand-kit'}.brand-kit.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function BrandKitSettingsPanel() {
  const {
    currentUserId,
    kits,
    activeKit,
    assetsByKitId,
    loadingAssetsForKitId,
    loading,
    syncing,
    kitSync,
    createKit,
    updateKit,
    deleteKit,
    duplicateKit,
    activateKit,
    loadAssetsForKit,
  } = useBrandKitStore(useShallow(state => ({
    currentUserId: state.currentUserId,
    kits: state.kits,
    activeKit: state.activeKit,
    assetsByKitId: state.assetsByKitId,
    loadingAssetsForKitId: state.loadingAssetsForKitId,
    loading: state.loading,
    syncing: state.syncing,
    kitSync: state.kitSync,
    createKit: state.createKit,
    updateKit: state.updateKit,
    deleteKit: state.deleteKit,
    duplicateKit: state.duplicateKit,
    activateKit: state.activateKit,
    loadAssetsForKit: state.loadAssetsForKit,
  })))
  const { items, updateMediaMetadata } = useMediaStore(useShallow(state => ({
    items: state.items,
    updateMediaMetadata: state.updateMediaMetadata,
  })))
  const [selectedKitId, setSelectedKitId] = useState<string | null>(activeKit?.id ?? kits[0]?.id ?? null)
  const [tab, setTab] = useState<BrandKitTab>('overview')
  const [suggestedName, setSuggestedName] = useState('My Brand Kit')
  const [creating, setCreating] = useState(false)
  const [newKitName, setNewKitName] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renameDraft, setRenameDraft] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const [menuAnchor, setMenuAnchor] = useState<{ x: number; y: number } | null>(null)
  const [selectedCandidate, setSelectedCandidate] = useState<BrandPaletteCandidateId>('faithful')
  const [selectedSourceAssetId, setSelectedSourceAssetId] = useState<string | null>(null)
  const [analysisState, setAnalysisState] = useState<'idle' | 'analyzing' | 'error'>('idle')
  const [notice, setNotice] = useState<string | null>(null)
  const newNameInputRef = useRef<HTMLInputElement>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)

  const kit = useMemo(
    () => kits.find(candidate => candidate.id === selectedKitId) ?? activeKit ?? kits[0] ?? null,
    [kits, selectedKitId, activeKit],
  )
  const kitId = kit?.id ?? null
  const isActive = Boolean(kit && activeKit?.id === kit.id)
  const assets = useMemo(
    () => kitId ? (assetsByKitId[kitId] ?? []) : [],
    [assetsByKitId, kitId],
  )
  const paletteSources = useMemo(
    () => assets.filter(asset => asset.role === 'paletteSource' || asset.isPaletteSource),
    [assets],
  )
  const selectedSource = paletteSources.find(asset => asset.id === selectedSourceAssetId) ?? paletteSources[0] ?? null
  const sourceMediaItem = selectedSource
    ? items.find(item => item.dbId === selectedSource.mediaItemId) ?? null
    : null

  useEffect(() => {
    if (!selectedKitId && (activeKit?.id || kits[0]?.id)) setSelectedKitId(activeKit?.id ?? kits[0].id)
  }, [selectedKitId, activeKit?.id, kits])

  useEffect(() => {
    if (creating) newNameInputRef.current?.focus()
  }, [creating])

  useEffect(() => {
    if (renaming) renameInputRef.current?.select()
  }, [renaming])

  useEffect(() => {
    if (!kitId) return
    setRenaming(false)
    setDeleteConfirm(false)
    void loadAssetsForKit(kitId)
  }, [kitId, loadAssetsForKit])

  useEffect(() => {
    if (!currentUserId) return
    let alive = true
    void getProfile(currentUserId).then(({ profile }) => {
      if (!alive) return
      const base = profile?.artist_name?.trim() || profile?.display_name?.trim()
      const next = base ? `${base} Brand Kit` : 'My Brand Kit'
      setSuggestedName(next)
      setNewKitName(current => current || next)
    })
    return () => { alive = false }
  }, [currentUserId])

  useEffect(() => {
    if (!paletteSources.some(asset => asset.id === selectedSourceAssetId)) {
      setSelectedSourceAssetId(paletteSources[0]?.id ?? null)
    }
  }, [paletteSources, selectedSourceAssetId])

  async function handleCreate() {
    const name = (newKitName || suggestedName).trim()
    if (!name) return
    const created = await createKit({ name })
    if (!created) return
    setSelectedKitId(created.id)
    setTab('overview')
    setCreating(false)
    setNewKitName(suggestedName)
    // Creating a kit never replaces the active one; only a first kit becomes active so personalization has something to apply.
    if (!useBrandKitStore.getState().activeKit) await activateKit(created.id)
  }

  async function commitRename() {
    if (!kit) return
    const name = renameDraft.trim()
    setRenaming(false)
    if (!name || name === kit.name) return
    await updateKit(kit.id, { name })
  }

  async function patchKit(patch: Partial<BrandKit>) {
    if (!kit) return
    await updateKit(kit.id, patch)
  }

  async function handleDuplicate() {
    if (!kit) return
    const copy = await duplicateKit(kit.id)
    if (copy) { setSelectedKitId(copy.id); setTab('overview') }
  }

  function applyAnalysis(analysis: BrandPaletteAnalysis) {
    if (!kit) return
    void patchKit({ extractedPalette: analysis, extractionMetadata: analysis.metadata })
    setAnalysisState('idle')
  }

  async function reanalyze() {
    if (!kit || !selectedSource) return
    setAnalysisState('analyzing')
    setNotice(null)
    try {
      let url = sourceMediaItem?.url ?? ''
      if (!url && selectedSource.media?.storagePath) {
        const signed = await createSignedMediaUrl(selectedSource.media.storagePath)
        url = signed.url ?? ''
      }
      if (!url) throw new Error('Palette source is unavailable')
      const response = await fetch(url)
      if (!response.ok) throw new Error('Palette source could not be downloaded')
      const blob = await response.blob()
      const file = new File(
        [blob],
        sourceMediaItem?.name ?? selectedSource.media?.name ?? 'palette-source',
        { type: sourceMediaItem?.mimeType ?? selectedSource.media?.mimeType ?? blob.type },
      )
      const analysis = await extractPaletteFromImageFile(file)
      if (sourceMediaItem) {
        await updateMediaMetadata(sourceMediaItem.id, {
          paletteAnalysis: analysis,
          dominantColors: analysis.swatches.map(swatch => swatch.hex),
          analyzedAt: Date.now(),
        })
      }
      await patchKit({ extractedPalette: analysis, extractionMetadata: analysis.metadata })
      setAnalysisState('idle')
      setNotice('Palette analysis updated. Your current manual palette was preserved.')
    } catch (caught) {
      if (sourceMediaItem) {
        await updateMediaMetadata(sourceMediaItem.id, {
          paletteAnalysisError: {
            algorithmVersion: PALETTE_EXTRACTION_ALGORITHM_VERSION,
            attemptedAt: new Date().toISOString(),
            message: caught instanceof Error ? caught.message.slice(0, 240) : 'Palette analysis failed',
          },
        })
      }
      setAnalysisState('error')
    }
  }

  const newKitForm = (
    <div className="bk-new-kit-form">
      <TextInputRow
        id={kit ? 'bk-new-name' : 'bk-first-name'}
        inputRef={newNameInputRef}
        label={kit ? 'New Brand Kit name' : 'Brand Kit name'}
        value={newKitName}
        onChange={setNewKitName}
        placeholder={suggestedName}
        maxLength={120}
      />
      <div className="vsm-settings-actions bk-kit-actions">
        <IconChipButton type="button" tone="primary" onClick={() => void handleCreate()} disabled={syncing}>Create Brand Kit</IconChipButton>
        {kit && <IconChipButton type="button" onClick={() => setCreating(false)}>Cancel</IconChipButton>}
      </div>
    </div>
  )

  if (!kit) {
    return (
      <div className="bk-settings">
        <section className="vsm-settings-group" aria-labelledby="bk-settings-heading">
          <div className="vsm-settings-group-heading">
            <h2 id="bk-settings-heading" className="vsm-settings-group-title">
              <AppIcon kind="brand" size={15} />
              Brand Kit
            </h2>
          </div>
          {!currentUserId && !loading
            ? <p className="bk-description">Sign in to create and sync Brand Kits.</p>
            : loading
              ? <div className="bk-sync-status vsm-settings-detail" role="status" aria-live="polite"><span className="bk-sync-dot bk-sync-dot--syncing" aria-hidden="true" /><span>Loading from cloud</span></div>
              : newKitForm}
        </section>
      </div>
    )
  }

  const menuItems: ContextActionMenuItem[] = [
    ...(!isActive ? [{ id: 'activate', label: 'Set as Active', onSelect: () => void activateKit(kit.id), disabled: syncing }] : []),
    { id: 'rename', label: 'Rename', onSelect: () => { setRenameDraft(kit.name); setRenaming(true) } },
    { id: 'duplicate', label: 'Duplicate', onSelect: () => void handleDuplicate(), disabled: syncing },
    { id: 'export', label: 'Export', onSelect: () => downloadKitExport(kit, assets) },
    { id: 'diagnostics', label: showDiagnostics ? 'Hide personalization diagnostics' : 'Personalization diagnostics', onSelect: () => setShowDiagnostics(value => !value), dividerBefore: true },
    { id: 'delete', label: 'Delete', onSelect: () => setDeleteConfirm(true), danger: true, dividerBefore: true },
  ]

  return (
    <div className="bk-settings bk-settings--library">
      <section className="bk-library" aria-labelledby="bk-library-heading">
        <div className="bk-library-heading">
          <h2 id="bk-library-heading" className="vsm-settings-group-title">
            <AppIcon kind="folder" size={15} color="currentColor" />
            Brand Library
          </h2>
          <IconChipButton
            type="button"
            className="bk-icon-action"
            aria-label="New Kit"
            title="New Kit"
            onClick={() => { setCreating(true); setNewKitName(suggestedName) }}
            disabled={syncing || creating}
          >
            <AppIcon kind="plus" size={14} color="currentColor" />
          </IconChipButton>
        </div>
        <ul className="bk-library-list" aria-label="Brand Kits">
          {kits.map(candidate => {
            const selected = candidate.id === kit.id
            const active = candidate.id === activeKit?.id
            const sync = kitSync[candidate.id]?.status
            return (
              <li key={candidate.id} className="bk-kit-record">
                <button
                  type="button"
                  className={`bk-kit-card${selected ? ' bk-kit-card--selected' : ''}`}
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => { setSelectedKitId(candidate.id); setCreating(false); setMenuAnchor(null) }}
                >
                  <span className="bk-kit-card-name" style={{ color: candidate.palette.primary }}>{candidate.name}</span>
                  <span className="bk-kit-card-status">
                    {active && <span className="bk-kit-card-dot" aria-hidden="true" />}
                    {active ? 'Active kit' : 'Saved kit'}
                    {sync === 'syncing' && <span className="bk-kit-card-sync"> · Syncing</span>}
                    {sync === 'error' && <span className="bk-kit-card-sync bk-kit-card-sync--error"> · Sync failed</span>}
                  </span>
                </button>
                <IconChipButton
                  type="button"
                  className="bk-icon-action bk-overflow-button"
                  aria-label={`${candidate.name} actions`}
                  title={`${candidate.name} actions`}
                  aria-haspopup="menu"
                  aria-expanded={selected && Boolean(menuAnchor)}
                  onClick={event => {
                    setSelectedKitId(candidate.id)
                    setCreating(false)
                    const rect = event.currentTarget.getBoundingClientRect()
                    setMenuAnchor({ x: rect.right, y: rect.bottom + 4 })
                  }}
                >
                  <AppIcon kind="more" size={14} color="currentColor" />
                </IconChipButton>
              </li>
            )
          })}
        </ul>
        {creating && newKitForm}
      </section>

      <section className="bk-detail" aria-labelledby="bk-detail-heading">
        {menuAnchor && (
          <ContextActionMenu
            x={menuAnchor.x}
            y={menuAnchor.y}
            ariaLabel={`${kit.name} actions`}
            items={menuItems}
            onClose={() => setMenuAnchor(null)}
          />
        )}

        <div className="bk-detail-header">
          <BrandPreview kit={kit} isActive={isActive} />
          <UnderlineTabs tabs={BRAND_KIT_TABS} activeTab={tab} onChange={setTab} ariaLabel={`${kit.name} sections`} className="bk-detail-tabs" />
        </div>

        <div className="bk-tab-panel" role="tabpanel" tabIndex={0} aria-label={BRAND_KIT_TABS.find(entry => entry.id === tab)?.label}>
          {renaming && (
            <form
              className="bk-rename-form"
              onSubmit={event => { event.preventDefault(); void commitRename() }}
              onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setRenaming(false) } }}
            >
              <TextInputRow id="bk-kit-name" inputRef={renameInputRef} label="Brand Kit name" value={renameDraft} maxLength={120} onChange={setRenameDraft} />
              <div className="vsm-settings-actions">
                <IconChipButton type="submit" tone="primary" disabled={syncing}>Save</IconChipButton>
                <IconChipButton type="button" onClick={() => setRenaming(false)}>Cancel</IconChipButton>
              </div>
            </form>
          )}
          {deleteConfirm && (
            <div className="vsm-settings-actions bk-delete-confirm" role="group" aria-label={`Confirm deletion of ${kit.name}`}>
              <span>Delete {kit.name}? This cannot be undone.</span>
              <IconChipButton type="button" labeled className="dv-icon-chip--danger" disabled={syncing} onClick={async () => {
                const deleted = await deleteKit(kit.id)
                if (deleted) setSelectedKitId(useBrandKitStore.getState().activeKit?.id ?? useBrandKitStore.getState().kits[0]?.id ?? null)
              }}>Confirm</IconChipButton>
              <IconChipButton type="button" labeled onClick={() => setDeleteConfirm(false)}>Cancel</IconChipButton>
            </div>
          )}

          {showDiagnostics && (
            <div className="bk-diagnostics-panel">
              <DualRailNestedScope><BrandPersonalizationDiagnostics defaultOpen /></DualRailNestedScope>
              <IconChipButton type="button" onClick={() => setShowDiagnostics(false)}>Close diagnostics</IconChipButton>
            </div>
          )}

          {/* The Overview groups are parent groups, like the Inspector's: icon, window-title header, no card. The other tabs' groups sit under the tab row. */}
          {tab === 'overview' && (
            <>
              <DualRailCollapsible label="Personalization" className="bk-overview-group" defaultOpen={false}>
                <ToggleRow
                  value={kit.autoApply}
                  onChange={autoApply => void patchKit({ autoApply })}
                  label="Automatic visual personalization"
                  description={isActive
                    ? 'Apply this kit at render and preview time. Turn it off to keep original preset palettes.'
                    : 'Applies at render and preview time once this kit is active. Turn it off to keep original preset palettes.'}
                  disabled={syncing}
                />
                <ToggleRow
                  value={kit.useForAppAccent}
                  onChange={useForAppAccent => void patchKit({ useForAppAccent })}
                  label="Use for application accents"
                  description="Use the Brand Kit primary color for selected STAGELESS interface accents while this kit is active."
                  disabled={syncing}
                />
              </DualRailCollapsible>
              <DualRailCollapsible label="Brand Assets" className="bk-overview-group" defaultOpen={false}>
                {loadingAssetsForKitId === kit.id ? <div className="bk-state" role="status">Loading linked assets…</div> : (
                  <dl className="bk-summary">
                    {assets.length === 0
                      ? <OverviewSummaryRow label="Linked assets" value="None yet" />
                      : assets.map(asset => <OverviewSummaryRow key={asset.id} label={BRAND_ASSET_ROLE_LABELS[asset.role]} value={items.find(item => item.dbId === asset.mediaItemId)?.name ?? asset.media?.name ?? 'Missing media'} />)}
                  </dl>
                )}
                <IconChipButton type="button" onClick={() => setTab('assets')}>Manage assets</IconChipButton>
              </DualRailCollapsible>
              <DualRailCollapsible label="Engine Configuration" className="bk-overview-group" defaultOpen={false}>
                <dl className="bk-summary">
                  {BRAND_KIT_ENGINES.map(engine => {
                    const rule = effectiveBrandKitEngineRule(kit, engine.id)
                    return <OverviewSummaryRow key={engine.id} label={engine.label} value={`${BRAND_KIT_MODE_LABELS[rule.mode]} · ${Math.round(rule.strength * 100)}%`} />
                  })}
                </dl>
                <IconChipButton type="button" onClick={() => setTab('engines')}>Configure engines</IconChipButton>
              </DualRailCollapsible>
            </>
          )}

          <DualRailNestedScope>
          {tab === 'assets' && (loadingAssetsForKitId === kit.id
            ? <div className="bk-state" role="status">Loading linked assets…</div>
            : <BrandKitAssetsEditor kitId={kit.id} assets={assets} onPaletteAnalysis={applyAnalysis} />)}

          {tab === 'palette' && (
            <div className="bk-palette-tab">
              {paletteSources.length > 1 && (
                <SelectRow
                  id="bk-palette-source"
                  label="Palette source to analyze"
                  value={selectedSource?.id ?? ''}
                  onChange={setSelectedSourceAssetId}
                  options={paletteSources.map(source => ({
                    value: source.id,
                    label: items.find(item => item.dbId === source.mediaItemId)?.name ?? source.media?.name ?? 'Missing media',
                  }))}
                />
              )}
              <ExtractedPalettePanel
                analysis={kit.extractedPalette}
                selectedCandidate={selectedCandidate}
                analysisState={analysisState}
                sourceName={sourceMediaItem?.title || sourceMediaItem?.name || selectedSource?.media?.name || null}
                onSelectCandidate={id => {
                  setSelectedCandidate(id)
                  const palette = kit.extractedPalette?.candidates[id]
                  if (palette) void patchKit({ palette })
                }}
                onRestore={() => {
                  const palette = kit.extractedPalette?.candidates[selectedCandidate]
                  if (palette) void patchKit({ palette })
                }}
                onReanalyze={() => void reanalyze()}
              />
              {notice && <div className="bk-inline-success" role="status">{notice}</div>}
              <BrandKitPaletteEditor
                palette={kit.palette}
                resetPalette={kit.extractedPalette?.candidates[selectedCandidate] ?? DEFAULT_BRAND_PALETTE}
                onChange={palette => void patchKit({ palette })}
              />
            </div>
          )}

          {tab === 'engines' && <BrandKitEngineControls kit={kit} onChange={engineRules => void patchKit({ engineRules })} />}
          </DualRailNestedScope>
          <KitSyncStatus kit={kit} isActive={isActive} />
        </div>
      </section>
    </div>
  )
}
