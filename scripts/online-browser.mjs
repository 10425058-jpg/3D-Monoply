// Real UI + NestJS + disposable PostgreSQL. No mocked API responses or seeded game state.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { assertNoGameplay, observeCanvasCreation } from './menu-boundary.mjs';

const origin = process.env.ONLINE_TEST_URL || 'http://localhost:5174';
const output = path.resolve(process.env.ONLINE_TEST_OUT || '.online-test');
await mkdir(output, { recursive: true });
// CI Chrome runs without a hardware GPU. SwiftShader makes the real R3F
// scene render headlessly. No sandbox disabling is used for local developers.
const ciChromeArgs = process.env.CI
  ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
     '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : [];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...ciChromeArgs] });
const observations = new Map(); const errors = []; const results = [];
let startupRecoveries = 0;
const allowPreloads = { allowScenePreloads: true };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// Hosted SwiftShader can take over two minutes to render after a cold reconnect.
const sceneTimeoutMs = process.env.CI ? 180000 : 30000;
async function until(fn, message, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await fn()) return; await pause(150); }
  throw new Error(`Timed out: ${message}`);
}
async function click(page, label) {
  await page.bringToFront();
  const handle = await page.waitForFunction(text =>
    [...(document.querySelector('dialog[open]') ?? document).querySelectorAll('button')].find(button =>
      (button.textContent.trim() === text || button.getAttribute('aria-label') === text) &&
      !button.disabled && !button.closest('[inert]') && button.getClientRects().length),
  { timeout: 30000 }, label);
  await handle.asElement().click(); await handle.dispose();
}
async function pageFor(context, width = 1440, height = 900) {
  const page = await context.newPage(); observations.set(page, { match: null, actions: [], credentials: null, requests: [] });
  await observeCanvasCreation(page);
  page.on('request', request => observations.get(page).requests.push(new URL(request.url()).pathname));
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => localStorage.setItem('monopoly-graphics-quality', 'low'));
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/WebGL.*(lost|error)|THREE.*error|shader.*error/i.test(message.text())) console.log('Renderer:', message.text().slice(0, 250)); });
  page.on('requestfailed', request => { if (request.url().includes('/api/')) console.log('API network failure:', new URL(request.url()).pathname, request.failure()?.errorText); });
  page.on('response', async response => {
    try {
      const url = new URL(response.url()); const state = observations.get(page);
      if (!url.pathname.startsWith('/api/v1/')) return;
      if (!response.ok()) { if (response.status() >= 400) console.log('API response:', url.pathname, response.status(), (await response.json()).error?.code); return; }
      const data = (await response.json()).data;
      if (/\/auth\/(register|login)$/.test(url.pathname)) {
        state.credentials = data;
        state.viewerId = data.user.id;
      }
      if (url.pathname.endsWith('/users/me')) state.viewerId = data.id;
      if (/\/matches\/[^/]+$/.test(url.pathname)) state.match = data;
      if (url.pathname.includes('/actions/')) state.actions.push({ route: url.pathname, body: JSON.parse(response.request().postData()), receipt: data });
    } catch { /* navigation may cancel an obsolete response */ }
  });
  return page;
}
async function go(page, hash) { await page.goto(`${origin}/?graphicsAudit#${hash}`, { waitUntil: 'domcontentloaded' }); }
async function shot(page, name) {
  await pause(900);
  const mask = await page.addStyleTag({ content: '.city-invite strong,.city-invite small{visibility:hidden!important}input[name="inviteCode"]{color:transparent!important;caret-color:transparent!important}' });
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true }); await mask.evaluate(el => el.remove());
}
async function replaceInput(page, selector, value) {
  await page.focus(selector); await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.keyboard.press('Backspace'); await page.type(selector, value);
}
async function register(page, label) {
  await go(page, 'online/lobby'); await page.waitForSelector('input[name=email]');
  await click(page, 'Create an account');
  await page.waitForSelector('input[name=username]');
  const username = `${label}_${randomUUID().slice(0, 7)}`; const email = `${username}@example.test`; const password = randomUUID();
  await page.type('input[name=username]', username); await page.type('input[name=email]', email);
  await page.type('input[name=password]', password); await page.type('input[name=confirm]', password);
  await click(page, 'Create account'); await page.waitForSelector('.city-lobby-actions');
  return { username, email, password };
}
async function matchReady(page, { allowStartupRetry = false } = {}) {
  await page.bringToFront();
  const timeout = allowStartupRetry ? Math.max(sceneTimeoutMs, 90_000) : sceneTimeoutMs;
  try {
    if (allowStartupRetry) {
      const startup = await page.waitForFunction(() => {
        if (document.querySelector('.online-match:not([inert])')) return 'ready';
        const retry = [...document.querySelectorAll('.kingdom-loading-actions button')]
          .find(button => button.textContent.trim() === 'Retry');
        if (retry) {
          retry.click();
          return 'retried';
        }
      }, { timeout, polling: 150 });
      const status = await startup.jsonValue();
      await startup.dispose();
      if (status === 'retried') {
        // Exercise the player's recovery path on a stalled first frame.
        startupRecoveries++;
        console.log('Online renderer requested a startup retry');
      }
    }
    await page.waitForSelector('.online-match:not([inert])', { timeout });
    await page.waitForSelector('.online-connection[data-connected="true"]', { timeout });
    await page.waitForFunction(() => !!window.__graphicsAudit?.game()?.players.length, { timeout });
    await page.waitForFunction(() => window.__phase2Environment?.ready, { timeout });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      url: location.href,
      graphicsAuditEnabled: new URLSearchParams(location.search).has('graphicsAudit'),
      auditPresent: !!window.__graphicsAudit,
      environmentReady: !!window.__phase2Environment?.ready,
      canvasCount: document.querySelectorAll('canvas').length,
      connection: document.querySelector('.online-connection')?.textContent,
      renderState: document.querySelector('.online-match')?.getAttribute('class'),
      loadingPhase: document.querySelector('.kingdom-loading')?.getAttribute('data-phase'),
      loadingStatus: document.querySelector('.kingdom-loading-status')?.textContent,
      visibility: document.visibilityState,
      firstFrameMarks: performance.getEntriesByType('mark')
        .filter(mark => mark.name.startsWith('game-loading:')).map(mark => [mark.name, mark.startTime]),
    })).catch(() => ({ browser: 'unresponsive' }));
    throw new Error('3D renderer did not initialize in time: ' + JSON.stringify(diagnostics) + '; ' + error);
  }
  await until(() => observations.get(page).match, 'fresh authoritative match snapshot', timeout);
}
async function synchronized(a, b) {
  await until(async () => {
    const x = observations.get(a).match, y = observations.get(b).match;
    if (!x || !y || x.stateVersion !== y.stateVersion) return false;
    return JSON.stringify(x.players.map(p => [p.playerId, p.position, p.money, p.isBankrupt])) === JSON.stringify(y.players.map(p => [p.playerId, p.position, p.money, p.isBankrupt])) && JSON.stringify(x.properties) === JSON.stringify(y.properties);
  }, 'identical committed snapshots');
  for (const p of [a, b]) {
    // Chrome may pause background requestAnimationFrame callbacks even when
    // timer/renderer background throttling flags are disabled. Inspect each
    // live scene in the foreground, just as click() and matchReady() do.
    await p.bringToFront();
    const snapshot = observations.get(p).match;
    try {
      await p.waitForFunction(expected => {
        const scene = window.__graphicsAudit?.game();
        return scene && !['ROLLING', 'MOVING'].includes(scene.turnPhase) && expected.players.every(player => scene.players.find(p => p.id === player.seatOrder)?.position === player.position) && (!expected.dice || JSON.stringify(scene.dice) === JSON.stringify(expected.dice.values));
      }, { timeout: process.env.CI ? 120000 : 30000, polling: 100 }, snapshot);
    } catch (error) {
      const observed = await p.evaluate(() => ({ scene: window.__graphicsAudit?.game(),
        hidden: document.hidden, visibility: document.visibilityState,
        environmentReady: !!window.__phase2Environment?.ready })).catch(() => ({ browser: 'unresponsive' }));
      const expected = { version: snapshot.stateVersion, phase: snapshot.turnPhase, dice: snapshot.dice?.values,
        players: snapshot.players.map(player => ({ seat: player.seatOrder, position: player.position, money: player.money })) };
      throw new Error(`Rendered match did not settle: ${JSON.stringify({ expected, observed })}`, { cause: error });
    }
    const scene = await p.evaluate(() => window.__graphicsAudit.game());
    const viewer = snapshot.players.find(player => player.userId === observations.get(p).viewerId);
    const balance = `$${viewer.money.toLocaleString('en-US')}`;
    await p.waitForFunction(cash => document.querySelector('.resource-pill .resource-value')?.textContent === cash, {}, balance);
    const active = snapshot.players.find(player => player.playerId === snapshot.currentPlayerId);
    const hud = await p.$eval('.fantasy-players', el => ({
      turn: el.querySelector('[aria-current=true] .player-name')?.textContent,
      colors: [...el.querySelectorAll('.kingdom-player')].map(row => row.style.getPropertyValue('--player-color')),
      local: [...el.querySelectorAll('.kingdom-player')].find(row => row.querySelector('.player-status').textContent.endsWith('· You'))
        ?.querySelector('.player-name').textContent,
    }));
    assert.equal(hud.turn, active?.username);
    assert.equal(hud.local, viewer.username);
    assert.deepEqual(hud.colors, [...snapshot.players].sort((left, right) => left.seatOrder - right.seatOrder).map(player => player.color));
    for (const player of snapshot.players) {
      assert.equal(scene.players.find(p => p.id === player.seatOrder)?.position, player.position, '3D token follows committed UUID/seat mapping');
      assert.equal(scene.players.find(p => p.id === player.seatOrder)?.money, player.money);
    }
    if (snapshot.dice) assert.deepEqual(scene.dice, snapshot.dice.values);
    for (const property of snapshot.properties) assert.equal(scene.properties[property.spaceId].ownerId,
      property.ownerPlayerId === null ? null : snapshot.players.find(p => p.playerId === property.ownerPlayerId).seatOrder);
  }
}
function passed(name) { results.push({ scenario: name, passed: true }); console.log(`PASS ${name}`); }
let a, b;
try {
  const ca = await browser.createBrowserContext(); const cb = await browser.createBrowserContext();
  a = await pageFor(ca); b = await pageFor(cb);
  await go(a, 'home'); await a.waitForSelector('.main-menu-panel');
  await a.waitForFunction(() => document.querySelector('.main-menu-art')?.naturalWidth > 0);
  await assertNoGameplay(a, observations.get(a).requests, 'Main menu', allowPreloads); await shot(a, '01-menu-desktop');
  await go(a, 'online/lobby'); await a.waitForSelector('input[name=email]'); await shot(a, '02-auth-desktop');
  await assertNoGameplay(a, observations.get(a).requests, 'Authentication', allowPreloads);
  await a.setViewport({ width: 390, height: 844 }); await shot(a, '02-auth-mobile');
  assert.equal(await a.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await a.setViewport({ width: 1440, height: 900 });
  const alice = await register(a, 'Alice');
  await click(a, 'My profile'); await shot(a, '04-profile');
  await click(a, 'Sign out'); await a.waitForSelector('.main-menu-panel');
  await go(a, 'online/lobby'); await a.waitForSelector('input[name=email]'); await a.type('input[name=email]', alice.email); await a.type('input[name=password]', alice.password); await click(a, 'Sign in');
  await a.waitForSelector('.city-lobby-actions'); await a.reload({ waitUntil: 'domcontentloaded' }); await a.waitForSelector('.city-lobby-actions');
  assert.ok((await ca.cookies()).some(c => c.name === 'refresh_token' && c.httpOnly && c.sameSite === 'Lax'));
  const stored = await a.evaluate(() => ({ ...localStorage, ...sessionStorage }));
  assert.ok(!Object.keys(stored).some(k => /token|csrf|password/i.test(k))); passed('B: register, logout, login, CSRF reload restoration, memory-only credentials');
  const bob = await register(b, 'Bob');
  await assertNoGameplay(a, observations.get(a).requests, 'Authenticated lobby', allowPreloads);
  await assertNoGameplay(b, observations.get(b).requests, 'Second player lobby');
  await shot(a, '03-lobby-desktop');
  await click(a, 'Create a room'); await shot(a, '04-create-room');
  await a.locator('dialog[open] label:has(input[name=players][value="2"])').click();
  await a.select('select[name=rulesetId]', 'mini-v1'); await click(a, 'Create room');
  await a.waitForSelector('.city-seats'); const roomId = new URL(a.url()).hash.split('/').at(-1);
  await click(b, 'Refresh'); await b.waitForFunction(id => [...document.querySelectorAll('.city-room-row')].some(r => r.textContent.includes(id.slice(0, 8).toUpperCase())), {}, roomId);
  const row = await b.evaluateHandle(id => [...document.querySelectorAll('.city-room-row')].find(r => r.textContent.includes(id.slice(0, 8).toUpperCase())).querySelector('button'), roomId);
  await row.asElement().click(); await b.waitForSelector('.city-seats');
  await a.waitForFunction(name => document.querySelector('.city-seats').textContent.includes(name), {}, bob.username);
  await click(b, 'I’m ready'); await a.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent.includes('Start game') && !b.disabled));
  await shot(a, '05-waiting-room');
  await assertNoGameplay(a, observations.get(a).requests, 'Host waiting room', allowPreloads);
  await assertNoGameplay(b, observations.get(b).requests, 'Guest waiting room');
  // Delay the real REST response to prove the renderer cannot load from the URL alone.
  const heldSnapshots = [];
  const heldWorldAssets = [];
  await a.setCacheEnabled(false);
  await a.setRequestInterception(true);
  const holdSnapshot = request => {
    const pathname = new URL(request.url()).pathname;
    if (request.method() === 'GET' && /\/api\/v1\/matches\/[^/]+$/.test(pathname) && !heldSnapshots.length) heldSnapshots.push(request);
    else if (pathname.endsWith('/central-royal-district-low.glb') && !heldWorldAssets.length) heldWorldAssets.push(request);
    else void request.continue();
  };
  a.on('request', holdSnapshot);
  const requestOffset = observations.get(a).requests.length;
  const onlineStart = await a.evaluate(() => performance.now());
  await click(a, 'Start game'); await until(() => heldSnapshots.length > 0, 'match snapshot pending');
  await assertNoGameplay(a, observations.get(a).requests, 'Match awaiting server confirmation', allowPreloads);
  for (const request of heldSnapshots) await request.continue();
  await until(() => heldWorldAssets.length > 0, 'required scene asset pending');
  await a.waitForSelector('.online-match[inert]');
  assert.ok(await a.$('.kingdom-loading[data-phase="assets"]'));
  assert.equal(await a.$('.fantasy-dock'), null, 'Online commands are absent while assets load');
  assert.equal(observations.get(a).actions.length, 0);
  for (const request of heldWorldAssets) await request.continue();
  a.off('request', holdSnapshot); await a.setRequestInterception(false);
  await matchReady(a); await matchReady(b);
  const entry = await a.evaluate(start => {
    const frame = performance.getEntriesByName('game-loading:first-frame-ready').at(-1).startTime;
    const reveal = performance.getEntriesByName('game-loading:revealed').at(-1).startTime;
    return { firstFrameReadyMs: Math.round(frame - start), revealedMs: Math.round(reveal - start),
      fallbackMeshes: window.__graphicsAudit.environment().fallbacks, cityReady: !!window.__centralCityAudit?.ready,
      gpuResourceCounts: window.__graphicsAudit.metadata().memory };
  }, onlineStart);
  assert.ok(entry.firstFrameReadyMs > 0 && entry.revealedMs >= entry.firstFrameReadyMs);
  assert.equal(entry.fallbackMeshes, 0);
  assert.equal(entry.cityReady, true);
  const entryAssets = observations.get(a).requests.slice(requestOffset).filter(url => /\.(glb|png)$/.test(url));
  assert.equal(new Set(entryAssets).size, entryAssets.length);
  results.push({ scenario: 'Authorized Online startup', passed: true, ...entry, assetRequests: entryAssets.length,
    jsHeapUsedBytes: (await a.metrics()).JSHeapUsedSize });
  assert.equal(observations.get(a).match.matchId, observations.get(b).match.matchId); passed('C: public room, live membership/readiness, host start, both clients enter existing 3D scene');
  await synchronized(a, b);
  let duplicateChecked = false;
  for (let turn = 0; turn < 2; turn++) {
    let turnEnded = false;
    for (let step = 0; step < 14 && !turnEnded; step++) {
      await synchronized(a, b);
      const snapshot = observations.get(a).match;
      const player = snapshot.players.find(p => p.playerId === snapshot.currentPlayerId);
      const actor = player.userId === observations.get(a).credentials.user.id ? a : b;
      const personal = observations.get(actor).match;
      const action = personal.allowedActions.includes('roll-dice') ? 'roll-dice' : personal.allowedActions.includes('buy-property') ? 'buy-property' : personal.allowedActions.includes('end-turn') ? 'end-turn' : 'decline-property';
      const label = { 'roll-dice': 'Roll dice', 'end-turn': 'End Turn', 'decline-property': 'Pass on property', 'buy-property': 'Buy property' }[action];
      const version = snapshot.stateVersion;
      await click(actor, label);
      await until(() => observations.get(a).match?.stateVersion > version && observations.get(b).match?.stateVersion > version, 'action reaches both browsers');
      await synchronized(a, b);
      if (action === 'roll-dice' && !duplicateChecked) {
        const completed = observations.get(actor).actions.at(-1);
        const replay = await actor.evaluate(async ({ route, body, token }) => {
          const response = await fetch(route, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
          return response.json();
        }, { route: completed.route, body: completed.body, token: observations.get(actor).credentials.accessToken });
        assert.equal(replay.data.actionId, completed.receipt.actionId); assert.equal(replay.data.stateVersion, completed.receipt.stateVersion);
        duplicateChecked = true; passed('H: exact action replay returns the original committed roll');
      }
      if (action === 'end-turn') turnEnded = true;
    }
    assert.ok(turnEnded, 'Complete a player turn');
  }
  await shot(a, '06-online-match-desktop');
  await a.setViewport({ width: 390, height: 844 }); await shot(a, '06-online-match-mobile');
  assert.equal(await a.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await a.setViewport({ width: 1440, height: 900 }); passed('E: server dice, 3D movement, balances, ownership and turn handoff agree');
  const matchUrl = b.url();
  observations.get(b).match = null;
  // Activate the gameplay tab before its first WebGL submission after reload.
  await b.bringToFront();
  await b.reload({ waitUntil: 'domcontentloaded' });
  await matchReady(b, { allowStartupRetry: true });
  await synchronized(a, b);
  assert.equal(await b.$('.receipt-purchase'), null, 'restored ownership does not replay a celebration');
  assert.ok(await b.evaluate(() => window.__graphicsAudit.dice().every(die => !die.visible)), 'restoring stored dice does not replay the roll');
  passed('F: reload restores session, ownership and dice without replaying effects');
  const secondTab = await pageFor(cb); await go(secondTab, 'online/lobby'); await secondTab.waitForSelector('.city-lobby-actions');
  observations.get(b).match = null;
  await b.bringToFront();
  await Promise.all([b.reload({ waitUntil: 'domcontentloaded' }), secondTab.reload({ waitUntil: 'domcontentloaded' })]);
  await matchReady(b, { allowStartupRetry: true }); await secondTab.waitForSelector('.city-lobby-actions');
  assert.ok(await secondTab.$eval('.city-sidebar-profile', (el, expected) => el.textContent.includes(expected), bob.username));
  await secondTab.close(); await pause(6000);
  assert.equal(observations.get(a).match.players.find(p => p.userId !== observations.get(a).credentials.user.id).connectionStatus, 'CONNECTED');
  passed('Multiple tabs: concurrent CSRF restoration preserves identity and match presence');
  const beforeDisconnect = observations.get(a).match;
  await b.close(); await until(() => observations.get(a).match?.status === 'PAUSED', 'server grace period pauses match', 22000);
  await a.waitForFunction(() => document.querySelector('.game-turn-cue')?.textContent.includes('Waiting for players to reconnect'));
  assert.ok(await a.$('.fantasy-roll:disabled'));
  await shot(a, '07-paused-match');
  b = await pageFor(cb); await b.goto(matchUrl, { waitUntil: 'domcontentloaded' }); await matchReady(b);
  await until(() => observations.get(a).match.status === 'IN_PROGRESS' && observations.get(b).match.status === 'IN_PROGRESS', 'original game resumes');
  assert.equal(observations.get(b).match.matchId, beforeDisconnect.matchId); assert.equal(observations.get(b).match.turnPhase, beforeDisconnect.turnPhase);
  await synchronized(a, b); passed('G: real socket loss, authoritative pause, cookie recovery and resume');
  await click(b, 'Match options'); await b.waitForSelector('dialog[open]');
  await click(b, 'Forfeit');
  await b.waitForFunction(() => document.querySelector('dialog[open] h2')?.textContent === 'Forfeit your match?');
  await shot(b, '07-forfeit-confirmation');
  await b.keyboard.press('Escape');
  await b.waitForSelector('dialog[open]', { hidden: true });
  await click(b, 'Match options'); await b.waitForSelector('dialog[open]');
  await click(b, 'Forfeit'); await click(b, 'Forfeit');
  await until(() => observations.get(a).match?.status === 'FINISHED' && observations.get(b).match?.status === 'FINISHED', 'server declares a common result');
  const standings = 'dialog[open] [aria-label="Final standings"]';
  await a.bringToFront();
  await a.waitForSelector(standings); await shot(a, '07-results');
  observations.get(a).match = null;
  await a.reload({ waitUntil: 'domcontentloaded' });
  await matchReady(a);
  await a.waitForSelector(standings);
  const hostStandings = await a.$$eval(`${standings} li`, rows => rows.map(row => row.textContent));
  await b.bringToFront();
  await b.waitForSelector(standings);
  assert.equal(hostStandings.length, 2);
  assert.deepEqual(await b.$$eval(`${standings} li`, rows => rows.map(row => row.textContent)), hostStandings);
  passed('I: server terminal state, identical results and standings survive reload');
  await click(a, 'Back to lobby'); await click(b, 'Back to lobby');
  await click(a, 'Create a room'); await a.locator('dialog[open] label:has(input[name=visibility][value="private"])').click(); await click(a, 'Create room'); await a.waitForSelector('.city-invite strong');
  const privateRoom = new URL(a.url()).hash.split('/').at(-1); const invite = await a.$eval('.city-invite strong', e => e.textContent);
  await click(b, 'Refresh'); assert.equal(await b.evaluate(id => document.querySelector('.city-room-list')?.textContent.includes(id.slice(0, 8).toUpperCase()) ?? false, privateRoom), false);
  await click(b, 'Join private'); await b.type('input[name=roomId]', privateRoom); await b.type('input[name=inviteCode]', 'wrong-code');
  const heldJoins = [];
  const holdJoin = request => {
    if (request.method() === 'POST' && request.url().endsWith(`/rooms/${privateRoom}/join`)) heldJoins.push(request);
    else void request.continue();
  };
  await b.setRequestInterception(true);
  b.on('request', holdJoin);
  await click(b, 'Join room');
  await until(() => heldJoins.length === 1, 'private join is pending');
  await b.keyboard.press('Escape');
  assert.ok(await b.$('dialog[open] button:disabled'), 'A pending request keeps its dialog open');
  await shot(b, '09-join-pending');
  await heldJoins[0].continue();
  b.off('request', holdJoin);
  await b.setRequestInterception(false);
  await b.waitForFunction(() => document.querySelector('dialog[open] [role="alert"]')?.textContent.includes('incorrect'));
  await shot(b, '09-join-error');
  await click(a, 'Replace code'); await until(async () => await a.$eval('.city-invite strong', e => e.textContent) !== invite, 'rotated invite');
  const rotated = await a.$eval('.city-invite strong', e => e.textContent);
  await replaceInput(b, 'input[name=inviteCode]', invite);
  const oldRejected = b.waitForResponse(r => r.url().endsWith(`/rooms/${privateRoom}/join`) && r.status() === 409);
  await click(b, 'Join room'); await oldRejected;
  await replaceInput(b, 'input[name=inviteCode]', rotated);
  assert.ok(await b.$eval('input[name=inviteCode]', (el, expected) => el.value === expected, rotated), 'Rotated code was entered completely');
  await click(b, 'Join room'); await b.waitForSelector('.city-seats');
  await a.waitForFunction(name => document.querySelector('.city-seats').textContent.includes(name), {}, bob.username); passed('D: private room hidden, wrong/old codes rejected, rotated invite joins through real authorization');
  await click(b, 'Leave room'); await click(a, 'Leave room');
  await a.waitForSelector('.city-lobby-actions'); await b.waitForSelector('.city-lobby-actions');
  const rejectedMatch = await pageFor(ca);
  await go(rejectedMatch, 'online/match/00000000-0000-4000-8000-000000000000');
  await rejectedMatch.waitForSelector('.city-error');
  await assertNoGameplay(rejectedMatch, observations.get(rejectedMatch).requests, 'Server-rejected match URL');
  await rejectedMatch.close(); await a.bringToFront();
  // Seed only the existing Solo RNG: 1 + 2 lands on a purchasable property at space 3.
  await a.goto(`${origin}/?graphicsAudit&soloTest#solo`, { waitUntil: 'domcontentloaded' });
  await a.waitForSelector('.monopoly-app:not([inert]) button[aria-label="Roll dice"]', { timeout: sceneTimeoutMs });
  await a.evaluate(() => {
    const original = Math.random; let n = 0; Math.random = () => n++ % 2 ? .2 : 0;
    document.querySelector('button[aria-label="Roll dice"]').click(); Math.random = original;
  });
  assert.deepEqual(await a.evaluate(() => window.__graphicsAudit.game().dice), [1, 2]);
  await a.waitForFunction(() => !['PRE_ROLL', 'ROLLING', 'MOVING'].includes(window.__graphicsAudit.game().turnPhase));
  const phase = await a.evaluate(() => window.__graphicsAudit.game().turnPhase);
  if (phase === 'LANDED_ACTION') await click(a, 'Buy');
  if (phase === 'CARD_DRAWN') await click(a, 'Resolve this card');
  await a.waitForFunction(() => window.__graphicsAudit.game().turnPhase === 'END_TURN'); await click(a, 'End Turn');
  await a.waitForFunction(() => window.__graphicsAudit.game().currentPlayerIndex > 0);
  await a.waitForFunction(() => window.__graphicsAudit.game().players.some(p => p.id > 0 && p.position > 0));
  await shot(a, '08-solo-regression'); passed('A: Solo roll, property action, turn handoff and AI movement still work');
  assert.deepEqual(errors, [], 'No uncaught browser errors');
  await writeFile(path.join(output, 'results.json'), JSON.stringify({ origin, results, startupRecoveries, browserErrors: errors }, null, 2));
  console.log(`All ${results.length} real-browser scenarios passed. Evidence: ${output}`);
} catch (error) {
  console.error(error.stack);
  for (const [page, label] of [[a, 'alice-failure'], [b, 'bob-failure']]) if (page && !page.isClosed()) {
    await shot(page, label).catch(() => {});
    console.error(label, await page.evaluate(() => ({ hash: location.hash, notices: [...document.querySelectorAll('.city-error,.online-connection,.game-turn-cue')].map(el => el.textContent) })).catch(() => ({})));
  }
  process.exitCode = 1;
} finally { await browser.close(); }
