import { useState } from 'react'

const CONCEPTS = [
  { id: 'atlas-chamber', name: 'Atlas Chamber', detail: 'A standing viewer inside a spherical theatre where faceted mountains, a skyline and orbital worlds share one horizon.' },
  { id: 'orbital-gardens', name: 'Orbital Gardens', detail: 'Floating landscapes and waterfalls wrap around a curved observation platform beneath planetary worlds.' },
  { id: 'folded-metropolis', name: 'Folded Metropolis', detail: 'Shaded architectural towers and mountain worlds surround a suspended interlocking sculpture inside the dome.' },
  { id: 'prismatic-frontier', name: 'Prismatic Frontier', detail: 'A dimensional crystal gateway opens between fractured terrain and drifting geometric worlds.' },
  { id: 'infinite-terraces', name: 'Infinite Terraces', detail: 'Receding architectural arcs connect canyon, forest and cosmic worlds around a central viewer.' },
] as const

/** SVG dome studies inspired by the supplied Sphere reference; selection is local. */
export function CinemaDomeConcepts() {
  const [selected, setSelected] = useState<string | null>(null)
  return <section className="ll-eng-row ll-eng-row--cinema-concepts" data-engine-study="cinema-domes"
    data-engine-study-artwork="true" aria-labelledby="ll-eng-study-cinema-domes">
    <header className="ll-eng-heading">
      <h2 id="ll-eng-study-cinema-domes">Cinema spherical worlds</h2>
      <p>Five SVG dome studies · Sphere reference × Cinema illustration concepts · comparison only</p>
    </header>
    <div className="ll-eng-strip" role="listbox" aria-label="Cinema spherical worlds">
      {CONCEPTS.map((concept, index) => <div className="ll-eng-cell" key={concept.id}>
        <button type="button" role="option" aria-selected={selected === concept.id}
          aria-label={concept.name} title={concept.detail} data-engine="cinema2" data-cinema-dome={concept.id}
          className="rv-engine-card rv-engine-card--material ll-eng-card" onClick={() => setSelected(concept.id)}>
          <span className="rv-engine-dropdown-artwork" aria-hidden="true">
            <img src={`/layout-lab/cinema-domes/${concept.id}.svg`} alt="" loading="lazy" decoding="async" />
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
