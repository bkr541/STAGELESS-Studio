import { useState, type CSSProperties, type ReactNode } from 'react'
import { useSceneDisplayNames } from '../../../../features/presetOrganization/presetOrganizationStore'
import { useReactStore } from '../../../../stores/reactStore'
import { presetArtworkBackdrop } from '../../presetManager/PresetLibraryCard'
import { pixGridDeckPresetRecord, PRESET_MANAGER_PRESETS, type PresetManagerRecord } from '../../presetManager/presetManagerCatalog'
import { CANVAS_V2_SCENES } from '../canvasV2/CanvasV2Scenes'
import { UnderlineTabs } from '../controls/UnderlineTabs'
import { REACT_ENGINE_CATALOG, REACT_ENGINE_IDS, type ReactLiveEngineId } from '../reactEngineCatalog'
import { ReactPresetCard } from '../ReactPresetCard'
import { XY_SCOPE_PRESETS } from '../xyScope/XyScopeSettings'
import appearance from '../../../../styles/appearance.css?inline'
import mediaStyles from '../../../../styles/vyzualz.css?inline'
import reactStyles from '../../../../styles/reactView.css?inline'
import typography from '../../../../styles/typography.css?inline'
import styles from './sceneThumbnailStudies.css?inline'

// The real card CSS, held to this study. typography.css sets the names' font, so it decides how long they are.
const productionStyles = '@scope (.ll-scene-thumbs) {' + [appearance, mediaStyles, reactStyles, typography].join('\n')
  .replaceAll(':root body ', ':scope ').replaceAll(':root', ':scope') + '}'

interface LabScene {
  key: string
  engineId: ReactLiveEngineId
  sceneId: string
  name: string
  /** What React's panel hands the card. Without it the card draws its own production frame. */
  backdrop?: ReactNode
}

const fromRecord = (record: PresetManagerRecord): LabScene => ({
  key: record.id,
  engineId: record.artwork,
  sceneId: record.sourceId,
  name: record.name,
  backdrop: presetArtworkBackdrop(record),
})

/** The scenes React's Scenes tab lists for each engine. */
const SHIPPED_SCENES: readonly LabScene[] = [
  ...PRESET_MANAGER_PRESETS.map(fromRecord),
  ...XY_SCOPE_PRESETS.map((preset): LabScene => ({
    key: `xyScope:${preset.id}`, engineId: 'xyScope', sceneId: preset.id, name: preset.name,
  })),
  ...CANVAS_V2_SCENES.map((scene): LabScene => ({
    key: `canvasV2:${scene.id}`, engineId: 'canvasV2', sceneId: scene.id, name: scene.name,
    backdrop: <img className="rv-preset-blueprint-image" src={`${import.meta.env.BASE_URL}preset-artwork/canvas-clean-playback.webp`} alt="" loading="lazy" />,
  })),
]

interface Mockup {
  id: string
  name: string
  note: string
  /** Second round only: where the Scene Manager card's slanted panel sits, and which earlier elements join it. */
  shape?: 'side' | 'corner' | 'slant'
  tick?: true
  rule?: true
}

/** Each round shows React's untouched card beside its own mockups: round 2 (06-11) ahead of it, round 1 (01-05) after it. */
export const SCENE_THUMBNAIL_MOCKUPS: readonly Mockup[] = [
  { id: 'cut-tick', name: '06 · Cut + Tick', note: "Scene Manager's slanted panel, with the tick from 01.", shape: 'side', tick: true },
  { id: 'cut-rule-side', name: '07 · Cut + Rule', note: 'The slanted edge runs down into the rule from 04.', shape: 'side', rule: true },
  { id: 'cut-tick-rule', name: '08 · Cut + Tick + Rule', note: 'The slanted panel with both the tick and the rule.', shape: 'side', tick: true, rule: true },
  { id: 'corner-tick', name: '09 · Corner Tab + Tick', note: 'The panel cut down to the tab from 03, with the tick.', shape: 'corner', tick: true },
  { id: 'corner-rule', name: '10 · Corner Tab + Rule', note: 'The corner tab with the tick and the rule.', shape: 'corner', tick: true, rule: true },
  { id: 'slant-center', name: '11 · Slant Tab', note: "Name stays centered on a slanted tab, with the tick and rule.", shape: 'slant', tick: true, rule: true },
  { id: 'current', name: 'Current', note: "React's Scenes card as it is today, for comparison." },
  { id: 'accent-tick', name: '01 · Accent Tick', note: 'Adds the short cyan tick above the name.' },
  { id: 'slant-footer', name: '02 · Slant Footer', note: 'The name sits on a slanted dark panel with a cyan cut.' },
  { id: 'name-tab', name: '03 · Name Tab', note: 'The name sits on an angled tab with a cyan top edge.' },
  { id: 'cut-rule', name: '04 · Cut Rule', note: 'Adds a slanted cyan rule along the bottom edge.' },
  { id: 'idle-tint', name: '05 · Idle Tint', note: 'Artwork is tinted cyan until the scene is selected.' },
]

/** Variations on React's Scenes card, drawn with the production card over the real scene list. Selection and favorites stay in the lab. */
export function SceneThumbnailStudies() {
  // The popup does not inherit the app's root tokens (corner radius, fonts, colors).
  const [productionTokens] = useState(() => {
    const source = document.querySelector<HTMLElement>("[data-workspace-layout='floating']") ?? document.querySelector<HTMLElement>('.az-root') ?? document.documentElement
    const computed = getComputedStyle(source)
    return Object.fromEntries(Array.from(computed).filter(name => name.startsWith('--')).map(name => [name, computed.getPropertyValue(name)])) as CSSProperties
  })
  const userDecks = useReactStore(state => state.reactPresets).filter(preset => preset.engine === 'pixGrid' && preset.pixGridDeck && preset.id.startsWith('pix-grid-deck:'))
  const sceneName = useSceneDisplayNames()
  const [engine, setEngine] = useState<ReactLiveEngineId>('cinema2')
  const [round, setRound] = useState<'2' | '1'>('2')
  const [selected, setSelected] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(() => new Set())

  const scenes = [...SHIPPED_SCENES, ...userDecks.map(preset => fromRecord(pixGridDeckPresetRecord(preset)))]
    .filter(scene => scene.engineId === engine)
    .map(scene => ({ scene, title: sceneName(scene.engineId, scene.sceneId, scene.name) }))
    .sort((a, b) => a.title.localeCompare(b.title))
  const activeKey = scenes.some(({ scene }) => scene.key === selected) ? selected : scenes[0]?.scene.key
  const toggleFavorite = (key: string) => setFavorites(current => {
    const next = new Set(current)
    if (next.has(key)) next.delete(key); else next.add(key)
    return next
  })

  return (
    <div className="ll-scene-thumbs" style={productionTokens} data-theme="dark">
      <style>{productionStyles + styles}</style>
      <UnderlineTabs
        tabs={REACT_ENGINE_IDS.map(id => ({ id, label: REACT_ENGINE_CATALOG[id].label }))}
        activeTab={engine}
        onChange={setEngine}
        ariaLabel="Engine whose scenes are shown"
        className="ll-st-engines"
      />
      <UnderlineTabs
        tabs={[{ id: '2', label: 'Round 2 · 06–11' }, { id: '1', label: 'Round 1 · 01–05' }]}
        activeTab={round}
        onChange={setRound}
        ariaLabel="Mockup round"
        className="ll-st-engines"
      />
      <div className="ll-st-columns">
        {SCENE_THUMBNAIL_MOCKUPS.filter(mockup => mockup.id === 'current' || Boolean(mockup.shape) === (round === '2')).map(mockup => (
          <section key={mockup.id} className="ll-st-column" aria-label={mockup.name} data-mockup={mockup.id}
            data-shape={mockup.shape} data-tick={mockup.tick} data-rule={mockup.rule}>
            <header className="ll-st-heading">
              <h2>{mockup.name}</h2>
              <p>{mockup.note}</p>
            </header>
            <div className="ll-st-list">
              <div className="rv-preset-group-cards rv-preset-group-cards--poster" data-preset-grid data-preset-columns="2">
                {scenes.map(({ scene, title }) => (
                  <ReactPresetCard key={scene.key} id={scene.sceneId} engineId={scene.engineId} title={scene.name} description=""
                    backdrop={scene.backdrop} isActive={scene.key === activeKey} isFavorite={favorites.has(scene.key)}
                    activateLabel={`Load ${title}`} onActivate={() => setSelected(scene.key)} onToggleFavorite={() => toggleFavorite(scene.key)} />
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
