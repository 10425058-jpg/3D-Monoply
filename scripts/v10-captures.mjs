import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const quality = process.env.V10_QUALITY ?? 'balanced';
const output = join(process.env.V10_OUTPUT ?? 'docs/v10-performance/evidence', 'captures', quality);
const builds = {
  before: process.env.V10_BASELINE_URL ?? 'http://127.0.0.1:4270',
  after: process.env.V10_CANDIDATE_URL ?? 'http://127.0.0.1:4271',
};
const v23 = process.argv.includes('--v23');
const viewport = { width: v23 ? 1920 : 1440, height: v23 ? 1080 : 900, deviceScaleFactor: 1 };
const streets = [1, 3, 6, 8, 9, 11, 13, 14, 16, 18, 19, 21, 23, 24, 26, 27, 29, 31, 32, 34, 37, 39];
const matchedShadowCache = process.argv.includes('--matched-shadow-cache');
const headless = process.env.V10_HEADED !== '1';
const args = process.env.V10_SOFTWARE === '1' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
if (process.env.V10_ANGLE && !args.length) args.push('--enable-gpu', '--use-gl=angle', `--use-angle=${process.env.V10_ANGLE}`);
if (process.env.GPU_ADAPTER_LUID) args.push(`--use-adapter-luid=${process.env.GPU_ADAPTER_LUID}`);
if (!headless) args.push('--window-size=1500,1020');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless, args,
});

async function captureBuild(label, url) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await mkdir(join(output, label), { recursive: true });
    await page.setViewport(viewport);
    await page.bringToFront();
    await page.evaluateOnNewDocument((tier, matchedShadowCache) => {
      localStorage.setItem('monopoly-graphics-quality', tier);
      localStorage.setItem('monopoly-audio-muted', 'true');
      let seed = 10425058;
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };

      // Drive the real presentation callbacks at matched timestamps in both
      // builds. Only the two Solo turn timer durations use this clock.
      let now = 1000, nextHandle = -1;
      let scriptTurn = false;
      const timers = new Map();
      performance.now = () => now;
      const nativeSetTimeout = window.setTimeout.bind(window);
      const nativeClearTimeout = window.clearTimeout.bind(window);
      window.setTimeout = (callback, delay, ...args) => {
        if (!scriptTurn || (delay !== 680 && delay !== 155)) return nativeSetTimeout(callback, delay, ...args);
        const id = nextHandle--;
        timers.set(id, { at: now + delay, call: () => callback(...args) });
        return id;
      };
      window.clearTimeout = id => { if (!timers.delete(id)) nativeClearTimeout(id); };

      const targets = new WeakMap();
      let offscreenDepthClears = 0, screenDepthClears = 0;
      const gl = WebGL2RenderingContext.prototype;
      if (matchedShadowCache) {
        const getExtension = gl.getExtension;
        gl.getExtension = function (name) {
          return name === 'EXT_disjoint_timer_query_webgl2' ? null : getExtension.call(this, name);
        };
      }
      const glyphShaders = new WeakSet(), glyphPrograms = new WeakSet(), currentPrograms = new WeakMap();
      let upgradeLabelDraws = 0;
      const shaderSource = gl.shaderSource;
      gl.shaderSource = function (shader, source) {
        if (source.includes('uTroikaSDFTexture')) glyphShaders.add(shader);
        return shaderSource.call(this, shader, source);
      };
      const attachShader = gl.attachShader;
      gl.attachShader = function (program, shader) {
        if (glyphShaders.has(shader)) glyphPrograms.add(program);
        return attachShader.call(this, program, shader);
      };
      const useProgram = gl.useProgram;
      gl.useProgram = function (program) {
        currentPrograms.set(this, program);
        return useProgram.call(this, program);
      };
      const drawInstances = gl.drawElementsInstanced;
      const deletedBuffers = new WeakSet();
      const vertexArrays = new WeakMap();
      let vao, arrayBuffer, staleInstanceDraws = 0;
      if (location.search.includes('v23Capture')) {
        const bindVertexArray = gl.bindVertexArray;
        gl.bindVertexArray = function (vertexArray) {
          vao = vertexArray;
          return bindVertexArray.call(this, vertexArray);
        };
        const bindBuffer = gl.bindBuffer;
        gl.bindBuffer = function (target, buffer) {
          if (target === this.ARRAY_BUFFER) arrayBuffer = buffer;
          return bindBuffer.call(this, target, buffer);
        };
        const deleteBuffer = gl.deleteBuffer;
        gl.deleteBuffer = function (buffer) {
          if (buffer) deletedBuffers.add(buffer);
          return deleteBuffer.call(this, buffer);
        };
        const vertexAttribPointer = gl.vertexAttribPointer;
        gl.vertexAttribPointer = function (location, ...args) {
          if (vao) {
            let attributes = vertexArrays.get(vao);
            if (!attributes) vertexArrays.set(vao, attributes = new Map());
            attributes.set(location, arrayBuffer);
          }
          return vertexAttribPointer.call(this, location, ...args);
        };
      }
      gl.drawElementsInstanced = function (mode, count, type, offset, instances) {
        // The $50 upgrade has four glyphs, including the sign. The earlier
        // $100 land purchase uses five, so that draw cannot satisfy the gate.
        if (instances === 4 && glyphPrograms.has(currentPrograms.get(this))) upgradeLabelDraws++;
        if (vao && [...vertexArrays.get(vao)?.values() ?? []].some(buffer => deletedBuffers.has(buffer))) staleInstanceDraws++;
        return drawInstances.call(this, mode, count, type, offset, instances);
      };
      const bind = gl.bindFramebuffer;
      gl.bindFramebuffer = function (target, buffer) {
        if (target === this.FRAMEBUFFER || target === this.DRAW_FRAMEBUFFER) targets.set(this, buffer);
        return bind.call(this, target, buffer);
      };
      const clear = gl.clear;
      gl.clear = function (mask) {
        if (mask & this.DEPTH_BUFFER_BIT) {
          if (targets.get(this)) offscreenDepthClears++;
          else screenDepthClears++;
        }
        return clear.call(this, mask);
      };

      window.__v10Capture = {
        scriptTurn() { scriptTurn = true; },
        shadowPasses: () => offscreenDepthClears,
        screenClears: () => screenDepthClears,
        upgradeLabelDraws: () => upgradeLabelDraws,
        staleInstanceDraws: () => staleInstanceDraws,
        frame(delta, capture) {
          const target = now + delta;
          for (const [id, timer] of timers) {
            if (timer.at > target) continue;
            now = timer.at;
            timers.delete(id);
            timer.call();
          }
          now = target;
          return new Promise(resolve => {
            const unsubscribe = window.__graphicsAudit.observeRender(() => {
              unsubscribe();
              resolve(capture ? document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1] : null);
            });
          });
        },
      };
    }, quality, matchedShadowCache);

    await page.goto(`${url}/?soloTest&graphicsAudit${v23 ? '&v23Capture' : ''}#solo`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    const when = (predicate, ...args) => page.waitForFunction(predicate, { timeout: 90000, polling: 35 }, ...args);
    const frame = (delta = 0) => page.evaluate(tick => window.__v10Capture.frame(tick, false), delta);
    const camera = (p, t) => page.evaluate((position, target) => window.__graphicsAudit.camera(position, target, true), p, t);
    const shadowPasses = () => page.evaluate(() => window.__v10Capture.shadowPasses());
    const report = { images: {}, shadowPasses: {} };
    const shot = async name => {
      await frame();
      const png = await page.evaluate(() => window.__v10Capture.frame(0, true));
      await writeFile(join(output, label, `${name}.png`), Buffer.from(png, 'base64'));
      report.images[name] = await page.evaluate(() => {
        const { camera, viewport, dpr, renderer } = window.__graphicsAudit.metadata();
        return { camera, viewport, dpr, renderer, time: performance.now(), phase: window.__soloTest.state().turnPhase,
          waterfalls: window.__graphicsAudit.environment().waterfalls,
          fountain: window.__centralCityAudit.snapshot().motion['royal-fountain-water'] };
      });
    };
    const scanShadows = async (name, changes) => {
      const before = await shadowPasses();
      await changes();
      report.shadowPasses[name] = (await shadowPasses()) - before;
    };

    await when(() => window.__soloTest && window.__graphicsAudit && window.__centralCityAudit?.ready && window.__phase2Environment?.ready);
    await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
    await when(() => window.__graphicsAudit.royalTokens().filter(token => token.asset && token.tile === 0).length === 4 &&
      window.__graphicsAudit.islands().islands.every(island => island.statueDraws > 0));
    // Finish the ordinary opening move while the environment runs at the same time in both builds.
    for (let i = 0; i < 34; i++) await frame(100);
    await scanShadows('stationary', async () => { for (let i = 0; i < 4; i++) await frame(30); });
    await shot('01-overview');
    await scanShadows('camera-only', async () => {
      await camera([11, 12, 15], [0, 2.2, -1]);
      await frame(30);
      await frame(30);
    });
    await shot('02-castle');
    if (v23) {
      for (const [name, eye, target] of [
        ['east', [25, 5, 8], [16, 0, 0]], ['west', [-25, 5, 8], [-16, 0, 0]],
        ['north', [6, 5, -25], [0, 0, -16]], ['south', [6, 5, 25], [0, 0, 16]],
        ['fountain', [2.4, 6.9, 10.7], [0, .95, 2.86]],
      ]) { await camera(eye, target); await shot(name); }
    }
    await camera([13, 15, 18], [9.6, .4, 9.6]);
    await shot('03-tokens-on-go');
    await camera([-7, -10, 9], [-30, -30, -18]);
    await shot('04-floating-islands-waterfalls');

    await page.evaluate(() => window.__soloTest.fixture('arcade-gallery'));
    await when(() => window.__graphicsAudit.arcade().buildings.filter(model => model.source !== 'fallback').length === 4);
    await page.evaluate(ids => {
      const snapshot = window.__soloTest.fixture('arcade-gallery');
      ids.forEach((id, i) => Object.assign(snapshot.properties[id], { ownerId: i % 4, developmentLevel: i % 3 + 1 }));
    }, streets);
    await when(count => window.__graphicsAudit.arcade().buildings.filter(model => model.source !== 'fallback').length === count, streets.length);
    await camera([0, 32, 32], [0, .5, 0]);
    await shot('08-late-game');

    await page.evaluate(() => { window.__soloTest.fixture('arcade-evolution'); window.__soloTest.setSpeed(1); });
    if (v23) await when(() => document.querySelector('.monopoly-app:not([inert]) .fantasy-roll:enabled'));
    await frame();
    await camera([6, 7, 14], [0, .8, 4.2]);
    await page.evaluate(() => {
      window.__v10Capture.scriptTurn();
      const random = Math.random, faces = [2, 4];
      try {
        Math.random = () => faces.length ? (faces.shift() - .5) / 6 : random();
        document.querySelector('.fantasy-roll').click();
      } finally { Math.random = random; }
    });
    await scanShadows('dice', async () => { for (let i = 0; i < 4; i++) await frame(70); });
    assert.equal(await page.evaluate(() => window.__soloTest.state().turnPhase), 'ROLLING');
    await shot('05-dice-rolling');
    await camera([9, 7, 21], [6, .5, 9.6]);
    await scanShadows('movement', async () => { for (let i = 0; i < 7; i++) await frame(70); });
    assert.equal(await page.evaluate(() => window.__soloTest.state().turnPhase), 'MOVING');
    await shot('06-token-moving');
    for (let i = 0; i < 10; i++) await frame(95);
    assert.equal(await page.evaluate(() => window.__soloTest.state().players[0].position), 6);
    await page.evaluate(() => [...document.querySelectorAll('.action-tray button')]
      .find(button => button.textContent.trim() === 'Build').click());
    await when(() => document.querySelector('.evolution-footer button')?.textContent.includes('Buy'));
    await page.evaluate(() => document.querySelector('.evolution-footer button').click());
    await when(() => document.querySelector('.evolution-footer button')?.textContent.includes('House'));
    if (v23) await when(() => window.__graphicsAudit.arcade().buildings.some(building => building.spaceId === 6 && building.level === 0));
    if (v23) {
      await camera([-2, 6, 17], [-3.5, .5, 9.9]);
      await frame(100); await frame(100); await frame(80);
      await shot('property-purchase');
      // Capture the upgrade in isolation after the land-purchase presentation has finished.
      for (let i = 0; i < 18; i++) await frame(100);
    }
    if (v23) report.beforeUpgradeStaleDraws = await page.evaluate(() => window.__v10Capture.staleInstanceDraws());
    await camera([-2, 6, 17], [-3.5, .5, 9.9]);
    await page.evaluate(() => document.querySelector('.evolution-footer button').click());
    await when(() => window.__graphicsAudit.arcade().construction.some(entry => entry.level === 1));
    if (v23) {
      // The visual event and the instanced building commit through separate React updates.
      // Start advancing the test clock once both are rendering the initial construction pose.
      await when(() => window.__graphicsAudit.arcade().buildings.some(building =>
        building.spaceId === 6 && building.level === 1 && building.scale[1] < .2));
    }
    if (!matchedShadowCache) {
      // The original V10 board displayed the upgrade cost in a Troika label.
      await when(() => window.__v10Capture.upgradeLabelDraws() > 0);
      report.upgradeLabelRendered = true;
    }
    await scanShadows('construction', async () => { for (let i = 0; i < 4; i++) await frame(70); });
    assert.equal(await page.evaluate(() => window.__soloTest.state().properties[6].developmentLevel), 1);
    if (matchedShadowCache) report.upgradeTransfers = await page.evaluate(() => window.__graphicsAudit.islands().transactions);
    await shot('07-property-construction');
    if (v23) {
      report.afterUpgradeStaleDraws = await page.evaluate(() => window.__v10Capture.staleInstanceDraws());
      report.images['07-property-construction'].effects = await page.evaluate(() => ({
        ...window.__graphicsAudit.arcade(), coins: window.__graphicsAudit.islands().flights,
        cues: window.__graphicsAudit.cues(),
      }));
      const notice = '.match-notice:not([aria-hidden="true"]) .royal-notification:has(img)';
      await when(sel => document.querySelector(sel)?.querySelector('img')?.naturalWidth > 0, notice);
      await page.addStyleTag({content:'.match-notice, .match-notice * { animation-duration: 0s !important; transition-duration: 0s !important }'});
      // When a faster build advances the mocked performance.now() clock ahead of
      // document.timeline.currentTime, Framer Motion's finite WAAPI entrance on
      // .match-notice starts in the future. Finish finite entrance animations so
      // both builds capture the settled Seraphina panel.
      await page.evaluate(sel => {
        const host = document.querySelector(sel)?.closest('.match-notice');
        host?.getAnimations().forEach(animation => {
          if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
        });
      }, notice);
      const panel = await page.$(notice);
      await panel.screenshot({path:join(output,label,'seraphina.png')});
      report.images.seraphina = await page.$eval(notice, el=>({text:el.textContent,topic:el.dataset.topic,
        portrait:el.querySelector('img').getAttribute('src'),time:performance.now()}));
      await panel.dispose();

      // Reload this same house on an independent batch. The stock app can
      // report the correct transforms but still bind the previous land buffers
      // during an upgrade. The fresh batch gives a separate art comparison.
      await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
      await when(() => window.__graphicsAudit.arcade().buildings.length === 0);
      await frame();
      await page.evaluate(() => {
        const { properties } = window.__soloTest.fixture('arcade-gallery-empty');
        Object.assign(properties[6], { ownerId: 0, developmentLevel: 1 });
      });
      await when(() => window.__graphicsAudit.arcade().buildings.some(building =>
        building.spaceId === 6 && building.level === 1 && building.scale[1] > .99));
      await camera([-2, 6, 17], [-3.5, .5, 9.9]);
      await shot('settled-house');
    }

    await page.evaluate(() => {
      const { properties } = window.__soloTest.fixture('hotel');
      [[1, 3], [6, 8, 9], [11, 13, 14], [16, 18, 19]].forEach((group, index) => {
        group.forEach(id => Object.assign(properties[id], { ownerId: index % 3, houses: index === 3 ? 5 : 4 }));
      });
    });
    await when(() => window.__graphicsAudit.actors().buildings.reduce((count, plot) => count + (plot.models ?? 0), 0) === 35);
    for (let i = 0; i < 4; i++) await frame(80);
    await camera([7, 7, 20], [1, .5, 10]);
    await shot('09-classic-houses-hotels');

    if (matchedShadowCache) {
      await camera([44, -12, 43], [45.5, -29.5, -7]);
      await shot('10-sunset-horizon');
      await camera([14, -31, 28], [0, -77, -7]);
      await shot('11-volume-through-cloud-deck');
    }

    await scanShadows('landmark', async () => {
      await page.evaluate(() => window.__centralCityAudit.previewLevel(5));
      await when(() => window.__centralCityAudit.snapshot().level === 5);
      await frame(30);
    });

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(150);
    const hiddenClears = await page.evaluate(() => window.__v10Capture.screenClears());
    await wait(350);
    report.hiddenFrames = (await page.evaluate(() => window.__v10Capture.screenClears())) - hiddenClears;
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await frame(20);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ label, quality, ...report.shadowPasses }));
    return report;
  } finally {
    await context.close();
  }
}

async function compareImages(names) {
  const page = await browser.newPage();
  try {
    const result = {};
    for (const name of names) {
      const images = await Promise.all(['before', 'after'].map(label => readFile(join(output, label, `${name}.png`))));
      const hash = image => createHash('sha256').update(image).digest('hex');
      const hashes = images.map(hash);
      const differences = hashes[0] === hashes[1] ? { changedPixels: 0, aboveThree: 0, maxChannelDelta: 0, largestRegion: 0, pixels: null } :
        await page.evaluate(async ([before, after]) => {
          async function pixels(base64) {
            const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
            const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(bitmap, 0, 0);
            return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
          }
          const a = await pixels(before), b = await pixels(after);
          if (a.width !== b.width || a.height !== b.height) throw Error('Screenshot sizes differ');
          const marked = new Set();
          const bounds = [1, 1, 0, 0];
          let changedPixels = 0, maxChannelDelta = 0;
          for (let i = 0; i < a.data.length; i += 4) {
            const delta = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]),
              Math.abs(a.data[i + 2] - b.data[i + 2]));
            if (delta !== 0) changedPixels++;
            if (delta > 3) {
              const at = i / 4;
              marked.add(at);
              const x = at % a.width / a.width, y = Math.floor(at / a.width) / a.height;
              bounds[0] = Math.min(bounds[0], x);
              bounds[1] = Math.min(bounds[1], y);
              bounds[2] = Math.max(bounds[2], x);
              bounds[3] = Math.max(bounds[3], y);
            }
            maxChannelDelta = Math.max(maxChannelDelta, delta);
          }
          const aboveThree = marked.size;
          let largestRegion = 0;
          for (const first of marked) {
            const queue = [first];
            marked.delete(first);
            for (const at of queue) {
              if (at % a.width && marked.delete(at - 1)) queue.push(at - 1);
              if ((at + 1) % a.width && marked.delete(at + 1)) queue.push(at + 1);
              if (marked.delete(at - a.width)) queue.push(at - a.width);
              if (marked.delete(at + a.width)) queue.push(at + a.width);
            }
            largestRegion = Math.max(largestRegion, queue.length);
          }
          return { changedPixels, aboveThree, maxChannelDelta, largestRegion, bounds, pixels: a.width * a.height };
        }, images.map(image => image.toString('base64')));
      result[name] = { hashes, ...differences };
    }
    return result;
  } finally {
    await page.close();
  }
}

try {
  const [before, after] = [await captureBuild('before', builds.before), await captureBuild('after', builds.after)];
  const pixels = await compareImages(Object.keys(before.images));
  const stockStaleDraws = before.afterUpgradeStaleDraws - before.beforeUpgradeStaleDraws;
  const candidateStaleDraws = after.afterUpgradeStaleDraws - after.beforeUpgradeStaleDraws;
  if (v23) assert.equal(candidateStaleDraws, 0, 'The upgrade must draw with live instance buffers');
  if (v23 && stockStaleDraws > 0 && candidateStaleDraws === 0) {
    const construction = pixels['07-property-construction'];
    const [left, top, right, bottom] = construction.bounds ?? [1, 1, 0, 0];
    if (left >= .56 && top >= .31 && right <= .74 && bottom <= .48)
      construction.baselineIssue = 'Stock build drew deleted instance buffers in the Crystal Lake plot';
  }
  await writeFile(join(output, 'conditions.json'), JSON.stringify({ quality, before, after, pixels }, null, 2) + '\n');
  assert.deepEqual(after.images, before.images, 'Matched camera, actual drawable size, game phase and animation times in every pair');
  assert.equal(after.hiddenFrames, 0, 'No scene draws while the tab is hidden');
  console.log(JSON.stringify({ quality, pixels: Object.fromEntries(Object.entries(pixels).map(([name, { changedPixels, aboveThree, maxChannelDelta }]) =>
    [name, { changedPixels, aboveThree, maxChannelDelta }])) }));
  for (const [name, differences] of Object.entries(pixels)) {
    if (v23 && differences.baselineIssue) continue;
    const isolatedRasterDifferences = v23 && differences.aboveThree <= differences.pixels * .000015 && differences.largestRegion <= 3;
    assert.ok(differences.aboveThree <= 8 || isolatedRasterDifferences,
      `${name} has ${differences.aboveThree} pixels with a channel difference greater than 3`);
  }
  if (quality !== 'low') {
    if (matchedShadowCache) {
      assert.equal(before.shadowPasses.stationary, 0);
      assert.equal(before.shadowPasses['camera-only'], 0);
    } else {
      assert.ok(before.shadowPasses.stationary >= 4 && before.shadowPasses['camera-only'] >= 2);
    }
    assert.equal(after.shadowPasses.stationary, 0, 'Idle scenery animation reuses the map');
    assert.equal(after.shadowPasses['camera-only'], 0, 'Camera movement alone reuses the same world-space map');
    for (const view of quality === 'high' ? ['dice', 'movement', 'construction', 'landmark'] : ['dice', 'movement', 'landmark']) {
      assert.ok(after.shadowPasses[view] > 0, `${view} invalidates the shadow map`);
    }
  }
} finally {
  await browser.close();
}
