import { useState } from 'react'

const CONCEPTS = [
  { id: 'world-window', name: 'Living Horizon', detail: 'A first-person spherical theatre where forest, canyon, mountains, and a future city meet along one curved horizon.' },
  { id: 'vr-horizon', name: 'Floating Frontiers', detail: 'Floating gardens, waterfalls, and ringed planets surround a central standing viewpoint beneath a curved dome.' },
  { id: 'infinite-threshold', name: 'Elemental Worlds', detail: 'A wraparound world wall where desert cliffs become glacial mountains, ocean, and a futuristic skyline.' },
  { id: 'folded-realities', name: 'Worlds Above', detail: 'Ground-level forest and city worlds merge with floating landscapes and planets overhead inside the spherical venue.' },
  { id: 'worlds-in-motion', name: 'Adventure Nexus', detail: 'Three luminous adventure paths lead from the viewer’s central platform toward forest, crystal city, and cosmic valley worlds.' },
] as const

/** First-person world studies; selection remains local to this comparison row. */
export function CinemaPortalConcepts() {
  const [selected, setSelected] = useState<string | null>(null)
  return <section className="ll-eng-row ll-eng-row--cinema-concepts ll-eng-row--cinema-portals" data-engine-study="cinema-portals"
    data-engine-study-artwork="true" aria-labelledby="ll-eng-study-cinema-portals">
    <header className="ll-eng-heading">
      <h2 id="ll-eng-study-cinema-portals">Cinema immersive portals</h2>
      <p>Five SVG world theatres · first-person spherical venue · comparison only</p>
    </header>
    <div className="ll-eng-strip" role="listbox" aria-label="Cinema immersive portals">
      {CONCEPTS.map((concept, index) => <div className="ll-eng-cell" key={concept.id}>
        <button type="button" role="option" aria-selected={selected === concept.id}
          aria-label={concept.name} title={concept.detail} data-engine="cinema2" data-cinema-portal={concept.id}
          className="rv-engine-card rv-engine-card--material ll-eng-card" onClick={() => setSelected(concept.id)}>
          <span className="rv-engine-dropdown-artwork" aria-hidden="true">
            <img src={`/layout-lab/cinema-portals/${concept.id}.svg?v=cinema-world-theatres-1`} alt="" loading="lazy" decoding="async" />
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
