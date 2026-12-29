import { isPresetTransitionChoice, type PresetTransitionChoice } from '../../lib/presetTransitions'

/** Settings > System Settings > Rendering > Quality: one app-wide choice per device. Auto (the default) adjusts detail to hold the frame rate. Cinema reads it. */
export const RENDER_QUALITY_OPTIONS = ['Auto', 'High', 'Medium', 'Low'] as const
export type RenderQuality = typeof RENDER_QUALITY_OPTIONS[number]

/**
 * Every setting on Settings > System Settings that belongs to the user and survives a restart.
 * Not included on purpose: Quality (it belongs to the device, because a phone and a computer need different levels), Reset Effects / Reset Modulation / Copy Diagnostics (actions), Keyboard Shortcuts (a fixed list),
 * and Media Sync (status).
 */
export interface SystemSettings {
  autoPerformanceDefault: boolean
  arrangementChoreographyEnabled: boolean
  /** Settings > System Settings > Auto-enable BPM Sync. */
  autoEnableBpmSync: boolean
  /** Settings > System Settings > Transitions in React: blend between presets (and engines) instead of cutting. */
  transitionsEnabled: boolean
  /** The style used for those transitions, or Random. A per-pad or per-cue override can replace it later (see lib/presetTransitions.ts). */
  transitionStyle: PresetTransitionChoice
  /** Settings > System Settings > Transitions > Pause before updating text: typed text reaches the visualizer after a one-second pause. */
  textInputPauseEnabled: boolean
  /** Settings > System Settings > Transitions > Animate text changes: each typed-text preset plays its own text transition. */
  textTransitionsEnabled: boolean
}

export const SYSTEM_SETTING_KEYS = ['autoPerformanceDefault', 'arrangementChoreographyEnabled', 'autoEnableBpmSync', 'transitionsEnabled', 'transitionStyle', 'textInputPauseEnabled', 'textTransitionsEnabled'] as const satisfies readonly (keyof SystemSettings)[]

export function isRenderQuality(value: unknown): value is RenderQuality {
  return typeof value === 'string' && (RENDER_QUALITY_OPTIONS as readonly string[]).includes(value)
}

const VALIDATORS: { [K in keyof SystemSettings]: (value: unknown) => value is SystemSettings[K] } = {
  autoPerformanceDefault: (value): value is boolean => typeof value === 'boolean',
  arrangementChoreographyEnabled: (value): value is boolean => typeof value === 'boolean',
  autoEnableBpmSync: (value): value is boolean => typeof value === 'boolean',
  transitionsEnabled: (value): value is boolean => typeof value === 'boolean',
  transitionStyle: isPresetTransitionChoice,
  textInputPauseEnabled: (value): value is boolean => typeof value === 'boolean',
  textTransitionsEnabled: (value): value is boolean => typeof value === 'boolean',
}

/** Keeps only the recognised, valid settings of a stored object. A missing or invalid key simply means "not saved for this account". */
export function normalizeSystemSettings(raw: unknown): Partial<SystemSettings> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const source = raw as Record<string, unknown>
  const result: Record<string, unknown> = {}
  for (const key of SYSTEM_SETTING_KEYS) if (VALIDATORS[key](source[key])) result[key] = source[key]
  return result as Partial<SystemSettings>
}
