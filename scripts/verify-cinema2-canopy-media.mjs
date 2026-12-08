#!/usr/bin/env node
/* global window */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'
import sharp from 'sharp'

const output = resolve('artifacts/cinema2-canopy-media')
await mkdir(output, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(15_000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|CONTEXT_LOST_WEBGL/.test(message.text())) errors.push(message.text()) })
  const api = async (method, ...args) => {
    const status = await page.evaluate(([name, values]) => window.__canopy[name](...values), [method, args])
    assert.equal(status.snapshot.phase, 'running')
    assert.equal(status.modules.failedModuleCount, 0, JSON.stringify(status.modules))
    assert.equal(status.effects.failedEffectCount, 0)
    return status
  }
  const inspection = status => status.modules.modules[0].inspection
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/test/browser/cinema2-submerge-production.html?preset=canopy&source&inspector&auto=off`)
  await page.waitForFunction(() => window.__canopy)
  await api('prepare')
  const library = page.locator('#canopy-source')
  await expect(library.getByText('Active Source', { exact: true })).toBeVisible()
  await expect(library.getByText('Media Library', { exact: true })).toBeVisible()
  for (const name of ['All', 'Collections', 'Pools', 'Favorites']) await expect(library.getByRole('tab', { name, exact: true })).toBeVisible()
  const capture = async name => {
    await library.evaluate(element => { element.style.visibility = 'hidden' })
    await page.locator('#canopy-inspector').evaluate(element => { element.style.visibility = 'hidden' })
    const pixels = await page.screenshot({ path: join(output, `${name}.png`) })
    await library.evaluate(element => { element.style.visibility = '' })
    return sharp(pixels).removeAlpha().raw().toBuffer()
  }
  const native = await capture('native-wall')
  await library.getByRole('img', { name: 'CRT test image', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Make Active' }).click()
  await expect.poll(async () => (await api('status')).media.slots[0].status).toBe('ready')
  await api('setParameters', { 'media-fit': 'fill' })
  await library.screenshot({ path: join(output, 'source-media-library.png') })
  const image = await capture('selected-image-wall')
  let difference = 0
  for (let i = 0; i < native.length; i++) difference += Math.abs(native[i] - image[i])
  assert(difference / native.length > 1, 'Selected media must visibly replace the native wall')
  console.log('Source grouping and image rendering passed')

  await library.getByRole('tab', { name: 'Pools', exact: true }).click()
  await library.getByRole('textbox', { name: 'New pool name' }).fill('Canopy Review Pool')
  await library.getByRole('button', { name: 'Create pool', exact: true }).click()
  await library.getByRole('tab', { name: 'All', exact: true }).click()
  for (const name of ['CRT test image', 'CRT pool image']) {
    await library.locator('.rv-canvas-library-shell').getByRole('img', { name, exact: true }).click()
    await page.getByRole('menuitem', { name: 'Add to Pool' }).click()
    await page.locator('.vz-add-to-picker__option').filter({ hasText: 'Canopy Review Pool' }).click()
  }
  await library.getByRole('tab', { name: 'Pools', exact: true }).click()
  await library.getByRole('button', { name: 'Activate pool Canopy Review Pool', exact: true }).click()
  await expect.poll(async () => inspection(await api('advanceBy', .05)).poolReadyChannels).toBe(2)
  assert.equal((await api('status')).media.slots[0].source, null)
  await api('setParameters', { 'pool-trigger': 'beat' })
  await api('setMusic', { active: true, bpm: 120, event: null })
  await expect.poll(async () => inspection(await api('advanceBy', .05)).poolReadyChannels).toBe(2)
  const step = inspection(await api('status')).poolStep
  await api('setMusic', { event: 'beat', eventId: 91, frameId: 91001 })
  await expect.poll(async () => inspection(await api('advanceBy', .1)).poolStep).not.toBe(step)
  await capture('selected-pool-wall')
  await api('setMusic', { paused: true })
  const pausedStep = inspection(await api('status')).poolStep
  await api('advanceBy', 1)
  assert.equal(inspection(await api('status')).poolStep, pausedStep)
  await api('restoreContext')
  await expect.poll(async () => inspection(await api('advanceBy', .05)).poolReadyChannels).toBe(2)
  await library.getByRole('button', { name: 'Source actions' }).click()
  await page.getByRole('menuitem', { name: 'Remove source / Restore built-in' }).click()
  await expect(library.locator('[data-cinema2-active-source]').getByText('Native scene content', { exact: true })).toBeVisible()
  assert.equal(inspection(await api('advanceBy', .05)).poolReadyChannels, 0)
  assert.deepEqual(errors, [])
  console.log(`CANOPY wall media, Source groups, shared pool selection, cadence, pause, reset and context recovery passed. Captures: ${output}`)
} finally {
  await browser?.close()
  await server.close()
}
