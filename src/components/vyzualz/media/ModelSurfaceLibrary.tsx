import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { MODEL_TEXTURES, SURFACE_TEXTURE_IDS, modelSwatchUrl } from '../../../features/models/domain/modelTextures'
import { MODEL_MATERIAL_PRESETS } from '../../../features/models/materials/modelMaterials'
import { listModelLibraryMaterials, type ModelLibraryMaterial } from '../../../features/models/materials/modelMaterialLibrary'
import { useMediaStore } from '../../../stores/mediaStore'
import { AppIcon } from '../../shared/icons/AppIcon'
import { Collapsible } from '../react/ReactControlRows'
import { computeVirtualMediaWindow, MEDIA_SHEET_GAP } from './mediaLibraryWindow'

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

interface Swatch { id: string; name: string; type: string; preview: ReactNode }

function SwatchSheet({ items, viewMode, empty }: { items: Swatch[]; viewMode: 'grid' | 'list'; empty: string }) {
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
      {items.map(item => <li key={item.id} className={`mm-model-card ${grid ? 'vz-media-card vz-media-card--sheet' : 'mm-model-card--list'}`} title={item.name}>
        {/* A reference card, not a control: surfaces are applied from the model editor. */}
        <div className="mm-model-card-select mm-surface-card">
          <span className="mm-model-card-preview">{item.preview}</span>
          {grid ? <>
            <span className="vz-media-type-badge">{item.type}</span>
            <span className="vz-media-sheet-name">{item.name}</span>
          </> : <span className="mm-model-card-text">
            <span className="mm-model-card-name">{item.name}</span>
            <span className="mm-model-card-type">{item.type}</span>
          </span>}
        </div>
      </li>)}
    </ul>
  </div>
}

const builtinPreview = (kind: 'materials' | 'textures', id: string) => <img src={modelSwatchUrl(kind, id)} alt="" loading="lazy" decoding="async" />
const matching = (items: Swatch[], search: string) => items.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase()))

interface GroupProps { search: string; viewMode: 'grid' | 'list'; searchControl: ReactNode }

function MaterialsGroup({ search, viewMode, searchControl }: GroupProps) {
  const account = useMediaStore(state => state.accountId)
  const [imported, setImported] = useState<ModelLibraryMaterial[]>([])
  useEffect(() => {
    let active = true; setImported([])
    const refresh = () => { void listModelLibraryMaterials().then(list => { if (active) setImported(list) }).catch(() => {}) }
    refresh(); window.addEventListener('stageless-material-library', refresh)
    return () => { active = false; window.removeEventListener('stageless-material-library', refresh) }
  }, [account])
  const items: Swatch[] = [
    ...Object.keys(MODEL_MATERIAL_PRESETS).map(name => ({ id: name, name, type: 'Built-in', preview: builtinPreview('materials', name) })),
    ...imported.map(item => ({ id: item.id, name: item.name, type: 'Imported', preview: <ImportedSwatch id={item.id} /> })),
  ]
  return <section className="mm-visual-library-group" aria-label="Materials">
    <Collapsible label="Materials" icon={<AppIcon kind="layers" size={15} />}>
      {searchControl}
      <SwatchSheet items={matching(items, search)} viewMode={viewMode} empty="No materials match this search." />
    </Collapsible>
  </section>
}

function SurfaceTextureGroup({ search, viewMode, searchControl }: GroupProps) {
  const items: Swatch[] = SURFACE_TEXTURE_IDS.map(id => ({ id, name: MODEL_TEXTURES[id], type: 'Built-in', preview: builtinPreview('textures', id) }))
  return <section className="mm-visual-library-group" aria-label="Surface Texture">
    <Collapsible label="Surface Texture" icon={<AppIcon kind="image" size={15} />}>
      {searchControl}
      <p className="rv-ctrl-description">Shown on a plain white base. On a model, most textures keep that slot’s color and metallic finish.</p>
      <SwatchSheet items={matching(items, search)} viewMode={viewMode} empty="No surface textures match this search." />
    </Collapsible>
  </section>
}

export function ModelSurfaceLibrary({ materials, textures }: { materials: GroupProps; textures: GroupProps }) {
  return <><MaterialsGroup {...materials} /><SurfaceTextureGroup {...textures} /></>
}
