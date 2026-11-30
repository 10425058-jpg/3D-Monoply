// Paired production-build captures. Both origins must run against disposable databases.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { io } from 'socket.io-client';

const origins = {
  before: process.env.V14_BASELINE_URL ?? 'http://127.0.0.1:5176',
  after: process.env.V14_TEST_URL ?? 'http://127.0.0.1:5177',
};
for (const origin of Object.values(origins)) {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname));
}
const output = process.env.V14_EVIDENCE_OUT ?? '.online-test/v14-hud';
const quality = 'balanced';
const warmupMs = Number(process.env.V14_WARMUP_MS ?? 2000);
const sampleMs = Number(process.env.V14_SAMPLE_MS ?? 5000);
const rounds = Number(process.env.V14_ROUNDS ?? 2);
assert.ok(warmupMs >= 1000 && sampleMs >= 1000 && Number.isSafeInteger(rounds) && rounds > 0);
const formats = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const mobileOnly = process.argv.includes('--mobile-only');
const selectedFormats = mobileOnly ? ['mobile'] : Object.keys(formats);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const hudSelectors = ['.kingdom-brand', '.fantasy-roll', '.royal-utility', '.action-tray', '.dock-action'];
const errors = [];
const sockets = [];
const samples = [];
const dimensions = {};
const suffix = randomUUID().slice(0, 5);
const users = ['Ada', 'Ben', 'Cleo', 'Dev'].map(name => {
  const username = `${name}_${suffix}`;
  return { username, email: `${username}@example.test`, password: randomUUID() };
});

async function api(origin, method, path, body, token) {
  const response = await fetch(`${origin}/api/v1${path}`, {
    method, signal: AbortSignal.timeout(15000),
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  assert.ok(response.ok, `${method} ${path} returned ${response.status} (${result.error?.code ?? 'unknown'})`);
  return result.data;
}

async function startMatch(origin) {
  const accounts = [];
  for (const user of users) accounts.push(await api(origin, 'POST', '/auth/register', user));
  const host = accounts[0].accessToken;
  const { room, inviteCode } = await api(origin, 'POST', '/rooms', { mapId: 'central-castle', maxPlayers: 4, isPrivate: true }, host);
  for (const guest of accounts.slice(1)) {
    await api(origin, 'POST', `/rooms/${room.roomId}/join`, { inviteCode }, guest.accessToken);
    await api(origin, 'PATCH', `/rooms/${room.roomId}/ready`, { isReady: true }, guest.accessToken);
  }
  const { matchId } = await api(origin, 'POST', `/rooms/${room.roomId}/start`, { rulesetId: 'mini-v1', contentVersion: 'central-castle@1' }, host);
  for (const account of accounts) {
    // Hold real opponent presence while the foreground browser measures a single 3D canvas.
    const socket = io(`${origin}/game`, { autoConnect: false, auth: { token: account.accessToken } });
    sockets.push(socket);
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
      socket.connect();
    });
    assert.equal((await socket.timeout(8000).emitWithAck('match:join', { matchId })).ok, true);
  }
  return matchId;
}

function percentile(rows, key, fraction) {
  const values = rows.map(row => row[key]).filter(value => value !== null).sort((a, b) => a - b);
  return values[Math.min(values.length - 1, Math.floor(values.length * fraction))] ?? null;
}

async function capture(browser, { mode, side, format, round, matches }) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  try {
    const origin = origins[side];
    await page.setViewport(formats[format]);
    await page.evaluateOnNewDocument(tier => {
      localStorage.setItem('monopoly-graphics-quality', tier);
      let seed = 10425058;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    }, quality);
    page.on('pageerror', error => errors.push(error.message));
    if (mode === 'online') {
      await page.goto(`${origin}/#online/lobby`, { waitUntil: 'domcontentloaded' });
      assert.ok(await page.evaluate(async ({ email, password }) => (await fetch('/api/v1/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
      })).ok, users[0]));
    }
    const route = mode === 'solo' ? 'solo' : `online/match/${matches[side]}`;
    const ready = mode === 'solo' ? '.monopoly-app:not([inert])' : side === 'before' ?
      '.city-match:not([inert]) .city-connection.connected' : '.online-match:not([inert]) .online-connection[data-connected=true]';
    await page.goto(`${origin}/?graphicsAudit#${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector(ready, { timeout: 90000 });
    await page.waitForFunction(() => window.__phase2Environment?.ready && window.__graphicsAudit?.game().players.length === 4,
      { timeout: 90000 });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await wait(warmupMs);
    if (round === 1) {
      await page.screenshot({ path: join(output, `${side}-${mode}-${format}.jpg`), quality: 88 });
      dimensions[`${side}-${mode}-${format}`] = await page.evaluate(selectors => selectors.map(selector => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const { width, height } = element.getBoundingClientRect();
        return [Math.round(width), Math.round(height), getComputedStyle(element).fontFamily];
      }), hudSelectors);
    }
    await page.evaluate(() => window.__graphicsAudit.start());
    await wait(sampleMs);
    const { samples: frames, metadata } = await page.evaluate(() => window.__graphicsAudit.stop());
    assert.ok(frames.length >= 10, 'Rendered frames measured');
    const mean = frames.reduce((sum, frame) => sum + frame.frameMs, 0) / frames.length;
    const row = {
      mode, side, format, round, frames: frames.length, fps: 1000 / mean, p50Ms: percentile(frames, 'frameMs', .5),
      p95Ms: percentile(frames, 'frameMs', .95), renderCpuP50Ms: percentile(frames, 'renderCpuMs', .5),
      drawCallsP50: percentile(frames, 'calls', .5), trianglesP50: percentile(frames, 'triangles', .5),
      renderer: metadata.renderer, viewport: metadata.viewport, dpr: metadata.dpr, camera: metadata.camera,
    };
    samples.push(row);
    console.log(`${side} ${mode} ${format} #${round}: ${row.fps.toFixed(1)} FPS, p95 ${row.p95Ms.toFixed(2)} ms`);
  } finally {
    await context.close();
  }
}

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: process.env.CI ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
});
try {
  const matches = { before: await startMatch(origins.before), after: await startMatch(origins.after) };
  for (const format of selectedFormats) {
    const formatRounds = format === 'mobile' && !mobileOnly ? 1 : rounds;
    for (let round = 1; round <= formatRounds; round++) {
      const order = round % 2 ? ['before', 'after'] : ['after', 'before'];
      for (const mode of ['solo', 'online']) for (const side of order) {
        await capture(browser, { mode, side, round, format, matches });
      }
    }
  }
  for (const format of selectedFormats) {
    const solo = dimensions[`after-solo-${format}`];
    const online = dimensions[`after-online-${format}`];
    assert.deepEqual(solo, dimensions[`before-solo-${format}`], 'Solo keeps its dimensions and typography');
    assert.deepEqual(online.slice(0, 3), solo.slice(0, 3), 'Online uses the Solo logo, roll and utility dimensions');
    assert.equal(online[3][1], solo[3][1], 'Action trays have the same height');
    if (format === 'desktop') assert.ok(Math.abs(online[4][0] - solo[4][0]) <= 5, 'Desktop action buttons retain their width');
  }
  for (const sample of samples.filter(row => row.side === 'after')) {
    const before = samples.find(row => row.side === 'before' && row.mode === sample.mode && row.format === sample.format && row.round === sample.round);
    for (const metric of ['renderer', 'viewport', 'dpr', 'camera']) assert.deepEqual(sample[metric], before[metric]);
  }
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'hud-evidence.json'), JSON.stringify({
    chrome: await browser.version(), node: process.version, quality, sampleMs, warmupMs, formats,
    hudSelectors, dimensions, samples, browserErrors: errors,
  }, null, 2) + '\n');
} finally {
  await browser.close();
  for (const socket of sockets) socket.disconnect();
}
