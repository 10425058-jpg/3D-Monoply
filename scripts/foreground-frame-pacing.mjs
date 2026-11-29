import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const urls = {
  before: process.env.PACING_BASELINE_URL ?? 'http://127.0.0.1:4370',
  after: process.env.PACING_CANDIDATE_URL ?? 'http://127.0.0.1:4371',
};
for (const url of Object.values(urls)) assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
const output = process.env.PACING_OUTPUT ?? '.cloud-gpu-phase2-evidence.local/pacing/runs';
const adapter = process.env.GPU_ADAPTER_LUID;
const expectedRenderer = process.env.PACING_EXPECT_RENDERER;
assert.ok(expectedRenderer, 'Set PACING_EXPECT_RENDERER to the requested hardware adapter name');
const quality = 'balanced';
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const pose = { position: [0, 26, 36], target: [0, .7, 0] };
const anchor = [1010, 540];
const seed = 10425058;
const rounds = Number(process.env.PACING_ROUNDS ?? 4);
const windowMs = Number(process.env.PACING_WINDOW_MS ?? 10000);
const inputSamples = Number(process.env.PACING_INPUT_SAMPLES ?? 8);
const scenarios = (process.env.PACING_SCENARIOS ?? 'idle,orbit,zoom,lateGame').split(',');
const diagnostic = process.argv.includes('--trace');
const directCompositionDisabled = process.argv.includes('--disable-direct-composition');
const controlsMs = Number(process.env.PACING_CONTROLS_MS ?? 5000);
for (const [name, value, minimum] of [['rounds', rounds, 1], ['window duration', windowMs, 1], ['input samples', inputSamples, 0], ['control duration', controlsMs, 1]]) {
  assert.ok(Number.isSafeInteger(value) && value >= minimum, `${name} must be an integer of at least ${minimum}`);
}
assert.ok(new Set(scenarios).size === scenarios.length && scenarios.every(name => ['idle', 'orbit', 'zoom', 'lateGame'].includes(name)),
  'PACING_SCENARIOS must list distinct supported workloads');
const args = ['--enable-gpu', '--use-gl=angle', '--use-angle=d3d11', '--window-size=1510,1030'];
if (adapter) args.push(`--use-adapter-luid=${adapter}`);
if (directCompositionDisabled) args.push('--disable-direct-composition');

function percentile(sorted, fraction) {
  if (!sorted.length) return null;
  const index = (sorted.length - 1) * fraction;
  const lower = Math.floor(index);
  return sorted[lower] + (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower);
}

function distribution(values) {
  const ordered = values.toSorted((a, b) => a - b);
  return { count: ordered.length, p50: percentile(ordered, .5), p95: percentile(ordered, .95), p99: percentile(ordered, .99) };
}

function cadence(times) {
  const intervals = times.slice(1).map((time, index) => time - times[index]);
  const slowest = intervals.toSorted((a, b) => b - a).slice(0, Math.ceil(intervals.length / 100));
  const buckets = { under8Ms: 0, from8To20Ms: 0, from20To50Ms: 0, over50Ms: 0 };
  for (const ms of intervals) buckets[ms < 8 ? 'under8Ms' : ms < 20 ? 'from8To20Ms' : ms < 50 ? 'from20To50Ms' : 'over50Ms']++;
  return { ...distribution(intervals), fps: intervals.length ? 1000 * intervals.length / (times.at(-1) - times[0]) : null,
    fps1Low: slowest.length ? 1000 * slowest.length / slowest.reduce((sum, ms) => sum + ms, 0) : null, buckets };
}

function summarize({ raf, submissions, longTasks, dispatch, wallMs }) {
  const ratio = submissions.length && raf.length ? submissions.length / raf.length : null;
  return { wallMs, raf: cadence(raf.map(([, start]) => start)), submissions: cadence(submissions.map(([at]) => at)),
    callbackLag: distribution(raf.map(([scheduled, start]) => start - scheduled)), cpuSubmit: distribution(submissions.map(([, cpu]) => cpu)),
    submissionsPerRaf: ratio, longTasks: longTasks.length, longestTaskMs: Math.max(0, ...longTasks.map(([, ms]) => ms)),
    replayDispatch: distribution(dispatch) };
}

function installProbe(quality, seed) {
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    localStorage.setItem('monopoly-graphics-quality', quality);
    localStorage.setItem('monopoly-audio-muted', 'true');
  }
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const webgl = WebGL2RenderingContext.prototype;
  const getExtension = webgl.getExtension;
  webgl.getExtension = function (name) {
    return name === 'EXT_disjoint_timer_query_webgl2' ? null : getExtension.call(this, name);
  };
}

// Executed in the measured document. R3F submits through its existing audit
// callback while an independent rAF callback samples the browser cadence.
async function measureDocument({ label, scenario, duration, anchor, diagnostic }) {
  const audit = window.__graphicsAudit;
  const game = !!audit;
  const raf = [], submissions = [], longTasks = [], dispatch = [], heartbeat = [];
  const observer = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) longTasks.push([entry.startTime - start, entry.duration]);
  });
  const before = { visible: document.visibilityState, focused: document.hasFocus() };
  const focusChanges = [];
  const onFocus = event => focusChanges.push([performance.now() - start, event.type, document.visibilityState, document.hasFocus()]);
  let canvasContext;
  if (scenario === 'webgl-control') {
    const canvas = document.createElement('canvas');
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    document.body.style.margin = '0';
    document.body.replaceChildren(canvas);
    canvasContext = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!canvasContext) throw new Error('The WebGL control could not create a context');
  }
  const start = performance.now();
  performance.mark(`pacing:${label}:begin`);
  observer.observe({ entryTypes: ['longtask'] });
  for (const name of ['focus', 'blur', 'visibilitychange']) window.addEventListener(name, onFocus, true);
  const stopSubmit = audit?.observeRender(({ at, renderMs }) => submissions.push([at - start, renderMs]));
  const tick = diagnostic ? setInterval(() => heartbeat.push(performance.now() - start), 12) : null;
  let request;
  function onFrame(timestamp) {
    const at = performance.now();
    raf.push([timestamp - start, at - start]);
    if (canvasContext) {
      const color = .35 + .15 * Math.sin(at * .003);
      canvasContext.clearColor(color, .28, .42, 1);
      canvasContext.clear(canvasContext.COLOR_BUFFER_BIT);
      const delivered = performance.now();
      submissions.push([delivered - start, delivered - at]);
    }
    request = requestAnimationFrame(onFrame);
  }
  request = requestAnimationFrame(onFrame);
  const delay = ms => new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));
  if (scenario === 'orbit' || scenario === 'zoom') {
    const canvas = document.querySelector('canvas[data-engine]');
    const step = scenario === 'orbit' ? 16 : 110;
    for (let i = 1; i <= Math.floor(duration / step); i++) {
      await delay(start + i * step - performance.now());
      dispatch.push(performance.now() - start - i * step);
      const event = scenario === 'orbit'
        ? new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', pointerId: 1, buttons: 1,
          clientX: anchor[0] + Math.round(115 * Math.sin(.04 * i)), clientY: anchor[1] + Math.round(24 * Math.sin(.024 * i)) })
        : new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: i % 8 < 4 ? -120 : 120, clientX: anchor[0], clientY: anchor[1] });
      canvas.dispatchEvent(event);
    }
  }
  await delay(start + duration - performance.now());
  const wallMs = performance.now() - start;
  performance.mark(`pacing:${label}:end`);
  cancelAnimationFrame(request);
  clearInterval(tick);
  stopSubmit?.();
  for (const entry of observer.takeRecords()) longTasks.push([entry.startTime - start, entry.duration]);
  observer.disconnect();
  for (const name of ['focus', 'blur', 'visibilitychange']) window.removeEventListener(name, onFocus, true);
  const after = { visible: document.visibilityState, focused: document.hasFocus() };
  return { game, wallMs, before, after, focusChanges, raf, submissions, longTasks, dispatch, heartbeat };
}

async function measureInput(page, kind, direction) {
  await page.evaluate(({ position, target }) => window.__graphicsAudit.camera(position, target), pose);
  await page.mouse.move(...anchor);
  if (kind === 'orbit') await page.mouse.down();
  await page.evaluate(({ pose, kind, direction }) => {
    const axis = ([x, y, z]) => kind === 'orbit' ? Math.atan2(x - pose.target[0], z - pose.target[2])
      : Math.hypot(x - pose.target[0], y - pose.target[1], z - pose.target[2]);
    const initial = axis(pose.position);
    window.__pacingResponse = new Promise(resolve => {
      const eventName = kind === 'orbit' ? 'pointermove' : 'wheel';
      let unsubscribe;
      const finish = value => {
        document.removeEventListener(eventName, receive, true);
        unsubscribe?.();
        clearTimeout(deadline);
        resolve(value);
      };
      function receive(event) {
        const handled = performance.now();
        unsubscribe = window.__graphicsAudit.observeRender(({ at, position }) => {
          const delta = axis(position) - initial;
          const change = kind === 'orbit' ? Math.atan2(Math.sin(delta), Math.cos(delta)) : delta;
          if (change * direction <= .00001) return;
          finish({ browserQueueMs: handled - event.timeStamp, handlerToSubmitMs: at - handled, eventToSubmitMs: at - event.timeStamp });
        });
      }
      const deadline = setTimeout(() => finish(null), 6500);
      document.addEventListener(eventName, receive, { capture: true, once: true });
    });
  }, { pose, kind, direction });
  try {
    if (kind === 'orbit') await page.mouse.move(anchor[0] - direction * 18, anchor[1] + 3);
    else await page.mouse.wheel({ deltaY: direction * 120 });
    return await page.evaluate(() => window.__pacingResponse);
  } finally {
    if (kind === 'orbit') await page.mouse.up();
  }
}

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: false, protocolTimeout: 60000, args });

try {
  const cdp = await browser.target().createCDPSession();
  const { gpu } = await cdp.send('SystemInfo.getInfo');
  const gpuRenderer = gpu.auxAttributes?.glRenderer ?? '';
  assert.ok(gpuRenderer.includes(expectedRenderer) && gpuRenderer.includes('D3D11'), gpuRenderer);
  const [page] = await browser.pages();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.evaluateOnNewDocument(installProbe, quality, seed);
  await page.bringToFront();
  const pageCdp = await page.createCDPSession();
  const { bounds } = await pageCdp.send('Browser.getWindowForTarget');
  await pageCdp.detach();
  const report = { startedAt: new Date().toISOString(), conditions: { quality, viewport, pose, anchor, seed, rounds,
    urls, windowMs, inputSamples, scenarios, diagnostic, directCompositionDisabled, adapter, expectedRenderer, chrome: await browser.version(),
    gpuRenderer, gpus: gpu.devices, featureStatus: gpu.featureStatus, bounds }, controls: {}, runs: [] };
  const save = () => writeFile(join(output, 'pacing.json'), JSON.stringify(report) + '\n');
  const trace = diagnostic ? await import('./chrome-frame-trace.mjs') : null;

  async function measure(label, scenario, duration) {
    if (!(await page.evaluate(() => document.hasFocus() && document.visibilityState === 'visible'))) {
      await page.bringToFront();
      await page.waitForFunction(() => document.hasFocus() && document.visibilityState === 'visible', { timeout: 5000 });
    }
    const action = () => page.evaluate(measureDocument, { label, scenario, duration, anchor, diagnostic });
    const measured = trace ? await trace.capture(cdp, output, label, action) : await action();
    measured.summary = summarize(measured);
    assert.equal(measured.before.visible, 'visible');
    assert.equal(measured.after.visible, 'visible');
    assert.ok(measured.before.focused && measured.after.focused, `${label} needs foreground Chrome focus`);
    assert.deepEqual(measured.focusChanges.filter(([, event, visible, focused]) => event === 'blur' || visible !== 'visible' || !focused), []);
    console.log(JSON.stringify({ label, scenario, ...measured.summary }));
    return measured;
  }

  async function control(label) {
    await page.goto('about:blank');
    await page.bringToFront();
    await wait(650);
    report.controls[label] = {
      raf: await measure(`${label}-raf`, 'raf-control', controlsMs),
      webgl: await measure(`${label}-webgl`, 'webgl-control', controlsMs),
    };
    await save();
  }

  await control('start');
  for (let round = 1; round <= rounds; round++) {
    for (const side of round % 2 ? ['before', 'after'] : ['after', 'before']) {
      await page.goto(`${urls[side]}/?soloTest&graphicsAudit#solo`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForFunction(() => window.__soloTest && window.__graphicsAudit && window.__centralCityAudit?.ready &&
        window.__phase2Environment?.ready && window.__graphicsAudit.royalTokens().filter(token => token.asset).length === 4, { polling: 120, timeout: 90000 });
      await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
      await wait(1800);
      const metadata = await page.evaluate(() => window.__graphicsAudit.metadata());
      assert.ok(metadata.renderer.includes(expectedRenderer) && metadata.renderer.includes('D3D11'), metadata.renderer);
      assert.deepEqual(metadata.drawingBuffer, [viewport.width, viewport.height]);
      assert.equal(metadata.dpr, viewport.deviceScaleFactor);
      assert.equal(metadata.gpuTimerAvailable, false);
      console.log(JSON.stringify({ side, round, renderer: metadata.renderer, fixture: 'arcade-gallery-empty' }));
      const run = { side, round, metadata, workloads: {}, input: {} };
      for (const scenario of scenarios) {
        if (scenario === 'lateGame') {
          await page.evaluate(() => window.__soloTest.fixture('arcade-gallery'));
          await wait(1800);
        }
        await page.evaluate(({ position, target }) => window.__graphicsAudit.camera(position, target), pose);
        await page.mouse.move(...(scenario === 'orbit' || scenario === 'zoom' ? anchor : [7, 7]));
        await wait(420);
        if (scenario === 'orbit') await page.mouse.down();
        try { run.workloads[scenario] = await measure(`${round}-${side}-${scenario}`, scenario, windowMs); }
        finally { if (scenario === 'orbit') await page.mouse.up(); }
      }
      if (inputSamples) {
        await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
        await wait(800);
        const sampleInput = async () => {
          const input = { orbit: [], zoom: [] };
          for (const kind of Object.keys(input)) {
            for (let index = 0; index < inputSamples; index++) {
              input[kind].push(await measureInput(page, kind, index % 2 ? 1 : -1));
            }
          }
          return input;
        };
        if (trace) {
          const label = `${round}-${side}-input`;
          const mark = suffix => page.evaluate(name => performance.mark(name).startTime, `pacing:${label}:${suffix}`);
          const measured = await trace.capture(cdp, output, label, async () => {
            await mark('begin');
            try { return { input: await sampleInput() }; }
            finally { await mark('end'); }
          });
          run.input = measured.input;
          run.inputTrace = measured.chromeTrace;
        } else {
          run.input = await sampleInput();
        }
      }
      assert.deepEqual(errors, []);
      report.runs.push(run);
      await save();
    }
  }
  await control('end');
  await cdp.detach();
} finally {
  await browser.close();
}
