import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const before = process.env.V18_BEFORE ?? 'http://127.0.0.1:4338';
const after = process.env.V18_AFTER ?? 'http://127.0.0.1:4339';
const output = process.env.V18_OUTPUT ?? 'docs/v18-royal-capital/evidence';
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const [mode = 'captures', checkpoint] = process.argv.slice(2);
const sampleMs = 5200;
const poses = {
  'board': [[0, 24.5, 34.4], [0, -2.05, .98]],
  'capital': [[0, 18.2, 21.5], [0, 1.65, -.45]],
  'palace': [[1.8, 8.25, 13.8], [0, 3.95, -2.48]],
  'courtyard': [[2.4, 6.9, 10.7], [0, .95, 2.86]],
  'west-garden': [[-1.55, 5.55, 4.70], [-4.62, .69, .59]],
  'east-garden': [[1.43, 5.6, 4.63], [4.66, .69, .60]],
  'garden-pavilion': [[-8.97, 5.5, 4.65], [-4.81, .72, .17]],
  'merchant-row': [[-1.7, 5.1, 8.9], [-4.83, 1.10, 4.34]],
  'artisan-row': [[1.8, 5.2, 8.9], [4.81, 1.10, 4.32]],
};
const checkpoints = {
  A: ['capital'],
  B: ['capital', 'palace'],
  C: ['capital', 'courtyard', 'west-garden'],
  D: ['capital', 'merchant-row'],
};
assert(['captures', 'benchmark', 'checkpoint'].includes(mode));
if (mode === 'checkpoint') assert(Object.hasOwn(checkpoints, checkpoint));
for (const url of [before, after]) assert(['127.0.0.1', 'localhost'].includes(new URL(url).hostname));

const errors = [];
const nextFrame = page => page.evaluate(() => new Promise(resolve => {
  const off = window.__graphicsAudit.observeRender(() => { off(); resolve(); });
}));

async function visit(page, origin, size = viewport, quality = 'balanced') {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.setViewport(size);
  await page.bringToFront();
  await page.evaluateOnNewDocument(quality => {
    localStorage.setItem('monopoly-graphics-quality', quality);
    localStorage.setItem('monopoly-audio-muted', 'true');
    let seed = 10425058;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }, quality);
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (request.url().startsWith('https://fonts.googleapis.com/')) {
      void request.respond({ contentType: 'text/css', body: '' });
    } else {
      void request.continue();
    }
  });
  await page.goto(origin + '/?graphicsAudit&soloTest#solo', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const islands = window.__graphicsAudit?.islands().islands;
    return islands?.length === 4 && islands.every(island => island.statueDraws > 0) &&
      window.__centralCityAudit?.ready && window.__phase2Environment?.ready &&
      document.querySelector('.monopoly-app:not([inert])');
  }, { timeout: 90000 });
  await nextFrame(page);
}

async function inspect(page) {
  return page.evaluate(() => ({
    city: window.__centralCityAudit.snapshot(),
    camera: window.__graphicsAudit.metadata().camera,
    tiles: window.__graphicsAudit.tiles(),
    spaces: [...document.querySelectorAll('select[aria-label="Inspect a board space"] option')]
      .slice(1).map(option => ({ id: Number(option.value), label: option.textContent })),
    islands: window.__graphicsAudit.islands().islands.map(({ seat, statue, color, position, statueDraws, statueTriangles }) =>
      ({ seat, statue, color, position, statueDraws, statueTriangles })),
  }));
}

function verifyTiles(tiles, { width, height }, view) {
  assert.equal(tiles.length, 40);
  for (const tile of tiles) {
    assert.equal(tile.pickableTileId, tile.id, view + ' raycast for tile ' + tile.id);
    assert(!tile.occludedByCity, view + ' city occlusion at tile ' + tile.id);
    assert(!tile.occludedByEnvironment, view + ' scenery occlusion at tile ' + tile.id);
    assert(!tile.occludedByPlayerIslands, view + ' mascot island occlusion at tile ' + tile.id);
    assert(tile.x > 0 && tile.x < width && tile.y > 0 && tile.y < height && Math.abs(tile.depth) < 1,
      view + ' viewport clipping at tile ' + tile.id);
  }
}

async function capture(page, prefix, names) {
  const screenshot = name => page.screenshot({ path: join(output, prefix + '-' + name + '.jpg'), quality: 88 });
  if (mode === 'captures') await screenshot('gameplay');
  await page.addStyleTag({ content: '.monopoly-app > :not(.world-layer):not(.world-vignette) { visibility: hidden !important }' });
  if (mode === 'captures') {
    await nextFrame(page);
    await screenshot('tile-overview');
  }
  for (const name of names) {
    await page.evaluate(([eye, aim]) => window.__graphicsAudit.camera(eye, aim, true), poses[name]);
    await nextFrame(page);
    await nextFrame(page);
    await screenshot(name);
  }
}

const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * fraction)];
async function benchmark(page, side, round, view) {
  await pause(1500);
  await page.evaluate(() => window.__graphicsAudit.start());
  if (view === 'orbit') {
    await page.evaluate(async duration => {
      await new Promise(resolve => {
        const start = performance.now();
        const step = now => {
          const progress = Math.min(1, (now-start)/duration);
          const angle = (progress-.5)*Math.PI/2;
          window.__graphicsAudit.camera([Math.sin(angle)*38,18,Math.cos(angle)*38], [0,0,0], true);
          if (progress < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
    }, sampleMs);
  } else {
    await pause(sampleMs);
  }
  const { samples, metadata } = await page.evaluate(() => window.__graphicsAudit.stop());
  const usable = samples.slice(1);
  assert(usable.length > 20, 'Enough submitted frames for ' + side + ' ' + view);
  const { renderer, dpr, quality, gpuTimerAvailable, drawingBuffer, userAgent } = metadata;
  const gpu = usable.map(sample => sample.gpuMs).filter(Number.isFinite);
  const timed = {
    side, round, view, renderer, dpr, quality, gpuTimerAvailable, drawingBuffer, userAgent, frames: usable.length,
    fps: 1000 * usable.length / usable.reduce((sum, sample) => sum + sample.frameMs, 0),
    p50FrameMs: percentile(usable.map(sample => sample.frameMs), .50),
    p95FrameMs: percentile(usable.map(sample => sample.frameMs), .95),
    p50RenderCpuMs: percentile(usable.map(sample => sample.renderCpuMs), .50),
    p50GpuMs: gpu.length ? percentile(gpu, .50) : null,
    calls: percentile(usable.map(sample => sample.calls), .50),
    triangles: percentile(usable.map(sample => sample.triangles), .50),
  };
  console.log(side, view, round, timed.fps.toFixed(1) + ' FPS,', timed.calls + ' calls');
  return timed;
}

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  userDataDir: process.env.V18_CHROME_PROFILE, headless: true, pipe: true, protocolTimeout: 120000,
});
async function run(origin, action, motion = 'reduce', size = viewport, quality = 'balanced') {
  const context = await browser.createBrowserContext();
  try {
    const page = await context.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: motion }]);
    await visit(page, origin, size, quality);
    return await action(page);
  } finally {
    await context.close();
  }
}

try {
  if (mode === 'checkpoint') {
    await run(after, page => capture(page, 'phase-' + checkpoint.toLowerCase(), checkpoints[checkpoint]));
  } else if (mode === 'benchmark') {
    const frames = [];
    for (let round = 1; round <= 3; round++) {
      for (const side of round % 2 ? ['before', 'after'] : ['after', 'before']) {
        await run(side === 'before' ? before : after, async page => {
          frames.push(await benchmark(page, side, round, 'overview'));
          frames.push(await benchmark(page, side, round, 'orbit'));
        }, 'no-preference');
      }
    }
    await writeFile(join(output, 'frame-pacing.json'), JSON.stringify({ viewport, sampleMs, frames, errors }, null, 2) + '\n');
  } else {
    const matched = {};
    for (const [side, origin] of Object.entries({ before, after })) {
      matched[side] = await run(origin, async page => {
        const layout = await inspect(page);
        verifyTiles(layout.tiles, viewport, side + ' overview');
        const oakwood = layout.tiles.find(tile => tile.id === 3);
        await page.mouse.click(oakwood.x, oakwood.y);
        await page.waitForFunction(() => document.querySelector('.fantasy-deed h2')?.textContent === 'Oakwood Village');
        await page.click('button[aria-label="Close property card"]');
        await page.mouse.move(2, 2);
        await page.waitForFunction(() => !document.querySelector('.fantasy-deed'));
        await nextFrame(page);
        await capture(page, side, Object.keys(poses));
        return { ...layout, deedOpened: 'Oakwood Village' };
      });
    }
    assert.deepEqual(matched.after.tiles, matched.before.tiles);
    assert.deepEqual(matched.after.spaces, matched.before.spaces);
    assert.deepEqual(matched.after.islands, matched.before.islands);
    const levels = [];
    for (const quality of ['low', 'balanced', 'high']) {
      await run(after, async page => {
        const game = await page.evaluate(() => window.__graphicsAudit.game());
        let lastTriangles = 0;
        for (let level = 1; level <= 5; level++) {
          await page.evaluate(level => window.__centralCityAudit.previewLevel(level), level);
          await page.waitForFunction(level => window.__centralCityAudit.snapshot().level === level, {}, level);
          const { city, tiles } = await inspect(page);
          verifyTiles(tiles, viewport, quality + ' level ' + level);
          assert(city.triangles > lastTriangles);
          assert.equal(city.lights, 0);
          assert(city.meshes <= 40, quality + ' level ' + level + ' uses ' + city.meshes + ' city meshes');
          assert.deepEqual(await page.evaluate(() => window.__graphicsAudit.game()), game);
          levels.push({ quality, level, triangles: city.triangles, draws: city.meshes, clearTiles: tiles.length });
          lastTriangles = city.triangles;
        }
      }, 'reduce', viewport, quality);
    }
    const phone = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
    const touch = await run(after, async page => {
      const { tiles } = await inspect(page);
      verifyTiles(tiles, phone, '390 px phone');
      const tile = tiles.find(tile => tile.id === 3);
      await page.touchscreen.tap(tile.x, tile.y);
      await page.waitForFunction(() => document.querySelector('.fantasy-deed h2')?.textContent === 'Oakwood Village');
      return { clearTiles: tiles.length, deedOpened: 'Oakwood Village' };
    }, 'reduce', phone);
    const motion = await run(after, async page => {
      const waterTime = () => page.evaluate(() => window.__centralCityAudit.snapshot().motion['royal-garden-water']);
      const before = await waterTime();
      assert(Number.isFinite(before));
      await page.waitForFunction(time => window.__centralCityAudit.snapshot().motion['royal-garden-water'] > time, {}, before);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await pause(220);
      const paused = await waterTime();
      await nextFrame(page);
      await nextFrame(page);
      assert.equal(await waterTime(), paused);
      return { animated: true, respectsReducedMotion: true };
    }, 'no-preference');
    await writeFile(join(output, 'verification.json'), JSON.stringify({ viewport, poses, matched, levels, phone, touch, motion, errors }, null, 2) + '\n');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
