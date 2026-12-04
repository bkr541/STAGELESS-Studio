/* global headcaseReview */
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
const output = 'artifacts/headcase/rendered';
await mkdir(output, { recursive: true });
const report = { passed: [], errors: [], measurements: [] }, browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('pageerror', e => { report.errors.push(e.message); console.error(e.message); });
    page.on('console', m => { if (m.type() === 'error') {
        report.errors.push(m.text());
        console.error(m.text().slice(0, 500));
    } });
    await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5175'}/src/test/browser/cinema2-headcase.html`);
    await page.waitForFunction(() => globalThis.headcaseReview?.snapshot().modules.modules[0]?.inspection?.state === 'ready', {}, { timeout: 180000 });
    const snap = () => page.evaluate(() => headcaseReview.snapshot()), inspect = async () => (await snap()).modules.modules[0].inspection;
    await page.screenshot({ path: `${output}/default.png` });
    const initial = await inspect();
    assert.equal(initial.fragments, 50);
    assert.equal((await snap()).render.failedPassCount, 0);
    const stats = await sharp(await page.screenshot()).stats();
    assert(stats.channels.some(c => c.stdev > 15), 'detailed skull is visible');
    await page.evaluate(() => headcaseReview.seek(4));
    const animated = await inspect();
    await page.screenshot({ path: `${output}/animated.png` });
    assert.notDeepEqual(initial.skullRotation, animated.skullRotation);
    assert.notDeepEqual(initial.fragmentPositions, animated.fragmentPositions);
    await page.evaluate(() => headcaseReview.pause(true));
    const paused = await inspect();
    await page.waitForTimeout(200);
    assert.equal((await inspect()).time, paused.time);
    await page.evaluate(() => headcaseReview.set('spread', 1.8));
    await page.screenshot({ path: `${output}/spread.png` });
    assert.notDeepEqual((await inspect()).fragmentPositions, paused.fragmentPositions);
    assert(animated.materials.every(m => m.metalness >= .88));
    assert(new Set(animated.materials.map(m => m.roughness)).size > 1);
    report.passed.push('50 source fragment groups render', 'whole-skull and independent fragment animation', 'pause freezes motion', 'fragment spread control', 'three distinct robotic PBR surface roles');
    report.measurements.push({ initial, animated, snapshot: await snap() });
    const resources = await page.evaluate(() => headcaseReview.dispose());
    assert.equal(resources.activeLeaseCount, 0);
    report.passed.push('runtime resource disposal');
    report.measurements.push({ disposed: resources });
    assert.deepEqual(report.errors, []);
    console.log(JSON.stringify({ passed: report.passed, errors: report.errors }));
}
catch (e) {
    report.errors.push(String(e));
    console.error(e);
    process.exitCode = 1;
}
finally {
    await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
    await browser.close();
}
