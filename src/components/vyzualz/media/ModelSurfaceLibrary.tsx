import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { MODEL_TEXTURES, SURFACE_TEXTURE_IDS, modelSwatchUrl } from '../../../features/models/domain/modelTextures'
import { MODEL_MATERIAL_PRESETS } from '../../../features/models/materials/modelMaterials'
import { listModelLibraryMaterials, type ModelLibraryMaterial } from '../../../features/models/materials/modelMaterialLibrary'
import type { ModelSurface } from '../../../features/models/materials/surfaceBlock'
import { useMediaStore } from '../../../stores/mediaStore'
import { AppIcon } from '../../shared/icons/AppIcon'
import { Collapsible } from '../react/ReactControlRows'
import { computeVirtualMediaWindow, MEDIA_SHEET_GAP } from './mediaLibraryWindow'
import { readGroupSize, rememberGroupSize } from './libraryGroupReservation'

// Imported materials exist only on this device, so they are drawn here, one at a time, and kept for the session.
const importedSwatches = new Map<string, Promise<string>>()
let drawing: Promise<unknown> = Promise.resolve()
function importedSwatch(id: string): Promise<string> {
  let swatch = importedSwatches.get(id)
  if (!swatch) {
    swatch = drawing.then(async () => {
      const { renderMaterialSwatch } = await import('../../../features/models/materials/renderMaterialSwatch')
      return URL.createObjectURL(await renderMaterialSwatch({ material: id }))
    })
    drawing = swatch.catch(() => { importedSwatches.delete(id) })
    importedSwatches.set(id, swatch)
  }
  return swatch
}

function ImportedSwatch({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let active = true; setUrl(null)
    void importedSwatch(id).then(next => { if (active) setUrl(next) }).catch(() => {})
    return () => { active = false }
  }, [id])
  return url ? <img src={url} alt="" /> : <AppIcon kind="layers" size={28} />
}

/** The card the user picked; `key` is unique across both groups. */
export interface SurfaceSelection { key: string; name: string; surface: ModelSurface }
interface Picking { activeKey?: string | null; onSelect?: (selection: SurfaceSelection) => void }
interface Swatch extends SurfaceSelection { type: string; preview: ReactNode }

function SwatchSheet({ items, placeholders = 0, viewMode, empty, activeKey, onSelect }: { items: Swatch[]; placeholders?: number; viewMode: 'grid' | 'list'; empty: string } & Picking) {
  const root = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(280)
  useEffect(() => {
    const element = root.current
    if (!element) return
    const update = () => setWidth(element.clientWidth || 280)
    update()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null; observer?.observe(element)
    return () => observer?.disconnect()
  }, [])
  const grid = viewMode === 'grid'
  const { tileSize } = computeVirtualMediaWindow({ itemCount: items.length, width, height: 320, scrollTop: 0, viewMode, manager: true })
  const layout = grid ? { '--vz-sheet-tile': `${tileSize}px` } : { '--mm-model-list-card-height': `${64 - MEDIA_SHEET_GAP}px` }
  return <div ref={root}>
    {!items.length && <div className="vz-media-page-state">{empty}</div>}
    <ul className={`mm-surface-sheet ${grid ? 'vz-media-sheet' : 'vz-media-list mm-model-card-list'}`} style={layout as CSSProperties}>
      {items.map(item => <li key={item.key} className={`mm-model-card ${grid ? 'vz-media-card vz-media-card--sheet' : 'mm-model-card--list'}`} title={item.name}>
        {/* Picking a card only previews it; surfaces are applied from the model editor. */}
        <button type="button" className="mm-model-card-select mm-surface-card" aria-label={`Preview ${item.name}`} aria-pressed={item.key === activeKey}
          onClick={() => onSelect?.({ key: item.key, name: item.name, surface: item.surface })}>
          <span className="mm-model-card-preview">{item.preview}</span>
          {grid ? <>
            <span className="vz-media-type-badge">{item.type}</span>
            <span className="vz-media-sheet-name">{item.name}</span>
          </> : <span className="mm-model-card-text">
            <span className="mm-model-card-name">{item.name}</span>
            <span className="mm-model-card-type">{item.type}</span>
          </span>}
        </button>
      </li>)}
      {Array.from({ length: placeholders }, (_, index) => <li key={`placeholder:${index}`} aria-hidden="true"
        className={grid ? 'vz-media-card vz-media-card--sheet vz-media-card--skeleton' : 'mm-model-card--list vz-media-skeleton-row'}>
        {!grid && <span className="vz-media-skeleton-thumb" />}
        <span className="vz-media-skeleton-name" />
      </li>)}
    </ul>
    {placeholders > 0 && <span role="status" className="sr-only">Loading imported materials…</span>}
  </div>
}

const builtinPreview = (kind: 'materials' | 'textures', id: string) => <img src={modelSwatchUrl(kind, id)} alt="" loading="lazy" decoding="async" />
const matching = (items: Swatch[], search: string) => items.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase()))

interface GroupProps { search: string; viewMode: 'grid' | 'list'; searchControl: ReactNode }

function MaterialsGroup({ search, viewMode, searchControl, activeKey, onSelect }: GroupProps & Picking) {
  const account = useMediaStore(state => state.accountId)
  // null until the first list arrives.
  const [imported, setImported] = useState<ModelLibraryMaterial[] | null>(null)
  useEffect(() => {
    let active = true; setImported(null)
    const refresh = () => { void listModelLibraryMaterials().then(list => {
      if (!active) return
      setImported(list)
      rememberGroupSize('materials', { cards: list.length, more: false })
    }).catch(() => { if (active) setImported(current => current ?? []) }) }
    refresh(); window.addEventListener('stageless-material-library', refresh)
    return () => { active = false; window.removeEventListener('stageless-material-library', refresh) }
  }, [account])
  const items: Swatch[] = [
    ...Object.keys(MODEL_MATERIAL_PRESETS).map(name => ({ key: `materials:${name}`, name, surface: { material: name }, type: 'Built-in', preview: builtinPreview('materials', name) })),
    ...(imported ?? []).map(item => ({ key: `materials:${item.id}`, name: item.name, surface: { material: item.id }, type: 'Imported', preview: <ImportedSwatch id={item.id} /> })),
  ]
  return <section className="mm-visual-library-group" aria-label="Materials">
    <Collapsible label="Materials" icon={<AppIcon kind="layers" size={15} />}>
      {searchControl}
      <SwatchSheet items={matching(items, search)} placeholders={imported || search ? 0 : readGroupSize('materials')?.cards ?? 0} viewMode={viewMode} empty="No materials match this search." activeKey={activeKey} onSelect={onSelect} />
    </Collapsible>
  </section>
}

function SurfaceTextureGroup({ search, viewMode, searchControl, activeKey, onSelect }: GroupProps & Picking) {
  const items: Swatch[] = SURFACE_TEXTURE_IDS.map(id => ({ key: `textures:${id}`, name: MODEL_TEXTURES[id], surface: { texture: id }, type: 'Built-in', preview: builtinPreview('textures', id) }))
  return <section className="mm-visual-library-group" aria-label="Surface Texture">
    <Collapsible label="Surface Texture" icon={<AppIcon kind="image" size={15} />}>
      {searchControl}
      <p className="rv-ctrl-description">Shown on a plain white base. On a model, most textures keep that slot’s color and metallic finish.</p>
      <SwatchSheet items={matching(items, search)} viewMode={viewMode} empty="No surface textures match this search." activeKey={activeKey} onSelect={onSelect} />
    </Collapsible>
  </section>
}

export function ModelSurfaceLibrary({ materials, textures, ...picking }: { materials: GroupProps; textures: GroupProps } & Picking) {
  return <><MaterialsGroup {...materials} {...picking} /><SurfaceTextureGroup {...textures} {...picking} /></>
}
