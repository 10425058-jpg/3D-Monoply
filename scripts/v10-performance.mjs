import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import { installGpuProbe } from './gpu-rendering-probe.mjs';

// Run against Vite previews of main and the candidate. Both use the existing
// graphicsAudit and loopback Solo fixtures in a fresh browser context per run.
const output = process.env.V10_OUTPUT ?? 'docs/v10-performance/evidence';
const quality = process.env.V10_QUALITY ?? 'balanced';
const rounds = Number(process.env.V10_ROUNDS ?? 2);
const urls = { before: process.env.V10_BASELINE_URL ?? 'http://127.0.0.1:4270',
  after: process.env.V10_CANDIDATE_URL ?? 'http://127.0.0.1:4271' };
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const overview = [[0, 35, 37], [0, 0.5, 0]];
const streets = [1, 3, 6, 8, 9, 11, 13, 14, 16, 18, 19, 21, 23, 24, 26, 27, 29, 31, 32, 34, 37, 39];
const baselineOnly = process.argv.includes('--baseline');
const warmDice = process.argv.includes('--warm-dice');
const extended = process.argv.includes('--extended');
const windowMs = Number(process.env.V10_WINDOW_MS ?? (extended ? 8000 : 2600));
const gpuMode = process.env.V10_GPU ?? (extended ? 'off' : 'legacy');
const headless = process.env.V10_HEADED !== '1';
const angle = process.env.V10_ANGLE;
const adapter = process.env.GPU_ADAPTER_LUID;
const expectedRenderer = process.env.V10_EXPECT_RENDERER;
const rollSamples = warmDice ? 6 : 1;
const constructionSamples = warmDice ? 3 : 1;
const software = process.env.V10_SOFTWARE === '1';
const args = software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
if (angle && !software) args.push('--enable-gpu', '--use-gl=angle', `--use-angle=${angle}`);
if (adapter && !software) args.push(`--use-adapter-luid=${adapter}`);
if (!headless) args.push('--window-size=1500,1020');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless, args,
});

function percentile(values, fraction) {
  const sorted = values.filter(Number.isFinite).toSorted((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) * fraction)] : null;
}

function summarize({ samples, wallMs, longTasks, gpu, shader }, scenario) {
  assert.ok(samples.length >= 3, `${scenario} submitted only ${samples.length} measured frames`);
  const metric = (name, p = .5) => percentile(samples.map(frame => frame[name]), p);
  const mean = samples.reduce((total, frame) => total + frame.frameMs, 0) / samples.length;
  const slowest = samples.map(frame => frame.frameMs).toSorted((a, b) => b - a).slice(0, Math.ceil(samples.length / 100));
  const gpuTimes = gpu?.timer ? gpu.samples : samples.map(frame => frame.gpuMs).filter(Number.isFinite);
  return {
    frames: samples.length, wallMs, fps: 1000 / mean, frameP50: metric('frameMs'), frameP95: metric('frameMs', .95),
    fps1Low: 1000 * slowest.length / slowest.reduce((sum, ms) => sum + ms, 0), frameP99: metric('frameMs', .99),
    missed60HzSlots: samples.reduce((sum, frame) => sum + Math.max(0, Math.round(frame.frameMs * .06) - 1), 0),
    cpuP50: metric('renderCpuMs'), cpuP95: metric('renderCpuMs', .95),
    gpuP50: percentile(gpuTimes, .5), gpuP95: percentile(gpuTimes, .95), gpuSamples: gpuTimes.length,
    shadowPasses: gpu?.shadowPasses, links: shader.link,
    calls: metric('calls'), triangles: metric('triangles'), textures: metric('textures'), geometries: metric('geometries'),
    longTasks: longTasks.length, longTaskMs: longTasks.reduce((sum, task) => sum + task.duration, 0),
  };
}

function combine(parts) {
  if (parts.length === 1) return parts[0];
  const { metadata } = parts.at(-1);
  const shader = Object.fromEntries(Object.keys(parts[0].shader)
    .map(key => [key, parts.reduce((total, part) => total + part.shader[key], 0)]));
  const resources = Object.fromEntries(Object.keys(parts[0].resources)
    .map(key => [key, parts.reduce((total, part) => total + part.resources[key], 0)]));
  return { metadata, shader, resources, samples: parts.flatMap(part => part.samples),
    gpu: parts[0].gpu && { timer: parts[0].gpu.timer, samples: parts.flatMap(part => part.gpu.samples),
      shadowPasses: parts.reduce((n, part) => n + part.gpu.shadowPasses, 0) },
    longTasks: parts.flatMap(part => part.longTasks), wallMs: parts.reduce((total, part) => total + part.wallMs, 0) };
}

async function run(label, round) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (request.url().endsWith('.glb')) requests.push(request.url()); });
  try {
    await page.setViewport(viewport);
    await page.bringToFront();
    if (extended || gpuMode !== 'legacy') await page.evaluateOnNewDocument(installGpuProbe, quality, gpuMode === 'legacy', gpuMode === 'sparse', true);
    await page.evaluateOnNewDocument((tier, extended, gpuMode) => {
      localStorage.setItem('monopoly-graphics-quality', tier);
      localStorage.setItem('monopoly-audio-muted', 'true');
      let seed = 10425058;
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
      const tasks = [];
      new PerformanceObserver(list => tasks.push(...list.getEntries().map(({ startTime, duration }) => ({ startTime, duration }))))
        .observe({ type: 'longtask', buffered: true });
      const shader = { compile: 0, link: 0, submitMs: 0, linkStatusMs: 0 };
      const resources = { createTexture: 0, deleteTexture: 0, createBuffer: 0, deleteBuffer: 0, bufferUploadBytes: 0 };
      const native = WebGL2RenderingContext.prototype;
      if (extended) {
        for (const method of ['createTexture', 'deleteTexture', 'createBuffer', 'deleteBuffer']) {
          const original = native[method];
          native[method] = function (...args) {
            const result = original.apply(this, args);
            if (method.startsWith('create') ? result : args[0]) resources[method]++;
            return result;
          };
        }
        for (const method of ['bufferData', 'bufferSubData']) {
          const original = native[method];
          native[method] = function (...args) {
            const data = args[method === 'bufferData' ? 1 : 2];
            if (data?.byteLength) {
              const elementBytes = data.BYTES_PER_ELEMENT ?? 1;
              resources.bufferUploadBytes += args[4] ? args[4] * elementBytes : data.byteLength - (args[3] ?? 0) * elementBytes;
            }
            return original.apply(this, args);
          };
        }
      }
      for (const [method, counter] of [['compileShader', 'compile'], ['linkProgram', 'link']]) {
        const original = native[method];
        native[method] = function (...args) {
          const start = performance.now();
          try { return original.apply(this, args); }
          finally { shader[counter]++; shader.submitMs += performance.now() - start; }
        };
      }
      const getProgramParameter = native.getProgramParameter;
      native.getProgramParameter = function (program, key) {
        if (key !== this.LINK_STATUS) return getProgramParameter.call(this, program, key);
        const start = performance.now();
        try { return getProgramParameter.call(this, program, key); }
        finally { shader.linkStatusMs += performance.now() - start; }
      };
      let started, initialShader, initialResources;
      window.__v10 = {
        tasks, shader, resources,
        start() {
          started = performance.now();
          initialShader = { ...shader };
          initialResources = { ...resources };
          if (extended) window.gpuProbe.start(gpuMode === 'sparse' ? 'frame' : 'shadows');
          window.__graphicsAudit.start();
        },
        stop() {
          const ended = performance.now();
          const result = { ...window.__graphicsAudit.stop(), wallMs: ended - started,
            shader: Object.fromEntries(Object.entries(shader).map(([key, value]) => [key, value - initialShader[key]])),
            resources: Object.fromEntries(Object.entries(resources).map(([key, value]) => [key, value - initialResources[key]])),
            longTasks: tasks.filter(task => task.startTime >= started && task.startTime < ended) };
          return extended ? window.gpuProbe.stop().then(gpu => ({ ...result, gpu })) : result;
        },
      };
    }, quality, extended, gpuMode);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    page.setDefaultTimeout(90000);
    await page.goto(`${urls[label]}/?soloTest&graphicsAudit#solo`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    const when = (predicate, ...args) => page.waitForFunction(predicate, { polling: 35 }, ...args);
    await when(() => window.__soloTest && window.__graphicsAudit && window.__centralCityAudit?.ready && window.__phase2Environment?.ready);
    await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
    await when(() => window.__graphicsAudit.royalTokens().filter(token => token.asset).length === 4 &&
      window.__graphicsAudit.islands().islands.every(island => island.statueDraws > 0));
    await wait(1950);
    const initial = await page.evaluate(() => ({ atMs: performance.now(), shader: window.__v10.shader,
      longTasks: window.__v10.tasks, metadata: window.__graphicsAudit.metadata(),
      focused: document.hasFocus(), visibility: document.visibilityState }));
    if (expectedRenderer) assert.ok(initial.metadata.renderer.includes(expectedRenderer), initial.metadata.renderer);
    console.log(JSON.stringify({ label, round, renderer: initial.metadata.renderer, focused: initial.focused }));
    const camera = (position, target) => page.evaluate((p, t) => window.__graphicsAudit.camera(p, t), position, target);
    const measure = async (action, duration = windowMs) => {
      await page.evaluate(() => window.__v10.start());
      const start = performance.now();
      await action?.();
      await wait(Math.max(0, duration - (performance.now() - start)));
      return page.evaluate(() => window.__v10.stop());
    };
    const render = async () => page.evaluate(() => new Promise(resolve => {
      const unsubscribe = window.__graphicsAudit.observeRender(() => { unsubscribe(); resolve(); });
    }));
    const visitOrientalAvenue = async (track = false) => {
      await page.evaluate(() => {
        window.__soloTest.fixture('arcade-evolution');
        window.__soloTest.setSpeed(1);
      });
      await when(() => document.querySelector('.fantasy-roll:enabled'));
      await page.evaluate(track => {
        if (track) {
          const measure = window.__v10;
          window.__v10Turn = new Promise(resolve => {
            const phases = {};
            let previous;
            const stop = window.__soloTest.observeTurn(({ phase }) => {
              if (phase === previous) return;
              if (previous === 'ROLLING' || previous === 'MOVING') phases[previous] = measure.stop();
              previous = phase;
              if (phase === 'ROLLING' || phase === 'MOVING') measure.start();
              if (phase === 'LANDED_ACTION') {
                stop();
                Promise.all([phases.ROLLING, phases.MOVING]).then(([ROLLING, MOVING]) => resolve({ ROLLING, MOVING }));
              }
            });
          });
        }
        const random = Math.random, faces = [2, 4];
        try {
          Math.random = () => faces.length ? (faces.shift() - .5) / 6 : random();
          document.querySelector('.fantasy-roll').click();
        } finally { Math.random = random; }
      }, track);
      await when(() => window.__soloTest.state().turnPhase === 'LANDED_ACTION');
    };
    const workloads = {};
    if (warmDice) {
      // Compile roll and token materials outside the measured windows on both builds.
      await visitOrientalAvenue();
      await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
      await wait(900);
    }
    await camera(...overview);
    await page.mouse.move(7, 7);
    await render();
    workloads.idle = await measure();

    const beforeOrbit = workloads.idle.metadata.camera;
    const replayCamera = async kind => {
      await camera(...overview);
      await page.mouse.move(1010, 540);
      if (kind === 'orbit') await page.mouse.down();
      const result = await page.evaluate(async (kind, duration) => {
        const canvas = document.querySelector('canvas[data-engine]');
        const step = kind === 'orbit' ? 16 : 110;
        const steps = Math.floor(duration / step);
        window.__v10.start();
        const start = performance.now();
        for (let i = 1; i <= steps; i++) {
          await new Promise(resolve => setTimeout(resolve, Math.max(0, start + i * step - performance.now())));
          const event = kind === 'orbit'
            ? new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', pointerId: 1, buttons: 1,
              clientX: 1010 + Math.round(115 * Math.sin(.04 * i)), clientY: 540 + Math.round(24 * Math.sin(.024 * i)) })
            : new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: i % 8 < 4 ? -120 : 120,
              clientX: 1010, clientY: 540 });
          canvas.dispatchEvent(event);
        }
        return window.__v10.stop();
      }, kind, windowMs);
      if (kind === 'orbit') await page.mouse.up();
      await page.mouse.move(7, 7);
      return result;
    };
    workloads.orbit = extended ? await replayCamera('orbit') : await measure(async () => {
      await page.mouse.move(1010, 455);
      await page.mouse.down();
      for (let i = 1; i <= 24; i++) {
        await page.mouse.move(1010 - 7 * i, 455 + 2 * i);
        await wait(40);
      }
      await page.mouse.up();
      for (const deltaY of [-160, -160, 160, 160]) {
        await page.mouse.wheel({ deltaY });
        await wait(150);
      }
      await page.mouse.move(7, 7);
    });
    assert.notDeepEqual(workloads.orbit.metadata.camera.position, beforeOrbit.position, 'Orbit input moved the camera');
    if (extended) workloads.zoom = await replayCamera('zoom');
    await wait(500);
    await camera(...overview);

    await page.evaluate(ids => {
      const snapshot = window.__soloTest.fixture('arcade-gallery');
      // The fixture returns the active property map. Expand it synchronously
      // before React commits the fixture, with one developed lot per street.
      ids.forEach((id, i) => Object.assign(snapshot.properties[id], { ownerId: i % 4, developmentLevel: i % 3 + 1 }));
    }, streets);
    await when(count => window.__graphicsAudit.arcade().buildings.filter(building => building.source !== 'fallback').length === count, streets.length);
    await render();
    workloads.lateGame = await measure();

    const showSettings = '[aria-label="Game Settings & New Game"]';
    const closeSettings = '[aria-label="Close settings"]';
    const beforePopup = requests.length;
    const canvas = await page.$('canvas');
    workloads.popup = await measure(async () => {
      for (let i = 0; i < 3; i++) {
        await page.click(showSettings);
        await page.waitForSelector('dialog[open].setup-modal', { visible: true });
        await wait(220);
        await page.click(closeSettings);
        await page.waitForSelector('dialog[open].setup-modal', { hidden: true });
      }
    }, 2600);
    assert.ok(await canvas.evaluate(element => element.isConnected), 'Popup kept the same canvas');
    assert.equal(requests.length, beforePopup, 'Popup issued no additional GLB requests');

    const turns = [];
    for (let index = 0; index < rollSamples; index++) {
      await visitOrientalAvenue(true);
      turns.push(await page.evaluate(() => window.__v10Turn));
    }
    workloads.dice = combine(turns.map(turn => turn.ROLLING));
    workloads.token = combine(turns.map(turn => turn.MOVING));
    assert.equal(await page.evaluate(() => window.__soloTest.state().players[0].position), 6);

    const upgrades = [];
    for (let index = 0; index < constructionSamples; index++) {
      if (index > 0) await visitOrientalAvenue();
      await page.evaluate(() => [...document.querySelectorAll('.action-tray button')]
        .find(button => button.textContent.trim() === 'Build').click());
      await when(() => document.querySelector('.evolution-footer button')?.textContent.includes('Buy'));
      await page.click('.evolution-footer button');
      await when(() => window.__graphicsAudit.arcade().buildings.some(building => building.level === 0 && building.source !== 'fallback'));
      await when(() => document.querySelector('.evolution-footer button')?.textContent.includes('House'));
      upgrades.push(await measure(async () => {
        await page.click('.evolution-footer button');
        await when(() => window.__graphicsAudit.arcade().buildings.some(building => building.level === 1 && building.source !== 'fallback'));
      }, 1300));
      assert.equal(await page.evaluate(() => window.__soloTest.state().players[0].money), 1350);
    }
    workloads.construction = combine(upgrades);

    const fixtureClassic = () => page.evaluate(() => {
      const { properties } = window.__soloTest.fixture('hotel');
      [[1, 3], [6, 8, 9], [11, 13, 14], [16, 18, 19]].forEach((group, index) => {
        group.forEach(id => Object.assign(properties[id], { ownerId: index % 3, houses: index === 3 ? 5 : 4 }));
      });
    });
    const classicReady = () => when(() => window.__graphicsAudit.actors().buildings.reduce((count, plot) => count + (plot.models ?? 0), 0) === 35);
    await fixtureClassic();
    await classicReady();
    await wait(950);
    await camera(...overview);
    await render();
    workloads.classicLateGame = await measure();

    const residency = [];
    if (extended) {
      const snapshotResources = () => page.evaluate(() => {
        const { memory, allocationEstimates, programs } = window.__graphicsAudit.metadata();
        return { memory, allocationEstimates, programs };
      });
      residency.push(await snapshotResources());
      for (let cycle = 0; cycle < 2; cycle++) {
        await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
        await render();
        await fixtureClassic();
        await classicReady();
        await render();
        residency.push(await snapshotResources());
      }
    }
    const memory = await page.metrics();
    const shader = await page.evaluate(() => window.__v10.shader);
    const resources = await page.evaluate(() => window.__v10.resources);
    const summaries = Object.fromEntries(Object.entries(workloads).map(([name, sample]) => [name, summarize(sample, name)]));
    console.log(JSON.stringify({ label, round, renderer: initial.metadata.renderer,
      gpuTimer: initial.metadata.gpuTimerAvailable, shader, summaries }));
    assert.deepEqual(errors, []);
    return { label, round, initial, shader, resources, memory, residency, requests, errors, summaries, workloads };
  } finally {
    await context.close();
  }
}

const report = { startedAt: new Date().toISOString(), conditions: { quality, viewport, motion: 'normal', seed: 10425058, software, warmDice, rollSamples, constructionSamples,
  extended, windowMs, gpuMode, headless, angle, adapter,
  browser: await browser.version(), node: process.version, platform: os.platform(), cpu: os.cpus()[0].model,
  logicalCores: os.cpus().length, ramBytes: os.totalmem(), urls }, runs: [] };
const reportPath = join(output, `${baselineOnly ? 'baseline' : 'benchmark'}-${quality}.json`);
const saveReport = () => writeFile(reportPath, JSON.stringify(report) + '\n');
try {
  await mkdir(output, { recursive: true });
  for (let round = 1; round <= (baselineOnly ? 1 : rounds); round++) {
    const order = baselineOnly ? ['before'] : round % 2 ? ['before', 'after'] : ['after', 'before'];
    for (const label of order) report.runs.push(await run(label, round));
    if (!baselineOnly) {
      const [first, second] = report.runs.slice(-2);
      for (const field of ['renderer', 'viewport', 'drawingBuffer', 'dpr']) {
        assert.deepEqual(first.initial.metadata[field], second.initial.metadata[field], `Matched ${field}`);
      }
      assert.deepEqual(first.workloads.idle.metadata.camera, second.workloads.idle.metadata.camera, 'Matched idle camera pose');
    }
    await saveReport();
  }
} catch (error) {
  report.failure = error.stack;
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await saveReport();
}
