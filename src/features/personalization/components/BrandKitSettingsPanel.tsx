import { noticeObject } from '../../../lib/noticeIdentity'
import { Collapsible, ToggleRow, TextInputRow, SelectRow } from '../../../components/vyzualz/react/ReactControlRows'
import { DualRailCollapsible } from '../../../components/vyzualz/react/DualRailCollapsible'
import { SettingsActionRow } from '../../../components/vyzualz/settings/SettingsActionRow'
import { PostedNotice } from '../../../components/vyzualz/shared/PostedNotice'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { UnderlineTabs } from '../../../components/vyzualz/react/controls/UnderlineTabs'
import { ContextActionMenu, type ContextActionMenuItem } from '../../../components/vyzualz/context-menu/ContextActionMenu'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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


function ExtractedPaletteGroup({
  analysis,
  selectedCandidate,
  analysisState,
  sourceName,
  sourceId,
  sourceSelect,
  onSelectCandidate,
  onRestore,
  onReanalyze,
}: {
  analysis: BrandPaletteAnalysis | null
  selectedCandidate: BrandPaletteCandidateId
  analysisState: 'idle' | 'analyzing' | 'error'
  sourceName: string | null
  sourceId?: string | null
  /** The source chooser, when there is more than one source. */
  sourceSelect: ReactNode
  onSelectCandidate: (id: BrandPaletteCandidateId) => void
  onRestore: () => void
  onReanalyze: () => void
}) {
  const source = sourceName ? `Source: ${sourceName}.` : 'Choose a palette-source asset to extract colors.'
  const analyzed = analysis
    ? ` Analyzed ${formatTimestamp(analysis.metadata.analyzedAt)} (${analysis.metadata.sampledPixels.toLocaleString()} pixels, algorithm ${analysis.metadata.algorithmVersion}).`
    : ' Not analyzed yet; you can still set your brand colors by hand.'
  return (
    <Collapsible label="Palette Extraction" bodyClassName="vsm-settings-columns">
      {sourceSelect}
      <SettingsActionRow
        label="Analyze Palette"
        icon={<AppIcon kind="sync" size={16} />}
        title={analysisState === 'analyzing' ? 'Analyzing…' : 'Run analysis'}
        onClick={onReanalyze}
        disabled={!sourceName || analysisState === 'analyzing'}
        description={analysisState === 'analyzing' ? 'Analyzing…' : `${source}${analyzed}`}
        descriptionRole="status"
      />
      {analysisState === 'error' && (
        <PostedNotice tone="error" title="Palette analysis failed" subject={noticeObject('Logo', sourceName, sourceId)} message="Your manual palette remains available and unchanged." />
      )}
      {analysis && (
        <>
          <SettingsActionRow
            label="Restore Colors"
            icon={<AppIcon kind="undo" size={16} />}
            onClick={onRestore}
            description={`Apply the ${CANDIDATE_LABELS[selectedCandidate]} palette to your brand colors again.`}
          />
          <div className="rv-ctrl-row bk-span-row">
            <span className="rv-ctrl-label">Palette Options</span>
            <div className="bk-candidate-grid">
              {BRAND_PALETTE_CANDIDATE_IDS.map(id => {
                const selected = selectedCandidate === id
                return (
                  <button
                    key={id}
                    type="button"
                    className={`bk-candidate${selected ? ' bk-candidate--selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => onSelectCandidate(id)}
                  >
                    <strong>{CANDIDATE_LABELS[id]}</strong>
                    <span className="bk-candidate-swatches" aria-hidden="true">
                      {Object.values(analysis.candidates[id]).map((color, index) => <i key={index} style={{ background: color }} />)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="rv-ctrl-row bk-span-row">
            <span className="rv-ctrl-label">Extracted Colors</span>
            <div className="bk-extracted-swatches" aria-label="Extracted color swatches">
              {analysis.swatches.map(swatch => (
                <div key={`${swatch.hex}-${swatch.population}`} className="bk-extracted-swatch">
                  <span style={{ background: swatch.hex }} aria-hidden="true" />
                  <strong>{swatch.hex}</strong>
                  <small>{Math.round(swatch.weight * 100)}%</small>
                </div>
              ))}
            </div>
          </div>
          {analysis.metadata.warnings.map(warning => <PostedNotice key={warning} tone="warning" title="Palette analysis warning" subject={noticeObject('Logo', sourceName, sourceId)} message={warning} />)}
        </>
      )}
    </Collapsible>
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
  const { entry, error, usingCachedActiveKit, refresh, clearError } = useBrandKitStore(useShallow(state => ({
    entry: state.kitSync[kit.id],
    error: state.error,
    usingCachedActiveKit: state.usingCachedActiveKit,
    refresh: state.refresh,
    clearError: state.clearError,
  })))
  const failed = entry?.status === 'error' || Boolean(error && !entry)
  // The routine states (Cloud synced, Last synced, Syncing, Not synced) are not shown; a failure still is, with its Retry.
  if (!failed) return null
  const detail = entry?.error ?? error
  return (
    <div className="bk-sync-status">
      <SettingsActionRow
        label="Retry Cloud Sync"
        icon={<AppIcon kind="sync" size={16} />}
        onClick={() => { clearError(); void refresh() }}
        description={`${usingCachedActiveKit && isActive ? 'Using cached Brand Kit. ' : 'Sync failed. '}${detail ?? ''}`}
        descriptionRole="status"
      />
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
      setNotice('Your current manual palette was preserved.')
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
        <IconChipButton labeled type="button" tone="primary" onClick={() => void handleCreate()} disabled={syncing}>Create Brand Kit</IconChipButton>
        {kit && <IconChipButton labeled type="button" onClick={() => setCreating(false)}>Cancel</IconChipButton>}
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
        <ul className="bk-library-list bk-library-list--nav" aria-label="Brand Kits">
          {kits.map(candidate => {
            const selected = candidate.id === kit.id
            const active = candidate.id === activeKit?.id
            const sync = kitSync[candidate.id]?.status
            return (
              <li key={candidate.id} className="bk-kit-record">
                <button
                  type="button"
                  className={`vsm-nav-item bk-kit-nav${selected ? ' vsm-nav-item--active' : ''}`}
                  aria-current={selected ? 'true' : undefined}
                  title={`${candidate.name}${active ? ' · Active kit' : ''}${sync === 'syncing' ? ' · Syncing' : sync === 'error' ? ' · Sync failed' : ''}`}
                  onClick={() => { setSelectedKitId(candidate.id); setCreating(false); setMenuAnchor(null) }}
                >
                  <span className="bk-kit-nav-name">{candidate.name}</span>
                  {active && <span className="bk-kit-card-dot" role="img" aria-label="Active kit" />}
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
                <IconChipButton labeled type="submit" tone="primary" disabled={syncing}>Save</IconChipButton>
                <IconChipButton labeled type="button" onClick={() => setRenaming(false)}>Cancel</IconChipButton>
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
              <BrandPersonalizationDiagnostics defaultOpen />
              <SettingsActionRow label="Close Diagnostics" icon={<AppIcon kind="close" size={16} />} onClick={() => setShowDiagnostics(false)} />
            </div>
          )}

          {/* Every tab's top-level groups are parent groups (icon, window-title header), laid out like System Settings. */}
          {tab === 'overview' && (
            <>
              <DualRailCollapsible label="Personalization" className="bk-overview-group" bodyClassName="vsm-settings-columns" defaultOpen={false}>
                <ToggleRow
                  value={kit.autoApply}
                  onChange={autoApply => void patchKit({ autoApply })}
                  label="Automatic Visual Personalization"
                  description={isActive
                    ? 'Apply this kit at render and preview time. Turn it off to keep original scene palettes.'
                    : 'Applies at render and preview time once this kit is active. Turn it off to keep original scene palettes.'}
                  disabled={syncing}
                />
                <ToggleRow
                  value={kit.useForAppAccent}
                  onChange={useForAppAccent => void patchKit({ useForAppAccent })}
                  label="Use for Application Accents"
                  description="Use the Brand Kit primary color for selected STAGELESS interface accents while this kit is active."
                  disabled={syncing}
                />
              </DualRailCollapsible>
              <DualRailCollapsible label="Brand Assets" className="bk-overview-group" bodyClassName="vsm-settings-columns" defaultOpen={false}>
                <SettingsActionRow
                  label="Linked Assets"
                  icon={<AppIcon kind="folder" size={16} />}
                  title="Manage assets"
                  onClick={() => setTab('assets')}
                  description={loadingAssetsForKitId === kit.id ? 'Loading linked assets…'
                    : assets.length === 0 ? 'None yet.'
                      : assets.map(asset => `${BRAND_ASSET_ROLE_LABELS[asset.role]}: ${items.find(item => item.dbId === asset.mediaItemId)?.name ?? asset.media?.name ?? 'Missing media'}`).join(' · ')}
                />
              </DualRailCollapsible>
              <DualRailCollapsible label="Engine Configuration" className="bk-overview-group" bodyClassName="vsm-settings-columns" defaultOpen={false}>
                {BRAND_KIT_ENGINES.map(engine => {
                  const rule = effectiveBrandKitEngineRule(kit, engine.id)
                  return (
                    <SettingsActionRow
                      key={engine.id}
                      label={engine.label}
                      icon={<AppIcon kind="settings" size={16} />}
                      title={`Configure ${engine.label}`}
                      onClick={() => setTab('engines')}
                      description={`${BRAND_KIT_MODE_LABELS[rule.mode]} mode · ${Math.round(rule.strength * 100)}% strength.`}
                    />
                  )
                })}
              </DualRailCollapsible>
            </>
          )}

          {tab === 'assets' && (loadingAssetsForKitId === kit.id
            ? <p className="rv-ctrl-description" role="status">Loading linked assets…</p>
            : <BrandKitAssetsEditor kitId={kit.id} assets={assets} onPaletteAnalysis={applyAnalysis} />)}

          {tab === 'palette' && (
            <div className="bk-palette-tab">
              <ExtractedPaletteGroup
                analysis={kit.extractedPalette}
                selectedCandidate={selectedCandidate}
                analysisState={analysisState}
                sourceId={selectedSource?.id}
                sourceName={sourceMediaItem?.title || sourceMediaItem?.name || selectedSource?.media?.name || null}
                sourceSelect={paletteSources.length > 1 && (
                  <SelectRow
                    id="bk-palette-source"
                    label="Palette Source"
                    value={selectedSource?.id ?? ''}
                    onChange={setSelectedSourceAssetId}
                    description="The artwork to analyze."
                    options={paletteSources.map(source => ({
                      value: source.id,
                      label: items.find(item => item.dbId === source.mediaItemId)?.name ?? source.media?.name ?? 'Missing media',
                    }))}
                  />
                )}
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
              {notice && <PostedNotice tone="success" title="Palette analysis updated" message={notice} />}
              <Collapsible label="Brand Colors">
                <BrandKitPaletteEditor
                  palette={kit.palette}
                  resetPalette={kit.extractedPalette?.candidates[selectedCandidate] ?? DEFAULT_BRAND_PALETTE}
                  onChange={palette => void patchKit({ palette })}
                />
              </Collapsible>
            </div>
          )}

          {tab === 'engines' && <BrandKitEngineControls kit={kit} onChange={engineRules => void patchKit({ engineRules })} />}
          <KitSyncStatus kit={kit} isActive={isActive} />
        </div>
      </section>
    </div>
  )
}
