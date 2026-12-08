import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { cpus, totalmem } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const [phase, baselineDir, candidateDir] = process.argv.slice(2);
const compare = phase === 'compare';
const regression = phase === 'regression';
assert(['a', 'b', 'c', 'd', 'e', 'compare', 'regression'].includes(phase) && baselineDir && (!(compare || regression) || candidateDir),
  'Usage: node scripts/v20-rendering-review.mjs a|b|c|d|e <dist> or compare|regression <baseline-dist> <candidate-dist>');
const output = process.env.V20_OUTPUT ?? 'docs/v20-premium-rendering/evidence';
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const duration = compare ? 3800 : 2600;
const qualities = compare ? (process.env.V20_TIERS ?? 'low,balanced,high').split(',') : ['balanced'];
assert(qualities.every(quality => ['low', 'balanced', 'high'].includes(quality)));
const fullWorkloads = compare && process.env.V20_IDLE_ORBIT_ONLY !== '1';
const chromeArgs = ['--no-first-run', '--no-default-browser-check'];
if (process.env.V20_BYPASS_DIRECT_COMPOSITION === '1') chromeArgs.push('--disable-direct-composition');
if (process.env.GPU_ADAPTER_LUID) chromeArgs.push(`--use-adapter-luid=${process.env.GPU_ADAPTER_LUID}`);
const overview = [[0, 35, 37], [0, .5, 0]];
const views = {
  world: [[34, 48, 87], [0, -12, -22]],
  archipelago: [[42, 110, 152], [0, -22, -14]],
  aqueduct: [[65, -16, 68], [55, -33, 94]],
  waterfall: [[-8.2, 1.38, 19.2], [-5.7, -1.9, 12.3]],
  mascot: [[15.7, 2.3, 23.6], [15, -1.8, 5.0]],
  fountain: [[2.4, 6.9, 10.7], [0, .95, 2.86]],
  garden: [[-1.55, 5.55, 4.70], [-4.62, .69, .59]],
  palace: [[1.8, 8.25, 13.8], [0, 3.95, -2.48]],
  gold: [[3.65, 2.88, 6.9], [1.38, 1.22, 3.12]],
  roofs: [[4.85, 10.7, 7.7], [1.70, 5.96, -3.20]],
  westgate: [[-3, -6, 1], [-29, -23.7, -20]],
};
const checkpoints = {
  a: Object.keys(views), b: ['world', 'aqueduct', 'waterfall', 'mascot', 'fountain', 'garden'],
  c: ['world', 'palace', 'westgate'], d: ['world', 'palace', 'garden', 'westgate'], e: Object.keys(views),
};
const wait = (page, test, ...args) => page.waitForFunction(test, { polling: 50, timeout: 45_000 }, ...args);
const nextFrame = page => page.evaluate(() => new Promise(resolve => {
  const off = window.__graphicsAudit.observeRender(() => { off(); resolve(); });
}));
async function camera(page, [eye, target]) {
  await page.evaluate(([eye, target]) => window.__graphicsAudit.camera(eye, target, true), [eye, target]);
  await nextFrame(page);
  await nextFrame(page);
}

function installProbes(quality) {
  localStorage.setItem('monopoly-graphics-quality', quality);
  localStorage.setItem('monopoly-audio-muted', 'true');
  let seed = 10425058;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const shader = { compile: 0, link: 0, submitMs: 0, linkStatusMs: 0 };
  const longTasks = [];
  new PerformanceObserver(list => longTasks.push(...list.getEntries().map(({ startTime, duration }) => ({ startTime, duration }))))
    .observe({ type: 'longtask', buffered: true });
  const gl = WebGL2RenderingContext.prototype;
  for (const [method, counter] of [['compileShader', 'compile'], ['linkProgram', 'link']]) {
    const original = gl[method];
    gl[method] = function (...args) {
      const start = performance.now();
      try { return original.apply(this, args); }
      finally { shader[counter]++; shader.submitMs += performance.now() - start; }
    };
  }
  const getProgramParameter = gl.getProgramParameter;
  gl.getProgramParameter = function (program, key) {
    if (key !== this.LINK_STATUS) return getProgramParameter.call(this, program, key);
    const start = performance.now();
    try { return getProgramParameter.call(this, program, key); }
    finally { shader.linkStatusMs += performance.now() - start; }
  };
  window.__v20Review = { shader, longTasks };
}

async function visit(browser, url, quality, action, reduced = false, size = viewport) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  try {
    await page.setViewport(size);
    await page.bringToFront();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }]);
    await page.evaluateOnNewDocument(installProbes, quality);
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().startsWith('https://fonts.googleapis.com/')) void request.respond({ contentType: 'text/css', body: '' });
      else void request.continue();
    });
    await page.goto(`${url}/?soloTest&graphicsAudit#solo`, { waitUntil: 'domcontentloaded' });
    await wait(page, () => {
      const islands = window.__graphicsAudit?.islands().islands;
      return window.__soloTest && islands?.length === 4 && islands.every(island => island.statueDraws > 0) &&
        window.__centralCityAudit?.ready && window.__phase2Environment?.ready && document.querySelector('.monopoly-app:not([inert])');
    });
    await nextFrame(page);
    const startup = await page.evaluate(() => ({ readyMs: performance.now(), ...window.__v20Review }));
    const result = await action(page, startup);
    assert.deepEqual(errors, [], `${quality} browser errors`);
    return result;
  } catch (error) {
    if (errors.length) console.error(errors);
    throw error;
  } finally {
    await context.close();
  }
}

async function capture(page, label, names) {
  const poses = {};
  const shot = async name => {
    poses[name] = await page.evaluate(() => window.__graphicsAudit.metadata().camera);
    await page.screenshot({ path: join(output, `${label}-${name}.jpg`), quality: 87 });
  };
  await shot('gameplay');
  await page.addStyleTag({ content: '.monopoly-app > :not(.world-layer):not(.world-vignette) { visibility: hidden !important }' });
  for (const name of names) {
    await camera(page, views[name]);
    await shot(name);
  }
  return poses;
}

function summarize(samples) {
  assert(samples.length >= 5, `Only ${samples.length} frames submitted`);
  const sorted = key => samples.map(sample => sample[key]).filter(Number.isFinite).sort((a, b) => a - b);
  const percentile = (values, p) => values[Math.max(0, Math.ceil(values.length * p) - 1)] ?? null;
  const median = key => percentile(sorted(key), .5);
  const mean = values => values.reduce((total, value) => total + value, 0) / values.length;
  const times = sorted('frameMs');
  return {
    frames: times.length, fps: 1000 / mean(times), fps1Low: 1000 / mean(times.slice(-Math.ceil(times.length * .01))),
    p95Ms: percentile(times, .95), p99Ms: percentile(times, .99),
    renderCpuMs: median('renderCpuMs'), gpuMs: median('gpuMs'), gpuSamples: sorted('gpuMs').length,
    calls: median('calls'), triangles: median('triangles'),
  };
}

async function benchmark(page, startup) {
  const workloads = {};
  const start = () => page.evaluate(() => window.__graphicsAudit.start());
  const stop = () => page.evaluate(() => window.__graphicsAudit.stop());
  const sample = async (name, action, windowMs = duration) => {
    await start();
    const at = performance.now();
    await action?.();
    await pause(Math.max(0, windowMs - (performance.now() - at)));
    const { samples, metadata } = await stop();
    workloads[name] = { ...summarize(samples), camera: metadata.camera, programs: metadata.programs };
    return metadata;
  };
  await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
  await camera(page, overview);
  await pause(1000);
  const metadata = await sample('idle');
  const heap = await page.metrics();
  await sample('orbit', () => page.evaluate(ms => new Promise(resolve => {
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / ms);
      const angle = (t - .5) * Math.PI * .72;
      window.__graphicsAudit.camera([Math.sin(angle) * 55, 38, Math.cos(angle) * 55], [0, -3, -8], true);
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  }), duration));
  if (fullWorkloads) {
    await camera(page, overview);
    const turns = { ROLLING: [], MOVING: [] };
    for (let index = 0; index < 3; index++) {
      await page.evaluate(() => { window.__soloTest.fixture('arcade-evolution'); window.__soloTest.setSpeed(1); });
      await wait(page, () => document.querySelector('.fantasy-roll:enabled'));
      const result = await page.evaluate(() => new Promise(resolve => {
        const audit = window.__graphicsAudit, phases = {};
        let last;
        const off = window.__soloTest.observeTurn(({ phase }) => {
          if (phase === last) return;
          if (last === 'ROLLING' || last === 'MOVING') phases[last] = audit.stop().samples;
          last = phase;
          if (phase === 'ROLLING' || phase === 'MOVING') audit.start();
          if (phase === 'LANDED_ACTION') { off(); resolve(phases); }
        });
        const random = Math.random, faces = [2, 4];
        try {
          Math.random = () => faces.length ? (faces.shift() - .5) / 6 : random();
          document.querySelector('.fantasy-roll').click();
        } finally { Math.random = random; }
      }));
      for (const key of Object.keys(turns)) turns[key].push(...result[key]);
    }
    workloads.dice = summarize(turns.ROLLING);
    workloads.token = summarize(turns.MOVING);
    assert.equal(await page.evaluate(() => window.__soloTest.state().players[0].position), 6);
    await page.evaluate(() => [...document.querySelectorAll('.action-tray button')].find(button => button.textContent.trim() === 'Build').click());
    await wait(page, () => document.querySelector('.evolution-footer button')?.textContent.includes('Buy'));
    await page.click('.evolution-footer button');
    await wait(page, () => document.querySelector('.evolution-footer button')?.textContent.includes('House'));
    await sample('construction', async () => {
      await page.click('.evolution-footer button');
      await wait(page, () => window.__graphicsAudit.arcade().buildings.some(building => building.level === 1 && building.source !== 'fallback'));
    }, 1600);
    assert.equal(await page.evaluate(() => window.__soloTest.state().players[0].money), 1350);
    const streets = [1, 3, 6, 8, 9, 11, 13, 14, 16, 18, 19, 21, 23, 24, 26, 27, 29, 31, 32, 34, 37, 39];
    await page.evaluate(ids => {
      const { properties } = window.__soloTest.fixture('arcade-gallery');
      ids.forEach((id, i) => Object.assign(properties[id], { ownerId: i % 4, developmentLevel: i % 3 + 1 }));
      window.__centralCityAudit.previewLevel(5);
    }, streets);
    await wait(page, count => window.__graphicsAudit.arcade().buildings.filter(b => b.source !== 'fallback').length === count &&
      window.__centralCityAudit.snapshot().level === 5, streets.length);
    await pause(450);
    await sample('arcadeLateGame');
    await page.evaluate(() => {
      const { properties } = window.__soloTest.fixture('hotel');
      [[1, 3], [6, 8, 9], [11, 13, 14], [16, 18, 19]].forEach((group, index) => {
        group.forEach(id => Object.assign(properties[id], { ownerId: index % 3, houses: index === 3 ? 5 : 4 }));
      });
    });
    await wait(page, () => window.__graphicsAudit.actors().buildings.reduce((count, plot) => count + (plot.models ?? 0), 0) === 35);
    await camera(page, overview);
    await pause(450);
    await sample('classicLateGame');
  }
  return { startup, jsHeapBytes: heap.JSHeapUsedSize, metadata, workloads };
}

async function checkBoard(page, touch = false) {
  const snapshot = await page.evaluate(() => {
    const audit = window.__graphicsAudit;
    const tiles = audit.tiles();
    const { meshes, textures } = audit.board();
    const { quality, url, bounds } = window.__centralCityAudit.snapshot();
    const { fallbacks, shadowCasters, waterfalls } = audit.environment();
    return {
      tiles, assets: window.__phase2Environment.assetUrls.map(url => new URL(url).pathname),
      city: { quality, asset: new URL(url).pathname, bounds },
      board: { meshes, textures: textures.map(({ uuid, ...texture }) => texture) },
      mascots: audit.islands().islands.map(({ seat, edge, statue, color, position, statueDraws, statueTriangles }) =>
        ({ seat, edge, statue, color, position, statueDraws, statueTriangles })),
      camera: audit.metadata().camera, fallbacks, scenicShadowCasters: shadowCasters, waterfalls: Object.keys(waterfalls),
    };
  });
  assert.equal(snapshot.fallbacks, 0);
  assert.equal(snapshot.scenicShadowCasters, 0);
  assert.equal(snapshot.waterfalls.length, 21);
  assert.equal(snapshot.tiles.length, 40);
  for (const tile of snapshot.tiles) {
    assert.equal(tile.pickableTileId, tile.id, `Tile ${tile.id} is pickable`);
    assert(!tile.occludedByCity && !tile.occludedByEnvironment && !tile.occludedByPlayerIslands, `Tile ${tile.id} stays visible`);
  }
  const { x, y } = snapshot.tiles[3];
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await wait(page, () => document.querySelector('.fantasy-deed h2')?.textContent === 'Oakwood Village');
  await page.click('button[aria-label="Close property card"]');
  await wait(page, () => !document.querySelector('.fantasy-deed'));
  return snapshot;
}

async function checkMotion(page) {
  const read = () => page.evaluate(() => {
    const { motion } = window.__centralCityAudit.snapshot();
    return { ...window.__graphicsAudit.environment().waterfalls,
      garden: motion['royal-garden-water'], fountain: motion['royal-fountain-water'], ...window.__graphicsAudit.terraceWater() };
  });
  const start = await read();
  await pause(450);
  const running = await read();
  assert(Object.keys(running).length >= 25);
  assert(Object.entries(running).every(([name, time]) => time > start[name]), 'Water clocks advance with motion enabled');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await nextFrame(page);
  const reduced = await read();
  await pause(450);
  assert.deepEqual(await read(), reduced, 'Water clocks freeze after a live reduced-motion toggle');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await pause(450);
  assert(Object.entries(await read()).every(([name, time]) => time > reduced[name]), 'Water clocks resume');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hidden = await read();
  await pause(450);
  assert.deepEqual(await read(), hidden, 'Water clocks freeze when the document is hidden');
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await nextFrame(page);
  return { checkedClocks: Object.keys(running), motionEnabled: true, liveReducedMotion: true, motionResumed: true, hiddenDocument: true };
}

await mkdir(output, { recursive: true });
const servers = [];
let browser;
try {
  for (const outDir of compare || regression ? [baselineDir, candidateDir] : [baselineDir]) {
    servers.push(await preview({ configFile: false, publicDir: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } }));
  }
  const urls = servers.map(server => `http://127.0.0.1:${server.httpServer.address().port}`);
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true, pipe: true, protocolTimeout: 60_000, args: chromeArgs,
  });
  const conditions = { viewport, duration, chrome: await browser.version(), chromeArgs, node: process.version, cpu: cpus()[0]?.model, ram: totalmem() };
  if (regression) {
    const before = await visit(browser, urls[0], 'balanced', page => checkBoard(page), true);
    const after = await visit(browser, urls[1], 'balanced', page => checkBoard(page), true);
    assert.deepEqual(after, before, 'Tile picking, city bounds, model assets, mascots and camera match V19');
    const mobile = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
    await visit(browser, urls[1], 'low', async page => {
      await checkBoard(page, true);
      await page.screenshot({ path: join(output, 'phone.jpg'), quality: 87 });
    }, true, mobile);
    const motion = await visit(browser, urls[1], 'balanced', checkMotion);
    await writeFile(join(output, 'regression.json'), JSON.stringify({ before, after, mobile, motion }, null, 2) + '\n');
    console.log('Matched board picking and assets, desktop/mouse and phone/touch deed, plus live water motion checks passed.');
  } else {
    const runs = [];
    const file = join(output, `${compare ? 'performance' : `phase-${phase}`}.json`);
    for (const quality of qualities) {
      const order = compare ? [0, 1, 1, 0] : [0];
      for (const side of order) {
        const run = await visit(browser, urls[side], quality, benchmark);
        const reference = runs.find(item => item.quality === quality);
        if (reference) {
          for (const key of ['renderer', 'viewport', 'dpr', 'three', 'drawingBuffer', 'userAgent']) {
            assert.deepEqual(run.metadata[key], reference.metadata[key], `Matched ${quality} ${key}`);
          }
          for (const key of ['position', 'target', 'fov']) {
            assert.deepEqual(run.metadata.camera[key], reference.metadata.camera[key], `Matched ${quality} camera ${key}`);
          }
        }
        runs.push({ quality, side: compare ? ['before', 'after'][side] : phase, ...run });
        console.log(`${quality} ${runs.at(-1).side} ${run.metadata.renderer} idle ${run.workloads.idle.fps.toFixed(1)} fps, orbit ${run.workloads.orbit.fps.toFixed(1)} fps`);
        await writeFile(file, JSON.stringify({ conditions, runs }, null, 2) + '\n');
      }
    }
    if (!compare) {
      const poses = await visit(browser, urls[0], 'balanced', page => capture(page, `phase-${phase}`, checkpoints[phase]), true);
      await writeFile(file, JSON.stringify({ conditions, poses, runs }, null, 2) + '\n');
    }
  }
} finally {
  await browser?.close();
  await Promise.all(servers.map(server => server.close()));
}
