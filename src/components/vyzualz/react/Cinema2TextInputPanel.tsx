import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Cinema2JsonValue } from '../cinema2/contracts/Cinema2NativePresetManifest'
import {
  createCinema2SourceInputModel, readCinema2SourceInputRole, type Cinema2SourceInputControlModel,
} from '../cinema2/parameters/Cinema2InspectorModel'
import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import { captureCinema2WorkspacePresetState } from '../cinema2/runtime/Cinema2WorkspaceSession'
import { useReactStore } from '../../../stores/reactStore'
import { useVisualStore } from '../../../stores/visualStore'
import { notify } from '../../../stores/notificationStore'
import { AppIcon } from '../../shared/icons/AppIcon'
import { Collapsible, TextInputRow } from './ReactControlRows'
import { Cinema2SchemaControl } from './Cinema2InspectorPanel'
import { AddTextEntryButton, RemovableTextEntry } from './controls/TextEntryControls'

const ID_PREFIX = 'cinema2-input'
const inputId = (parameterId: string) => `${ID_PREFIX}-${parameterId}`
const focusSoon = (parameterId: string) => requestAnimationFrame(() => document.getElementById(inputId(parameterId))?.focus())
/** Settings → Transitions → Pause before updating text: how long typing must stop before the text reaches the visualizer. */
export const CINEMA2_TEXT_INPUT_PAUSE_MS = 1000

/**
 * Source tab, Input group: the text a Cinema 2.0 preset puts on screen, in the same group and controls as Sound Drawing XY's text input. Typed lines grow
 * with + and shrink with remove; named fields (marquee faces, signs) are listed as they are. How the text looks stays in the Design tab. Values are the
 * preset's own parameters, so saved text scenes, workspaces and pads read and write them exactly as before.
 *
 * With Pause before updating text on, what is typed stays in the field until typing stops for a second, Enter is pressed or the field is left; then the
 * whole word reaches the visualizer at once (and plays the preset's text transition), instead of rebuilding letter by letter.
 */
export function Cinema2TextInputPanel({ runtime }: { runtime: Cinema2Runtime }) {
  const state = runtime.getParameterState()
  useSyncExternalStore(state.subscribe, state.getPersistentRevision)
  const plan = runtime.getCompiledPresetPlan()
  const controls = createCinema2SourceInputModel(plan, state.getSnapshot())
  // Every typed-line field in authored order, visible or not, so removing a middle line can move the later ones up.
  const lineIds = plan.parameters.definitions
    .map((definition, index) => ({ definition, index }))
    .filter(({ definition }) => readCinema2SourceInputRole(definition.metadata) === 'line')
    .sort((a, b) => (a.definition.order ?? a.index) - (b.definition.order ?? b.index) || a.index - b.index)
    .map(({ definition }) => definition.id)
  const lineCount = controls.find(control => control.role === 'line-count') ?? null
  const lines = controls.filter(control => control.role === 'line')
  // Without a line-count setting (Monument), the list shows the filled lines plus any the user has just added.
  const [addedLines, setAddedLines] = useState(() => Math.max(1, lineIds.reduce((last, id, index) => String(state.getValue(id) ?? '').trim() ? index + 1 : last, 0)))
  const pauseEnabled = useVisualStore(store => store.textInputPauseEnabled)
  // Typed but not yet sent, by parameter id.
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({})
  const draftsRef = useRef(drafts)
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const apply = (patch: Record<string, Cinema2JsonValue>, label: string) => {
    const result = state.setPersistentValues(patch as Parameters<typeof state.setPersistentValues>[0])
    if (!result.ok) {
      notify('react', { tone: 'warning', title: 'Setting not applied', message: `${label} was not changed: ${result.diagnostics[0]?.message ?? 'the value was rejected.'}` })
      return
    }
    useReactStore.getState().storeCinema2WorkspacePresetState(captureCinema2WorkspacePresetState(runtime))
  }
  /** Hands back the unsent text and clears it from the fields' pending state. */
  const takeDrafts = (): Record<string, string> => {
    if (pauseTimer.current) clearTimeout(pauseTimer.current)
    pauseTimer.current = null
    const pending = draftsRef.current
    if (Object.keys(pending).length === 0) return {}
    draftsRef.current = {}
    setDrafts({})
    return { ...pending }
  }
  const commitDrafts = () => {
    const pending = takeDrafts()
    if (Object.keys(pending).length) apply(pending, 'Text')
  }
  const commitRef = useRef(commitDrafts)
  commitRef.current = commitDrafts
  // Text still being typed is sent when the panel closes (preset change, tab change) and as soon as the pause option is turned off.
  useEffect(() => () => { try { commitRef.current() } catch { /* the runtime may already be retired */ } }, [])
  useEffect(() => { if (!pauseEnabled) commitRef.current() }, [pauseEnabled])

  if (controls.length === 0) return null

  const type = (control: Readonly<Cinema2SourceInputControlModel>, value: string) => {
    if (!control.enabled) return
    if (!pauseEnabled) { change(control, value); return }
    draftsRef.current = { ...draftsRef.current, [control.definition.id]: value }
    setDrafts(draftsRef.current)
    if (pauseTimer.current) clearTimeout(pauseTimer.current)
    pauseTimer.current = setTimeout(() => commitRef.current(), CINEMA2_TEXT_INPUT_PAUSE_MS)
  }
  const change = (control: Readonly<Cinema2SourceInputControlModel>, value: Cinema2JsonValue) => {
    if (control.enabled) apply({ [control.definition.id]: value }, control.definition.label)
  }

  const options = lineCount?.definition.options ?? []
  const countIndex = options.findIndex(option => option.value === lineCount?.value)
  const shownCount = lineCount ? Math.min(lines.length, countIndex + 1) : Math.min(lines.length, addedLines)
  const shown = lines.slice(0, Math.max(shownCount, Math.min(lines.length, 1)))
  const maxLines = lineCount ? Math.min(options.length, lineIds.length) : lines.length
  const setCount = (count: number, patch: Record<string, Cinema2JsonValue>) => {
    if (lineCount) apply({ ...patch, [lineCount.definition.id]: options[count - 1].value }, lineCount.definition.label)
    else {
      if (Object.keys(patch).length) apply(patch, 'Text')
      setAddedLines(count)
    }
  }
  const addLine = () => {
    if (shown.length >= maxLines) return
    setCount(shown.length + 1, takeDrafts())
    focusSoon(lineIds[shown.length])
  }
  const removeLine = (position: number) => {
    // Later lines move up one place and the last one empties, so no typed line is lost except the removed one.
    const pending = takeDrafts()
    const values = shown.map(control => pending[control.definition.id] ?? control.value ?? '')
    values.splice(position, 1)
    values.push('')
    setCount(shown.length - 1, { ...pending, ...Object.fromEntries(shown.map((control, index) => [control.definition.id, values[index]])) })
    focusSoon(lineIds[Math.max(0, position - 1)])
  }
  const textRow = (control: Readonly<Cinema2SourceInputControlModel>) => (
    <TextInputRow
      id={inputId(control.definition.id)}
      label={control.definition.label}
      value={drafts[control.definition.id] ?? (typeof control.value === 'string' ? control.value : '')}
      maxLength={typeof control.definition.metadata?.maxLength === 'number' ? control.definition.metadata.maxLength : 256}
      placeholder="Type text"
      disabled={!control.enabled}
      description={[control.definition.description, control.disabledReason].filter(Boolean).join(' ') || undefined}
      onChange={value => type(control, value)}
      onBlur={commitDrafts}
    />
  )
  const schemaControl = (control: Readonly<Cinema2SourceInputControlModel>) => (
    <Cinema2SchemaControl key={control.definition.id} idPrefix={ID_PREFIX} control={control} onChange={value => change(control, value)} onTrigger={() => {}} />
  )

  return (
    <Collapsible label="Input" icon={<AppIcon kind="text" size={15} color="currentColor" />}>
      <div data-cinema2-input-group="true" style={{ display: 'contents' }} onKeyDown={event => { if (event.key === 'Enter') commitDrafts() }}>
        {controls.filter(control => control.role === 'toggle' || control.role === 'font').map(schemaControl)}
        {shown.map((control, position) => position === 0
          ? <div key={control.definition.id} data-cinema2-control-id={control.definition.id}>{textRow(control)}</div>
          : <RemovableTextEntry key={control.definition.id} removeLabel={`Clear and remove ${control.definition.label}`} onRemove={() => removeLine(position)}>
            <div data-cinema2-control-id={control.definition.id}>{textRow(control)}</div>
          </RemovableTextEntry>)}
        {shown.length > 0 && maxLines > 1 && (
          <AddTextEntryButton
            label="Add text line"
            title={shown.length >= maxLines ? `Maximum of ${maxLines} text lines` : `Add text line (up to ${maxLines})`}
            disabled={shown.length >= maxLines}
            onAdd={addLine}
          />
        )}
        {controls.filter(control => control.role === 'text').map(control => (
          <div key={control.definition.id} data-cinema2-control-id={control.definition.id}>{textRow(control)}</div>
        ))}
      </div>
    </Collapsible>
  )
}

