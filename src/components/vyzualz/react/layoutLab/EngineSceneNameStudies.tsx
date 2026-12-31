import { useState } from 'react'
import { ReactEngineCardContents } from '../ReactEngineBrowser'
import { REACT_ENGINE_CATALOG, REACT_ENGINE_IDS, type ReactLiveEngineId } from '../reactEngineCatalog'

/** Real scene names, including the longest a card is likely to hold. */
const SCENES: Record<ReactLiveEngineId, string> = {
  cinema2: 'Cinema Foundation', xyScope: 'Clean Scope', canvas: 'CUTBANK', canvasV2: 'Clean Playback', pixGrid: 'Bass Beacon', headliner: 'Motion Echo',
}

/** The production dropdown card with a larger engine name and four ways of bringing the scene name forward. */
export const ENGINE_SCENE_NAME_ROWS = [
  { id: 'scene-current', name: 'Current dropdown', detail: 'For comparison: the engine and scene names as they are today' },
  { id: 'scene-bright', name: 'Bright ink', detail: 'Larger bold name in a lighter engine colour with a tight shadow · nothing added over the artwork' },
  { id: 'scene-underline', name: 'Accent underline', detail: 'White name on a lit engine-colour rule · artwork left clear around the letters' },
  { id: 'scene-tag', name: 'Engine colour tag', detail: 'Solid tag only as wide as the name · the strongest read' },
  { id: 'scene-left', name: 'Under the engine name', detail: 'Name moves to the dark left side with an engine-colour bar · artwork fully uncovered' },
] as const

export function EngineSceneNameStudies() {
  const [selected, setSelected] = useState<Record<string, ReactLiveEngineId>>(Object.fromEntries(ENGINE_SCENE_NAME_ROWS.map(row => [row.id, REACT_ENGINE_IDS[0]])))
  return <>
    {ENGINE_SCENE_NAME_ROWS.map(row => <section key={row.id} className={`ll-eng-row ll-eng-row--${row.id}`} data-engine-study={row.id} data-engine-study-scene-name aria-labelledby={`ll-eng-study-${row.id}`}>
      <header className="ll-eng-heading">
        <h2 id={`ll-eng-study-${row.id}`}>{row.name}</h2>
        <p>{row.detail}</p>
      </header>
      <div className="ll-eng-strip" role="listbox" aria-label={`${row.name} engine options`}>
        {REACT_ENGINE_IDS.map(engineId => <div className="ll-eng-cell" key={engineId}>
          <button type="button" role="option" aria-selected={selected[row.id] === engineId} className="rv-engine-card rv-engine-card--material ll-eng-card" data-engine={engineId}
            data-engine-study-item={`${row.id}-${engineId}`} title={REACT_ENGINE_CATALOG[engineId].description} onClick={() => setSelected(current => ({ ...current, [row.id]: engineId }))}>
            <ReactEngineCardContents engineId={engineId} presetName={SCENES[engineId]} materialSurface />
          </button>
        </div>)}
      </div>
    </section>)}
  </>
}
