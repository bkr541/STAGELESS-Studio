import type { AppIconKind } from '../../shared/icons/AppIcon'
import type { ReactEngineId } from './ReactTypes'

export type ReactLiveEngineId = Exclude<ReactEngineId, 'shaderPads' | 'cinematicPortal' | 'cinema' | 'oscilloscope'>

export interface ReactEngineCatalogEntry {
  id: ReactEngineId
  label: string
  shortLabel: string
  icon: AppIconKind
  description: string
}

export const REACT_KNOWN_ENGINE_IDS: ReactEngineId[] = [
  'shaderPads',
  'cinematicPortal',
  'cinema',
  'cinema2',
  'oscilloscope',
  'xyScope',
  'canvas',
  'canvasV2',
  'laserDmx',
  'pixGrid',
  'headliner',
]

/** User-facing engine choices. Retired identities remain known only for restore/import compatibility. */
export const REACT_ENGINE_IDS: ReactLiveEngineId[] = [
  'cinema2',
  'xyScope',
  'canvas',
  'canvasV2',
  'laserDmx',
  'pixGrid',
  'headliner',
]

export const REACT_ENGINE_CATALOG: Record<ReactEngineId, ReactEngineCatalogEntry> = {
  shaderPads: {
    id: 'shaderPads',
    label: 'Shader Pads',
    shortLabel: 'Shader',
    icon: 'shader',
    description: 'Reactive shader fields driven by audio bands and beat timing.',
  },
  cinematicPortal: {
    id: 'cinematicPortal',
    label: 'Cinematic Worlds',
    shortLabel: 'Worlds',
    icon: 'orbit',
    description: 'Immersive cinematic environments, portals, media worlds and directed cameras.',
  },
  cinema: {
    id: 'cinema',
    label: 'Legacy Cinema',
    shortLabel: 'Legacy Cinema',
    icon: 'cinema',
    description: 'Retired compatibility identity migrated to Cinema.',
  },
  cinema2: {
    id: 'cinema2',
    label: 'Cinema',
    shortLabel: 'Cinema',
    icon: 'cinema',
    description: 'Composition-native visuals powered by the canonical Cinema runtime.',
  },
  oscilloscope: {
    id: 'oscilloscope',
    label: 'Legacy Sound Drawing',
    shortLabel: 'Legacy Draw',
    icon: 'waveform',
    description: 'Retired compatibility identity migrated to Sound Drawing.',
  },
  xyScope: {
    id: 'xyScope',
    label: 'Sound Drawing',
    shortLabel: 'Draw',
    icon: 'waveform',
    description: 'Text drawn by a single phosphor beam that answers the track, dissolves into the live stereo scope, and re-forms.',
  },
  canvas: {
    id: 'canvas',
    label: 'CANVAS',
    shortLabel: 'Canvas',
    icon: 'canvas',
    description: 'Uploaded videos, images, and SVGs for audio-reactive shows.',
  },
  canvasV2: {
    id: 'canvasV2',
    label: 'CANVAS V2',
    shortLabel: 'Canvas V2',
    icon: 'canvas',
    description: 'The next CANVAS engine, built to replace the current CANVAS once it is complete.',
  },
  laserDmx: {
    id: 'laserDmx',
    label: 'LaserDMX',
    shortLabel: 'Laser',
    icon: 'laser',
    description: 'DMX Beam Matrix control with cues, fog, and audio-reactive looks.',
  },
  pixGrid: {
    id: 'pixGrid',
    label: 'PixGrid',
    shortLabel: 'PixGrid',
    icon: 'pixGrid',
    description: 'Programmable LED-cell artwork, animation, and full-song pixel choreography.',
  },
  headliner: {
    id: 'headliner',
    label: 'HEADLINER',
    shortLabel: 'Headliner',
    icon: 'headliner',
    description: 'Headliner engine.',
  },
}

const REACT_ENGINE_ID_SET = new Set<string>(REACT_ENGINE_IDS)
const REACT_KNOWN_ENGINE_ID_SET = new Set<string>(REACT_KNOWN_ENGINE_IDS)

export function isKnownReactEngineId(value: unknown): value is ReactEngineId {
  return typeof value === 'string' && REACT_KNOWN_ENGINE_ID_SET.has(value)
}

export function isSelectableReactEngineId(value: unknown): value is ReactLiveEngineId {
  return typeof value === 'string' && REACT_ENGINE_ID_SET.has(value)
}
