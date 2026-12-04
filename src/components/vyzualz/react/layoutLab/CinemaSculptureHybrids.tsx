import { useState } from 'react'

const CONCEPTS = [
  { id: 'core-weave', name: 'Core Weave', detail: 'Three folded metal bands weave around the particle core, with ribbed edges and luminous surface particles.' },
  { id: 'twin-satellites', name: 'Twin Satellites', detail: 'Two fans of curved, articulated blades rise beside the orb and intersect the particle trails.' },
  { id: 'rising-helix', name: 'Rising Helix', detail: 'Two open helical fins ascend around the orb, combining shaded metal surfaces with the particle volume.' },
  { id: 'fractured-halo', name: 'Fractured Halo', detail: 'Detached spherical-shell petals peel away from the orb into the production crystal and particle field.' },
  { id: 'ribbon-bridge', name: 'Ribbon Bridge', detail: 'An open tidal sheet folds across the particle world and breaks into individual edge plates.' },
] as const

/** Local comparison only; production engine selection and artwork are untouched. */
export function CinemaSculptureHybrids() {
  const [selected, setSelected] = useState<string | null>(null)
  return <section className="ll-eng-row ll-eng-row--cinema-concepts ll-eng-row--cinema-hybrids" data-engine-study="cinema-hybrids"
    data-engine-study-artwork="true" aria-labelledby="ll-eng-study-cinema-hybrids">
    <header className="ll-eng-heading">
      <h2 id="ll-eng-study-cinema-hybrids">Cinema sculpture hybrids</h2>
      <p>Five original sculptural forms × production particle environment · Titanium Blue · comparison only</p>
    </header>
    <div className="ll-eng-strip" role="listbox" aria-label="Cinema sculpture hybrids">
      {CONCEPTS.map((concept, index) => <div className="ll-eng-cell" key={concept.id}>
        <button type="button" role="option" aria-selected={selected === concept.id}
          aria-label={concept.name} title={concept.detail} data-engine="cinema2" data-cinema-hybrid={concept.id}
          className="rv-engine-card rv-engine-card--material ll-eng-card" onClick={() => setSelected(concept.id)}>
          <span className="rv-engine-dropdown-artwork" aria-hidden="true">
            <img src={`/layout-lab/cinema-sculpture-hybrids/${concept.id}.svg?v=cinema-hybrids-2`} alt="" loading="lazy" decoding="async" />
          </span>
          <span className="rv-engine-dropdown-copy">
            <span className="rv-engine-dropdown-eyebrow">Engine</span>
            <span className="rv-engine-dropdown-label">Cinema</span>
          </span>
        </button>
        <p className="ll-eng-concept-caption">{String(index + 1).padStart(2, '0')} · {concept.name}</p>
      </div>)}
    </div>
  </section>
}
