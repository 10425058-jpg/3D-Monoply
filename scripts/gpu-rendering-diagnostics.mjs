import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import { installGpuProbe } from './gpu-rendering-probe.mjs';

const output = process.env.GPU_OUTPUT ?? 'docs/advanced-gpu-rendering/evidence';
const url = process.env.GPU_URL ?? 'http://127.0.0.1:4370';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(url).hostname));
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const quality = process.env.GPU_QUALITY ?? 'balanced';
const layerMode = process.argv.includes('--layers');
const build = process.env.GPU_BUILD ?? 'before';
const adapter = process.env.GPU_ADAPTER_LUID;
const seconds = Number(process.env.GPU_SECONDS ?? (layerMode ? 5 : 7));
const variants = (process.env.GPU_VARIANTS ?? (layerMode ? 'd3d11-headed' : 'd3d11-headed,d3d11-headless,gl-headless,d3d11-legacy')).split(',');
const pose = { position: [0, 26, 36], target: [0, .7, 0] };
const close = { position: [-40, -7, 9], target: [-31, -28, -17] };
const layerViews = {
  sun: { position: [44, -12, 43], target: [45.5, -29.5, -7] },
  cloudDeck: { position: [14, -31, 28], target: [0, -77, -7] },
  waterfallSheets: close,
  waterfallSpray: close,
};

const median = values => values.length ? values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] : null;
await mkdir(output, { recursive: true });
const report = { startedAt: new Date().toISOString(), viewport, quality, url, seconds, build, adapter, variants: [] };

for (const variant of variants) {
  const [angle, mode] = variant.split('-');
  const legacyTimer = mode === 'legacy';
  const headless = mode !== 'headed';
  const result = { variant, headless, legacyTimer, windows: [] };
  report.variants.push(result);
  let browser;
  try {
    const args = ['--enable-gpu', '--use-gl=angle', `--use-angle=${angle}`, '--window-size=1500,1020'];
    if (adapter) args.push(`--use-adapter-luid=${adapter}`);
    browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      headless, protocolTimeout: 45000, args });
    const cdp = await browser.target().createCDPSession();
    const { gpu } = await cdp.send('SystemInfo.getInfo');
    result.gpu = { devices: gpu.devices, featureStatus: gpu.featureStatus, glRenderer: gpu.auxAttributes?.glRenderer };
    result.browser = await browser.version();
    await cdp.detach();
    const [page] = await browser.pages();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport(viewport);
    await page.bringToFront();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await page.evaluateOnNewDocument(installGpuProbe, quality, legacyTimer, layerMode);
    await page.goto(`${url}/?soloTest&graphicsAudit#solo`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__phase2Environment?.ready && window.__centralCityAudit?.ready && window.__soloTest &&
      window.__graphicsAudit?.royalTokens().filter(token => token.asset).length === 4, { polling: 120, timeout: 90000 });
    await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
    const setPose = (view, near = false) => page.evaluate(({ position, target }, near) => window.__graphicsAudit.camera(position, target, near), view, near);
    await setPose(pose);
    await wait(2400);
    result.display = await page.evaluate(() => ({ visibility: document.visibilityState, focused: document.hasFocus(),
      screen: [screen.width, screen.height], dpr: devicePixelRatio }));
    console.log(JSON.stringify({ variant, renderer: result.gpu.glRenderer, ...result.display }));

    const scenarios = layerMode ? ['frame', 'sky', 'sun', 'cloudDeck', 'cloudBanks', 'mountains', 'islets',
      'waterfallSheets', 'waterfallSpray', 'sakuraLeaves', 'sparkles'] : ['idle', 'orbit', 'zoom'];
    for (const scenario of scenarios) {
      await setPose(layerViews[scenario] ?? pose, !!layerViews[scenario]);
      await page.mouse.move(1010, 540);
      if (scenario === 'orbit') await page.mouse.down();
      await wait(550);
      const sampled = await page.evaluate(async (scenario, layerMode, duration) => {
        const audit = window.__graphicsAudit, canvas = document.querySelector('canvas[data-engine]');
        if (layerMode) window.gpuProbe.start(scenario);
        const syncBefore = { ...window.gpuProbe.sync };
        audit.start();
        const renderStart = performance.now();
        let index = 0;
        const interval = scenario === 'orbit' ? 16 : 105;
        const input = ['orbit', 'zoom'].includes(scenario) ? setInterval(() => {
          ++index;
          const event = scenario === 'orbit' ? new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse',
            pointerId: 1, buttons: 1, clientX: 1010 + Math.round(100 * Math.sin(index * .031)), clientY: 540 })
            : new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: index % 8 < 4 ? -120 : 120, clientX: 1010, clientY: 540 });
          canvas.dispatchEvent(event);
        }, interval) : null;
        await new Promise(resolve => setTimeout(resolve, duration));
        clearInterval(input);
        const wallMs = performance.now() - renderStart;
        const { samples, metadata } = audit.stop();
        const sync = Object.fromEntries(Object.keys(syncBefore).map(key => [key, window.gpuProbe.sync[key] - syncBefore[key]]));
        return { wallMs, samples, renderer: metadata.renderer, camera: metadata.camera, sync,
          gpu: layerMode ? await window.gpuProbe.stop() : null };
      }, scenario, layerMode, seconds * 1000);
      if (scenario === 'orbit') await page.mouse.up();
      const frames = sampled.samples;
      const summary = { frames: frames.length, fps: frames.length ? 1000 * frames.length / frames.reduce((sum, frame) => sum + frame.frameMs, 0) : null,
        cpuP50: median(frames.map(frame => frame.renderCpuMs)),
        gpuP50: median(sampled.gpu?.samples ?? frames.map(frame => frame.gpuMs).filter(Number.isFinite)),
        draws: sampled.gpu?.draws, shadowPasses: sampled.gpu?.shadowPasses, sync: sampled.sync };
      result.windows.push({ scenario, summary, ...sampled });
      console.log(JSON.stringify({ variant, scenario, ...summary }));
    }
    assert.deepEqual(errors, []);
  } catch (error) {
    result.error = error.message;
    console.error(`${variant}: ${error.message}`);
  } finally {
    await browser?.close();
    await writeFile(join(output, `${layerMode ? 'layer-profile' : 'backend-validation'}-${build}-${quality}.json`), JSON.stringify(report, null, 2) + '\n');
  }
}
if (report.variants.every(variant => variant.error)) process.exitCode = 1;
