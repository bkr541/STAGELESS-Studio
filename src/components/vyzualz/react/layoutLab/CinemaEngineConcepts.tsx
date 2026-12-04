import { useState } from 'react'

const CONCEPTS = [
  { id: 'miniature-scene', name: 'Miniature cinematic scene', detail: 'A modeled stage with distant architecture, a suspended interlocking sculpture, and layered lighting.' },
  { id: 'transforming-sculpture', name: 'Transforming 3D sculpture', detail: 'A shaded interlocking surface model with articulated ribs and separated fragments.' },
  { id: 'architectural-world', name: 'Immersive architectural world', detail: 'An oblique architectural set with extruded pillars, ceiling ribs, stairs, and stage lighting.' },
  { id: 'particle-environment', name: 'Particle environment', detail: 'A deep particle vortex with filaments, crystalline debris, and atmospheric motion.' },
  { id: 'sculptural-typography', name: 'Sculptural 3D typography', detail: 'Curved extruded typography with shaded front, outer and inner faces, light seams, and fragments.' },
  { id: 'scene-transformation', name: 'Scene transformation', detail: 'A flowing metallic surface evolves into luminous lattice and reflective fragments.' },
] as const

/** Local visual comparison only; these concepts never select a production engine. */
export function CinemaEngineConcepts() {
  const [selected, setSelected] = useState<string | null>(null)
  return <section className="ll-eng-row ll-eng-row--cinema-concepts" data-engine-study="cinema-concepts"
    data-engine-study-artwork="true" aria-labelledby="ll-eng-study-cinema-concepts">
    <header className="ll-eng-heading">
      <h2 id="ll-eng-study-cinema-concepts">Cinema illustration concepts</h2>
      <p>Six cinematic SVG scenes · Titanium Blue · comparison only</p>
    </header>
    <div className="ll-eng-strip" role="listbox" aria-label="Cinema illustration concepts">
      {CONCEPTS.map((concept, index) => <div className="ll-eng-cell" key={concept.id}>
        <button type="button" role="option" aria-selected={selected === concept.id}
          aria-label={concept.name} title={concept.detail} data-engine="cinema2" data-cinema-concept={concept.id}
          className="rv-engine-card rv-engine-card--material ll-eng-card" onClick={() => setSelected(concept.id)}>
          <span className="rv-engine-dropdown-artwork" aria-hidden="true">
            <img src={`/layout-lab/cinema-concepts/${concept.id}.svg?v=cinematic-svg-2`} alt="" loading="lazy" decoding="async" />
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
