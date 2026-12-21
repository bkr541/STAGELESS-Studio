import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { HEADLINER_PRESETS } from './HeadlinerEffectCatalog'
import { ARTWORK_HEIGHT, ARTWORK_WIDTH, HEADLINER_ARTWORK_IDS, PALETTES } from '../../../../../scripts/headliner-artwork/headliner-artwork.mjs'

const file = (id: string) => resolve('public/preset-artwork', `${encodeURIComponent(id)}.webp`)
const ids = HEADLINER_PRESETS.map(preset => preset.id)

/** 9x8 difference hash: a perceptual fingerprint that survives recolouring only if the layout is the same. */
async function dHash(id: string) {
  const { data } = await sharp(file(id)).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })
  const bits: number[] = []
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(data[y * 9 + x]! > data[y * 9 + x + 1]! ? 1 : 0)
  return bits
}

describe('Headliner scene thumbnail artwork', () => {
  it('has one authored composition and one palette for every registered Headliner preset, and none for anything else', () => {
    expect([...HEADLINER_ARTWORK_IDS].sort()).toEqual([...ids].sort())
    expect(Object.keys(PALETTES).sort()).toEqual([...ids].sort())
  })

  it('ships a non-empty 480x270 WebP for every preset within the size budget', async () => {
    expect(ARTWORK_WIDTH).toBe(480)
    expect(ARTWORK_HEIGHT).toBe(270)
    for (const id of ids) {
      const bytes = readFileSync(file(id))
      expect(bytes.length, id).toBeGreaterThan(1500)
      expect(bytes.length, id).toBeLessThan(64 * 1024)
      const meta = await sharp(bytes).metadata()
      expect({ id, format: meta.format, width: meta.width, height: meta.height }).toEqual({ id, format: 'webp', width: 480, height: 270 })
    }
  })

  it('never reuses an asset: no two presets share bytes, and no two look like the same layout', async () => {
    const hashes = new Map<string, string>()
    for (const id of ids) {
      const hash = createHash('sha256').update(readFileSync(file(id))).digest('hex')
      expect(hashes.get(hash), `${id} duplicates ${hashes.get(hash)}`).toBeUndefined()
      hashes.set(hash, id)
    }
    const prints = new Map(await Promise.all(ids.map(async id => [id, await dHash(id)] as const)))
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
      const distance = prints.get(ids[a]!)!.reduce((sum, bit, i) => sum + (bit === prints.get(ids[b]!)![i] ? 0 : 1), 0)
      expect(distance, `${ids[a]} and ${ids[b]} have near-identical layout`).toBeGreaterThanOrEqual(8)
    }
  })

  it('gives every preset its own palette: unique tuples, unique dominant colours, and every tone distinct within a palette', () => {
    const tuples = new Set<string>(); const dominants = new Set<string>()
    for (const id of ids) {
      const palette = PALETTES[id]!
      tuples.add(Object.values(palette).join()); dominants.add(palette.dominant)
      expect(new Set([palette.dominant, palette.secondary, palette.accent]).size, id).toBe(3)
    }
    expect(tuples.size).toBe(ids.length)
    expect(dominants.size).toBe(ids.length)
  })

  it('keeps the standard artwork generator from overwriting Headliner thumbnails', () => {
    const generator = readFileSync(resolve('scripts/generate-preset-artwork.mjs'), 'utf8')
    expect(generator).toMatch(/item\.kind === 'headliner'[\s\S]{0,300}continue/)
  })
})
