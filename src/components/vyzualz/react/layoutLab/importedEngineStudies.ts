import type { ReactLiveEngineId } from '../reactEngineCatalog'

/** Imported HTML backgrounds, with authored Minimal Dark Material revisions; see docs/layout-lab-design-workbench.md. */
export const IMPORTED_ENGINE_STUDIES = [
  {
    id: 'luminous-performance-fields', name: 'Luminous Performance Fields', detail: 'Imported HTML · row 1',
    sourceRow: 1, compact: false, artwork: true,
    sources: {
      cinema2: '/layout-lab/engine-backgrounds/luminous-performance-fields-cinema2.svg',
      xyScope: '/layout-lab/engine-backgrounds/luminous-performance-fields-xyScope.svg',
      canvas: '/layout-lab/engine-backgrounds/luminous-performance-fields-canvas.svg',
      canvasV2: '/layout-lab/engine-backgrounds/luminous-performance-fields-canvasV2.svg',
      laserDmx: '/layout-lab/engine-backgrounds/luminous-performance-fields-laserDmx.svg',
      pixGrid: '/layout-lab/engine-backgrounds/luminous-performance-fields-pixGrid.svg',
      headliner: '/layout-lab/engine-backgrounds/luminous-performance-fields-headliner.svg',
    } satisfies Record<ReactLiveEngineId, string>,
  },
  {
    id: 'engine-architecture-diagrams', name: 'Engine Architecture Diagrams', detail: 'Imported HTML · row 2',
    sourceRow: 2, compact: false, artwork: true,
    sources: {
      cinema2: '/layout-lab/engine-backgrounds/engine-architecture-diagrams-cinema2.svg',
      xyScope: '/layout-lab/engine-backgrounds/engine-architecture-diagrams-xyScope.svg',
      canvas: '/layout-lab/engine-backgrounds/engine-architecture-diagrams-canvas.svg',
      canvasV2: '/layout-lab/engine-backgrounds/engine-architecture-diagrams-canvasV2.svg',
      laserDmx: '/layout-lab/engine-backgrounds/engine-architecture-diagrams-laserDmx.svg',
      pixGrid: '/layout-lab/engine-backgrounds/engine-architecture-diagrams-pixGrid.svg',
      headliner: '/layout-lab/engine-backgrounds/engine-architecture-diagrams-headliner.svg',
    } satisfies Record<ReactLiveEngineId, string>,
  },
  {
    id: 'minimal-dark-material-surfaces', name: 'Minimal Dark Material Surfaces', detail: 'Imported HTML · row 3',
    sourceRow: 3, compact: false, artwork: true,
    sources: {
      cinema2: '/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-cinema2.svg',
      xyScope: '/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-xyScope.svg',
      canvas: '/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-canvas.svg',
      canvasV2: '/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-canvasV2.svg',
      laserDmx: '/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-laserDmx.svg',
      pixGrid: '/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-pixGrid.svg',
      headliner: '/layout-lab/engine-backgrounds/minimal-dark-material-surfaces-headliner.svg',
    } satisfies Record<ReactLiveEngineId, string>,
  },
  {
    id: 'branded-abstract-worlds', name: 'Branded Abstract Worlds', detail: 'Imported HTML · row 5',
    sourceRow: 5, compact: false, artwork: true,
    sources: {
      cinema2: '/layout-lab/engine-backgrounds/branded-abstract-worlds-cinema2.svg',
      xyScope: '/layout-lab/engine-backgrounds/branded-abstract-worlds-xyScope.svg',
      canvas: '/layout-lab/engine-backgrounds/branded-abstract-worlds-canvas.svg',
      canvasV2: '/layout-lab/engine-backgrounds/branded-abstract-worlds-canvasV2.svg',
      laserDmx: '/layout-lab/engine-backgrounds/branded-abstract-worlds-laserDmx.svg',
      pixGrid: '/layout-lab/engine-backgrounds/branded-abstract-worlds-pixGrid.svg',
      headliner: '/layout-lab/engine-backgrounds/branded-abstract-worlds-headliner.svg',
    } satisfies Record<ReactLiveEngineId, string>,
  },
  {
    id: 'prismatic-optics', name: 'Prismatic Optics', detail: 'Imported HTML · row 6',
    sourceRow: 6, compact: false, artwork: true,
    sources: {
      cinema2: '/layout-lab/engine-backgrounds/prismatic-optics-cinema2.svg',
      xyScope: '/layout-lab/engine-backgrounds/prismatic-optics-xyScope.svg',
      canvas: '/layout-lab/engine-backgrounds/prismatic-optics-canvas.svg',
      canvasV2: '/layout-lab/engine-backgrounds/prismatic-optics-canvasV2.svg',
      laserDmx: '/layout-lab/engine-backgrounds/prismatic-optics-laserDmx.svg',
      pixGrid: '/layout-lab/engine-backgrounds/prismatic-optics-pixGrid.svg',
      headliner: '/layout-lab/engine-backgrounds/prismatic-optics-headliner.svg',
    } satisfies Record<ReactLiveEngineId, string>,
  },
] as const
