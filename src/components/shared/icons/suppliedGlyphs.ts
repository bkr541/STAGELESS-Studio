/**
 * Icons supplied by the owner as finished artwork, copied from their SVG files on a 64-unit grid. Unlike the line set
 * (lineGlyphs.ts) each part keeps its own fill and line weight. Black in the file is the control's colour here.
 */
export interface SuppliedGlyphPart {
  d: string
  /** Line width in grid units; a part without one has no line. */
  width?: number
  fill?: boolean
}

export const SUPPLIED_GLYPHS = {
  // cue_point_audio_dock.svg: The Audio Dock's Cue button.
  cuePoint: [
    { d: 'M15 9H49Q54 9 54 14V30Q54 35 49 35H38.5L32 41.5L25.5 35H15Q10 35 10 30V14Q10 9 15 9Z', width: 3.35 },
    { d: 'M38.5 16.5A8 8 0 1 0 38.5 27.5', width: 3.35 },
    { d: 'M32 41.5V54M9 54H55', width: 3.35 },
    { d: 'M28.9 54a3.1 3.1 0 1 0 6.2 0a3.1 3.1 0 1 0 -6.2 0Z', fill: true },
  ],
  // tap_icon_bottom_audio_dock.svg: The Audio Dock's Tap tempo button.
  metronome: [
    { d: 'M38.5 12Q38 10 35.5 10H28.5Q26 10 25.5 12L14 49Q13 53 17 53H47Q51 53 50 49L43.8 31', width: 3.35 },
    { d: 'M30.5 43L44 12', width: 3.35 },
    { d: 'M27.3 43a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0Z', fill: true },
  ],
  // stageless_link.svg: STAGELESS Link, everywhere it appears.
  stagelessLink: [
    { d: 'M24 15.75H9.5Q4.5 15.75 4.5 20.75V43.25Q4.5 48.25 9.5 48.25H24C25.7 48.25 27.3 47.8 28.8 47', width: 3.35 },
    { d: 'M24 15.75C31.4 15.75 36 23 36 32C36 35 35.5 37.3 34.5 39.8', width: 3.35 },
    { d: 'M35.2 17C36.8 16.2 38.4 15.75 40 15.75H54.5Q59.5 15.75 59.5 20.75V43.25Q59.5 48.25 54.5 48.25H40C32.6 48.25 28 41 28 32C28 28.6 28.7 25.3 30 22.8', width: 3.35 },
    { d: 'M8.35 27.7a7.4 7.4 0 1 0 14.8 0a7.4 7.4 0 1 0 -14.8 0Z', width: 3.35 },
    { d: 'M40.85 27.7a7.4 7.4 0 1 0 14.8 0a7.4 7.4 0 1 0 -14.8 0Z', width: 3.35 },
    { d: 'M12.5 27.7a3.25 3.25 0 1 0 6.5 0a3.25 3.25 0 1 0 -6.5 0Z', fill: true },
    { d: 'M45 27.7a3.25 3.25 0 1 0 6.5 0a3.25 3.25 0 1 0 -6.5 0Z', fill: true },
    { d: 'M10.15 38.45H12.95A1.9 1.9 0 0 1 14.85 40.35V43.15A1.9 1.9 0 0 1 12.95 45.05H10.15A1.9 1.9 0 0 1 8.25 43.15V40.35A1.9 1.9 0 0 1 10.15 38.45Z', fill: true },
    { d: 'M18.45 38.45H21.25A1.9 1.9 0 0 1 23.15 40.35V43.15A1.9 1.9 0 0 1 21.25 45.05H18.45A1.9 1.9 0 0 1 16.55 43.15V40.35A1.9 1.9 0 0 1 18.45 38.45Z', fill: true },
    { d: 'M42.75 38.45H45.55A1.9 1.9 0 0 1 47.45 40.35V43.15A1.9 1.9 0 0 1 45.55 45.05H42.75A1.9 1.9 0 0 1 40.85 43.15V40.35A1.9 1.9 0 0 1 42.75 38.45Z', fill: true },
    { d: 'M51.05 38.45H53.85A1.9 1.9 0 0 1 55.75 40.35V43.15A1.9 1.9 0 0 1 53.85 45.05H51.05A1.9 1.9 0 0 1 49.15 43.15V40.35A1.9 1.9 0 0 1 51.05 38.45Z', fill: true },
  ],
  // Track_timeline_visualizer.svg: The Audio Dock's Track Timeline button.
  trackTimeline: [
    { d: 'M27 16H10Q5 16 5 21V44Q5 49 10 49H27M40 16H54Q59 16 59 21V44Q59 49 54 49H40', width: 3.35 },
    { d: 'M33.5 13V54', width: 3.35 },
    { d: 'M28 7H39L33.5 14Z', fill: true },
    { d: 'M11 30V35M16 24V41M21 28V37M26 21V44M41 27V38M46 20V45M51 26V39M55 30V35', width: 2.8 },
  ],
} as const satisfies Record<string, readonly SuppliedGlyphPart[]>

export type SuppliedGlyphKind = keyof typeof SUPPLIED_GLYPHS
