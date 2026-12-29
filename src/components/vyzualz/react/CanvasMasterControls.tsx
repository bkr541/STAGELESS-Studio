import { useReactStore } from '../../../stores/reactStore'
import { MasterControlsGroup } from './controls/MasterControlsGroup'
import { CANVAS_PRESET_BY_ID, DEFAULT_CANVAS_PRESET_ID, isCanvasLegacyEffectPresetId, type CanvasPresetRendererKind, type CanvasPresetSettings } from './ReactTypes'

interface BpmSyncSetting {
  read: (settings: CanvasPresetSettings) => boolean
  write: (settings: CanvasPresetSettings, value: boolean) => Partial<CanvasPresetSettings>
}

type NestedKey = { [Key in keyof CanvasPresetSettings]: CanvasPresetSettings[Key] extends { bpmSync: boolean } ? Key : never }[keyof CanvasPresetSettings]
const nested = (key: NestedKey): BpmSyncSetting => ({
  read: settings => settings[key].bpmSync,
  write: (settings, bpmSync) => ({ [key]: { ...settings[key], bpmSync } }),
})
const flat = (key: 'fractureBpmSync' | 'laserBpmSync' | 'particleBpmSync'): BpmSyncSetting => ({
  read: settings => settings[key],
  write: (_settings, value) => ({ [key]: value }),
})

/**
 * Where each CANVAS scene keeps its BPM Sync. A new renderer kind fails the type check until it is listed here.
 * `own-panel`: the scene's panel already draws its own Master Controls group. `null`: the scene only shows media.
 */
export const CANVAS_BPM_SYNC: Record<CanvasPresetRendererKind, BpmSyncSetting | 'own-panel' | null> = {
  standard: null,
  particleAura: flat('particleBpmSync'),
  fragmentCollage: flat('fractureBpmSync'),
  laserImageFx: flat('laserBpmSync'),
  cutbank: 'own-panel',
  shiftgrid: 'own-panel',
  imageMutation: nested('mutagen'),
  dataBleed: nested('dataBleed'),
  phaseDrag: nested('phaseDrag'),
  cellular: nested('cellular'),
  terminal: nested('terminal'),
  fluidity: nested('fluidity'),
  morph: nested('morph'),
  contour: nested('contour'),
  inlay: nested('inlay'),
  strata: nested('strata'),
  erode: nested('erode'),
  rift: nested('rift'),
  membrane: nested('membrane'),
  inflate: nested('inflate'),
  singularity: nested('singularity'),
  divinity: nested('divinity'),
  vhs: nested('vhs'),
  infiniForm: nested('infiniForm'),
}

export function CanvasMasterControls() {
  const presetId = useReactStore(state => state.selectedCanvasPresetId)
  const settings = useReactStore(state => state.canvasPresetSettings)
  const setSettings = useReactStore(state => state.setCanvasPresetSettings)
  if (isCanvasLegacyEffectPresetId(presetId)) return null
  const binding = CANVAS_BPM_SYNC[(CANVAS_PRESET_BY_ID[presetId] ?? CANVAS_PRESET_BY_ID[DEFAULT_CANVAS_PRESET_ID]).rendererKind]
  if (binding === 'own-panel') return null
  return <MasterControlsGroup bpmSync={binding && { value: binding.read(settings), onChange: value => setSettings(binding.write(settings, value)) }} />
}
