import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { assertNoGameplay, observeCanvasCreation } from './menu-boundary.mjs';

const origin = process.env.V13_TEST_URL || 'http://127.0.0.1:4173';
const output = path.resolve(process.env.V13_EVIDENCE_OUT || '.online-test/v13');
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
});
const timeout = 120_000;
const worldAsset = url => /\/assets\/(models\/.*\.glb|textures\/environment\/cloud-volume-v3-.*\.png)$/.test(url);
const lowCity = '/assets/models/central-city/central-royal-district-low.glb';
const failure = page => page.waitForSelector('.kingdom-loading [role=alert]', { timeout });
const wait = (page, predicate, ...args) => page.waitForFunction(predicate, { timeout, polling: 50 }, ...args);
const ready = page => wait(page, () => document.querySelector('.monopoly-app:not([inert]) canvas') &&
  !!performance.getEntriesByName('game-loading:revealed').length);
const route = (page, hash) => page.goto(`${origin}/?graphicsAudit&soloTest#${hash}`, { waitUntil: 'domcontentloaded' });
const results = [];

async function captureLoading(page, filename) {
  await page.$eval('.kingdom-loading-art', async image => {
    await image.decode();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.screenshot({ path: path.join(output, filename) });
}

async function click(page, selector, label) {
  const button = await page.evaluateHandle((target, text) =>
    [...document.querySelectorAll(target)].find(element => element.textContent.trim() === text), selector, label);
  assert.ok(button.asElement(), `Missing ${label}`);
  await button.asElement().click();
  await button.dispose();
}

async function start(page) {
  return page.evaluate(() => {
    for (const mark of performance.getEntriesByType('mark')) {
      if (mark.name.startsWith('game-loading:')) performance.clearMarks(mark.name);
    }
    window.__v13Progress.length = 0;
    return performance.now();
  });
}

function verifyRequests(requests, quality) {
  assert.equal(new Set(requests).size, requests.length, 'Each asset URL is requested once');
  assert.ok(requests.some(url => url.endsWith(`cloud-volume-v3-${quality}.png`)));
  assert.equal(requests.filter(url => url.includes('cloud-volume-v3-')).length, 1);
  assert.equal(requests.filter(url => url.includes('/central-city/')).length, 1);
  assert.equal(requests.some(url => url.includes('Tree.glb')), quality === 'high');
  assert.equal(requests.some(url => url.includes('/arcade-properties/')), false);
  assert.ok(requests.filter(url => url.includes('/environment/')).every(url =>
    url.endsWith('.png') || url.endsWith('-distant.glb') || (quality === 'high' ? !/-(low|balanced)\.glb$/.test(url) : url.endsWith(`-${quality}.glb`))));
}

async function metrics(page, label, started, requests, { degraded = false, reduced = false } = {}) {
  await ready(page);
  const data = await page.evaluate(({ started }) => {
    const at = name => performance.getEntriesByName(`game-loading:${name}`).at(-1)?.startTime;
    const audit = window.__graphicsAudit;
    const metadata = audit.metadata();
    const relative = name => Math.round(at(name) - started);
    return {
      sceneMountedMs: relative('scene-mounted'), firstFrameSubmittedMs: relative('first-frame-submitted'),
      firstFrameReadyMs: relative('first-frame-ready'), revealedMs: relative('revealed'),
      progress: window.__v13Progress.map(({ phase, value, frameReady }) => ({ phase, value, frameReady })),
      device: { renderer: metadata.renderer, quality: metadata.quality, viewport: metadata.viewport, dpr: metadata.dpr },
      gpuResourceCounts: metadata.memory, sceneAllocationEstimates: metadata.allocationEstimates,
      decodedNetworkBytes: performance.getEntriesByType('resource')
        .filter(entry => entry.startTime >= started && /\.(glb|png)$/.test(entry.name))
        .reduce((total, entry) => total + entry.decodedBodySize, 0),
      cityReady: !!window.__centralCityAudit?.ready,
      fallbackCity: !!window.__fallbackFountainAudit,
      environmentFallbacks: audit.environment().fallbacks,
      cloudAtlasReady: !!window.__phase2Environment?.ready,
      statues: audit.islands().islands.filter(statue => statue.statueDraws).length,
      tokens: audit.royalTokens().filter(token => token.asset).length,
      lots: audit.arcade().buildings.map(building => building.source),
    };
  }, { started });
  const { JSHeapUsedSize } = await page.metrics();
  assert.ok(data.sceneMountedMs >= 0 && data.firstFrameSubmittedMs >= data.sceneMountedMs);
  assert.ok(data.firstFrameReadyMs >= data.firstFrameSubmittedMs && data.revealedMs >= data.firstFrameReadyMs);
  assert.ok(data.progress.every(sample => sample.value < 100 || sample.frameReady), '100% requires the completed WebGL frame');
  if (reduced) assert.ok(data.revealedMs - data.firstFrameReadyMs < 250, 'Reduced motion skips the reveal fade');
  else assert.ok(data.revealedMs - data.firstFrameReadyMs >= 450, 'The visible reveal fades in');
  assert.equal(data.cityReady, !degraded);
  assert.equal(data.fallbackCity, degraded);
  assert.equal(data.environmentFallbacks, 0);
  assert.equal(data.statues, 4);
  assert.equal(data.cloudAtlasReady, true);
  assert.ok(data.lots.every(source => source === 'gltf'), 'Owned lots are complete at reveal');
  const receipt = { scenario: label, ...data, jsHeapUsedBytes: JSHeapUsedSize, assetRequests: requests.length, urls: requests };
  results.push(receipt);
  console.log(`PASS ${label} · first frame ${data.firstFrameReadyMs} ms · reveal ${data.revealedMs} ms · ${requests.length} asset requests`);
  return receipt;
}

async function scenario({ quality = 'low', reduced = false, mobile = false } = {}, execute) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  try {
    await page.setViewport(mobile ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } :
      { width: 1440, height: 900, deviceScaleFactor: 1 });
    await observeCanvasCreation(page);
    if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.evaluateOnNewDocument(quality => {
      localStorage.setItem('monopoly-graphics-quality', quality);
      window.__v13Progress = [];
      const waitForFence = WebGL2RenderingContext.prototype.clientWaitSync;
      WebGL2RenderingContext.prototype.clientWaitSync = function (...args) {
        return window.__v13HoldFence ? this.TIMEOUT_EXPIRED : waitForFence.apply(this, args);
      };
      new MutationObserver(() => {
        const loader = document.querySelector('.kingdom-loading');
        const bar = loader?.querySelector('[role=progressbar]');
        if (!bar) return;
        const sample = { phase: loader.dataset.phase, value: Number(bar.getAttribute('aria-valuenow')),
          frameReady: !!performance.getEntriesByName('game-loading:first-frame-ready').length };
        const last = window.__v13Progress.at(-1);
        if (!last || last.phase !== sample.phase || last.value !== sample.value) window.__v13Progress.push(sample);
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-phase', 'aria-valuenow'] });
    }, quality);
    page.on('request', request => {
      const url = new URL(request.url()).pathname;
      if (worldAsset(url)) requests.push(url);
    });
    page.on('pageerror', error => errors.push(error.message));
    await execute(page, requests);
    assert.deepEqual(errors, [], 'No uncaught browser errors');
  } finally { await context.close(); }
}

try {
  await scenario({}, async (page, requests) => {
    await route(page, 'solo');
    const result = await metrics(page, 'cold Solo', 0, requests);
    verifyRequests(requests, 'low');
    assert.equal(result.tokens, 4);
    await page.screenshot({ path: path.join(output, 'first-board.png') });
  });

  await scenario({}, async (page, requests) => {
    await route(page, 'home');
    await wait(page, () => performance.getEntriesByType('resource').filter(entry =>
      entry.name.startsWith(location.origin) && /\.(glb|png)$/.test(entry.name)).length >= 19);
    assert.ok(requests.length > 0, 'The main menu starts decoding assets on idle');
    await assertNoGameplay(page, requests, 'Menu preload', { allowScenePreloads: true });
    await page.click('.main-menu-settings');
    await page.waitForSelector('dialog[open]');
    await click(page, 'dialog[open] button', 'Done');
    await page.waitForSelector('dialog[open]', { hidden: true });
    const preloaded = requests.length;
    let started = await start(page);
    await page.click('.main-menu-play.solo');
    await ready(page);
    verifyRequests(requests, 'low');
    assert.ok(requests.slice(preloaded).every(url => url.includes('/player-tokens/')));
    await metrics(page, 'menu-preloaded Solo', started, requests.slice(preloaded));

    await page.click('.city-solo-home');
    await page.waitForSelector('.main-menu-play.solo');
    const reused = requests.length;
    started = await start(page);
    await page.click('.main-menu-play.solo');
    await ready(page);
    assert.equal(requests.length, reused);
    await metrics(page, 'warm Solo re-entry', started, requests.slice(reused));

    const gameId = await page.evaluate(() => {
      window.__v13Canvas = document.querySelector('.monopoly-app canvas');
      return window.__soloTest.state().gameId;
    });
    await page.click('[aria-label="Game Settings & New Game"]');
    await page.waitForSelector('dialog[open].setup-modal');
    started = await start(page);
    await click(page, 'dialog[open] button', 'Restart The Game');
    await wait(page, id => window.__soloTest.state().gameId > id, gameId);
    await metrics(page, 'Solo restart', started, requests.slice(reused));
    assert.equal(requests.length, reused);
    assert.equal(await page.evaluate(() => window.__v13Canvas === document.querySelector('.monopoly-app canvas')), true);

    started = await start(page);
    await page.evaluate(() => window.__soloTest.fixture('arcade-activity'));
    await ready(page);
    const resumed = await metrics(page, 'Solo with an owned Arcade lot', started, requests.slice(reused));
    assert.deepEqual(resumed.lots, ['gltf']);
    assert.deepEqual(resumed.urls, ['/assets/models/arcade-properties/house.glb']);

    await page.evaluate(() => {
      window.__v13HoldFence = true;
      window.__soloTest.fixture('ai-opening');
    });
    await wait(page, () => document.querySelector('.kingdom-loading')?.dataset.phase === 'frame');
    assert.ok(await page.$('.monopoly-app[inert]'));
    await new Promise(resolve => setTimeout(resolve, 1100));
    assert.equal(await page.evaluate(() => window.__soloTest.state().turnPhase), 'PRE_ROLL', 'AI waits for the startup fence');
    await page.evaluate(() => { window.__v13HoldFence = false; });
    await ready(page);
    await wait(page, () => window.__soloTest.state().turnPhase !== 'PRE_ROLL');
    console.log('PASS Solo AI waits until reveal');
  });

  await scenario({ quality: 'balanced' }, async (page, requests) => {
    await page.emulateNetworkConditions({ download: 1_000_000, upload: 250_000, latency: 150 });
    await route(page, 'solo');
    await page.waitForSelector('.kingdom-loading[data-phase="assets"]');
    await wait(page, () => document.querySelector('.kingdom-loading-art')?.naturalWidth > 0);
    assert.ok(await page.$('.monopoly-app[inert]'));
    await wait(page, () => Number(document.querySelector('.kingdom-loading [role=progressbar]')?.getAttribute('aria-valuenow')) >= 28);
    await captureLoading(page, 'loading-desktop.png');
    await metrics(page, 'throttled balanced Solo', 0, requests);
    verifyRequests(requests, 'balanced');
  });

  await scenario({ quality: 'high', reduced: true, mobile: true }, async (page, requests) => {
    await page.emulateNetworkConditions({ download: 3_000_000, upload: 400_000, latency: 100 });
    await route(page, 'solo');
    await page.waitForSelector('.kingdom-loading[data-phase="assets"]');
    await wait(page, () => document.querySelector('.kingdom-loading-art')?.naturalWidth > 0);
    assert.equal(await page.evaluate(() => document.querySelector('.kingdom-loading').scrollWidth <= innerWidth), true);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.kingdom-loading-particles i')).animationName), 'none');
    await captureLoading(page, 'loading-mobile.png');
    await metrics(page, 'mobile high Solo with reduced motion', 0, requests, { reduced: true });
    verifyRequests(requests, 'high');
  });

  for (const recover of ['retry', 'fallback']) {
    await scenario({}, async (page, requests) => {
      await page.setRequestInterception(true);
      let failures = 0;
      page.on('request', request => {
        if (new URL(request.url()).pathname === lowCity && (recover === 'fallback' || failures === 0)) {
          failures++;
          void request.abort('failed');
        } else void request.continue();
      });
      await route(page, 'solo');
      await failure(page);
      assert.ok(await page.$('.monopoly-app[inert]'));
      assert.equal(await page.$('.fantasy-dock'), null);
      if (recover === 'retry') {
        const count = requests.length;
        await click(page, '.kingdom-loading button', 'Retry');
        await ready(page);
        assert.deepEqual(requests.slice(count), [lowCity]);
      } else {
        await click(page, '.kingdom-loading button', 'Use fallback scenery');
      }
      await metrics(page, `failed GLB with ${recover}`, 0, requests, { degraded: recover === 'fallback' });
      assert.equal(failures, 1);
    });
  }

  if (process.env.V13_TIMEOUT_TEST === '1') {
    await scenario({}, async (page, requests) => {
      await page.setRequestInterception(true);
      let held;
      page.on('request', request => {
        if (new URL(request.url()).pathname === lowCity) held = request;
        else void request.continue();
      });
      await route(page, 'solo');
      const issue = await failure(page);
      assert.match(await issue.evaluate(element => element.textContent), /longer than expected/);
      assert.equal(await page.$('.kingdom-loading button:nth-child(3)'), null);
      assert.ok(await page.$('.monopoly-app[inert]'));
      await click(page, '.kingdom-loading button', 'Retry');
      await held.continue();
      await ready(page);
      verifyRequests(requests, 'low');
      await metrics(page, 'timed-out request recovered without duplication', 0, requests);
    });
  }
} finally {
  await writeFile(path.join(output, 'loading-results.json'), JSON.stringify(results, null, 2));
  await browser.close();
}
