import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { cinema2NativePresetRegistry } from '../presets/Cinema2PresetRegistry'

it('ships a compact 480-by-270 WebP for every discoverable Cinema 2.0 preset', async () => {
  const presets = cinema2NativePresetRegistry.list().filter(p => !p.metadata.tags?.includes('internal'))
  let total = 0
  for (const preset of presets) {
    const bytes = readFileSync(resolve('public/preset-artwork', `${encodeURIComponent(preset.id)}.webp`))
    const metadata = await sharp(bytes).metadata()
    expect(metadata.format, preset.id).toBe('webp')
    expect([metadata.width, metadata.height], preset.id).toEqual([480, 270])
    expect(bytes.length, preset.id).toBeLessThanOrEqual(65536)
    total += bytes.length
  }
  expect(total).toBeLessThan(4 * 1048576)
})
