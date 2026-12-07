#!/usr/bin/env node
/* Renders the Media Library thumbnails for every built-in material and surface texture. Rerun after changing how any of them looks. */
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: null, hmr: false }, logLevel: 'error', plugins: [{ name: 'swatch-page',
  configureServer(server) { server.middlewares.use((req, res, next) => {
    if (req.url !== '/__swatches.html') return next()
    res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><html><body></body></html>')
  }) } }] })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const page = await browser.newPage()
  const open = () => page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__swatches.html`)
  const list = () => page.evaluate(async () => {
    const [{ MODEL_MATERIAL_PRESETS }, { SURFACE_TEXTURE_IDS, modelSwatchUrl }] = await Promise.all([
      import('/src/features/models/materials/modelMaterials.ts'), import('/src/features/models/domain/modelTextures.ts')])
    return [...Object.keys(MODEL_MATERIAL_PRESETS).map(id => ({ surface: { material: id }, url: modelSwatchUrl('materials', id) })),
      ...SURFACE_TEXTURE_IDS.map(id => ({ surface: { texture: id }, url: modelSwatchUrl('textures', id) }))]
  })
  await open()
  // The first import can make Vite optimize dependencies and reload the page once.
  const entries = await list().catch(async () => { await open(); return list() })
  for (const { surface, url } of entries) {
    const data = await page.evaluate(async surface => {
      const { renderMaterialSwatch } = await import('/src/features/models/materials/renderMaterialSwatch.ts')
      const bytes = new Uint8Array(await (await renderMaterialSwatch(surface, 512)).arrayBuffer())
      let binary = ''
      for (const byte of bytes) binary += String.fromCharCode(byte)
      return btoa(binary)
    }, surface)
    const file = path.join('public', url.replace(/^\//, ''))
    await mkdir(path.dirname(file), { recursive: true })
    await sharp(Buffer.from(data, 'base64')).resize(256, 256).webp({ quality: 86 }).toFile(file)
    console.log(file)
  }
  console.log(`${entries.length} swatches rendered`)
} finally { await browser?.close(); await server.close() }
