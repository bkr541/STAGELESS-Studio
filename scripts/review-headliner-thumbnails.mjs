/* global document, FileReader */
// Renders every Headliner scene card with the PRODUCTION ReactPresetCard and shipped artwork in the Headliner
// two-column grid, then writes artifacts/headliner-artwork/review.png (2x) and a standalone review.html
// (shipped images and icon embedded as data URLs; Manrope is linked from the same Google Fonts stylesheet the app uses).
// Starts its own Vite dev server on port 5191 and stops only that process.
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const port = 5191
const base = `http://127.0.0.1:${port}`
const out = new URL('../artifacts/headliner-artwork/', import.meta.url)
await mkdir(out, { recursive: true })
const appHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8')
const fontStylesheet = appHtml.match(/<link href="(https:\/\/fonts\.googleapis\.com[^"]+)" rel="stylesheet"/)?.[1]
const server = spawn('npx', ['vite', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', cwd: new URL('..', import.meta.url) })
const browser = await chromium.launch({ headless: true })
try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(base)).ok) break } catch { /* not up yet */ }
    if (i > 120) throw new Error('Vite did not start')
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  const page = await browser.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 2 })
  await page.route('**/headliner-thumbnail-review', route => route.fulfill({ contentType: 'text/html', body: `<html><head>${fontStylesheet ? `<link rel="stylesheet" href="${fontStylesheet}">` : ''}</head><body><div id="root"></div></body></html>` }))
  await page.goto(`${base}/headliner-thumbnail-review`)
  const count = await page.evaluate(async () => {
    const { default: refresh } = await import('/@react-refresh')
    refresh.injectIntoGlobalHook(globalThis)
    globalThis.$RefreshReg$ = () => {}
    globalThis.$RefreshSig$ = () => type => type
    globalThis.__vite_plugin_react_preamble_installed__ = true
    await import('/src/styles.css'); await import('/src/styles/appearance.css'); await import('/src/styles/reactView.css'); await import('/src/styles/typography.css')
    document.getElementById('root').style.cssText = 'height:auto;overflow:visible'
    document.body.style.cssText = 'height:auto;overflow:auto;margin:0;background:#101315'
    document.documentElement.style.cssText = 'height:auto;overflow:auto'
    const { default: React } = await import('/node_modules/.vite/deps/react.js')
    const { default: { createRoot } } = await import('/node_modules/.vite/deps/react-dom_client.js')
    const { ReactPresetCard } = await import('/src/components/vyzualz/react/ReactPresetCard.tsx')
    const { HEADLINER_PRESETS } = await import('/src/components/vyzualz/react/headliner/HeadlinerEffectCatalog.ts')
    const cards = [...HEADLINER_PRESETS].sort((a, b) => a.name.localeCompare(b.name)).map(preset => React.createElement(ReactPresetCard, {
      key: preset.id, id: preset.id, engineId: 'headliner', title: preset.name, description: preset.description, palette: [{ color: preset.tone }],
      isActive: false, activateLabel: `Load ${preset.name}`, onActivate: () => {}, dataAttributes: { 'data-headliner-preset-id': preset.id },
    }))
    createRoot(document.getElementById('root')).render(React.createElement('section', { className: 'rv-engine-panel-list', 'aria-label': 'Headliner scenes', style: { width: 720, height: 'auto', padding: 12 } },
      React.createElement('div', { className: 'rv-preset-group-cards rv-preset-group-cards--poster', 'data-preset-grid': true, 'data-preset-columns': '2', 'data-headliner-preset-grid': 'true' }, ...cards)))
    return HEADLINER_PRESETS.length
  })
  await page.locator('[data-preset-card]').first().waitFor()
  await page.evaluate(async () => {
    await document.fonts.load('400 12px Manrope')
    for (const image of document.querySelectorAll('.rv-preset-blueprint-image')) { image.loading = 'eager'; await image.decode() }
  })
  const cards = await page.locator('[data-preset-card]').count()
  if (cards !== count) throw new Error(`Expected ${count} Headliner cards, rendered ${cards}`)
  const missing = await page.evaluate(() => [...document.querySelectorAll('.rv-preset-blueprint-image')].filter(img => img.hidden || !img.naturalWidth).map(img => img.src))
  if (missing.length) throw new Error(`Artwork failed to load: ${missing.join(', ')}`)
  const grid = page.locator('section.rv-engine-panel-list')
  await grid.screenshot({ path: fileURLToPath(new URL('review.png', out)) })
  // Standalone HTML: production DOM + the CSS the page actually applied, images embedded.
  const html = await page.evaluate(async () => {
    const toData = async url => { const blob = await (await fetch(url)).blob(); return await new Promise(resolve => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob) }) }
    let css = ''
    for (const sheet of document.styleSheets) { try { for (const rule of sheet.cssRules) css += `${rule.cssText}\n` } catch { /* cross-origin font sheet is linked instead */ } }
    for (const match of new Set(css.match(/url\((?!["']?data:)[^)]+\)/g) ?? [])) {
      const raw = match.slice(4, -1).replace(/^["']|["']$/g, '')
      try { css = css.split(match).join(`url("${await toData(new URL(raw, document.baseURI).href)}")`) } catch { /* leave unresolved url as is */ }
    }
    const root = document.querySelector('section.rv-engine-panel-list').cloneNode(true)
    for (const image of root.querySelectorAll('img')) image.src = await toData(image.src)
    return { css, markup: root.outerHTML, fonts: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href) }
  })
  const document2 = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Headliner scene thumbnails</title>${html.fonts.map(href => `<link rel="stylesheet" href="${href}">`).join('')}<style>${html.css}\nbody{margin:0;background:#101315;overflow:auto;height:auto}</style></head><body>${html.markup}</body></html>`
  await writeFile(new URL('review.html', out), document2)
  console.log(`Rendered ${cards} production Headliner cards. review.png + review.html written to artifacts/headliner-artwork/`)
} finally { await browser.close(); server.kill() }
