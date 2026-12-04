import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const [mode = 'captures', checkpoint] = process.argv.slice(2);
const origins = {
  before: process.env.V19_BEFORE ?? 'http://127.0.0.1:4390',
  after: process.env.V19_AFTER ?? 'http://127.0.0.1:4391',
};
const output = process.env.V19_OUTPUT ?? 'docs/v19-royal-islands/evidence';
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const world = [[34, 48, 87], [0, -12, -22]];
const archipelago = [[42, 110, 152], [0, -22, -14]];
const sampleMs = 5200;

function islandPose([x, y, z], scale, yaw, distance) {
  const sideways = Math.sin(yaw + .36) * distance * scale;
  const forward = Math.cos(yaw + .36) * distance * scale;
  return [[x + sideways, y + distance * scale * .48, z + forward], [x, y + .3, z]];
}

const closeups = {
  westgate: islandPose([-29, -24, -20], 1.3, .6, 25),
  eastcourt: islandPose([28, -21.5, -20], 1.3, .16, 26),
  citadel: islandPose([-36, -24.1, -65], 1.52, .13, 25),
  'windmill-village': islandPose([-74, -18, 18], 1.2, 1.65, 22),
  'millstream-hamlet': islandPose([-17, -31, -101], 1.05, .12, 22),
  'sakura-sanctuary': islandPose([33, -27, 5], 1.3, -.8, 22),
  aqueduct: islandPose([57, -27, 95], 1.25, 2.4, 23),
  harbor: islandPose([38, -21, -68], 1.6, -.2, 25),
  observatory: islandPose([65, -16, 25], .95, -1.4, 21),
};
const phases = {
  a: ['westgate', 'sakura-sanctuary', 'harbor'],
  b: ['westgate', 'sakura-sanctuary', 'aqueduct'],
  c: ['westgate', 'windmill-village', 'observatory'],
  d: ['sakura-sanctuary', 'aqueduct', 'harbor'],
  e: Object.keys(closeups),
};

const nextFrame = page => page.evaluate(() => new Promise(resolve => {
  const off = window.__graphicsAudit.observeRender(() => { off(); resolve(); });
}));

async function camera(page, pose) {
  await page.evaluate(([eye, target]) => window.__graphicsAudit.camera(eye, target, true), pose);
  await nextFrame(page);
  await nextFrame(page);
}

async function visit(browser, side, action, { quality = 'balanced', motion = 'reduce', size = viewport } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  try {
    await page.setViewport(size);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: motion }]);
    await page.evaluateOnNewDocument(graphics => {
      localStorage.setItem('monopoly-graphics-quality', graphics);
      localStorage.setItem('monopoly-audio-muted', 'true');
      let seed = 10425058;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    }, quality);
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().startsWith('https://fonts.googleapis.com/')) {
        void request.respond({ contentType: 'text/css', body: '' });
      } else {
        void request.continue();
      }
    });
    await page.goto(`${origins[side]}/?graphicsAudit&soloTest#solo`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const islands = window.__graphicsAudit?.islands().islands;
      return islands?.length === 4 && islands.every(island => island.statueDraws > 0) &&
        window.__phase2Environment?.ready && window.__centralCityAudit?.ready &&
        document.querySelector('.monopoly-app:not([inert])');
    }, { timeout: 90_000 });
    await nextFrame(page);
    const readinessMs = await page.evaluate(() => performance.now());
    const result = await action(page, readinessMs);
    assert.deepEqual(errors, [], `${side} ${quality} browser errors`);
    return result;
  } finally {
    await context.close();
  }
}

async function capture(page, label, names) {
  const screenshot = name => page.screenshot({ path: join(output, `${label}-${name}.jpg`), quality: 89 });
  const before = await page.evaluate(() => ({
    camera: window.__graphicsAudit.metadata().camera,
    scenery: window.__graphicsAudit.environment(),
  }));
  await screenshot('gameplay');
  await page.addStyleTag({ content: '.monopoly-app > :not(.world-layer):not(.world-vignette) { visibility: hidden !important }' });
  await camera(page, world);
  await screenshot('world');
  if (mode === 'captures') {
    await camera(page, archipelago);
    await screenshot('archipelago');
  }
  for (const name of names) {
    await camera(page, closeups[name]);
    await screenshot(name);
  }
  console.log(`${label}: gameplay, world and ${names.length} close-ups`);
  return before;
}

async function boardSnapshot(page, size) {
  const result = await page.evaluate(() => {
    const audit = window.__graphicsAudit;
    const scenery = audit.environment();
    const board = audit.board();
    const city = window.__centralCityAudit.snapshot();
    return {
      camera: audit.metadata().camera,
      tiles: audit.tiles(),
      board: { ...board, textures: board.textures.map(({ width, height, anisotropy, mipmaps }) => ({ width, height, anisotropy, mipmaps })) },
      city: { ...city, url: new URL(city.url).pathname },
      mascots: audit.islands().islands.map(({ seat, statue, position, statueDraws, statueTriangles }) =>
        ({ seat, statue, position, statueDraws, statueTriangles })),
      airship: scenery.airship,
      waterfalls: Object.keys(scenery.waterfalls),
      sakuraDraws: scenery.sakuraDraws,
      fallbacks: scenery.fallbacks,
      shadowCasters: scenery.shadowCasters,
    };
  });
  assert.equal(result.tiles.length, 40);
  for (const tile of result.tiles) {
    assert.equal(tile.pickableTileId, tile.id, `tile ${tile.id} is pickable`);
    assert(!tile.occludedByEnvironment && !tile.occludedByCity && !tile.occludedByPlayerIslands, `tile ${tile.id} is visible`);
    assert(tile.x > 0 && tile.x < size.width && tile.y > 0 && tile.y < size.height && Math.abs(tile.depth) < 1,
      `tile ${tile.id} stays in frame`);
  }
  assert.equal(result.fallbacks, 0);
  assert.equal(result.shadowCasters, 0);
  return result;
}

async function openDeed(page, tile, touch = false) {
  if (touch) await page.touchscreen.tap(tile.x, tile.y);
  else await page.mouse.click(tile.x, tile.y);
  await page.waitForFunction(() => document.querySelector('.fantasy-deed h2')?.textContent === 'Oakwood Village');
  await page.click('button[aria-label="Close property card"]');
  await page.mouse.move(2, 2);
  await page.waitForFunction(() => !document.querySelector('.fantasy-deed'));
}

async function checkMotion(page) {
  const read = () => page.evaluate(() => window.__graphicsAudit.environment());
  const initial = await read();
  assert.equal(Object.keys(initial.waterfalls).length, 21);
  await page.waitForFunction(first => {
    const current = window.__graphicsAudit.environment();
    return Object.entries(first.waterfalls).every(([name, time]) => current.waterfalls[name] > time) &&
      current.airship.position.some((value, axis) => value !== first.airship.position[axis]);
  }, {}, initial);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await pause(220);
  const stopped = await read();
  await nextFrame(page);
  await nextFrame(page);
  const settled = await read();
  assert.deepEqual(settled.airship, stopped.airship);
  assert.deepEqual(settled.waterfalls, stopped.waterfalls);
  return { animatedWaterfalls: Object.keys(stopped.waterfalls), animatedAirship: true, reducedMotion: true };
}

const percentile = (values, p) => {
  const sorted = values.filter(Number.isFinite).sort((a,b) => a-b);
  return sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length*p)-1)] : null;
};

const mean = values => values.reduce((sum, value) => sum+value, 0) / values.length;

function frameSummary(samples) {
  const frame = samples.map(sample => sample.frameMs).sort((a,b) => b-a);
  const med = key => percentile(samples.map(sample => sample[key]), .5);
  return {
    frames: samples.length,
    fps: 1000/mean(frame),
    onePercentLowFps: 1000/mean(frame.slice(0, Math.ceil(frame.length*.01))),
    p95FrameMs: percentile(frame,.95),
    renderCpuMs: med('renderCpuMs'),
    gpuMs: med('gpuMs'),
    drawCalls: med('calls'),
    triangles: med('triangles'),
    geometries: med('geometries'),
    textures: med('textures'),
  };
}

async function recordFrames(page, view) {
  if (view === 'orbit') await camera(page, [[-25, 38, 72], [0, -6, -11]]);
  await pause(1250);
  await page.evaluate(() => window.__graphicsAudit.start());
  if (view === 'opening') {
    await pause(sampleMs);
  } else {
    await page.evaluate(duration => new Promise(resolve => {
      const start = performance.now();
      const move = now => {
        const t = Math.min(1, (now-start)/duration);
        const theta = (t-.5)*Math.PI*.64;
        window.__graphicsAudit.camera([Math.sin(theta)*78,38,Math.cos(theta)*78], [0,-6,-11], true);
        if (t < 1) requestAnimationFrame(move);
        else resolve();
      };
      requestAnimationFrame(move);
    }), sampleMs);
  }
  const { samples, metadata } = await page.evaluate(() => window.__graphicsAudit.stop());
  assert(samples.length > 20, `${view} needs at least 21 submitted frames`);
  return { view, summary: frameSummary(samples), samples, metadata };
}

async function benchmark(browser) {
  const runs = [];
  const order = ['before', 'after', 'after', 'before'];
  const qualities = process.env.V19_BENCH_QUALITIES?.split(',') ?? ['low', 'balanced', 'high'];
  assert(qualities.length && qualities.every(quality => ['low','balanced','high'].includes(quality)));
  for (const quality of qualities) {
    for (const [index, side] of order.entries()) {
      const run = await visit(browser, side, async (page, readinessMs) => {
        const assets = await page.evaluate(() => {
          const files = new Set(window.__phase2Environment.assetUrls.filter(url => url.includes('/models/environment/')));
          return performance.getEntriesByType('resource').filter(entry => files.has(entry.name)).map(entry => ({
            file: new URL(entry.name).pathname.split('/').at(-1),
            bytes: entry.encodedBodySize, transferBytes: entry.transferSize, loadMs: entry.duration,
          }));
        });
        assert.equal(assets.length, new Set(assets.map(asset => asset.file)).size, 'environment assets are loaded once');
        assert(assets.length >= 10 && assets.every(asset => asset.bytes > 0));
        const opening = await recordFrames(page, 'opening');
        const environment = await page.evaluate(() => window.__graphicsAudit.environment());
        const heap = await page.metrics();
        const orbit = await recordFrames(page, 'orbit');
        return { readinessMs, assets, jsHeapBytes: heap.JSHeapUsedSize, environment, opening, orbit };
      }, { quality, motion: 'no-preference' });
      const comparable = runs.find(record => record.quality === quality);
      if (comparable) {
        const actual = run.opening.metadata, expected = comparable.opening.metadata;
        for (const key of ['renderer','three','dpr','drawingBuffer','viewport','userAgent']) assert.deepEqual(actual[key],expected[key]);
        for (const key of ['position','target']) actual.camera[key].forEach((value, i) => {
          assert(Math.abs(value-expected.camera[key][i]) < .001, `opening ${key} uses the same camera`);
        });
        assert.deepEqual(actual.camera.view, expected.camera.view);
      }
      runs.push({ quality, side, index, ...run });
      console.log(`${quality} ${side}: opening ${run.opening.summary.fps.toFixed(1)} FPS, orbit ${run.orbit.summary.fps.toFixed(1)} FPS`);
    }
  }
  const comparisons = [];
  for (const quality of qualities) {
    for (const side of ['before','after']) {
      const pair = runs.filter(run => run.quality === quality && run.side === side);
      const session = {};
      for (const view of ['opening','orbit']) {
        session[view] = Object.fromEntries(Object.keys(pair[0][view].summary).map(key => {
          const values = pair.map(run => run[view].summary[key]).filter(Number.isFinite);
          return [key, values.length ? mean(values) : null];
        }));
      }
      const load = { readinessMs: mean(pair.map(run => run.readinessMs)), jsHeapBytes: mean(pair.map(run => run.jsHeapBytes)),
        environmentBytes: mean(pair.map(run => run.assets.reduce((total, asset) => total+asset.bytes, 0))),
        geometryAttributeBytes: mean(pair.map(run => run.opening.metadata.allocationEstimates.geometryAttributeBytes)),
        textureRgbaBytes: mean(pair.map(run => run.opening.metadata.allocationEstimates.textureRgbaBytes)) };
      comparisons.push({ quality, side, ...session, ...load });
    }
  }
  const conditions = { viewport, sampleMs, order, chrome: await browser.version(), node: process.version,
    scene: 'Solo opening and scripted orbit, normal motion, fresh context per run' };
  await writeFile(join(output,'performance.json'), JSON.stringify({ conditions, comparisons, runs })+'\n');
}

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, pipe: true, protocolTimeout: 120_000,
  args: ['--no-first-run', '--no-default-browser-check'],
});
try {
  if (mode === 'checkpoint') {
    assert(Object.hasOwn(phases, checkpoint));
    const side = checkpoint === 'a' ? 'before' : 'after';
    const view = await visit(browser, side, page => capture(page, `phase-${checkpoint}`, phases[checkpoint]));
    await writeFile(join(output, `phase-${checkpoint}.json`), JSON.stringify(view, null, 2) + '\n');
  } else if (mode === 'benchmark') {
    await benchmark(browser);
  } else if (mode === 'captures') {
    for (const side of ['before', 'after']) {
      await visit(browser, side, page => capture(page, side, []));
    }
  } else {
    assert.equal(mode, 'regression');
    const snapshots = {};
    for (const side of ['before', 'after']) {
      snapshots[side] = await visit(browser, side, async page => {
        const result = await boardSnapshot(page, viewport);
        await openDeed(page, result.tiles[3]);
        return result;
      });
    }
    for (const key of ['camera','tiles','board','city','mascots','airship']) {
      assert.deepEqual(snapshots.after[key], snapshots.before[key], `${key} matches main`);
    }
    assert.equal(snapshots.after.sakuraDraws, 3, 'the existing Sakura model is rendered in one three-part batch');
    const phone = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
    const touch = await visit(browser, 'after', async page => {
      const result = await boardSnapshot(page, phone);
      await openDeed(page, result.tiles[3], true);
      await page.screenshot({ path: join(output,'after-phone.jpg'), quality: 89 });
      return { tiles: result.tiles.length, deed: 'Oakwood Village' };
    }, { size: phone });
    const motion = await visit(browser, 'after', checkMotion, { motion: 'no-preference' });
    await writeFile(join(output,'regression.json'), JSON.stringify({ viewport, snapshots, touch, motion },null,2)+'\n');
    console.log('40 pickable tiles at both viewport sizes, matched protected geometry, and motion checks passed');
  }
} finally {
  await browser.close();
}
