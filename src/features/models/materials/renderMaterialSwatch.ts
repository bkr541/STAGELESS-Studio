import { renderModelThumbnail } from '../export/renderModelThumbnail'
import { SURFACE_BLOCK_FRAMING, buildSurfaceBlock, type ModelSurface } from './surfaceBlock'

/** Draws one material (built-in or imported) or surface texture on a rounded block, under the Media Manager viewport lighting. */
export async function renderMaterialSwatch(surface: ModelSurface, edge = 256, signal?: AbortSignal): Promise<Blob> {
  const block = await buildSurfaceBlock(surface)
  try { return await renderModelThumbnail(block.group, edge, signal, SURFACE_BLOCK_FRAMING) }
  finally { block.dispose() }
}
