export const MODEL_TEXTURES = {
  'alien-stone': 'Alien Stone',
  'lava-metal': 'Lava Metal',
  'gray-diagonal-ribbed-rock': 'Gray Diagonal Ribbed Rock',
  slate: 'Slate',
  'rough-granite': 'Rough Granite',
  'brushed-metal': 'Brushed metal',
  rust: 'Rust',
  concrete: 'Concrete',
  brick: 'Brick',
  'wood-grain': 'Wood grain',
  leather: 'Leather',
  'woven-fabric': 'Woven fabric',
  rubber: 'Rubber',
  marble: 'Marble',
  'ceramic-tile': 'Ceramic tile',
  'carbon-fiber': 'Carbon fiber',
  'holographic-foil': 'Holographic foil',
} as const

export type ModelTextureId = keyof typeof MODEL_TEXTURES

export function stoneMaterialDefaults(id: ModelTextureId | undefined) {
  if (id === 'gray-diagonal-ribbed-rock') return { color: '#ffffff', metalness: 0, roughness: 1, emissive: '#000000' }
  if (id === 'alien-stone') return { color: '#ffffff', metalness: 0, roughness: 1, emissive: '#ffffff' }
  if (id === 'lava-metal') return { color: '#ffffff', metalness: 1, roughness: 1, emissive: '#ffffff' }
  return id === 'slate' || id === 'rough-granite'
    ? { color: '#ffffff', metalness: 0, roughness: id === 'slate' ? 0.87 : 0.94 }
    : undefined
}

export function isModelTextureId(value: unknown): value is ModelTextureId {
  return typeof value === 'string' && Object.hasOwn(MODEL_TEXTURES, value)
}

export function modelTextureUrl(id: ModelTextureId): string {
  return `${import.meta.env.BASE_URL}model-textures/${id}.webp`
}

/** Complete surfaces: offered as materials (under the same name), not by the Surface texture control. */
export function isMaterialOnlyTexture(id: ModelTextureId | undefined): id is 'alien-stone' | 'gray-diagonal-ribbed-rock' | 'lava-metal' {
  return id === 'alien-stone' || id === 'gray-diagonal-ribbed-rock' || id === 'lava-metal'
}

/** Textures offered by the Surface texture control. */
export const SURFACE_TEXTURE_IDS = (Object.keys(MODEL_TEXTURES) as ModelTextureId[]).filter(id => !isMaterialOnlyTexture(id))

/** Pre-rendered library thumbnail (scripts/model-assets/render-material-swatches.mjs). */
export function modelSwatchUrl(kind: 'materials' | 'textures', id: string): string {
  return `${import.meta.env.BASE_URL}model-swatches/${kind}/${id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webp`
}
