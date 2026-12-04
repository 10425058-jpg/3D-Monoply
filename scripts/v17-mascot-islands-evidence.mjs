import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const origins = {
  before: process.env.V17_ISLANDS_BEFORE ?? 'http://127.0.0.1:4330',
  after: process.env.V17_ISLANDS_AFTER ?? 'http://127.0.0.1:4331',
};
const gardens = process.argv.includes('--royal-gardens');
const architecture = gardens || process.argv.includes('--architecture');
const evidence = gardens ? 'v17-mascot-island-royal-gardens' : architecture ? 'v17-mascot-island-architecture' : 'v17-mascot-islands';
const output = process.env.V17_ISLANDS_OUT ?? 'docs/' + evidence + '/evidence';
const rounds = Number(process.env.V17_ISLANDS_ROUNDS ?? 3);
const sampleMs = Number(process.env.V17_ISLANDS_FRAME_MS ?? 5200);
const framesOnly = process.argv.includes('--frames-only');
const capturesOnly = process.argv.includes('--captures-only');
const candidateOnly = process.argv.includes('--candidate-only');
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const portraits = gardens ? [
  ['griffin', 0, [6.81, 4.4, 11.6]],
  ['qilin', 1, [10.2, 5.3, 8.4]],
  ['carriage', 2, [-7.9, 4.82, 11.45]],
  ['pegasus', 3, [6.2, 4.75, 11.4]],
] : architecture ? [
  ['griffin', 0, [6.42, 4.7, 11.2]],
  ['qilin', 1, [9.13, 5.9, 8.8]],
  ['carriage', 2, [-6.6, 4.6, 11.5]],
  ['pegasus', 3, [-5.6, 4.9, 11.8]],
] : [
  ['griffin', 0, [5.8, 4.2, 10.4]],
  ['qilin', 1, [-9.85, 5.45, 7.9]],
  ['carriage', 2, [-4.75, 4.2, 10.9]],
  ['pegasus', 3, [4.95, 4.35, 10.6]],
];
const report = { viewport, sampleMs, frames: [], layouts: {}, errors: [] };
assert(Object.values(origins).every(url => ['127.0.0.1', 'localhost'].includes(new URL(url).hostname)));
assert(Number.isInteger(rounds) && rounds >= 1 && sampleMs >= 1000);
assert(!(framesOnly && capturesOnly));

async function visit(page, side) {
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  await page.setViewport(viewport);
  await page.bringToFront();
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('monopoly-graphics-quality', 'balanced');
    localStorage.setItem('monopoly-audio-muted', 'true');
  });
  if (process.env.V17_ISLANDS_OFFLINE_FONTS === '1') {
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().startsWith('https://fonts.googleapis.com/')) void request.respond({ contentType: 'text/css', body: '' });
      else void request.continue();
    });
  }
  await page.goto(origins[side] + '/?graphicsAudit&soloTest#solo', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const islands = window.__graphicsAudit?.islands().islands;
    return islands?.length === 4 && islands.every(island => island.statueDraws > 0) && window.__centralCityAudit?.ready &&
      window.__phase2Environment?.ready && document.querySelector('.monopoly-app:not([inert])');
  }, { timeout: 90000 });
}

async function nextRender(page) {
  await page.evaluate(() => new Promise(resolve => {
    const off = window.__graphicsAudit.observeRender(() => { off(); resolve(); });
  }));
}

async function capture(page, side) {
  const islands = await page.evaluate(() => window.__graphicsAudit.islands(true).islands);
  const tiles = await page.evaluate(() => window.__graphicsAudit.tiles().map(({ id, x, y, pickableTileId }) => ({ id, x, y, pickableTileId })));
  const oakwood = tiles.find(tile => tile.id === 3);
  assert.equal(oakwood.pickableTileId, 3);
  await page.mouse.click(oakwood.x, oakwood.y);
  await page.waitForFunction(() => document.querySelector('.fantasy-deed h2')?.textContent === 'Oakwood Village');
  await page.click('button[aria-label="Close property card"]');
  await page.mouse.move(2, 2);
  await page.waitForFunction(() => !document.querySelector('.fantasy-deed'));

  report.layouts[side] = { islands, tiles, camera: await page.evaluate(() => window.__graphicsAudit.metadata().camera) };
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await nextRender(page);
  const screenshot = name => page.screenshot({ path: join(output, side + '-' + name + '.jpg'), quality: 88 });
  await screenshot('gameplay');

  await page.addStyleTag({ content: '.monopoly-app > :not(.world-layer):not(.world-vignette) { visibility: hidden !important }' });
  for (const [name, seat, [dx, y, dz]] of portraits) {
    const [x, , z] = islands.find(island => island.seat === seat).position;
    await page.evaluate(([eye, aim]) => window.__graphicsAudit.camera(eye, aim, true), [[x + dx, y, z + dz], [x, -1.14, z]]);
    await nextRender(page);
    await nextRender(page);
    await screenshot(name);
  }
  if (architecture) {
    const eye = gardens ? [-23.1, 16.65, 35.5] : [-21.9, 18.5, 32.5];
    await page.evaluate(position => window.__graphicsAudit.camera(position, [0, -.63, .7], true), eye);
    await nextRender(page);
    await nextRender(page);
    await screenshot('board-orbit');
  }
}

const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * fraction)];
async function benchmark(page, side, round, view) {
  await pause(1400);
  await page.evaluate(() => window.__graphicsAudit.start());
  if (view === 'orbit') {
    await page.evaluate(async duration => {
      const start = performance.now();
      await new Promise(resolve => {
        const step = now => {
          const progress = Math.min(1, (now - start) / duration);
          const angle = -Math.PI / 4 + progress * Math.PI / 2;
          window.__graphicsAudit.camera([Math.sin(angle) * 38, 18, Math.cos(angle) * 38], [0, 0, 0], true);
          if (progress < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
    }, sampleMs);
  } else await pause(sampleMs);
  const { samples, metadata } = await page.evaluate(() => window.__graphicsAudit.stop());
  const usable = samples.slice(1), elapsed = usable.reduce((sum, sample) => sum + sample.frameMs, 0);
  assert(usable.length > 10, 'Collect enough frames to compare');
  const { renderer, dpr, quality, gpuTimerAvailable } = metadata;
  const gpu = usable.map(sample => sample.gpuMs).filter(Number.isFinite);
  const sample = { side, round, view, frames: usable.length, fps: 1000 * usable.length / elapsed,
    p50FrameMs: percentile(usable.map(frame => frame.frameMs), .5), p95FrameMs: percentile(usable.map(frame => frame.frameMs), .95),
    p50RenderCpuMs: percentile(usable.map(frame => frame.renderCpuMs), .5),
    p50GpuMs: gpu.length ? percentile(gpu, .5) : null,
    calls: percentile(usable.map(frame => frame.calls), .5), triangles: percentile(usable.map(frame => frame.triangles), .5),
    renderer, dpr, quality, gpuTimerAvailable };
  report.frames.push(sample);
  console.log(side, view, round, sample.fps.toFixed(1), 'FPS', sample.calls, 'draw calls');
}

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  userDataDir: process.env.V17_ISLANDS_PROFILE,
  headless: true, pipe: true, protocolTimeout: 120000,
});
try {
  for (let round = 0; round < (capturesOnly ? 1 : rounds); round++) {
    const sides = candidateOnly ? ['after'] : round % 2 ? ['after', 'before'] : ['before', 'after'];
    for (const side of sides) {
      const context = await browser.createBrowserContext();
      try {
        const page = await context.newPage();
        await visit(page, side);
        if (!capturesOnly) {
          await benchmark(page, side, round + 1, 'overview');
          await benchmark(page, side, round + 1, 'orbit');
        }
        if (round === 0 && !framesOnly) {
          if (!capturesOnly) await visit(page, side);
          await capture(page, side);
        }
      } finally {
        await context.close();
      }
    }
  }
  if (!candidateOnly && !framesOnly) {
    const fixed = ({ islands, tiles }) => ({
      islands: islands.map(({ seat, edge, statue, color, position, plaque, displayedBalance, coins, stacks, links, chainBounds,
        statueTriangles, statueDraws, layout }) => ({ seat, edge, statue, color, position, plaque, displayedBalance, coins, stacks,
        links, chainBounds, statueTriangles, statueDraws, statueHeight: layout.statueHeight, statueScale: layout.statueScale })),
      tiles,
    });
    assert.deepEqual(fixed(report.layouts.after), fixed(report.layouts.before));
    if (architecture) for (const island of report.layouts.after.islands) {
      const baseline = report.layouts.before.islands.find(({ seat }) => seat === island.seat);
      for (const axis of [0, 2]) {
        assert(Math.abs(island.layout.footprint[axis] - baseline.layout.footprint[axis]) <= .18,
          island.edge + ' footprint should remain within 0.18 world units on both axes');
      }
    }
  }
  assert.deepEqual(report.errors, []);
} finally {
  await browser.close();
  const name = framesOnly ? 'frame-pacing.json' : 'verification.json';
  await writeFile(join(output, name), JSON.stringify(report, null, 2) + '\n');
}
