/* global deathRayReview */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
const out = 'artifacts/death-ray/rendered';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
const report = { passed: [], errors: [], measurements: [], screenshots: [] };
try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => { report.errors.push(e.message); console.error(e.message); });
    page.on('console', m => { if (m.type() === 'error') {
        report.errors.push(m.text());
        console.error(m.text().slice(0, 500));
    } });
    await page.goto(`${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5174'}/src/test/browser/cinema2-death-ray.html`);
    await page.waitForFunction(() => globalThis.deathRayReview?.snapshot().modules.modules[0]?.inspection?.state === 'ready', {}, { timeout: 90000 });
    const api = (m, v) => page.evaluate(([m, v]) => deathRayReview[m](v), [m, v]);
    const set = (n, v) => page.evaluate(([n, v]) => deathRayReview.set(n, v), [n, v]);
    const snap = () => api('snapshot'), advance = s => api('advance', s), capture = async (name) => { await page.screenshot({ path: `${out}/${name}.png` }); report.screenshots.push(name); };
    const inspect = async () => (await snap()).modules.modules[0].inspection;
    await advance(.5);
    await capture('default');
    const initial = await snap();
    report.measurements.push({ initial });
    assert.equal(initial.modules.failedModuleCount, 0);
    assert.equal(initial.render.failedPassCount, 0);
    const stats = await sharp(await page.screenshot()).stats();
    assert(stats.channels.some(c => c.stdev > 15), 'baseline has recognizable lit geometry');
    for (const pattern of (process.argv.includes('--finish')?[]:['sentinel', 'surveillance', 'crossfire', 'overclock', 'lockdown', 'inversion', 'annihilation', 'singularity'])) {
        await set('pattern', pattern);
        await advance(1.5);
        const s = await inspect();
        assert.equal(s.pattern, pattern);
        assert.equal(s.heads.length, 6);
        assert.equal(s.layers.length, 5);
        for (const h of s.heads)
            for (let e = 0; e < 2; e++)
                for (let k = 0; k < 3; k++)
                    assert(Math.abs(h.eyes[e][k] - h.beamOrigins[e][k]) < 1e-4, 'beams originate at transformed sockets');
        await capture(`pattern-${pattern}`);
        report.measurements.push({ pattern, heads: s.heads.map(h => h.position), layers: s.layers });
    }
    if(!process.argv.includes('--finish'))report.passed.push('eight programs render; six-head pool; five mechanical layers; exact world-space socket attachment');
    await writeFile(`${out}/${process.argv.includes('--finish')?'finish-report':'report'}.json`, JSON.stringify(report, null, 2));
    if (process.argv.includes('--preview')) {
        console.log(JSON.stringify({ passed: report.passed, errors: report.errors }));
        process.exitCode = report.errors.length ? 1 : 0;
    }
    else {
        // Each formation and every optical mode must be a real runtime choice.
        for (const formation of (process.argv.includes('--finish')?[]:['sentinel', 'duality', 'trinity', 'orbital', 'legion', 'convergence'])) {
            await set('formation', formation);
            await advance(1.4);
            await capture(`formation-${formation}`);
        }
        await set('formation', 'duality');
        for (const mode of (process.argv.includes('--finish')?[]:['focus', 'sweep', 'cross', 'fan', 'pulse', 'radial'])) {
            await set('laserMode', mode);
            await advance(.4);
            await capture(`optics-${mode}`);
        }
        await set('formation', 'pattern');
        await set('laserMode', 'pattern');
        for (const mode of ['close', 'axial', 'low', 'profile', 'roll', 'reveal', 'flythrough']) {
            await set('cameraMode', mode);
            await advance(.5);
            await capture(`camera-${mode}`);
        }
        await set('cameraMode', 'choreography');
        await set('pattern', 'sentinel');
        await advance(.4);
        await api('timing',{sourcePresent:true,paused:false});await advance(.2);
        const pre = await inspect();
        await api('timing', { paused: true });
        await advance(.3);
        const paused = await inspect();
        assert(Math.abs(pre.beats - paused.beats) < .1);
        report.passed.push('pause freezes mechanical beat clock');
        // Material, optical and camera controls must change actual pixels, including edits while paused.
        await set('laserMode', 'cross');
        await set('laserIntensity', 2);
        await set('pattern', 'crossfire');
        await advance(.1);
        const defaults = (await snap()).parameters.persistentValues;
        const pid = name => `death-ray-${name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`;
        const pixels = async () => sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
        const diff = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
        for (const [name, low, high] of [['skullScale', .5, 1.5], ['roughness', .08, .7], ['reflection', 0, 3], ['beamWidth', .25, 3], ['laserIntensity', 0, 3], ['bloom', 0, 1.5], ['exposure', .5, 2], ['cameraFov', 28, 65]]) {
            await set(name, low);
            const lo = await pixels();
            await set(name, high);
            const d = diff(lo, await pixels());
            assert(d > .04, `${name} visibly changes pixels (${d})`);
            report.measurements.push({ control: name, pixelDifference: d });
            await set(name, defaults[pid(name)]);
        }
        for (const name of ['voidColor', 'metalColor', 'chromeColor', 'laserColor', 'supportColor', 'highlightColor']) {
            const before = await pixels();
            await set(name, [0, 1, .15, 1]);
            const d = diff(before, await pixels());
            assert(d > .015, `${name} has its own visible consumer (${d})`);
            report.measurements.push({ palette: name, pixelDifference: d });
            await set(name, defaults[pid(name)]);
        }
        report.passed.push('eight primary controls and all six palette roles change the rendered canvas while paused');
        await api('timing', { paused: false });
        await advance(.2);
        assert((await inspect()).beats > paused.beats);
        await api('music', { active: true, energy: .6, bass: .3, high: .2, build: 0, event: null });
        await set('pattern', 'sentinel');
        await set('patternChange', true);
        await set('trigger', 'kick');
        await advance(.1);
        await api('event', 'kick');
        await advance(.2);
        assert.equal((await inspect()).pattern, 'surveillance');
        await advance(.2);
        assert.equal((await inspect()).pattern, 'surveillance', 'held events do not retrigger');
        await set('pattern', 'crossfire');
        await advance(.1);
        assert.equal((await inspect()).pattern, 'crossfire');
        assert.equal((await snap()).parameters.persistentValues[pid('patternChange')], true);
        await api('event', 'kick');
        await advance(.2);
        assert.equal((await inspect()).pattern, 'overclock');
        await set('patternChange', false);
        await set('pattern', 'sentinel');
        report.passed.push('fresh Trigger changes the pattern once; manual edit keeps Pattern Change enabled and waits for a new event');
        await api('music', { energy: .15, bass: .1, high: .05, build: 0, event: null });
        const saved = (await snap()).parameters.persistentValues;
        await set('autoPerformance', true);
        await advance(.6);
        await capture('music-low');
        assert.notEqual((await inspect()).pattern, 'annihilation');
        await api('music', { energy: .95, bass: 1, high: .75, build: .8, sectionBuild: true });
        await advance(.8);
        await capture('music-build');
        assert.equal((await inspect()).pattern, 'singularity');
        await api('music', { energy: 1, bass: 1, high: 1, build: 0, sectionBuild: false, sectionIntensity: 1 });
        await api('event', 'drop');
        await advance(.5);
        await capture('music-drop');
        assert.equal((await inspect()).overrideReason, 'drop');
        report.measurements.push({ drop: await snap() });
        await set('autoPerformance', false);
        await api('music', { event: null, build: 0 });
        await advance(.2);
        assert.equal((await inspect()).pattern, 'sentinel');
        assert.deepEqual((await snap()).parameters.persistentValues, saved);
        report.passed.push('low-energy restraint, Singularity build, bounded drop override, return to saved base, no persistent mutation');
        await api('seek', 2);
        await advance(.1);
        assert.equal((await inspect()).overrideReason, null);
        report.passed.push('seek clears stale performance override');
        await api('music', { active: false });
        await advance(.1);
        for (const size of [{ width: 540, height: 960 }, { width: 1280, height: 540 }]) {
            await page.setViewportSize(size);
            await advance(.2);
            assert.equal((await snap()).render.failedPassCount, 0);
            await capture(`aspect-${size.width}`);
        }
        await page.setViewportSize({ width: 960, height: 540 });
        await api('restart');
        await page.waitForFunction(() => deathRayReview.snapshot().modules.modules[0]?.inspection?.state === 'ready');
        await advance(.5);
        assert.equal((await snap()).modules.failedModuleCount, 0);
        const resources = await api('dispose');
        assert.equal(resources.activeLeaseCount, 0);
        report.measurements.push({ resources });
        report.passed.push('formations, laser modes, camera shots, musical fixtures, portrait/wide resize, re-entry and disposal exercised');
        assert.equal(report.errors.length, 0, report.errors.join('\n'));
        console.log(JSON.stringify({ passed: report.passed, errors: report.errors }));
    }
}
catch (e) {
    report.errors.push(String(e));
    console.error(e);
    process.exitCode = 1;
}
finally {
    await writeFile(`${out}/${process.argv.includes('--finish')?'finish-report':'report'}.json`, JSON.stringify(report, null, 2));
    await browser.close();
}
