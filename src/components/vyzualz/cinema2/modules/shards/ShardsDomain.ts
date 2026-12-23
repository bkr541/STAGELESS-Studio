import { cinema2StableId, type Cinema2Color, type Cinema2MediaSlotId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

/**
 * SHARDS: a window with the user's media behind it that cracks to the music, shatters, floats as media-filled glass and closes again.
 * World units; the pane is 16 x 9, centred on the origin, facing +Z.
 */
export const CINEMA2_SHARDS_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('shards-window')
export const CINEMA2_SHARDS_MEDIA_SLOT = cinema2StableId<Cinema2MediaSlotId>('shards-window-media')
export const SHARDS_PRESET_KEY = 'drmvyz.cinema2.shards'
export const SHARDS_ASSET_ID = 'cinema2-shards-window'

export const SH_PANE_W = 16
export const SH_PANE_H = 9
/** How far behind the glass the media sits while the window is whole. */
export const SH_MEDIA_DEPTH = 2.6
/** A shard at least this share of the pane is large enough to show its own picture. */
export const SH_SCREEN_AREA = 0.004
export const SH_FOV = 40
export const SH_FOV_RANGE = { min: 30, max: 55 } as const
export const SH_GROUPS = 6

export const SHARDS_VIEWS = {
  front: { label: 'Front Window', azimuth: 0, elevation: 0, radius: 11.9, speed: 0 },
  quarter: { label: 'Three Quarter', azimuth: 34, elevation: 10, radius: 13.6, speed: 0 },
  low: { label: 'Low Angle', azimuth: -22, elevation: -24, radius: 13, speed: 0 },
  side: { label: 'Side Slice', azimuth: 72, elevation: 6, radius: 14.5, speed: 0 },
  inside: { label: 'Inside The Break', azimuth: -10, elevation: 4, radius: 7.4, speed: 0 },
  orbit: { label: 'Orbit 360', azimuth: 0, elevation: 14, radius: 14, speed: 14 },
} as const
export type ShardsView = keyof typeof SHARDS_VIEWS
export const SHARDS_VIEW_KEYS = Object.keys(SHARDS_VIEWS) as ShardsView[]

/** Floating formations: what the shards do between the shatter and the reassembly. */
export const SHARDS_PATTERNS = [
  { value: 'burst', label: 'Frozen Burst' }, { value: 'orbit', label: 'Orbit Ring' }, { value: 'tunnel', label: 'Glass Tunnel' },
  { value: 'gallery', label: 'Gallery Wall' }, { value: 'vortex', label: 'Vortex' }, { value: 'ripple', label: 'Ripple Wave' },
  { value: 'helix', label: 'Double Helix' }, { value: 'rain', label: 'Glass Rain' },
] as const
export type ShardsPattern = (typeof SHARDS_PATTERNS)[number]['value']
export const SHARDS_PATTERN_CYCLE: readonly ShardsPattern[] = ['burst', 'orbit', 'gallery', 'tunnel', 'ripple', 'vortex', 'helix', 'rain']

export const SHARDS_MEDIA_FILLS = [
  { value: 'both', label: 'Puzzle Then Screens' }, { value: 'glitch', label: 'Glitch Swap' },
  { value: 'puzzle', label: 'Puzzle Pieces' }, { value: 'screens', label: 'Mini Screens' },
] as const
export type ShardsMediaFill = (typeof SHARDS_MEDIA_FILLS)[number]['value']

export const SHARDS_GLASS_MODES = [
  { value: 'music', label: 'Music Breaks It' }, { value: 'intact', label: 'Hold Intact' }, { value: 'shattered', label: 'Hold Shattered' },
] as const
export type ShardsGlassMode = (typeof SHARDS_GLASS_MODES)[number]['value']

const hex = (value: string): Cinema2Color => [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255, 1]
export const SHARDS_PALETTE = {
  background: hex('05070d'), tint: hex('bfe4ff'), crack: hex('f2f9ff'), edge: hex('6fcfff'), accent: hex('ff5fd2'), glow: hex('ffb36b'),
}
export type ShardsPalette = typeof SHARDS_PALETTE

export function shardsHash(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** Whether a shard shows its own picture (1) or its piece of the whole one (0). */
export function shardShowsScreen(fill: ShardsMediaFill, area: number, seed: number, screens: number, glitchStep: number): 0 | 1 {
  if (area < SH_SCREEN_AREA) return 0
  if (fill === 'puzzle') return 0
  if (fill === 'screens') return 1
  if (fill === 'both') return screens > seed * 0.9 ? 1 : 0
  return ((glitchStep + Math.floor(seed * 2)) % 2) as 0 | 1
}
