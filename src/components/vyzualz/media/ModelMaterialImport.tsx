import { useRef, useState } from 'react'
import { importModelLibraryMaterial } from '../../../features/models/materials/modelMaterialLibrary'
import { HeaderIconKey } from '../layout/HeaderIconKey'
import { AppIcon } from '../../shared/icons/AppIcon'

/** Imports into the material library; the Material selector applies it to a surface. */
export function ModelMaterialImport({ disabled }: { disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  return <>
    <HeaderIconKey label="Import Material GLB" title={error ?? 'Import a GLB into the material library'} icon={<AppIcon kind="fileImport" size={15} />} disabled={disabled || busy} onClick={() => input.current?.click()} />
    <input ref={input} type="file" accept=".glb,model/gltf-binary" hidden onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ''; if (!file) return
      setBusy(true); setError(null)
      try { await importModelLibraryMaterial(file); window.dispatchEvent(new Event('stageless-material-library')) }
      catch (e) { setError(e instanceof Error ? e.message : 'Material import failed.') }
      finally { setBusy(false) }
    }} />
    {error && <span role="alert">{error}</span>}
  </>
}
