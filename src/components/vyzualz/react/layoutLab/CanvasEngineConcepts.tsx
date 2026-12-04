import { useState } from 'react'

const CONCEPTS = [
  { id: 'layered-media', name: 'Layered media', detail: 'Floating image and video planes, transparent blends, and a shared visual composition.' },
  { id: 'fracture-field', name: 'Fracture field', detail: 'A source image opens into independently displaced triangular fragments, inspired by Fractures.' },
  { id: 'particle-imprint', name: 'Particle imprint', detail: 'A botanical image reconstructed from luminous particles, inspired by Particle Aura.' },
  { id: 'liquid-motion', name: 'Liquid motion', detail: 'An image flows into molten contours and trailing feedback, inspired by MUTAGEN.' },
  { id: 'kinetic-collage', name: 'Kinetic collage', detail: 'Custom typography, cropped media, halftone texture, and rhythmic edits, inspired by CUTBANK.' },
] as const

/** Comparison-only artwork: selection never changes the active engine or scene. */
export function CanvasEngineConcepts() {
  const [selected, setSelected] = useState<string | null>(null)
  return <section className="ll-eng-row ll-eng-row--canvas-concepts" data-engine-study="canvas-concepts"
    data-engine-study-artwork="true" aria-labelledby="ll-eng-study-canvas-concepts">
    <header className="ll-eng-heading">
      <h2 id="ll-eng-study-canvas-concepts">CANVAS illustration concepts</h2>
      <p>Five media-driven SVG illustrations · Laser Amber · comparison only</p>
    </header>
    <div className="ll-eng-strip" role="listbox" aria-label="CANVAS illustration concepts">
      {CONCEPTS.map((concept, index) => <div className="ll-eng-cell" key={concept.id}>
        <button type="button" role="option" aria-selected={selected === concept.id}
          aria-label={concept.name} title={concept.detail} data-engine="canvas" data-canvas-concept={concept.id}
          className="rv-engine-card rv-engine-card--material ll-eng-card" onClick={() => setSelected(concept.id)}>
          <span className="rv-engine-dropdown-artwork" aria-hidden="true">
            <img src={`/layout-lab/canvas-concepts/${concept.id}.svg?v=canvas-concepts-1`} alt="" loading="lazy" decoding="async" />
          </span>
          <span className="rv-engine-dropdown-copy">
            <span className="rv-engine-dropdown-eyebrow">Engine</span>
            <span className="rv-engine-dropdown-label">CANVAS</span>
          </span>
        </button>
        <p className="ll-eng-concept-caption">{String(index + 1).padStart(2, '0')} · {concept.name}</p>
      </div>)}
    </div>
  </section>
}
