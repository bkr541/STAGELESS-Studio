import { DualRailCollapsible } from '../../../components/vyzualz/react/DualRailCollapsible'
import { useShallow } from 'zustand/react/shallow'
import { useBrandKitStore } from '../brandKitStore'
import { useReactStore } from '../../../stores/reactStore'

function paletteFingerprint(values: readonly string[]): string {
  let hash = 2166136261
  for (const value of values.join('|')) {
    hash ^= value.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function BrandPersonalizationDiagnostics({ defaultOpen = false }: { defaultOpen?: boolean } = {}) {
  const { activeKit, activeMetadata, error } = useBrandKitStore(useShallow(state => ({
    activeKit: state.activeKit,
    activeMetadata: state.activeMetadata,
    error: state.error,
  })))
  const { activeEngineId, activePresetId } = useReactStore(useShallow(state => ({
    activeEngineId: state.activeReactEngineId,
    activePresetId: state.activeReactPresetId,
  })))
  const presetRule = activeKit && activePresetId ? activeKit.presetRules[activePresetId] : undefined
  const engineRule = activeKit?.engineRules[activeEngineId]
  const engineSupported = true
  const effectiveMode = !activeKit || activeKit.autoApply === false || !engineSupported || presetRule?.enabled === false
    ? 'original'
    : presetRule?.mode ?? engineRule?.mode ?? 'hybrid'
  const effectiveStrength = effectiveMode === 'original'
    ? 0
    : Math.max(0, Math.min(1, presetRule?.strength ?? engineRule?.strength ?? activeKit?.defaultStrength ?? 0))

  return (
    <DualRailCollapsible label="Personalization diagnostics" defaultOpen={defaultOpen} className="bk-diagnostics">
      <dl>
        <div><dt>Active kit</dt><dd>{activeKit ? `${activeKit.name} (${activeKit.id})` : 'None'}</dd></div>
        <div><dt>Palette fingerprint</dt><dd>{activeKit ? paletteFingerprint(Object.values(activeKit.palette)) : 'standard'}</dd></div>
        <div><dt>Current engine</dt><dd>{activeEngineId}</dd></div>
        <div><dt>Effective mode</dt><dd>{effectiveMode}</dd></div>
        <div><dt>Effective strength</dt><dd>{Math.round(effectiveStrength * 100)}%</dd></div>
        <div><dt>Last sync</dt><dd>{activeMetadata.lastSyncedAt ?? 'Not synchronized'}</dd></div>
        <div><dt>Last error</dt><dd>{error ?? 'None'}</dd></div>
      </dl>
    </DualRailCollapsible>
  )
}
