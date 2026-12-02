import { useEffect, useRef, useState } from 'react'
import { useMediaStore } from '../../../stores/mediaStore'
import { listModelLibraryMaterials, importModelLibraryMaterial, removeModelLibraryMaterial, isModelLibraryMaterialId, type ModelLibraryMaterial } from '../../../features/models/materials/modelMaterialLibrary'
import { materialPresetWarnings } from '../../../features/models/materials/modelMaterialPresets'
import { MODEL_MATERIAL_PRESETS } from '../../../features/models/materials/modelMaterials'
import { SelectRow } from '../react/ReactControlRows'
import { IconChipButton } from '../react/controls/IconChipButton'
import { ConfirmDialog } from '../react/controls/ConfirmDialog'
import { DrawerNotice } from '../shared/DrawerNotice'

export function ModelMaterialSelect({ value, disabled, onChange, ariaLabel = 'Material' }: {
  value?: string; disabled: boolean; ariaLabel?: string; onChange: (id: string | undefined) => Promise<void>
}) {
  const account = useMediaStore(state => state.accountId)
  const input = useRef<HTMLInputElement>(null)
  const [library, setLibrary] = useState<ModelLibraryMaterial[]>([]), [loading, setLoading] = useState(false), [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    setLibrary([]); setError(null); setRemoveOpen(false)
    const refresh = () => { void listModelLibraryMaterials().then(list => { if (active) setLibrary(list) }).catch(() => {}) }
    refresh(); window.addEventListener('stageless-material-library', refresh)
    return () => { active = false; window.removeEventListener('stageless-material-library', refresh) }
  }, [account])
  const [removeOpen, setRemoveOpen] = useState(false)
  const warnings = value ? library.find(item => item.id === value)?.warnings ?? materialPresetWarnings(value) : []
  return <>
    <SelectRow placement="below" menuSearch menuSearchPlaceholder="Search materials…" label="Material" ariaLabel={ariaLabel} disabled={disabled || loading} value={value ?? ''}
      options={[{ value: '', label: 'Original / Custom' }, ...Object.keys(MODEL_MATERIAL_PRESETS).map(name => ({ value: name, label: name })), ...library.map(item => ({ value: item.id, label: `Imported · ${item.name}` })), ...(value && isModelLibraryMaterialId(value) && !library.some(item => item.id === value) ? [{ value, label: 'Applied material (source unavailable)' }] : [])]}
      onChange={id => { setError(null); setLoading(true); void onChange(id || undefined).catch(e => setError(e instanceof Error ? e.message : 'Could not apply this material.')).finally(() => setLoading(false)) }} />
    <input ref={input} type="file" accept=".glb,model/gltf-binary" hidden onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ''
      if (!file) return
      setLoading(true); setError(null)
      try {
        const imported = await importModelLibraryMaterial(file)
        window.dispatchEvent(new Event('stageless-material-library'))
        if (useMediaStore.getState().accountId !== account) return
        if (imported.length === 1) await onChange(imported[0].id)
      } catch (e) { setError(e instanceof Error ? e.message : 'Could not import this material.') }
      finally { setLoading(false) }
    }} />
    <IconChipButton labeled disabled={disabled || loading} onClick={() => input.current?.click()}>{loading ? 'Reading material…' : 'Import material GLB'}</IconChipButton>
    {value && library.some(item => item.id === value) && <IconChipButton disabled={disabled || loading} onClick={() => setRemoveOpen(true)}>Remove local material file</IconChipButton>}
    {removeOpen && value && <ConfirmDialog title="Remove local material file?" message="This removes all material options from that GLB on this device. Applied materials and saved models keep their appearance. Generated recipes need the original file re-imported to regenerate." confirmLabel="Remove local file" onCancel={() => setRemoveOpen(false)} onConfirm={() => {
      if (useMediaStore.getState().accountId !== account) { setRemoveOpen(false); return }
      setLoading(true)
      void removeModelLibraryMaterial(value).then(() => { setRemoveOpen(false); window.dispatchEvent(new Event('stageless-material-library')) }).catch(e => setError(e instanceof Error ? e.message : 'Could not remove this material.')).finally(() => setLoading(false))
    }} />}
    <p className="rv-ctrl-description">Imported materials stay on this device. Saved models embed their materials. Blender files need conversion before import.</p>
    {warnings.map(warning => <p className="rv-ctrl-description" key={warning}>{warning}</p>)}
    {error && <DrawerNotice tone="error" title="Material unavailable" role="alert">{error}</DrawerNotice>}
  </>
}
