/** Material fidelity is bounded by exported data, supported extensions and the destination's UVs. */
export const SUPPORTED_MODEL_MATERIAL_EXTENSIONS = new Set([
  'KHR_materials_clearcoat', 'KHR_materials_dispersion', 'KHR_materials_ior', 'KHR_materials_sheen',
  'KHR_materials_specular', 'KHR_materials_transmission', 'KHR_materials_iridescence', 'KHR_materials_anisotropy',
  'KHR_materials_volume', 'KHR_materials_emissive_strength', 'KHR_texture_transform',
  'EXT_texture_webp', 'EXT_texture_avif', 'EXT_materials_bump',
])
export interface ModelMaterialCompatibility { warnings: string[]; materialNames: string[] }
export function inspectModelMaterialCompatibility(json: Record<string, unknown>): ModelMaterialCompatibility {
  const materials = json.materials
  if (!Array.isArray(materials) || !materials.length || materials.length > 128) throw new Error('The GLB must contain between 1 and 128 materials.')
  const used = new Set<string>(), required = new Set(Array.isArray(json.extensionsRequired) ? json.extensionsRequired : [])
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      if (key === 'uri') throw new Error('Material GLBs must embed all textures and buffers; external and data URIs are unsupported.')
      if (key === 'extensions' && child && typeof child === 'object') Object.keys(child).forEach(name => used.add(name))
      visit(child)
    }
  }
  // Geometry-only extensions are irrelevant when extracting a material, but resources must remain self-contained.
  visit({ materials, textures: json.textures, images: json.images, buffers: json.buffers })
  const unsupported = [...used].filter(name => !SUPPORTED_MODEL_MATERIAL_EXTENSIONS.has(name))
  const critical = unsupported.filter(name => required.has(name))
  if (critical.length) throw new Error(`Required material effects are unsupported: ${critical.join(', ')}.`)
  const unlit = materials.some(m => m?.extensions?.KHR_materials_unlit)
  if (unlit) throw new Error('Unlit materials cannot be applied as physical surface materials. Export a metallic/roughness PBR material.')
  return { materialNames: materials.map((m, index) => typeof m?.name === 'string' ? m.name.slice(0, 160) : `Material ${index + 1}`),
    warnings: [
      ...unsupported.map(name => `Optional effect ${name} is not preserved.`),
      ...(materials.some(m => m?.extras?.cinema2MaterialProfile) ? ['This material uses a custom Cinema shader profile; copying its GLB properties alone cannot preserve that shader.'] : []),
      ...(materials.some(m => m?.extras?.modelHeight) ? ['The source includes height metadata. Any relief baked into its geometry will not transfer by copying the material alone.'] : []),
      'Appearance also depends on model UVs, lighting, environment and color management. Shader effects omitted during export cannot be recovered from a GLB.',
    ] }
}
