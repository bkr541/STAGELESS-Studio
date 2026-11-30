import { CINEMA2_CORRIDOR_PRESET_ID } from './Cinema2CorridorBasePreset'
import { CINEMA2_GOONZ_CORRIDOR_PRESET_MANIFEST } from './Cinema2GoonzCorridorPreset'

export { CINEMA2_CORRIDOR_PRESET_ID, CINEMA2_CORRIDOR_MEDIA_SLOT } from './Cinema2CorridorBasePreset'

// Promote the tested enhanced composition without changing the system preset's
// persisted identity, parameter IDs or media slot. Saved authored values win.
export const CINEMA2_CORRIDOR_PRESET_MANIFEST = {
  ...CINEMA2_GOONZ_CORRIDOR_PRESET_MANIFEST,
  id: CINEMA2_CORRIDOR_PRESET_ID,
  metadata: { ...CINEMA2_GOONZ_CORRIDOR_PRESET_MANIFEST.metadata, name: 'CORRIDOR' },
}
