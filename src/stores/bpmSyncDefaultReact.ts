import { DEFAULT_CANVAS_PRESET_SETTINGS, type CanvasPresetSettings } from '../components/vyzualz/react/ReactTypes'

/**
 * Applies the "Auto-enable BPM Sync" setting to the BPM Sync toggles the React view stores (CANVAS, Sound Drawing, PIX GRID).
 * Cinema 2.0 does this in its parameter state, and HEADLINER reads the setting when it resolves a preset's values.
 * Pure: returns only what changes.
 */
type Settings = Record<string, unknown>
const isRecord = (value: unknown): value is Settings => value != null && typeof value === 'object' && !Array.isArray(value)

/** CANVAS keeps one toggle per renderer: flat `…BpmSync` fields and a `bpmSync` inside each renderer's own settings. */
function mapCanvas(settings: Settings, next: (current: boolean, authored: boolean) => boolean): Settings {
  const defaults = DEFAULT_CANVAS_PRESET_SETTINGS as unknown as Settings
  let changed = false
  const result: Settings = { ...settings }
  for (const [key, value] of Object.entries(settings)) {
    const authored = defaults[key]
    if (key.endsWith('BpmSync') && typeof value === 'boolean') {
      const updated = next(value, authored === true)
      if (updated !== value) { result[key] = updated; changed = true }
    } else if (isRecord(value) && typeof value.bpmSync === 'boolean') {
      const updated = next(value.bpmSync, isRecord(authored) && authored.bpmSync === true)
      if (updated !== value.bpmSync) { result[key] = { ...value, bpmSync: updated }; changed = true }
    }
  }
  return changed ? result : settings
}

/** The settings with every toggle off. Works on a full recipe or a preset's partial one. */
export function withCanvasBpmSyncOff<T extends object>(settings: T): T {
  return mapCanvas(settings as Settings, () => false) as T
}

/** Sound Drawing: the shared parameter, each instrument's toggle and WIREFRAME's values. All are authored on. */
export function withXyScopeBpmSync<T>(settings: T, value: boolean): T {
  if (!isRecord(settings)) return settings
  let changed = false
  const toggle = (record: unknown): unknown => {
    if (!isRecord(record)) return record
    let result = record
    if (typeof record.bpmSync === 'boolean' && record.bpmSync !== value) result = { ...result, bpmSync: value }
    if (isRecord(record.values)) {
      const values = toggle(record.values)
      if (values !== record.values) result = { ...result, values }
    }
    return result
  }
  const next: Settings = { ...settings }
  for (const [key, record] of Object.entries(settings)) {
    const updated = toggle(record)
    if (updated !== record) { next[key] = updated; changed = true }
  }
  return changed ? next as T : settings
}

interface Source {
  canvasPresetSettings: CanvasPresetSettings
  xyScopeSettings: unknown
  pixGridState: { bpmSync: boolean }
}

/**
 * `enabled` false switches every stored toggle off; true puts each back to how it was authored.
 * `authoredCanvas` is the selected CANVAS preset's own recipe, which wins over the engine defaults.
 */
export function applyBpmSyncDefaultToReactState(state: Source, enabled: boolean, authoredCanvas: Partial<CanvasPresetSettings> = {}): Partial<Record<keyof Source, unknown>> | null {
  const patch: Partial<Record<keyof Source, unknown>> = {}
  const preset = authoredCanvas as Settings
  const canvas = mapCanvas(state.canvasPresetSettings as unknown as Settings, (_current, authored) => enabled && authored)
  const restored = enabled
    ? Object.entries(preset).reduce<Settings>((result, [key, value]) => {
        const current = result[key]
        if (key.endsWith('BpmSync') && typeof value === 'boolean') return { ...result, [key]: value }
        if (isRecord(value) && typeof value.bpmSync === 'boolean' && isRecord(current)) return { ...result, [key]: { ...current, bpmSync: value.bpmSync } }
        return result
      }, canvas)
    : canvas
  if (restored !== state.canvasPresetSettings as unknown) patch.canvasPresetSettings = restored
  const xy = withXyScopeBpmSync(state.xyScopeSettings, enabled)
  if (xy !== state.xyScopeSettings) patch.xyScopeSettings = xy
  if (state.pixGridState.bpmSync !== enabled) patch.pixGridState = { ...state.pixGridState, bpmSync: enabled }
  return Object.keys(patch).length > 0 ? patch : null
}
