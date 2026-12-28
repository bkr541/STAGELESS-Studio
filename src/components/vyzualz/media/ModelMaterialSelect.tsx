import { useEffect, useState } from 'react'
import { useMediaStore } from '../../../stores/mediaStore'
import { listModelLibraryMaterials, removeModelLibraryMaterial, isModelLibraryMaterialId, type ModelLibraryMaterial } from '../../../features/models/materials/modelMaterialLibrary'
import { materialPresetWarnings } from '../../../features/models/materials/modelMaterialPresets'
import { MODEL_MATERIAL_PRESETS } from '../../../features/models/materials/modelMaterials'
import { SelectRow } from '../react/ReactControlRows'
import { IconChipButton } from '../react/controls/IconChipButton'
import { ConfirmDialog } from '../react/controls/ConfirmDialog'
import { useModelEditorStore } from '../../../features/models/state/modelEditorStore'
import { noticeName } from '../shared/noticeCause'
import { MediaNoticeCard } from './MediaNoticeCard'
import { materialNotice } from './modelNotices'

export function ModelMaterialSelect({ value, disabled, onChange, ariaLabel = 'Material' }: {
  value?: string; disabled: boolean; ariaLabel?: string; onChange: (id: string | undefined) => Promise<void>
}) {
  const account = useMediaStore(state => state.accountId)
  const [library, setLibrary] = useState<ModelLibraryMaterial[]>([]), [loading, setLoading] = useState(false), [error, setError] = useState<{ step: 'apply' | 'remove'; reason: string } | null>(null)
  const modelName = useModelEditorStore(s => noticeName(s.builtinModel?.name || s.name || s.asset?.name, 'Model', s.asset?.id ?? s.sessionKey))
  useEffect(() => {
    let active = true
    setLibrary([]); setError(null); setRemoveOpen(false)
    const refresh = () => { void listModelLibraryMaterials().then(list => { if (active) setLibrary(list) }).catch(() => {}) }
    refresh(); window.addEventListener('stageless-material-library', refresh)
    return () => { active = false; window.removeEventListener('stageless-material-library', refresh) }
  }, [account])
  const [removeOpen, setRemoveOpen] = useState(false)
  const warnings = value ? library.find(item => item.id === value)?.warnings ?? materialPresetWarnings(value) : []
  return <div className="mm-model-material">
    <SelectRow placement="below" menuSearch menuSearchPlaceholder="Search materials…" label="Material" ariaLabel={ariaLabel} disabled={disabled || loading} value={value ?? ''}
      options={[{ value: '', label: 'Original / Custom' }, ...Object.keys(MODEL_MATERIAL_PRESETS).map(name => ({ value: name, label: name })), ...library.map(item => ({ value: item.id, label: `Imported · ${item.name}` })), ...(value && isModelLibraryMaterialId(value) && !library.some(item => item.id === value) ? [{ value, label: 'Applied material (source unavailable)' }] : [])]}
      onChange={id => { setError(null); setLoading(true); void onChange(id || undefined).catch(e => setError({ step: 'apply', reason: e instanceof Error ? e.message : 'Could not apply this material.' })).finally(() => setLoading(false)) }} />
    {value && library.some(item => item.id === value) && <IconChipButton disabled={disabled || loading} onClick={() => setRemoveOpen(true)}>Remove local material file</IconChipButton>}
    {removeOpen && value && <ConfirmDialog title="Remove local material file?" message="This removes all material options from that GLB on this device. Applied materials and saved models keep their appearance. Generated recipes need the original file re-imported to regenerate." confirmLabel="Remove local file" onCancel={() => setRemoveOpen(false)} onConfirm={() => {
      if (useMediaStore.getState().accountId !== account) { setRemoveOpen(false); return }
      setLoading(true)
      void removeModelLibraryMaterial(value).then(() => { setRemoveOpen(false); window.dispatchEvent(new Event('stageless-material-library')) }).catch(e => setError({ step: 'remove', reason: e instanceof Error ? e.message : 'Could not remove this material.' })).finally(() => setLoading(false))
    }} />}
    {warnings.map(warning => <p className="rv-ctrl-description" key={warning}>{warning}</p>)}
    {error && <MediaNoticeCard notice={materialNotice(error.step, modelName, error.reason)} />}
  </div>
}
