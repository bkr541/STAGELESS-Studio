export interface HeadlinerArtworkPalette { dominant: string; secondary: string; accent: string; highlight: string; shadow: string; bgA: string; bgB: string }
export const ARTWORK_WIDTH: number
export const ARTWORK_HEIGHT: number
export const PALETTES: Readonly<Record<string, HeadlinerArtworkPalette>>
export const HEADLINER_ARTWORK_IDS: readonly string[]
export function seeded(seed: number): () => number
export function drawHeadlinerArtwork(id: string, context: CanvasRenderingContext2D): void
