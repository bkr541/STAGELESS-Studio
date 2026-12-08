import { Collapsible, SelectRow, SliderRow, ToggleRow } from '../../../components/vyzualz/react/ReactControlRows'
import { SettingsActionRow } from '../../../components/vyzualz/settings/SettingsActionRow'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import type {
  BrandKit,
  BrandKitEngineRule,
  BrandKitEngineTarget,
  BrandPaletteRole,
  BrandPersonalizationMode,
  LaserDmxSemanticSource,
} from '../BrandKitTypes'
import { BRAND_PERSONALIZATION_MODES } from '../BrandKitTypes'
import { DEFAULT_LASER_DMX_ROLE_MAPPING } from '../laserDmxPersonalization'
import { BRAND_PALETTE_ROLE_LABELS, BrandKitPaletteEditor } from './BrandKitPaletteEditor'

export const BRAND_KIT_ENGINES: ReadonlyArray<{
  id: BrandKitEngineTarget
  label: string
}> = [
  { id: 'laserDmx', label: 'LaserDMX' },
]

export const BRAND_KIT_MODE_LABELS: Record<BrandPersonalizationMode, string> = {
  original: 'Original',
  hybrid: 'Hybrid',
  brand: 'Brand',
  custom: 'Custom',
}

const MODE_DESCRIPTIONS: Record<BrandPersonalizationMode, string> = {
  original: 'Keep each scene exactly as designed.',
  hybrid: 'Blend your identity into the scene while retaining its character.',
  brand: 'Map the Brand Kit semantic colors directly.',
  custom: 'Use an engine-specific semantic palette.',
}

const TRIGGERS: ReadonlyArray<{ source: LaserDmxSemanticSource; label: string }> = [
  { source: 'bass', label: 'Kick / Bass' },
  { source: 'snare', label: 'Snare / Clap' },
  { source: 'beat', label: 'Beat / Pulse' },
  { source: 'other', label: 'Fill / Flash' },
]

export function effectiveBrandKitEngineRule(kit: BrandKit, engineId: BrandKitEngineTarget): BrandKitEngineRule {
  return kit.engineRules[engineId] ?? {
    mode: 'hybrid',
    strength: kit.defaultStrength,
    ...(engineId === 'laserDmx' ? { preserveTriggerSemantics: true } : {}),
  }
}

export function BrandKitEngineControls({ kit, onChange }: {
  kit: BrandKit
  onChange: (engineRules: BrandKit['engineRules']) => void
}) {
  function updateRule(engineId: BrandKitEngineTarget, patch: Partial<BrandKitEngineRule>) {
    const current = effectiveBrandKitEngineRule(kit, engineId)
    onChange({
      ...kit.engineRules,
      [engineId]: { ...current, ...patch },
    })
  }

  function resetRule(engineId: BrandKitEngineTarget) {
    const next = { ...kit.engineRules }
    delete next[engineId]
    onChange(next)
  }

  return (
    <div className="bk-engine-list">
      {BRAND_KIT_ENGINES.map(engine => {
        const rule = effectiveBrandKitEngineRule(kit, engine.id)
        const customPalette = rule.customPalette ?? kit.palette
        // The same choice the renderer makes: only Custom mode reads the engine's own palette.
        const palette = rule.mode === 'custom' ? customPalette : kit.palette
        const original = rule.mode === 'original'
        const byTrigger = rule.preserveTriggerSemantics !== false
        const mapping = { ...DEFAULT_LASER_DMX_ROLE_MAPPING, ...rule.semanticRoleMapping }
        return (
          <Collapsible key={engine.id} label={engine.label} bodyClassName="vsm-settings-columns">
            <SelectRow label="Personalization Mode" value={rule.mode} description={MODE_DESCRIPTIONS[rule.mode]} onChange={value => updateRule(engine.id, {mode:value as BrandPersonalizationMode, ...(value === 'custom' && !rule.customPalette ? {customPalette:{...kit.palette}} : {})})} options={BRAND_PERSONALIZATION_MODES.map(value=>({value,label:BRAND_KIT_MODE_LABELS[value]}))} />
            <SliderRow id={`bk-strength-${engine.id}`} label="Strength" value={rule.strength} disabled={original} onChange={strength => updateRule(engine.id, {strength})} description="How far beam colors move toward your brand colors. Brightness, strobe and safety controls are not affected." />
            {engine.id === 'laserDmx' && (
              <ToggleRow
                label="Color by Trigger"
                value={byTrigger}
                disabled={original}
                onChange={preserveTriggerSemantics => updateRule(engine.id, { preserveTriggerSemantics })}
                description={byTrigger ? 'Each beam takes the color listed under Trigger Colors for the sound that fires it.' : 'Off: every beam takes the same color, whatever sound fires it.'}
              />
            )}
            <SettingsActionRow label="Reset to Brand Kit Default" icon={<AppIcon kind="undo" size={16} />} onClick={() => resetRule(engine.id)} description="Discard this engine's mode, strength and color settings." />
            {engine.id === 'laserDmx' && !original && (
              <Collapsible label="Trigger Colors" bodyClassName="vsm-settings-columns">
                {TRIGGERS.map(trigger => {
                  const role: BrandPaletteRole = mapping[byTrigger ? trigger.source : 'bass']
                  return (
                    <div key={trigger.source} className="rv-ctrl-toggle-row">
                      <div className="rv-ctrl-toggle-line">
                        <span className="rv-ctrl-label-cluster"><span className="rv-ctrl-label">{trigger.label}</span></span>
                        <span className="rv-ctrl-val bk-trigger-color"><i style={{ background: palette[role] }} aria-hidden="true" />{BRAND_PALETTE_ROLE_LABELS[role]}</span>
                      </div>
                    </div>
                  )
                })}
              </Collapsible>
            )}
            {rule.mode === 'custom' && (
              <Collapsible label="Custom Colors">
                <BrandKitPaletteEditor
                  palette={customPalette}
                  resetPalette={kit.palette}
                  compact
                  onChange={next => updateRule(engine.id, { customPalette: next })}
                />
                {rule.customPalette && (
                  <SettingsActionRow label="Remove Custom Colors" icon={<AppIcon kind="delete" size={16} />} description="Discard this engine's own palette." onClick={() => {
                    const { customPalette: _removed, ...withoutCustom } = rule
                    onChange({ ...kit.engineRules, [engine.id]: withoutCustom })
                  }} />
                )}
              </Collapsible>
            )}
          </Collapsible>
        )
      })}
    </div>
  )
}
