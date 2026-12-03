import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';
import { io } from 'socket.io-client';
import { BOARD_SPACES, getSpaceTransform } from '../src/data/boardData.ts';

const after = process.env.V16_TEST_URL ?? 'http://127.0.0.1:4317';
const before = process.env.V16_BASELINE_URL ?? 'http://127.0.0.1:4316';
const out = process.env.V16_EVIDENCE_OUT ?? 'docs/v16-thematic-board/evidence';
const rounds = Number(process.env.V16_ROUNDS ?? 2);
const sampleMs = Number(process.env.V16_FRAME_MS ?? 4000);
const soloOnly = process.argv.includes('--solo-only');
const stagePreviews = process.argv.includes('--stage-previews');
const software = process.env.V16_SOFTWARE === '1';
const viewport = { width: 1440, height: 900, deviceScaleFactor: 1 };
const sockets = [];
const results = { frames: [], inspected: {}, errors: [] };
const loopback = url => ['127.0.0.1', 'localhost'].includes(new URL(url).hostname);
assert(loopback(before) && loopback(after), 'Use local builds and a disposable Online test database');
assert(Number.isInteger(rounds) && rounds > 0 && sampleMs >= 1000);

const angles = {
  'old-kingdom-outskirts': [1, 3], 'lakeside-sky-gardens': [6, 9],
  'sakura-district': [11, 14], 'merchant-and-festival': [16, 19],
  'crimson-noble-district': [21, 24], 'golden-civic-district': [26, 29],
  'enchanted-garden-district': [31, 34], 'royal-palace-district': [37, 39],
  'royal-gateway': [0], 'royal-dungeon': [10], 'carriage-plaza': [20], 'royal-sentence': [30],
  'grand-gate-terminal': [5], 'skyship-harbor': [15], 'royal-carriage-station': [25], 'arcane-transit': [35],
  'crystal-energy-tower': [12], 'royal-fountainworks': [28],
};

async function api(path, token, method = 'GET', body) {
  const response = await fetch(after + '/api/v1' + path, { method, signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: body && JSON.stringify(body) });
  const payload = await response.json();
  assert(response.ok, method + ' ' + path + ' ' + response.status + ' ' + (payload.error?.code ?? ''));
  return payload.data;
}

async function openOnlineMatch() {
  const credentials = ['Cedar', 'Aster'].map(name => {
    const username = 'v16' + name + randomUUID().slice(0, 6);
    return { username, email: username + '@example.test', password: randomUUID() };
  });
  const [host, guest] = await Promise.all(credentials.map(user => api('/auth/register', null, 'POST', user)));
  const rulesetId = 'arcade-v2', contentVersion = 'central-castle@2';
  const { room } = await api('/rooms', host.accessToken, 'POST',
    { mapId: 'central-castle', rulesetId, durationMode: 'unlimited', maxPlayers: 2 });
  const path = '/rooms/' + room.roomId;
  await api(path + '/join', guest.accessToken, 'POST', {});
  await api(path + '/ready', guest.accessToken, 'PATCH', { isReady: true });
  const { matchId } = await api(path + '/start', host.accessToken, 'POST', { rulesetId, contentVersion });
  const members = [host, guest];
  for (const member of members) {
    const socket = io(after + '/game', { auth: { token: member.accessToken }, transports: ['websocket'] });
    sockets.push(socket);
    assert.equal((await socket.timeout(8000).emitWithAck('match:join', { matchId })).ok, true);
  }
  const read = () => api('/matches/' + matchId, host.accessToken);
  const act = (seat, name, state) => api('/matches/' + matchId + '/actions/' + name, members[seat].accessToken, 'POST',
    { contentVersion, clientActionId: randomUUID(), expectedStateVersion: state.stateVersion });
  for (const seat of [0, 1]) await act(seat, 'opening-ready', await read());
  for (let turn = 0; turn < 30; turn++) {
    const state = await read(), opening = state.parity.opening;
    if (!opening) return { credentials: credentials[0], matchId };
    if (opening.pending.length) await act(opening.pending[0], 'opening-roll', state);
    else await pause(280);
  }
  throw new Error('Online opening did not finish');
}

async function preparePage(context) {
  const page = await context.newPage();
  page.on('pageerror', error => results.errors.push(error.message));
  await page.setViewport(viewport);
  await page.bringToFront();
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('monopoly-graphics-quality', 'balanced');
    localStorage.setItem('monopoly-audio-muted', 'true');
    let seed = 10425058;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  });
  if (process.env.V16_OFFLINE_FONTS === '1') {
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().startsWith('https://fonts.googleapis.com/')) void request.respond({ contentType: 'text/css', body: '' });
      else void request.continue();
    });
  }
  return page;
}

async function getReady(page) {
  await page.waitForFunction(() => window.__graphicsAudit && window.__centralCityAudit?.ready &&
    window.__phase2Environment?.ready && document.querySelector('.monopoly-app:not([inert])'),
  { timeout: 90000 });
}

async function frame(page) {
  await page.evaluate(() => new Promise(resolve => {
    const unsubscribe = window.__graphicsAudit.observeRender(() => { unsubscribe(); resolve(); });
  }));
}

function median(samples, key, fraction = .5) {
  const sorted = samples.map(sample => sample[key]).filter(Number.isFinite).sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * fraction)];
}

async function measure(page, side, round) {
  await pause(1800);
  await page.evaluate(() => window.__graphicsAudit.start());
  await pause(sampleMs);
  const { samples, metadata } = await page.evaluate(() => window.__graphicsAudit.stop());
  assert(samples.length > 8, 'Need completed frames');
  const { renderer, userAgent, quality, viewport, dpr, camera, memory, allocationEstimates } = metadata;
  const record = { side, round, samples: samples.length, fps: 1000 * samples.length / samples.reduce((sum, row) => sum + row.frameMs, 0),
    p50FrameMs: median(samples, 'frameMs'), p95FrameMs: median(samples, 'frameMs', .95),
    calls: median(samples, 'calls'), triangles: median(samples, 'triangles'),
    metadata: { renderer, userAgent, quality, viewport, dpr, camera, memory, allocationEstimates } };
  results.frames.push(record);
  console.log(side, round, record.fps.toFixed(1) + ' FPS', record.calls + ' calls', record.triangles + ' triangles');
}

const shot = (page, name) => page.screenshot({ path: join(out, name + '.jpg'), quality: 86 });

async function inspectBoard(page, mode) {
  const picker = 'select[aria-label="Inspect a board space"]';
  const inventory = await page.$$eval(picker + ' option', options => options.slice(1).map(option => Number(option.value)));
  assert.deepEqual(inventory, BOARD_SPACES.map(space => space.id));
  for (const space of BOARD_SPACES) {
    await page.select(picker, String(space.id));
    try {
      await page.waitForFunction(name => document.querySelector('.fantasy-deed h2')?.textContent === name &&
        [...document.querySelectorAll('.property-evolution img')].every(image => image.complete && image.naturalWidth > 0),
      { timeout: 15_000 }, space.name);
    } catch (error) {
      throw new Error(mode + ' could not inspect space ' + space.id + ' (' + space.name + ')', { cause: error });
    }
  }
  await page.select(picker, '');
  await page.waitForFunction(() => !document.querySelector('.fantasy-deed'));
  const rendered = await page.evaluate(() => window.__graphicsAudit.board());
  assert.equal(rendered.meshes['board-full-name-labels'], 40);
  assert.equal(rendered.textures.length, 1);
  assert.equal(rendered.textures[0].width, 1024);
  results.inspected[mode] = BOARD_SPACES.length;
  console.log(mode + ' inspected all 40 full names in the live deed panel');
}

async function dress(page) {
  await page.addStyleTag({ content:
    '.monopoly-app > :not(.world-layer):not(.world-vignette) { visibility: hidden !important }' });
}

async function moveCamera(page, pose, target) {
  await page.evaluate(([position, aim]) => window.__graphicsAudit.camera(position, aim, true), [pose, target]);
  await frame(page);
  await frame(page);
}

async function detailViews(page) {
  for (const [name, ids] of Object.entries(angles)) {
    const first = getSpaceTransform(ids[0]), last = getSpaceTransform(ids.at(-1));
    const x = (first.position[0] + last.position[0]) / 2, z = (first.position[2] + last.position[2]) / 2;
    const [dx, , dz] = first.innerStripDirection;
    const wide = ids.length > 1, range = wide ? 7.6 : first.isCorner ? 5.2 : 4.4;
    const ux = dx / Math.hypot(dx, dz), uz = dz / Math.hypot(dx, dz);
    await moveCamera(page, [x - ux * range + uz * 1.6, wide ? 7.4 : 4.6, z - uz * range - ux * 1.6],
      [x + dx * .46, first.isCorner ? .62 : .32, z + dz * .46]);
    await shot(page, name);
  }
}

async function captureStagePreviews(browser) {
  const context = await browser.createBrowserContext();
  try {
    const page = await preparePage(context);
    await page.goto(after + '/?graphicsAudit&soloTest#solo', { waitUntil: 'domcontentloaded' });
    await getReady(page);
    const pictures = await page.evaluate(() => window.__graphicsAudit.districtPreviews());
    const folder = 'public/assets/royal-developments';
    assert.equal(pictures.length, 32);
    await mkdir(folder, { recursive: true });
    for (const { district, level, image } of pictures) {
      assert(image.startsWith('data:image/webp;base64,'));
      await writeFile(join(folder, district + '-' + level + '.webp'), Buffer.from(image.split(',')[1], 'base64'));
    }
  } finally { await context.close(); }
}

async function captureEvidence(browser) {
  for (let round = 0; round < rounds; round++) {
    for (const side of round % 2 === 0 ? ['before', 'after'] : ['after', 'before']) {
      const context = await browser.createBrowserContext();
      try {
        const page = await preparePage(context);
        await page.goto((side === 'before' ? before : after) + '/?graphicsAudit&soloTest#solo', { waitUntil: 'domcontentloaded' });
        await getReady(page);
        await measure(page, side, round + 1);
        if (round > 0) continue;
        await shot(page, side + '-gameplay');
        if (side === 'after') await inspectBoard(page, 'solo');
        await dress(page);
        await moveCamera(page, [5.5, 20.8, 30.5], [0, -.34, 0]);
        await shot(page, side + '-overview');
        if (side === 'after') {
          await detailViews(page);
          await page.evaluate(() => window.__soloTest.fixture('arcade-gallery'));
          await getReady(page);
          await page.waitForFunction(() => window.__graphicsAudit.arcade().buildings.length === 4);
          results.developments = await page.evaluate(() => window.__graphicsAudit.arcade());
          assert.deepEqual(results.developments.buildings.map(site => site.level).sort(), [0, 1, 2, 3]);
          await moveCamera(page, [9.8, 27, 25.4], [0, .1, 0]);
          await shot(page, 'property-development');
        }
      } finally { await context.close(); }
    }
  }
  if (!soloOnly) {
    const { credentials, matchId } = await openOnlineMatch();
    const context = await browser.createBrowserContext();
    try {
      const page = await preparePage(context);
      await page.goto(after, { waitUntil: 'domcontentloaded' });
      assert(await page.evaluate(async ({ email, password }) => (await fetch('/api/v1/auth/login', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).ok, credentials));
      await page.goto(after + '/?graphicsAudit#online/match/' + matchId, { waitUntil: 'domcontentloaded' });
      await getReady(page);
      await page.waitForSelector('.online-connection[data-connected=true]');
      await inspectBoard(page, 'online');
      await shot(page, 'after-online');
      await page.select('select[aria-label="Inspect a board space"]', '39');
      await page.waitForFunction(() => document.querySelector('.property-evolution h2')?.textContent === 'Crown Palace' &&
        [...document.querySelectorAll('.property-evolution img')].every(image => image.complete && image.naturalWidth > 0));
      await frame(page);
      await shot(page, 'crown-palace-development');
    } finally { await context.close(); }
  }
  assert.deepEqual(results.errors, []);
}

if (!stagePreviews) await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  userDataDir: process.env.V16_CHROME_PROFILE,
  pipe: true, headless: true, protocolTimeout: 120_000,
  args: ['--no-first-run', '--no-default-browser-check',
    ...(software ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])],
});
try {
  if (stagePreviews) await captureStagePreviews(browser);
  else await captureEvidence(browser);
} finally {
  for (const socket of sockets) socket.disconnect();
  await browser.close();
  if (!stagePreviews) await writeFile(join(out, 'verification.json'), JSON.stringify(results, null, 2) + '\n');
}
