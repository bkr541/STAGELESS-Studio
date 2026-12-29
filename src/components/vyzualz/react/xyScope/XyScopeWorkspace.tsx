import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { AppIcon, type AppIconKind } from '../../../shared/icons/AppIcon'
import { useReactStore } from '../../../../stores/reactStore'
import { getBpmSyncAutoEnable } from '../../../../lib/bpmSyncDefault'
import { Collapsible, PaletteColorRow, SelectRow, SliderRow, TextInputRow, ToggleRow, type SelectOption } from '../ReactControlRows'
import { ReactAudioPanel } from '../ReactAudioPanel'
import { IconChipButton } from '../controls/IconChipButton'
import { AddTextEntryButton, RemovableTextEntry } from '../controls/TextEntryControls'
import { VisualPresetSearch } from '../controls/VisualPresetSearch'
import { useVisualPresetSearch } from '../controls/useVisualPresetSearch'
import { ReactPresetCard } from '../ReactPresetCard'
import { usePresetScopeFilter } from '../../../../features/presetCatalog/presetCatalogStore'
import {
  applyXyScopePreset,
  getXyScopeDefaultParameters,
  getXyScopePreset,
  getXyScopeSourceCategory,
  presentXyScopePreset,
  isXyScopeParameterVisible,
  isXyScopeTextSource,
  XY_SCOPE_DESIGN_SUBGROUPS,
  XY_SCOPE_REACT_SUBGROUPS,
  XY_SCOPE_SVG_PROCESSING,
  type XyScopeSvgProcessing,
  XY_SCOPE_GROUP_LABELS,
  XY_SCOPE_GROUP_ORDER,
  XY_SCOPE_PARAMETERS,
  XY_SCOPE_PRESETS,
  XY_SCOPE_TEXT_MAX_LENGTH,
  XY_SCOPE_MAX_TEXT_INPUTS,
  type XyScopeParameterDefinition,
  type XyScopeParameterGroup,
  type XyScopeParameterValue,
} from './XyScopeSettings'
import { XyScopeTextV2DesignPanel } from './XyScopeTextV2DesignPanel'
import { XyScopeOsc1DesignPanel } from './XyScopeOsc1DesignPanel'
import { XyScopeOsc2DesignPanel } from './XyScopeOsc2DesignPanel'
import { XyScopePhasePortalDesignPanel } from './XyScopePhasePortalDesignPanel'
import { PHASE_PORTAL_PRESET_ID } from './XyScopePhasePortalSettings'
import { XyScopeInitDesignPanel } from './XyScopeInitDesignPanel'
import { XyScopeOctaDesignPanel } from './XyScopeOctaDesignPanel'
import { XyScopeWireDesignPanel } from './XyScopeWireDesignPanel'
import { WIRE_PRESET_FIGURES } from './XyScopeWireSettings'
import { INIT_COUNTS } from './XyScopeInitSettings'
import { useXyScopeFont } from './XyScopeFontLibrary'
import { useMediaStore } from '../../../../stores/mediaStore'
import { isXyScopeSvgUpload, useXyScopeSvgLibrary } from './useXyScopeSvg'
import { useFontPreviewPreload } from '../useFontPreviewPreload'

export { XyScopeSurface } from './XyScopeSurface'

// Same four parent icons the Cinema 2.0 Design inspector uses; React takes the waveform glyph.
const GROUP_ICONS: Readonly<Record<XyScopeParameterGroup, AppIconKind>> = {
  'master-controls': 'sliders',
  design: 'paintBrush',
  react: 'waveform',
  palette: 'colorPalette',
}

function formatSlider(definition: Extract<XyScopeParameterDefinition, { kind: 'slider' }>): (value: number) => string {
  switch (definition.format) {
    case 'percent': return value => `${Math.round(value * 100)}%`
    case 'ms': return value => `${Math.round(value)} ms`
    default: return value => value.toFixed(2)
  }
}

function XyScopeParameterControl({
  definition,
  value,
  onChange,
}: {
  definition: XyScopeParameterDefinition
  value: XyScopeParameterValue
  onChange: (value: XyScopeParameterValue) => void
}) {
  const id = `xyscope-parameter-${definition.id}`
  switch (definition.kind) {
    case 'slider':
      return (
        <SliderRow
          id={id}
          label={definition.label}
          value={typeof value === 'number' ? value : definition.default}
          min={definition.min}
          max={definition.max}
          step={definition.step}
          resetValue={definition.default}
          description={definition.description}
          formatValue={formatSlider(definition)}
          onChange={onChange}
        />
      )
    case 'toggle':
      return (
        <ToggleRow
          id={id}
          label={definition.label}
          value={typeof value === 'boolean' ? value : definition.default}
          description={definition.description}
          onChange={onChange}
        />
      )
    case 'select':
      return (
        <SelectRow
          menuBoundarySelector=".vz-inspector"
          id={id}
          label={definition.label}
          value={typeof value === 'string' ? value : definition.default}
          options={definition.options.map(option => ({ value: option.value, label: option.label }))}
          description={definition.description}
          onChange={onChange}
        />
      )
    case 'color':
      return (
        <PaletteColorRow
          id={id}
          label={definition.label}
          value={typeof value === 'string' ? value : definition.default}
          description={definition.description}
          onChange={onChange}
        />
      )
  }
}

const XY_SOURCE_CARDS = [
  { id: 'text', label: 'TEXT', icon: 'text' },
  { id: 'svg', label: 'SVG', icon: 'svg' },
  { id: 'oscillator', label: 'OSCILLATOR', icon: 'scope' },
] as const

/** Left SOURCE tab: persisted source selection and source-specific Input controls. */
export function XyScopeEnginePanel() {
  const media = useMediaStore(state => state.items)
  const svgOptions = media.filter(isXyScopeSvgUpload)
  const { settings, setXyScopeSettings, fontAssets } = useReactStore(useShallow(state => ({
    settings: state.xyScopeSettings,
    setXyScopeSettings: state.setXyScopeSettings,
    fontAssets: state.oscillatorFontAssets,
  })))
  const source = settings.sourceMode
  const svgLibrary = useXyScopeSvgLibrary(source === 'svg')
  const sourceCategory = getXyScopeSourceCategory(source)
  const setSource = (sourceMode: typeof XY_SOURCE_CARDS[number]['id']) => {
    if (sourceMode !== sourceCategory) setXyScopeSettings({ sourceMode })
  }
  const isCardActive = (id: typeof XY_SOURCE_CARDS[number]['id']) => sourceCategory === id
  const resolution = useXyScopeFont(settings.fontId)
  const previewStatus = useFontPreviewPreload(fontAssets)
  const options = useMemo(() => {
    const seen = new Set<string>()
    const list: SelectOption[] = [{ value: '', label: 'Anton', style: { fontFamily: '"DRMVYZ Anton", sans-serif' } }]
    for (const asset of fontAssets) {
      if (seen.has(asset.id)) continue
      seen.add(asset.id)
      list.push({ value: asset.id, label: asset.name, style: previewStatus[asset.id] === 'ready'
        ? { fontFamily: `"drmvyz-preview-${asset.id}", sans-serif` } : undefined })
    }
    // A selected font that is not in the list (library still loading) stays visible instead of silently resetting.
    if (settings.fontId && !seen.has(settings.fontId)) list.push({ value: settings.fontId, label: 'Selected font' })
    return list
  }, [fontAssets, settings.fontId, previewStatus])

  const fontDescription = resolution.status === 'loading'
    ? 'Loading this font…'
    : resolution.status === 'error' || resolution.status === 'missing'
      ? `${resolution.error ?? 'This font could not be loaded.'} Drawing in ${resolution.label}.`
      : settings.fontId
        ? 'Letter outlines come straight from this font. Upload more under Media Manager → Fonts.'
        : 'Pick one of your uploaded fonts, or keep the built-in default.'

  return (
    <section className="rv-xyscope-engine-panel" aria-label="Sound Drawing source" data-xyscope-engine-panel="true">
      <div className="rv-sound-source-grid rv-xyscope-source-grid" role="group" aria-label="Sound Drawing source types">
        {XY_SOURCE_CARDS.map(option => (
          <button key={option.id} type="button"
            className={`rv-sound-source-card${isCardActive(option.id) ? ' is-active' : ''}`}
            aria-pressed={isCardActive(option.id)}
            onClick={() => setSource(option.id)}>
            <span className="rv-sound-source-card-icon"><AppIcon kind={option.icon} /></span>
            <span className="rv-sound-source-card-label">{option.label}</span>
          </button>
        ))}
      </div>
      {source === 'init' && <Collapsible label="Input" icon={<AppIcon kind="scope" size={15} color="currentColor" />}>
        <div data-xyscope-input-group="init" style={{ display: 'contents' }}>
          <SelectRow id="xyscope-init-count" label="Oscillators" ariaLabel="Number of oscillators" menuBoundarySelector=".vz-inspector" placement="below"
            value={String(settings.init.oscillators)} options={INIT_COUNTS.map(option => ({ value: option.value, label: option.label }))}
            onChange={value => setXyScopeSettings({ init: { ...settings.init, oscillators: Number(value) as 1 | 2 | 3 } })}
            description="How many oscilloscopes appear in the visualizer at once." />
        </div>
      </Collapsible>}
      {source === 'svg' && <Collapsible label="Input" icon={<AppIcon kind="svg" size={15} color="currentColor" />}>
        <div data-xyscope-input-group="svg" style={{ display: 'contents' }}>
          <SelectRow id="xyscope-svg" label="SVG" ariaLabel="Uploaded SVG" menuBoundarySelector=".vz-inspector" placement="below" menuSearch menuSearchPlaceholder="Search uploaded SVG files…"
            value={settings.svgMediaId ?? ''} options={[
              { value: '', label: 'Select an uploaded SVG…' },
              ...(settings.svgMediaId && !svgOptions.some(item => item.id === settings.svgMediaId) ? [{ value: settings.svgMediaId, label: svgLibrary.loading ? 'Loading selected SVG…' : svgLibrary.error ? 'SVG library unavailable' : 'Unavailable SVG', disabled: true }] : []),
              ...svgOptions.map(item => ({ value: item.id, label: item.title || item.name })),
            ]} onChange={svgMediaId => setXyScopeSettings({ svgMediaId: svgMediaId || null })}
            description="Choose a vector SVG from your uploads in Media Manager." />
          <SelectRow id="xyscope-svg-processing" label="SVG Processing" menuBoundarySelector=".vz-inspector" placement="below" value={settings.svgProcessing}
            options={[...XY_SCOPE_SVG_PROCESSING]} onChange={value => setXyScopeSettings({ svgProcessing: value as XyScopeSvgProcessing })}
            description="Outline traces the full paths; Dashed Trace lifts the beam between segments; Point Trace draws the sampled vertices." />
          {svgLibrary.loading && <div className="rv-ctrl-info" role="status">Loading your SVG library…</div>}
          {svgLibrary.error && <div className="rv-ctrl-info" role="alert">{svgLibrary.error} <IconChipButton onClick={svgLibrary.retry}>Retry SVG library</IconChipButton></div>}
          {!svgLibrary.loading && !svgLibrary.error && !svgOptions.length && <div className="rv-ctrl-info">No uploaded vector SVG files yet. Upload one in Media Manager → SVG.</div>}
        </div>
      </Collapsible>}
      {isXyScopeTextSource(source) && <Collapsible label="Input" icon={<AppIcon kind="text" size={15} color="currentColor" />}>
        <div data-xyscope-input-group="true" style={{ display: 'contents' }}>
          <SelectRow
            menuBoundarySelector=".vz-inspector"
            placement="below"
            id="xyscope-font"
            label="Font"
            value={settings.fontId ?? ''}
            options={options}
            menuSearch
            menuSearchPlaceholder="Search fonts…"
            description={fontDescription}
            onChange={value => setXyScopeSettings({ fontId: value === '' ? null : value })}
          />
          <TextInputRow
            id="xyscope-text"
            label="Text"
            value={settings.text}
            maxLength={XY_SCOPE_TEXT_MAX_LENGTH}
            placeholder="Type a word"
            description={`Up to ${XY_SCOPE_TEXT_MAX_LENGTH} characters, drawn in capitals.`}
            onChange={text => setXyScopeSettings({ text })}
          />
          {settings.additionalTexts.map((text, index) => (
            <RemovableTextEntry
              key={index}
              removeLabel={`Clear and remove Text ${index + 2}`}
              onRemove={() => {
                const entries = useReactStore.getState().xyScopeSettings.additionalTexts.filter((_, i) => i !== index)
                setXyScopeSettings({ additionalTexts: entries })
                const focusId = entries.length ? `xyscope-text-${Math.min(index, entries.length - 1) + 2}` : 'xyscope-text'
                requestAnimationFrame(() => document.getElementById(focusId)?.focus())
              }}
            >
              <TextInputRow
                id={`xyscope-text-${index + 2}`}
                label={`Text ${index + 2}`}
                value={text}
                maxLength={XY_SCOPE_TEXT_MAX_LENGTH}
                placeholder="Type another word"
                description={settings.presetId === PHASE_PORTAL_PRESET_ID ? 'Drawn on its own line in the portal.' : 'Included in random playback when filled in.'}
                onChange={value => setXyScopeSettings({ additionalTexts: settings.additionalTexts.map((entry, i) => i === index ? value : entry) })}
              />
            </RemovableTextEntry>
          ))}
          <AddTextEntryButton
            label="Add text input"
            title={settings.additionalTexts.length >= XY_SCOPE_MAX_TEXT_INPUTS - 1 ? 'Maximum of 5 text inputs' : 'Add text input (up to 5)'}
            disabled={settings.additionalTexts.length >= XY_SCOPE_MAX_TEXT_INPUTS - 1}
            onAdd={() => {
              const entries = useReactStore.getState().xyScopeSettings.additionalTexts
              if (entries.length >= XY_SCOPE_MAX_TEXT_INPUTS - 1) return
              setXyScopeSettings({ additionalTexts: [...entries, ''] })
              requestAnimationFrame(() => document.getElementById(`xyscope-text-${entries.length + 2}`)?.focus())
            }}
          />
        </div>
      </Collapsible>}
    </section>
  )
}

/** Right inspector, SCENES tab: source-specific instruments plus shared parameter presets. */
export function XyScopePresetsPanel() {
  const source = useReactStore(state => state.xyScopeSettings.sourceMode)
  const activePresetId = useReactStore(state => state.xyScopeSettings.presetId)
  const parameters = useReactStore(state => state.xyScopeSettings.parameters)
  const beamColor = parameters.beamColor
  const setXyScopeSettings = useReactStore(state => state.setXyScopeSettings)
  const [scope, setScope] = useState<'system' | 'user'>('system')
  const category = getXyScopeSourceCategory(source)
  const inScope = usePresetScopeFilter('xyScope', scope)
  // Oscillator groups the standard, INIT, OCTA and wireframe instruments without changing their runtimes.
  const scoped = XY_SCOPE_PRESETS.filter(preset => !preset.source || preset.source === category).map(preset => presentXyScopePreset(preset, source))
  const search = useVisualPresetSearch('xyScope', scoped.map(preset => ({ ...preset,
    category: preset.source ?? 'shared', tags: [preset.source ?? 'parameter', 'sound drawing', ...(WIRE_PRESET_FIGURES[preset.id] ? ['wire', 'wireframe'] : [])] })), scope, setScope, inScope, `xyScope:${category}`, id => setXyScopeSettings(applyXyScopePreset(useReactStore.getState().xyScopeSettings, id)))
  const query = search.query
  const presets = search.sortByName(scoped.filter(preset => search.matchingIds.has(preset.id)), preset => preset.id, preset => preset.name)

  return (
    <section className="rv-engine-panel-list" aria-label="Sound Drawing scenes" data-preset-scope={scope}>
      <VisualPresetSearch key={category} {...search.searchProps} ariaLabel="Search Sound Drawing scenes" />
      <div className="rv-preset-scroll">
        <div className="rv-preset-group-cards rv-preset-group-cards--poster" data-preset-grid data-preset-columns="2" data-xyscope-preset-grid="true">
          {presets.map(preset => (
            <ReactPresetCard
              key={preset.id}
              id={preset.id}
              engineId="xyScope"
              title={search.recordsById.get(preset.id)?.name ?? preset.name}
              description={preset.description}
              palette={[{ color: String(beamColor) }]}
              isActive={preset.id === activePresetId}
              isModified={preset.id === activePresetId && Object.entries(preset.parameters).some(([id, value]) => (id !== 'bpmSync' || getBpmSyncAutoEnable()) && parameters[id] !== value)}
              activateLabel={`Load ${search.recordsById.get(preset.id)?.name ?? preset.name}`}
              onActivate={() => setXyScopeSettings(applyXyScopePreset(useReactStore.getState().xyScopeSettings, preset.id))}
              dataAttributes={{ 'data-xyscope-preset-id': preset.id }}
            />
          ))}
          {presets.length === 0 && <div className="rv-ctrl-info">{query.trim() ? `No scenes match “${query}”.` : scope === 'user' ? 'No user scenes yet.' : 'No scenes.'}</div>}
        </div>
      </div>
    </section>
  )
}

/** Right inspector, DESIGN tab: the standard Master Controls, Design, React and Palette groups, in that order. */
export function XyScopeDesignPanel() {
  const settings = useReactStore(state => state.xyScopeSettings)
  const setXyScopeSettings = useReactStore(state => state.setXyScopeSettings)
  const values = settings.parameters
  const isTextV2 = settings.sourceMode === 'textV2'
  const isOscillator = settings.sourceMode === 'oscillator'
  const defaults = getXyScopeDefaultParameters()
  const preset = getXyScopePreset(settings.presetId)
  const baseline: typeof defaults = { ...defaults, ...(preset?.parameters ?? {}), ...(getBpmSyncAutoEnable() ? {} : { bpmSync: false }) }
  const isModified = XY_SCOPE_PARAMETERS.some(definition => values[definition.id] !== baseline[definition.id])

  const setValue = (id: string, value: XyScopeParameterValue) => {
    // The preset id is kept after an edit (the card shows Modified), so the look can be restored in one click.
    setXyScopeSettings({ parameters: { ...values, [id]: value } })
  }
  const resetParameters = () => setXyScopeSettings({ parameters: baseline })

  const sourceDefinition = (definition: XyScopeParameterDefinition): XyScopeParameterDefinition => {
    if (!isOscillator) return settings.sourceMode === 'svg' ? { ...definition, label: definition.id === 'size' ? 'SVG Size' : definition.label, description: definition.description.replace(/lettering|letters|letter|word|text/gi, 'shape') } : definition
    if (definition.id === 'pattern' && definition.kind === 'select') return { ...definition,
      description: 'Live Trace draws the scope signal. Other patterns move the trace into a figure and back.',
      options: definition.options.map(option => option.value === 'word' ? { ...option, label: 'Live Trace' } : option) }
    if (definition.id === 'size') return { ...definition, label: 'Scope Size', description: 'How much of the stage the live trace and pattern figures fill.' }
    if (definition.id === 'transitionLength') return { ...definition, description: 'How long the live trace takes to move into a pattern figure and return.' }
    if (definition.id === 'vibration') return { ...definition, description: 'Fine vibration along the live trace and pattern figures, following the music.' }
    if (definition.id === 'formResponse') return { ...definition, description: 'How strongly pattern figures follow the music: bass swells them, mids add detail, highs sharpen the edge.' }
    if (definition.id === 'autoPerformance') return { ...definition, description: 'The music chooses patterns and moves Transition Length, Motion Amount, Form Response, Line Vibration, Glow, Phosphor Trail and Master Intensity around your values. Switching off restores your own values.' }
    return { ...definition, description: definition.description.replace(/\b(lettering|letters|word|text)\b/gi, 'live trace') }
  }
  const renderControl = (definition: XyScopeParameterDefinition) => (
    <XyScopeParameterControl
      key={definition.id}
      definition={sourceDefinition(definition)}
      value={values[definition.id]}
      onChange={value => setValue(definition.id, value)}
    />
  )
  // Nested groups sit inside their parent as collapsible sub-headings, exactly as in the Cinema 2.0 Design inspector.
  const renderControls = (controls: readonly XyScopeParameterDefinition[]) => (
    <>
      {controls.filter(definition => !definition.subgroup).map(renderControl)}
      {[...XY_SCOPE_DESIGN_SUBGROUPS, ...XY_SCOPE_REACT_SUBGROUPS].map(subgroup => {
        const inGroup = controls.filter(definition => definition.subgroup === subgroup)
        if (inGroup.length === 0) return null
        return (
          <Collapsible key={subgroup} label={subgroup === 'Letters' ? isOscillator ? 'Scope Geometry' : settings.sourceMode === 'svg' ? 'SVG Geometry' : subgroup : subgroup}>
            <div data-xyscope-subgroup={subgroup} style={{ display: 'contents' }}>{inGroup.map(renderControl)}</div>
          </Collapsible>
        )
      })}
    </>
  )

  if (settings.sourceMode === 'osc1') return <XyScopeOsc1DesignPanel />
  if (settings.sourceMode === 'osc2') return settings.presetId === PHASE_PORTAL_PRESET_ID ? <XyScopePhasePortalDesignPanel /> : <XyScopeOsc2DesignPanel />
  if (settings.sourceMode === 'init') return <XyScopeInitDesignPanel />
  if (settings.sourceMode === 'octa') return <XyScopeOctaDesignPanel />
  if (settings.sourceMode === 'wire') return <XyScopeWireDesignPanel />
  if (isTextV2) return <XyScopeTextV2DesignPanel />

  return (
    <div className="rv-workspace-panel rv-xyscope-workspace-panel" data-xyscope-design="true">
      <div className="rv-workspace-panel-body">
        <div className="rv-inspector rv-inspector-scroll">
          <div className="rv-ctrl-group" data-xyscope-design-groups={XY_SCOPE_GROUP_ORDER.join(' ')}>
            {XY_SCOPE_GROUP_ORDER.map(group => {
              const controls = XY_SCOPE_PARAMETERS.filter(definition => definition.group === group && !(!isXyScopeTextSource(settings.sourceMode) && definition.id === 'letterSpacing') && !(isOscillator && ['minPieceSize', 'dissolveDepth', 'answerDelay'].includes(definition.id)) && isXyScopeParameterVisible(definition, values))
              return (
                <Collapsible
                  key={group}
                  label={XY_SCOPE_GROUP_LABELS[group]}
                  icon={<AppIcon kind={GROUP_ICONS[group]} size={15} color="currentColor" />}
                  bodyClassName={group === 'palette' ? 'rv-cinema2-palette-body' : undefined}
                >
                  <div data-xyscope-parent-group={group} style={{ display: 'contents' }}>
                    {controls.length === 0
                      ? <div className="rv-ctrl-info">No controls yet.</div>
                      : renderControls(controls)}
                  </div>
                </Collapsible>
              )
            })}
          </div>
          <div className="rv-ctrl-group" data-xyscope-inspector-actions="true">
            <IconChipButton onClick={resetParameters} disabled={!isModified}>Reset Parameters</IconChipButton>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Right inspector, REACT tab: the reactive controls live under Design → React; shared music analysis stays here. */
export function XyScopeReactivityPanel() {
  return (
    <div className="rv-workspace-panel rv-xyscope-workspace-panel">
      <div className="rv-workspace-panel-body">
        <div className="rv-inspector rv-inspector-scroll">
          <div className="rv-ctrl-info" data-xyscope-react-note="true">
            What the music does to the drawing is set under Design → React. Shared music analysis is below.
          </div>
          <ReactAudioPanel />
        </div>
      </div>
    </div>
  )
}
