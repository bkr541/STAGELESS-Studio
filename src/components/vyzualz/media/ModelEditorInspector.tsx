import { noticeObject } from '../../../lib/noticeIdentity'
import { ModelMaterialSelect } from './ModelMaterialSelect'
import { loadModelMaterialPreset } from '../../../features/models/materials/modelMaterialPresets'
import { disposeOwnedModelMaterial, isModelLibraryMaterialId } from '../../../features/models/materials/modelMaterialLibrary'
import { modelGenerationRecovery } from './ModelGenerationGuide'
import { ModelCleanupControls } from './ModelCleanupControls'
import { ModelPrepareGroup } from './ModelPrepareGroup'
import '../../../styles/reactView.css'
import '../react/trackTimeline/trackTimeline.css'
import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { CSSProperties, ReactNode } from 'react'
import { useModelEditorStore, type ModelEditorState } from '../../../features/models/state/modelEditorStore'
import type { BuiltinModel } from '../../../features/models/domain/builtinModels'
import { MODEL_TEXTURES, SURFACE_TEXTURE_IDS, isMaterialOnlyTexture, isModelTextureId, modelTextureUrl, stoneMaterialDefaults, type ModelTextureId } from '../../../features/models/domain/modelTextures'
import { BUILTIN_MODEL_SCALE_RANGE, type BuiltinMaterialValues, type ModelRotation } from '../../../features/models/geometry/builtinModelEdits'
import { MODEL_MATERIAL_PRESETS } from '../../../features/models/materials/modelMaterials'
import { Collapsible, NumberInputRow, PaletteColorRow, SelectRow, SliderRow, TextAreaRow, TextInputRow, ToggleRow } from '../react/ReactControlRows'
import { IconChipButton } from '../react/controls/IconChipButton'
import { ConfirmDialog } from '../react/controls/ConfirmDialog'
import { DrawerNotice } from '../shared/DrawerNotice'
import { MediaDetailsHeader, TagsCollectionsGroup, type MediaInspectorTab } from './MediaManagerInspector'
import { AppIcon } from '../../shared/icons/AppIcon'

function ModelInfoRow({ label, children }: { label: string; children: ReactNode }) {
  return <div className="ttv-track-info-row">
    <span className="ttv-track-info-label">{label}</span>
    <span className="ttv-track-info-value">{children}</span>
  </div>
}

function ModelRoleField({ imported = false }: { imported?: boolean }) {
  return <SelectRow id="mmi-role" label="Media Role" value="model" disabled
    options={[{ value: 'model', label: imported ? 'Model · Imported' : 'Model' }]} onChange={() => {}} />
}

function modelDimensions(model: ModelEditorState['model']) {
  return model ? model.stats.bounds.max.map((n, i) => (n - model.stats.bounds.min[i]).toFixed(3)).join(' × ') : '—'
}

function ModelOrganizationFields({ state, disabled }: { state: Pick<ModelEditorState, 'tags' | 'collectionIds' | 'sessionKey'>; disabled: boolean }) {
  const patch = (organization: Partial<Pick<ModelEditorState, 'tags' | 'collectionIds'>>) => {
    const current = useModelEditorStore.getState()
    if (current.sessionKey === state.sessionKey) current.setMetadata(organization)
  }
  return <TagsCollectionsGroup idPrefix="model" tags={state.tags} collectionIds={state.collectionIds}
    disabled={disabled} onTagsChange={tags => patch({ tags })} onCollectionIdsChange={collectionIds => patch({ collectionIds })} />
}

const ROTATION_AXES = ['X', 'Y', 'Z'] as const
const toDegrees = (radians: number) => {
  const degrees = (radians * 180 / Math.PI) % 360
  return Math.round(degrees > 180 ? degrees - 360 : degrees < -180 ? degrees + 360 : degrees)
}

function ModelRotationRows({ rotation, disabled, onChange }: { rotation: ModelRotation; disabled: boolean; onChange(axis: number, degrees: number): void }) {
  return ROTATION_AXES.map((axis, index) => <SliderRow key={axis} label={`Rotate ${axis}`} value={rotation[index]} min={-180} max={180} step={1}
    formatValue={value => `${value}°`} resetValue={0} disabled={disabled} onChange={value => onChange(index, value)} />)
}

const TWO_SIDED_DESCRIPTION = 'Keeps the front and adds a matching back, so a logo or wordmark reads correctly (not mirrored) as the model turns. Best for flat or extruded shapes. To keep your original, use Save As New Model in the Output tab.'

const textureOptions = SURFACE_TEXTURE_IDS.map(id => ({
  value: id,
  label: MODEL_TEXTURES[id],
  style: { '--model-texture-swatch': `url("${modelTextureUrl(id)}")` } as CSSProperties,
}))

function ModelTextureRow({ value, defaultLabel, disabled, ariaLabel, originalSwatch, onChange }: {
  value?: ModelTextureId
  originalSwatch?: string
  defaultLabel: string
  disabled: boolean
  ariaLabel?: string
  onChange: (id: ModelTextureId | undefined) => void
}) {
  return <div className="mm-model-texture">
    <SelectRow label="Surface texture" ariaLabel={ariaLabel} value={value ?? ''} disabled={disabled} menuClassName="mm-model-texture-menu"
      options={[{ value: '', label: defaultLabel, style: { '--model-texture-swatch': originalSwatch ?? 'linear-gradient(#ffffff, #ffffff)' } as CSSProperties }, ...(value && !textureOptions.some(option => option.value === value) ? [{ value, label: `${MODEL_TEXTURES[value]} (saved surface)` }] : []), ...textureOptions]}
      onChange={id => onChange(isModelTextureId(id) ? id : undefined)} />
    {value === 'alien-stone' && <p className="rv-ctrl-description">Alien Stone adds color, glow and surface detail. The model’s shape stays unchanged.</p>}
  </div>
}

function BuiltinModelEditPanel() {
  const modelSubject = useModelEditorStore(s => noticeObject('Model', s.builtinModel?.name || s.name || s.asset?.name || 'Untitled model', s.asset?.id ?? s.sessionKey))
  const { edit, exporting, saving, error, textureLoading, textureError, editBuiltin, editBuiltinTexture } = useModelEditorStore(useShallow(s => ({
    edit: s.builtinEdit, exporting: s.builtinExporting, saving: s.status === 'saving', error: s.error, editBuiltin: s.editBuiltin,
    textureLoading: s.builtinTextureLoading, textureError: s.builtinTextureError, editBuiltinTexture: s.editBuiltinTexture,
  })))
  const [materialIndex, setMaterialIndex] = useState(0)
  if (!edit) return error
    ? <DrawerNotice tone="error" title="Model unavailable" subject={modelSubject}>{error}</DrawerNotice>
    : <p role="status">Loading model for editing…</p>

  const { scale, rotation, materials, twoSided } = edit.values, material = materials[materialIndex]
  const sides = edit.twoSidedAvailable
  const disabled = exporting || saving || textureLoading
  const originalTexture = edit.originalTextureLabels[materialIndex]
  const changeMaterial = (patch: Partial<BuiltinMaterialValues>) => editBuiltin({
    materials: materials.map((value, index) => index === materialIndex ? { ...value, ...patch } : value),
  })
  return <>
    <Collapsible label="Transform" icon={<AppIcon kind="rotateRight" size={14} />}>
      <div className="mm-model-field-grid">
        <SliderRow label="Uniform scale" value={scale} {...BUILTIN_MODEL_SCALE_RANGE} step={0.01} formatValue={value => `${value.toFixed(2)}×`}
          resetValue={1} disabled={disabled} onChange={value => editBuiltin({ scale: value })} />
        <ModelRotationRows rotation={rotation} disabled={disabled} onChange={(axis, degrees) => {
          const next: ModelRotation = [...rotation]; next[axis] = degrees; editBuiltin({ rotation: next })
        }} />
        <div className="mm-model-field-grid__wide"><ToggleRow label="Readable from both sides" value={twoSided} disabled={disabled || !sides.ok} onChange={value => editBuiltin({ twoSided: value })}
          description={sides.ok ? TWO_SIDED_DESCRIPTION : sides.reason} /></div>
      </div>
    </Collapsible>
    {material && <Collapsible label="Materials" icon={<AppIcon kind="edit" size={14} />}>
      {materials.length > 1 && <SelectRow label="Material slot" value={String(materialIndex)} disabled={disabled} options={materials.map((value, index) => ({
        value: String(index), label: value.name,
      }))} onChange={value => setMaterialIndex(Number(value))} />}
      <div className="mm-model-field-grid">
      <ModelMaterialSelect value={material.materialId} disabled={disabled} onChange={id => useModelEditorStore.getState().editBuiltinMaterial(materialIndex, id)} />
      <ModelTextureRow originalSwatch={edit.originalTextureSwatches[materialIndex]} value={material.textureId} defaultLabel={material.materialId ? 'Included with material' : originalTexture ? `Original · ${originalTexture}` : 'Original'} disabled={disabled}
        onChange={id => { void editBuiltinTexture(materialIndex, id) }} />
      </div>
      {edit.reliefAvailable() && <>
        {edit.reliefWarning && <p className="rv-ctrl-description">{edit.reliefWarning}</p>}
        <ToggleRow label="Geometry relief" value={!!edit.values.relief} disabled={disabled || !!edit.reliefWarning} onChange={relief => editBuiltin({ relief })} description="Moves existing vertices using the material’s height map. Detail depends on mesh density; saved GLBs keep the changed shape." />
      </>}
      {textureLoading && <span className="rv-ctrl-description" role="status">Loading texture…</span>}
      {textureError && <DrawerNotice tone="error" role="alert" title="Texture unavailable" subject={`${modelSubject} · ${noticeObject('Texture', material?.textureId ? MODEL_TEXTURES[material.textureId] : originalTexture || material?.name, materialIndex)}`}>{textureError}</DrawerNotice>}
      <PaletteColorRow label="Base color" value={material.color} disabled={disabled} onChange={color => changeMaterial({ color })} />
      <div className="mm-model-field-grid">
      <SliderRow label="Metallic" value={material.metalness} disabled={disabled} onChange={metalness => changeMaterial({ metalness })} />
      <SliderRow label="Roughness" value={material.roughness} disabled={disabled} onChange={roughness => changeMaterial({ roughness })} />
      </div>
    </Collapsible>}
  </>
}

function BuiltinModelInspector({ model }: { model: BuiltinModel }) {
  // Only the fields this panel shows, so generation progress and other editor changes do not re-render it.
  const state = useModelEditorStore(useShallow(s => ({
    tags: s.tags, collectionIds: s.collectionIds, sessionKey: s.sessionKey, savedMetadata: s.savedMetadata, status: s.status, model: s.model,
    builtinOrganizationLoading: s.builtinOrganizationLoading, builtinOrganizationError: s.builtinOrganizationError, loadBuiltinOrganization: s.loadBuiltinOrganization,
  })))
  const [tab, setTab] = useState<MediaInspectorTab>('info')
  return <>
    <MediaDetailsHeader activeTab={tab} onChange={setTab} />
    {tab === 'info' && <div className="mmi-body mm-model-inspector">
      <Collapsible label="Details" defaultOpen>
        <ModelRoleField />
        <ModelInfoRow label="Title">{model.name}</ModelInfoRow>
        <ModelInfoRow label="Description">{model.description}</ModelInfoRow>
      </Collapsible>
      <ModelOrganizationFields state={state} disabled={!state.savedMetadata || state.status === 'saving'} />
      <Collapsible label="Additional Info" defaultOpen={false} bodyClassName="ttv-track-info-grid">
        <ModelInfoRow label="Dimensions">{modelDimensions(state.model)}</ModelInfoRow>
        {state.model && <>
          <ModelInfoRow label="Triangles">{state.model.stats.triangles.toLocaleString()}</ModelInfoRow>
          <ModelInfoRow label="Meshes">{state.model.stats.meshes.toLocaleString()}</ModelInfoRow>
        </>}
        <ModelInfoRow label="Viewport">Drag to orbit, scroll to zoom, or use Fit Model and Reset Camera.</ModelInfoRow>
      </Collapsible>
      {state.builtinOrganizationLoading && <div role="status">Loading tags and collections…</div>}
      {state.builtinOrganizationError && <DrawerNotice tone="error" role="alert" title="Model organization unavailable" subject={noticeObject('Model', model.name, model.id)}>
        {state.builtinOrganizationError}
        {!state.savedMetadata && <IconChipButton onClick={() => { void state.loadBuiltinOrganization() }}>Retry tags and collections</IconChipButton>}
      </DrawerNotice>}
    </div>}
    {tab === 'edit' && <div className="mmi-body mm-model-inspector"><BuiltinModelEditPanel key={state.sessionKey} /></div>}
  </>
}

export function ModelEditorInspector(props: { onSelectSource?: () => void }) {
  const builtin = useModelEditorStore(state => state.builtinModel)
  return builtin ? <BuiltinModelInspector key={builtin.id} model={builtin} /> : <EditableModelInspector {...props} />
}

/** Decode replacements offscreen; never revoke the visible URL until its replacement is ready. */
function ModelSourcePreview({ blob }: { blob: Blob | null }) {
  const modelSubject = useModelEditorStore(s => noticeObject('Model', s.name || s.asset?.name || 'Untitled model', s.asset?.id ?? s.sessionKey))
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
    if (!blob) { setUrl(null); return }
    const next = URL.createObjectURL(blob), image = new Image()
    let adopted = false
    image.onload = () => { adopted = true; setUrl(next) }
    image.onerror = () => setFailed(true)
    image.src = next
    return () => { image.onload = image.onerror = null; if (!adopted) URL.revokeObjectURL(next) }
  }, [blob])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return <>
    <div className="mm-model-source-preview">{url && <img src={url} alt="Foreground and cutout preview" />}</div>
    {failed && <DrawerNotice tone="warning" title="Preview unavailable" subject={modelSubject}>Could not display the latest foreground preview.</DrawerNotice>}
  </>
}

function EditableModelInspector({ onSelectSource }: { onSelectSource?: () => void }) {
  const s = useModelEditorStore()
  const [tab, setTab] = useState<MediaInspectorTab>(() => useModelEditorStore.getState().asset ? 'info' : 'edit')
  const [pendingVersion, setPendingVersion] = useState<number | null>(null), [revertOpen, setRevertOpen] = useState(false)
  const busy = s.status === 'saving' || s.status === 'deleting' || s.builtinExporting
  const locked = busy || !!s.publishedVersion || !!s.pendingOperationId || !s.source
  const recipe = s.recipe
  const imported = s.asset?.kind === 'imported'
  const importedStats = imported ? s.versions.find(v => v.version === s.activeVersion)?.geometryStats.imported : undefined
  const geometry = recipe?.geometry, preview = recipe?.preview
  const loadVersion = (version: number) => { if (!s.asset) return; if (s.dirty) setPendingVersion(version); else s.load(s.asset, version) }
  const material = (region: 'front' | 'side') => {
    if (!recipe) return null
    const value = recipe.materials.find(m => m.region === region) ?? { ...recipe.materials[0], region }
    const update = (patch: Partial<typeof value>) => {
      const existing = recipe.materials.some(m => m.region === region)
      s.setRecipe({ materials: existing ? recipe.materials.map(m => m.region === region ? { ...m, ...patch } : m) : [...recipe.materials, { ...value, ...patch }] })
    }
    const preset = Object.entries(MODEL_MATERIAL_PRESETS).find(([, p]) => ('textureId' in p ? p.textureId : undefined) === value.textureId && p.color === value.color && p.metalness === value.metalness && p.roughness === value.roughness && p.opacity === value.opacity && p.emissive === value.emissive)?.[0] ?? 'custom'
    return <Collapsible label={region === 'front' ? 'Front / Caps' : 'Sides'} defaultOpen>
      <div className="mm-model-field-grid">
      <ModelMaterialSelect ariaLabel={region === 'front' ? 'Front / Caps material' : 'Sides material'} value={value.materialLibraryId ?? (isMaterialOnlyTexture(value.textureId) ? MODEL_TEXTURES[value.textureId] : preset === 'custom' ? undefined : preset)} disabled={locked} onChange={async id => {
        if (!id) return
        const picked = MODEL_MATERIAL_PRESETS[id as keyof typeof MODEL_MATERIAL_PRESETS]
        if (picked) { update({ ...picked, materialLibraryId: undefined, textureId: 'textureId' in picked ? picked.textureId : undefined, emissiveIntensity: 1, clearcoat: 0, clearcoatRoughness: 0.1 }); return }
        if (!isModelLibraryMaterialId(id)) throw new Error('Unknown material.')
        const session = s.sessionKey
        const imported = await loadModelMaterialPreset(id)
        try { if (useModelEditorStore.getState().sessionKey !== session) return; update({ materialLibraryId: id, textureId: undefined, color: '#' + imported.color.getHexString(), metalness: imported.metalness, roughness: imported.roughness, opacity: imported.opacity, emissive: '#' + imported.emissive.getHexString(), emissiveIntensity: imported.emissiveIntensity, clearcoat: imported.clearcoat, clearcoatRoughness: imported.clearcoatRoughness }) }
        finally { disposeOwnedModelMaterial(imported) }
      }} />
      <ModelTextureRow value={isMaterialOnlyTexture(value.textureId) ? undefined : value.textureId} defaultLabel={isMaterialOnlyTexture(value.textureId) || value.materialLibraryId ? 'Included with material' : 'None'} disabled={locked}
        ariaLabel={region === 'front' ? 'Front / Caps surface texture' : 'Sides surface texture'} onChange={textureId => update({ materialLibraryId: undefined, ...(value.textureId === 'alien-stone' && textureId !== 'alien-stone' ? { emissive: '#000000' } : {}), ...(value.textureId === 'lava-metal' && textureId !== 'lava-metal' ? { emissive: '#000000', metalness: 0 } : {}), ...stoneMaterialDefaults(textureId), textureId })} />
      </div>
      <div className="rv-palette-color-grid">
        <PaletteColorRow label="Color" value={value.color} disabled={locked} onChange={color => update({ color })} />
        <PaletteColorRow label="Emissive" value={value.emissive} disabled={locked} onChange={emissive => update({ emissive })} />
      </div>
      <div className="mm-model-field-grid">
      <SliderRow label="Metallic" value={value.metalness} disabled={locked} onChange={metalness => update({ metalness })} />
      <SliderRow label="Roughness" value={value.roughness} disabled={locked} onChange={roughness => update({ roughness })} />
      </div>
      <SliderRow label="Emissive intensity" value={value.emissiveIntensity ?? 1} min={0} max={5} disabled={locked || value.emissive === '#000000'} onChange={emissiveIntensity => update({ emissiveIntensity })} />
      <SliderRow label="Clearcoat" value={value.clearcoat ?? 0} disabled={locked} onChange={clearcoat => update({ clearcoat })} />
      {(value.clearcoat ?? 0) > 0 && <SliderRow label="Clearcoat roughness" value={value.clearcoatRoughness ?? 0.1} disabled={locked} onChange={clearcoatRoughness => update({ clearcoatRoughness })} />}
      <SliderRow label="Opacity" value={value.opacity} min={0.05} max={1} disabled={locked} onChange={opacity => update({ opacity })} />
    </Collapsible>
  }
  return <>
    <MediaDetailsHeader activeTab={tab} onChange={setTab} />
    <div className="mmi-body mm-model-inspector">
      {tab === 'info' && <>
        <Collapsible label="Details" defaultOpen>
          <ModelRoleField imported={imported} />
          <TextInputRow label="Title" value={s.name} maxLength={200} disabled={busy} onChange={name => s.setMetadata({ name })} />
          <TextAreaRow label="Description" value={s.description ?? ''} disabled={busy} onChange={description => s.setMetadata({ description: description.slice(0, 4000) || null })} />
        </Collapsible>
        <ModelOrganizationFields state={s} disabled={busy || s.status === 'loading-model'} />
        <Collapsible label="Additional Info" defaultOpen={false} bodyClassName="ttv-track-info-grid">
          <ModelInfoRow label="Version">{s.asset?.currentVersion ? `${s.activeVersion} · Latest ${s.asset.currentVersion}` : 'Draft / Unsaved'}{s.dirty ? ' · Modified' : ''}</ModelInfoRow>
          <ModelInfoRow label="Dimensions">{modelDimensions(s.model)}</ModelInfoRow>
          {s.model && <ModelInfoRow label="Geometry">{s.model.stats.triangles.toLocaleString()} triangles · {s.model.stats.vertices.toLocaleString()} vertices · {s.artifact?.materialCount ?? s.versions.find(v => v.version === s.activeVersion)?.geometryStats.materialCount ?? '—'} materials</ModelInfoRow>}
          {importedStats && <ModelInfoRow label="Original file">{importedStats.fileName}</ModelInfoRow>}
          {importedStats?.gpuBytesEstimate !== undefined && <ModelInfoRow label="Est. source GPU">{(importedStats.gpuBytesEstimate / 1048576).toFixed(1)} MiB</ModelInfoRow>}
          {importedStats?.warnings?.map(warning => <p key={warning}>{warning}</p>)}
          {importedStats && <ModelInfoRow label="Textures">{importedStats.imageCount ? `${importedStats.imageCount} embedded · up to ${importedStats.maxImageSide} px` : 'None'}</ModelInfoRow>}
          {s.sourceInfo && <p>Source snapshot: {s.sourceInfo.width} × {s.sourceInfo.height} · {s.sourceInfo.mimeType}</p>}
          {s.sourceMediaId && <IconChipButton disabled={!onSelectSource || busy} onClick={onSelectSource}>View source image</IconChipButton>}
          {!s.sourceMediaId && s.source && <p>Using the independent source snapshot.</p>}
          {s.asset && <><ModelInfoRow label="Owner">{s.asset.userId}</ModelInfoRow><ModelInfoRow label="Modified">{new Date(s.asset.updatedAt).toLocaleString()}</ModelInfoRow></>}
        </Collapsible>
      </>}
      {tab === 'edit' && imported && <>
        <BuiltinModelEditPanel key={s.sessionKey} />
      </>}
      {tab === 'edit' && recipe && <>
        <Collapsible label="Source Preparation" icon={<AppIcon kind="image" size={14} />}>
          <ModelSourcePreview key={s.sessionKey} blob={s.preview} />
          {s.generationPending || s.status === 'preparing' ? <p role="status">{s.model ? 'Updating model…' : 'Updating source…'}</p>
            : s.status === 'error' && s.model ? <p>Showing the last successful model. The latest edits could not be applied.</p>
            : s.model && s.needsConfirmation && !s.confirmed ? <p>Review and confirm the foreground to update the model.</p>
            : s.artifact?.contourPreview ? <p>Traced front-face outline of the current model.</p>
            : <p>White: solid geometry. Transparent: openings.</p>}
          {s.sourceInfo?.mimeType === 'image/svg+xml' ? <p>SVG uses its filled paths directly. Raster foreground and smoothing controls are unavailable for vector sources.</p> : <>
          <SelectRow label="Foreground" value={recipe.foreground.mode} options={[{ value: 'alpha', label: 'Image alpha' }, { value: 'luminance', label: 'Threshold' }, { value: 'prepared', label: 'Prepared alpha' }]} disabled={locked}
            onChange={value => s.setRecipe({ foreground: { ...recipe.foreground, mode: value as 'alpha' | 'luminance' | 'prepared' } })} />
          <SliderRow label="Threshold" value={recipe.foreground.mode === 'luminance' ? recipe.trace.threshold : recipe.foreground.threshold} min={0.01} max={0.99} step={0.01} disabled={locked}
            onChange={value => s.setRecipe(recipe.foreground.mode === 'luminance' ? { trace: { ...recipe.trace, threshold: value } } : { foreground: { ...recipe.foreground, threshold: value } })} />
          <ToggleRow label="Invert foreground" value={recipe.foreground.invert} disabled={locked} onChange={value => s.setRecipe({ foreground: { ...recipe.foreground, invert: value } })} />
          <SliderRow label="Smoothing" value={recipe.trace.smoothing} disabled={locked} onChange={smoothing => s.setRecipe({ trace: { ...recipe.trace, smoothing } })} />
          </>}
          <SelectRow label="Quality" value={recipe.quality ?? 'normal'} options={[{ value: 'draft', label: 'Draft' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }]} disabled={locked} onChange={quality => s.setRecipe({ quality: quality as 'draft' | 'normal' | 'high' })} />
          {s.needsConfirmation && <ToggleRow label="Confirm foreground preview" value={s.confirmed} disabled={busy || s.generationPending} onChange={s.confirmForeground} />}
        </Collapsible>
        {s.artifact?.components && <Collapsible label="Geometry Cleanup" defaultOpen={false}><ModelCleanupControls /></Collapsible>}
        <Collapsible label="Transform" icon={<AppIcon kind="rotateRight" size={14} />}>
          <div className="mm-model-field-grid">
            <NumberInputRow label="Uniform scale" value={recipe.transform.scale[0]} min={0.01} max={10} step={0.05} disabled={locked}
              onChange={scale => { if (scale >= 0.01 && scale <= 10) s.setRecipe({ transform: { ...recipe.transform, scale: [scale, scale, scale] } }) }} />
            <ModelRotationRows rotation={recipe.transform.rotation.map(toDegrees) as ModelRotation} disabled={locked} onChange={(axis, degrees) => {
              const rotation: ModelRotation = [...recipe.transform.rotation]
              rotation[axis] = degrees * Math.PI / 180
              s.setRecipe({ transform: { ...recipe.transform, rotation } })
            }} />
            <div className="mm-model-field-grid__wide"><ToggleRow label="Readable from both sides" value={recipe.twoSided ?? false} disabled={locked} description={TWO_SIDED_DESCRIPTION} onChange={twoSided => s.setRecipe({ twoSided })} /></div>
          </div>
        </Collapsible>
        {geometry && <Collapsible label="Geometry" icon={<AppIcon kind="layers" size={14} />}>
          <div className="mm-model-field-grid">
            <NumberInputRow label="Depth" value={geometry.depth} min={0.01} max={10} step={0.01} disabled={locked} onChange={depth => s.setRecipe({ geometry: { ...geometry, depth } })} />
            <NumberInputRow label="Curve detail" value={geometry.curveSegments} min={1} max={64} step={1} disabled={locked} onChange={curveSegments => s.setRecipe({ geometry: { ...geometry, curveSegments } })} />
            <SelectRow label="Pivot" value={recipe.transform.pivot} disabled={locked} options={[{ value: 'center', label: 'Center' }, { value: 'bottom', label: 'Bottom' }]} onChange={pivot => s.setRecipe({ transform: { ...recipe.transform, pivot: pivot as 'center' | 'bottom' } })} />
            <div className="mm-model-field-grid__wide"><ToggleRow label="Bevel" value={geometry.bevelEnabled} disabled={locked} onChange={bevelEnabled => s.setRecipe({ geometry: { ...geometry, bevelEnabled,
              ...(bevelEnabled ? { bevelSize: geometry.bevelSize > 1e-7 ? geometry.bevelSize : 0.015, bevelThickness: geometry.bevelThickness || 0.015, bevelSegments: geometry.bevelSegments || 3 } : {}) } })} /></div>
            {geometry.bevelEnabled && <>
              <NumberInputRow label="Bevel width" value={geometry.bevelSize} min={0} max={1} step={0.005} disabled={locked} onChange={bevelSize => s.setRecipe({ geometry: { ...geometry, bevelSize } })} />
              <NumberInputRow label="Bevel thickness" value={geometry.bevelThickness} min={0} max={1} step={0.005} disabled={locked} onChange={bevelThickness => s.setRecipe({ geometry: { ...geometry, bevelThickness } })} />
              <NumberInputRow label="Bevel segments" value={geometry.bevelSegments} min={1} max={16} step={1} disabled={locked} onChange={bevelSegments => s.setRecipe({ geometry: { ...geometry, bevelSegments } })} />
            </>}
          </div>

        </Collapsible>}
        <Collapsible label="Materials" icon={<AppIcon kind="edit" size={14} />}>{material('front')}{material('side')}</Collapsible>
        {preview && <Collapsible label="Preview" icon={<AppIcon kind="image" size={14} />}>
          <p>Preview lighting, background and motion are included in PNG previews, not the GLB.</p>
          <PaletteColorRow label="Preview background" value={preview.background} disabled={locked} onChange={background => s.setRecipe({ preview: { ...preview, background } })} />
          <SliderRow label="Preview lighting" value={preview.lightIntensity} min={0.1} max={4} disabled={locked} onChange={lightIntensity => s.setRecipe({ preview: { ...preview, lightIntensity } })} />
          <SelectRow label="Preview environment" value={preview.environment} disabled={locked} options={[{ value: 'neutral', label: 'Neutral' }, { value: 'studio', label: 'Studio' }]} onChange={environment => s.setRecipe({ preview: { ...preview, environment: environment as 'neutral' | 'studio' } })} />
          <ToggleRow label="Preview grid" value={preview.grid ?? true} disabled={locked} onChange={grid => s.setRecipe({ preview: { ...preview, grid } })} />
          <ToggleRow label="Preview shadows" value={preview.shadows ?? true} disabled={locked} onChange={shadows => s.setRecipe({ preview: { ...preview, shadows } })} />
          <ToggleRow label="Turntable" value={preview.turntable ?? false} disabled={locked} description="Stops when you navigate the viewport." onChange={turntable => s.setRecipe({ preview: { ...preview, turntable } })} />
        </Collapsible>}
      </>}
      {tab === 'output' && <>
        <ModelPrepareGroup assetId={s.asset?.id ?? null} ownerId={s.asset?.userId ?? null} version={s.activeVersion}
          available={s.asset?.status === 'ready'} disabled={busy || s.status === 'loading-model'} />
        <Collapsible label="Model Output" icon={<AppIcon kind="save" size={14} />}>
          <p>{s.activeVersion ? `Viewing version ${s.activeVersion}` : 'Unsaved model'} · {(s.artifact?.glb.size ? s.artifact.glb.size.toLocaleString() : undefined) ?? s.versions.find(v => v.version === s.activeVersion)?.geometryStats.glbBytes?.toLocaleString() ?? '—'} GLB bytes</p>
          {!!s.versions.length && <SelectRow label="Model version" value={String(s.activeVersion)} disabled={busy || s.builtinTextureLoading} options={s.versions.map(v => ({ value: String(v.version), label: `Version ${v.version}` }))} onChange={version => loadVersion(Number(version))} />}
          {s.versions.length >= 50 && <IconChipButton onClick={() => { void s.moreVersions() }}>Load older versions</IconChipButton>}
        </Collapsible>
      </>}
      {(s.status === 'loading-source' || s.status === 'loading-model' || s.status === 'generating' || busy) && <div role="status">{s.progress ?? s.generationStage ?? (s.generationPending ? 'Updating 3D geometry…' : 'Loading model source…')} {s.status !== 'loading-model' && <IconChipButton disabled={s.status === 'deleting'} onClick={s.cancel}>Cancel operation</IconChipButton>}</div>}
      {s.cleanupNotice && <DrawerNotice tone="warning" title="Geometry cleanup" subject={noticeObject('Model', s.name || s.asset?.name || 'Untitled model', s.asset?.id ?? s.sessionKey)}>{s.cleanupNotice}</DrawerNotice>}
      {s.error && <DrawerNotice tone="error" role="alert" title="Model operation failed" subject={noticeObject('Model', s.name || s.asset?.name || 'Untitled model', s.asset?.id ?? s.sessionKey)}>{s.error}
        {s.generationErrorCode && <p>{modelGenerationRecovery(s.generationErrorCode, s.recipe, s.error).text}</p>}
        {(s.saveTarget || s.saveFailure) && <IconChipButton onClick={() => { void s.save() }}>Retry Save</IconChipButton>}
        {!s.saveTarget && !s.saveFailure && s.source && <IconChipButton onClick={() => { void s.retryGeneration() }}>{s.model ? 'Retry geometry update' : 'Retry generation'}</IconChipButton>}
        {!s.source && !s.asset && <IconChipButton onClick={() => { void s.retrySource() }}>Retry source</IconChipButton>}
      </DrawerNotice>}
      {[...new Set(s.warnings)].map(warning => <DrawerNotice key={warning} tone="warning" title={/^Bevel/.test(warning) ? 'Bevel adjustment' : 'Model source'} subject={noticeObject('Model', s.name || s.asset?.name || 'Untitled model', s.asset?.id ?? s.sessionKey)}>{warning}</DrawerNotice>)}
    </div>
    {(pendingVersion !== null || revertOpen) && <ConfirmDialog title="Discard model edits?" message="Reloading a saved version replaces your current edits." confirmLabel="Discard and Reload" onCancel={() => { setPendingVersion(null); setRevertOpen(false) }} onConfirm={() => { if (pendingVersion !== null && s.asset) s.load(s.asset, pendingVersion); else if (s.error) void s.reloadLatest(); else s.revert(); setPendingVersion(null); setRevertOpen(false) }} />}
  </>
}
