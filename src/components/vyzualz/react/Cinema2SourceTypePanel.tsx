import { useSyncExternalStore, type ReactNode } from 'react'
import type { Cinema2ParameterId } from '../cinema2/contracts/Cinema2NativePresetManifest'
import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import { captureCinema2WorkspacePresetState } from '../cinema2/runtime/Cinema2WorkspaceSession'
import { useReactStore } from '../../../stores/reactStore'
import { notify } from '../../../stores/notificationStore'
import { AppIcon } from '../../shared/icons/AppIcon'

const SOURCE_TYPES = [
  { id: 'text', label: 'TEXT', icon: 'text' },
  { id: 'model', label: 'MODEL', icon: 'cinema' },
] as const

/** Presets whose Source tab starts with a Text / Model choice, and the hidden parameter that remembers it. */
export const CINEMA2_SOURCE_TYPE_PARAMETERS: Readonly<Record<string, Cinema2ParameterId>> = Object.freeze({
  'drmvyz.cinema2.particle-dust': 'particle-dust-content-type' as Cinema2ParameterId,
  'drmvyz.cinema2.crystal-dust': 'crystal-dust-content-type' as Cinema2ParameterId,
  'drmvyz.cinema2.user-model-dust': 'user-model-dust-content-type' as Cinema2ParameterId,
  'drmvyz.cinema2.gravity-field': 'gravity-field-content-type' as Cinema2ParameterId,
  'drmvyz.cinema2.ion-field': 'ion-field-content-type' as Cinema2ParameterId,
  'drmvyz.cinema2.typepop': 'typepop-content-type' as Cinema2ParameterId,
  'drmvyz.cinema2.user-model-shatter': 'user-model-shatter-content-type' as Cinema2ParameterId,
  'drmvyz.cinema2.user-model-slices': 'user-model-slices-content-type' as Cinema2ParameterId,
})

/** The source choice, in Sound Drawing's source cards, followed by the chosen source's groups. */
export function Cinema2SourceTypePanel({ runtime, parameterId, text, model }: { runtime: Cinema2Runtime; parameterId: Cinema2ParameterId; text: ReactNode; model: ReactNode }) {
  const state = runtime.getParameterState()
  useSyncExternalStore(state.subscribe, state.getPersistentRevision)
  const selected = state.getValue(parameterId) === 'model' ? 'model' : 'text'
  const select = (next: typeof SOURCE_TYPES[number]['id']) => {
    if (next === selected) return
    const result = state.setPersistentValues({ [parameterId]: next } as Parameters<typeof state.setPersistentValues>[0])
    if (!result.ok) {
      notify('react', { tone: 'warning', title: 'Setting not applied', message: `The source was not changed: ${result.diagnostics[0]?.message ?? 'the value was rejected.'}` })
      return
    }
    useReactStore.getState().storeCinema2WorkspacePresetState(captureCinema2WorkspacePresetState(runtime))
  }
  return <>
    <div className="rv-sound-source-grid rv-cinema2-source-type-grid" role="group" aria-label="Source type">
      {SOURCE_TYPES.map(option => <button key={option.id} type="button"
        className={`rv-sound-source-card${selected === option.id ? ' is-active' : ''}`}
        aria-pressed={selected === option.id}
        onClick={() => select(option.id)}>
        <span className="rv-sound-source-card-icon"><AppIcon kind={option.icon} /></span>
        <span className="rv-sound-source-card-label">{option.label}</span>
      </button>)}
    </div>
    {selected === 'text' ? text : model}
  </>
}
