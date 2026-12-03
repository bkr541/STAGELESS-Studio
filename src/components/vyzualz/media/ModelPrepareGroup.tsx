import { useStore } from 'zustand'
import { cinema2LiveModelPreparation } from '../cinema2/model/Cinema2LiveModelPreparation'
import { serializeUserModelBinding } from '../cinema2/model/Cinema2ModelBinding'
import { Collapsible } from '../react/ReactControlRows'
import { IconChipButton } from '../react/controls/IconChipButton'
import { AppIcon } from '../../shared/icons/AppIcon'

const mib = (bytes: number) => `${(bytes / 1048576).toFixed(1)} MiB`
const STATUS = { queued: 'Queued', preparing: 'Preparing…', ready: 'Ready', error: 'Failed' } as const

export function ModelPrepareGroup({ assetId, ownerId, version, available, disabled = false }: {
  assetId: string | null
  ownerId: string | null
  version: number
  available: boolean
  disabled?: boolean
}) {
  const preparation = cinema2LiveModelPreparation
  const state = useStore(preparation.store)
  const binding = assetId && version > 0 ? { kind: 'user-model' as const, modelAssetId: assetId, version } : null
  const selected = binding ? state.models[serializeUserModelBinding(binding)] : undefined
  const canPrepare = !!binding && available && state.userId !== null && state.userId === ownerId
  const totalBytes = Object.values(state.models).reduce((sum, model) => sum + model.memoryBytes, 0)
  return <Collapsible label="Prepare" icon={<AppIcon kind="play" size={14} />}>
    <div className="mm-model-prepare-actions">
      <IconChipButton labeled icon={<AppIcon kind="play" size={16} />} tone={selected ? 'primary' : 'default'}
        aria-label="Prepare for Live Use" aria-pressed={!!selected} disabled={disabled || (!canPrepare && !selected)}
        onClick={() => { if (binding) { if (selected) preparation.disable(binding); else preparation.enable(binding) } }}>Live Use</IconChipButton>
      <IconChipButton disabled aria-label="Preparation option 2, coming soon" icon={<AppIcon kind="plus" size={16} />}>Coming Soon</IconChipButton>
      <IconChipButton disabled aria-label="Preparation option 3, coming soon" icon={<AppIcon kind="plus" size={16} />}>Coming Soon</IconChipButton>
    </div>
    <p className="rv-ctrl-description">Keep this saved model version loaded for live use. Selected versions prepare automatically when STAGELESS opens on this device.</p>
    {!binding ? <p className="rv-ctrl-description">Save a model version before preparing it for Live Use.</p>
      : !available ? <p className="rv-ctrl-description">This saved model is unavailable.</p>
      : state.userId !== ownerId && <p className="rv-ctrl-description">Sign in to the model’s account to prepare it.</p>}
    <div role="status" aria-live="polite">
      <p>{selected ? `${STATUS[selected.status]} · Version ${version}${selected.status === 'ready' ? ` · ${mib(selected.memoryBytes)} estimated model memory` : ''}` : 'Not Prepared'}</p>
      {selected?.message && <p>{selected.message}</p>}
    </div>
    {selected?.status === 'error' && binding && <IconChipButton labeled onClick={() => preparation.retry(binding)}>Retry preparation</IconChipButton>}
    {selected && <p className="rv-ctrl-description">Live Use memory: {mib(totalBytes)} / {mib(preparation.memoryBudget)} estimated. Presets may still need to prepare their lighting and effects.</p>}
    {state.preferenceError && <p role="alert">{state.preferenceError}</p>}
  </Collapsible>
}
