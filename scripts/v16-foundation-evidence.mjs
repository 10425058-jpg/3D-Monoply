import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const origins = {
  before: process.env.V16_FOUNDATION_BEFORE ?? 'http://127.0.0.1:4330',
  after: process.env.V16_FOUNDATION_AFTER ?? 'http://127.0.0.1:4331',
};
const terraces = process.argv.includes('--terraces');
const royalBasin = process.argv.includes('--royal-basin');
const output = process.env.V16_FOUNDATION_OUT ??
  (royalBasin ? 'docs/v17-2-board-foundation/evidence' : terraces ? 'docs/v17-board-foundation/evidence' : 'docs/v16-board-foundation/evidence');
const rounds = Number(process.env.V16_FOUNDATION_ROUNDS ?? 3);
const sampleMs = Number(process.env.V16_FOUNDATION_FRAME_MS ?? 4500);
const capturesOnly = process.argv.includes('--captures-only');
const framesOnly = process.argv.includes('--frames-only');
const candidateOnly = process.argv.includes('--candidate-only');
const software = process.env.V16_FOUNDATION_SOFTWARE === '1';
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const report = { viewport, rounds, sampleMs, frames: [], poses: {}, picking: {}, legacyAssets: {}, errors: [] };
assert(Object.values(origins).every(url => ['127.0.0.1', 'localhost'].includes(new URL(url).hostname)));
assert(Number.isInteger(rounds) && rounds >= 1 && sampleMs >= 1000);
assert(!(framesOnly && capturesOnly));

function rotate([x, y, z], quarterTurn) {
  const yaw = quarterTurn * Math.PI / 2;
  return [x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)];
}

const poses = royalBasin ? [
  ['left-front', [-23.2, 15.3, 32.3], [0, -.77, .10]],
  ['right-front', [23, 14.2, 31.8], [0, -.83, .40]],
  ['front', [2.5, 10.4, 36.3], [0, -1.16, 2.45]],
  ['lower', [-18, -2.90, 28.5], [0, -4.49, 3]],
  ['basin', [-6.88, 2.65, 23.1], [-4.44, -3.23, 12.91]],
] : terraces ? [
  ['front', [3.1, 10.6, 35.8], [.4, -.50, 2.5]],
  ['left-front', [-24, 15.1, 32], [0, -.41, 0]],
  ['right-front', [23, 14.5, 31.5], [0, -.59, .5]],
  ['lower', [-19.2, -3.3, 27.5], [0, -4.32, 3.4]],
  ['keel', [-15, -10.4, 25], [0, -11, 2]],
  ['cascade', [8.6, 1.0, 20.6], [5.9, -2.89, 12.9]],
] : [
  ['corner', [-22, 15, 30.5], [0, .5, 0]],
  ...['front', 'right', 'back', 'left'].map((name, direction) =>
    [name, rotate([7.6, 8.7, 28.3], direction), rotate([.9, -.35, 4], direction)]),
  ['under-apron', [-18, -2.65, 23.5], [0, -3.32, 4]],
  ['spillway', [8.2, 1.38, 19.2], [6.0, -1.77, 11.85]],
];

async function visit(page, side) {
  page.on('pageerror', error => report.errors.push(side + ': ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error') report.errors.push(side + ': ' + message.text());
  });
  await page.setViewport(viewport);
  await page.bringToFront();
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('monopoly-graphics-quality', 'balanced');
    localStorage.setItem('monopoly-audio-muted', 'true');
  });
  if (process.env.V16_FOUNDATION_OFFLINE_FONTS === '1') {
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().startsWith('https://fonts.googleapis.com/')) void request.respond({ contentType: 'text/css', body: '' });
      else void request.continue();
    });
  }
  await page.goto(origins[side] + '/?graphicsAudit&soloTest#solo', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__graphicsAudit && window.__centralCityAudit?.ready &&
    window.__phase2Environment?.ready && document.querySelector('.monopoly-app:not([inert])'), { timeout: 90000 });
  const legacyRequests = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.includes('/crown-foundation-')).map(entry => new URL(entry.name).pathname));
  report.legacyAssets[side] = [...new Set(legacyRequests)];
  if (side === 'after') assert.deepEqual(legacyRequests, [], 'The original crown foundation must not be loaded behind the new board');
}

async function frame(page) {
  await page.evaluate(() => new Promise(resolve => {
    const off = window.__graphicsAudit.observeRender(() => { off(); resolve(); });
  }));
}

async function checkPicking(page) {
  const hit = await page.evaluate(() =>
    window.__graphicsAudit.tiles().map(({ id, x, y, pickableTileId }) => ({ id, x, y, pickableTileId })));
  const interactive = hit.find(space => space.id === 3);
  assert.equal(interactive.pickableTileId, 3);
  await page.mouse.click(interactive.x, interactive.y);
  await page.waitForFunction(() => document.querySelector('.fantasy-deed h2')?.textContent === 'Oakwood Village');
  await page.click('button[aria-label="Close property card"]');
  await page.mouse.move(2, 2);
  await page.waitForFunction(() => !document.querySelector('.fantasy-deed'));
  return hit.map(({ id, pickableTileId }) => [id, pickableTileId]);
}

async function setPose(page, position, target) {
  await page.evaluate(([eye, aim]) => window.__graphicsAudit.camera(eye, aim, true), [position, target]);
  await frame(page);
  await frame(page);
}

async function capture(page, side) {
  const shot = name => page.screenshot({ path: join(output, side + '-' + name + '.jpg'), quality: 86 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await frame(page);
  await shot('gameplay');
  await page.addStyleTag({ content:
    '.monopoly-app > :not(.world-layer):not(.world-vignette) { visibility: hidden !important }' });
  report.poses[side] = {};
  for (const [name, position, target] of poses) {
    await setPose(page, position, target);
    report.poses[side][name] = await page.evaluate(() => window.__graphicsAudit.metadata().camera);
    await shot(name);
  }
}

const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * p)];

async function measure(page, side, round, shot) {
  await pause(1300);
  await page.evaluate(() => window.__graphicsAudit.start());
  if (shot === 'orbit') {
    await page.evaluate(async duration => {
      const origin = performance.now(), distance = 32, pi = Math.PI;
      await new Promise(resolve => {
        const step = now => {
          const progress = Math.min(1, (now - origin) / duration);
          const angle = -pi * .25 + progress * pi * .5;
          window.__graphicsAudit.camera([Math.sin(angle) * distance, 15, Math.cos(angle) * distance], [0, 0, 0], true);
          if (progress < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
    }, sampleMs);
  } else await pause(sampleMs);
  const { samples, metadata } = await page.evaluate(() => window.__graphicsAudit.stop());
  const usable = samples.slice(1);
  assert(usable.length > 10, 'Need a representative run of completed frames');
  const elapsed = usable.reduce((sum, frame) => sum + frame.frameMs, 0);
  const { quality, renderer, dpr, userAgent, gpuTimerAvailable } = metadata;
  const gpu = usable.map(frame => frame.gpuMs).filter(Number.isFinite);
  const record = { side, round, shot, frames: usable.length, elapsed, fps: 1000 * usable.length / elapsed,
    p50FrameMs: percentile(usable.map(frame => frame.frameMs), .50), p95FrameMs: percentile(usable.map(frame => frame.frameMs), .95),
    p50RenderCpuMs: percentile(usable.map(frame => frame.renderCpuMs), .50),
    p50GpuMs: gpu.length ? percentile(gpu, .50) : null, gpuTimerAvailable,
    calls: percentile(usable.map(frame => frame.calls), .50), triangles: percentile(usable.map(frame => frame.triangles), .50),
    quality, renderer, dpr, userAgent };
  report.frames.push(record);
  console.log(side + ' ' + shot + ' ' + round + ' · ' + record.fps.toFixed(1) + ' FPS · ' + record.calls + ' calls');
}

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  userDataDir: process.env.V16_FOUNDATION_PROFILE,
  headless: true, pipe: true, protocolTimeout: 120000,
  args: software ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
});
try {
  for (let round = 0; round < (capturesOnly ? 1 : rounds); round++) {
    const sides = candidateOnly ? ['after'] : round % 2 ? ['after', 'before'] : ['before', 'after'];
    for (const side of sides) {
      const context = await browser.createBrowserContext();
      try {
        const page = await context.newPage();
        await visit(page, side);
        if (round === 0 && !framesOnly) report.picking[side] = await checkPicking(page);
        if (!capturesOnly) {
          await measure(page, side, round + 1, 'idle');
          await setPose(page, [-22.627, 15, 22.627], [0, 0, 0]);
          await measure(page, side, round + 1, 'orbit');
        }
        if (round === 0 && !framesOnly) {
          if (!capturesOnly) {
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.waitForSelector('.monopoly-app:not([inert])', { timeout: 90000 });
            await frame(page);
          }
          await capture(page, side);
        }
      } finally {
        await context.close();
      }
    }
  }
  if (!candidateOnly && !framesOnly) assert.deepEqual(report.picking.after, report.picking.before);
  assert.deepEqual(report.errors, []);
} finally {
  await browser.close();
  await writeFile(join(output, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
}
