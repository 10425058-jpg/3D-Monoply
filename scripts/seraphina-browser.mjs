import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { io } from 'socket.io-client';

const origin = process.env.V21_TEST_URL ?? 'http://127.0.0.1:5197';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname), 'Use the disposable loopback test server');
const output = process.env.V21_TEST_OUT ?? '.online-test/seraphina';
const desktop = { width: 1440, height: 900, deviceScaleFactor: 1 };
const phone = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const scenarios = process.env.V21_CASE ?? 'all';
const errors = [];
let peerSocket;

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, protocolTimeout: 180_000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
await mkdir(output, { recursive: true });

async function newPage(viewport) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument(() => localStorage.setItem('monopoly-graphics-quality', 'low'));
  return page;
}

async function clickLabel(page, label) {
  const button = await page.waitForFunction(text =>
    [...(document.querySelector('dialog[open]') ?? document).querySelectorAll('button')].find(button =>
      !button.disabled && !button.closest('[inert]') && button.getClientRects().length &&
      (button.getAttribute('aria-label') === text || button.textContent.trim() === text)), {}, label);
  await button.asElement().click();
  await button.dispose();
}

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: join(output, `${name}.jpg`), quality: 88, fullPage });
}

async function waitForPose(page, pose, topic) {
  await page.waitForFunction((pose, topic) => {
    const bubble = document.querySelector(`.seraphina-dialogue[data-expression="${pose}"]:not([aria-hidden])`);
    return bubble && (!topic || bubble.dataset.topic === topic) && Number(getComputedStyle(bubble).opacity) > .95 &&
      bubble.querySelector('img')?.naturalWidth;
  }, {}, pose, topic);
}

async function captureMotion(page, label, pose, times) {
  if (!process.env.V21_CAPTURE_MOTION) return;
  const selector = `.seraphina-dialogue[data-expression="${pose}"]`;
  const region = await page.$(selector);
  await region.evaluate(element => element.querySelector('.seraphina-dismiss').focus({ preventScroll: true }));
  await page.waitForFunction(selector => [...document.querySelectorAll(`${selector} img`)].every(image => image.naturalWidth > 0), {}, selector);
  const bounds = await region.boundingBox();
  const animations = await region.evaluate(element => element.getAnimations({ subtree: true }).length);
  assert.ok(animations > 0);
  const clip = { x: Math.max(0, Math.floor(bounds.x - 12)), y: Math.max(0, Math.floor(bounds.y - 17)),
    width: Math.ceil(bounds.width + 24), height: Math.ceil(bounds.height + 29) };
  for (const [index, time] of times.entries()) {
    await region.evaluate((element, time) => {
      if (!element.isConnected || element.getAttribute('aria-hidden')) throw new Error('The sampled reaction expired');
      for (const animation of element.querySelector('.seraphina-portrait').getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time;
      }
    }, time);
    await page.screenshot({ path: join(output, `${label}-${index}.png`), clip });
  }
  await region.evaluate(element => {
    element.querySelector('.seraphina-dismiss').blur();
    element.querySelector('.seraphina-portrait').getAnimations({ subtree: true }).forEach(animation => animation.play());
  });
}

async function solo() {
  const page = await newPage(desktop);
  await page.bringToFront();
  await page.goto(`${origin}/?soloTest#solo`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__soloTest && !!document.querySelector('.monopoly-app:not([inert])'), { timeout: 150_000, polling: 250 });
  console.log('Solo board revealed');
  const fixture = async name => {
    await page.evaluate(name => window.__soloTest.fixture(name), name);
    await page.waitForSelector('.monopoly-app:not([inert])', { timeout: 90_000 });
  };
  const roll = async (first, second, target) => {
    await page.waitForSelector('.fantasy-roll:not(:disabled)');
    await page.evaluate((first, second) => {
      const random = Math.random;
      const sequence = [first, second].map(value => (value - .5) / 6);
      Math.random = () => sequence.shift() ?? random();
      try { document.querySelector('.fantasy-roll').click(); } finally { Math.random = random; }
    }, first, second);
    await page.waitForFunction(target => window.__soloTest.state().turnPhase === target, {}, target);
  };
  const draw = async () => {
    await clickLabel(page, 'Draw Card');
    await clickLabel(page, 'Confirm');
  };

  await fixture('arcade-evolution');
  await waitForPose(page, 'welcome', 'welcome');
  assert.equal(await page.$eval('.seraphina-dialogue', element => element.dataset.mode), 'tutorial');
  await shot(page, 'solo-welcome');
  await clickLabel(page, 'Next');
  await waitForPose(page, 'pointing', 'welcome');
  await clickLabel(page, 'Next');
  await waitForPose(page, 'thinking', 'welcome');
  await shot(page, 'solo-tutorial-treasury');
  await clickLabel(page, 'Done');
  await roll(2, 4, 'LANDED_ACTION');
  await clickLabel(page, 'Buy');
  await waitForPose(page, 'celebration', 'purchase');
  assert.match(await page.$eval('.seraphina-copy', element => element.textContent), /\$100/);
  await captureMotion(page, 'solo-clap', 'celebration', [0, 105, 210, 335, 460, 570, 715, 900, 1180]);
  await shot(page, 'solo-purchase');

  await fixture('chance');
  await roll(1, 2, 'CARD_PENDING');
  await draw();
  await waitForPose(page, 'surprised', 'cardGood');
  assert.match(await page.$eval('.seraphina-copy', element => element.textContent), /\$50/);
  await shot(page, 'solo-card-reward');

  await fixture('railroad-rent');
  await roll(1, 3, 'CARD_PENDING');
  await draw();
  await page.waitForSelector('dialog[open].rent-payment');
  const rent = await page.evaluate(() => window.__soloTest.state().pendingDebt.amount);
  await clickLabel(page, `Pay $${rent}`);
  if (await page.waitForSelector('dialog[open].raid-modal', { timeout: 3500 }).catch(() => null)) {
    await clickLabel(page, 'Skip this event');
  }
  await page.evaluate(() => document.querySelector('.seraphina-dialogue[data-topic="rentOut"]:not([aria-hidden]) .seraphina-dismiss')?.click());
  await waitForPose(page, 'disappointed', 'cardBad');
  assert.match(await page.$eval('.seraphina-copy', element => element.textContent), new RegExp(`\\$${rent}`));
  await shot(page, 'solo-card-expense');

  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await fixture('arcade-rent-short');
  await roll(1, 2, 'DEBT_RESOLUTION');
  await waitForPose(page, 'worried', 'shortfall');
  assert.ok(await page.$('dialog[open].debt-resolution .seraphina-dialogue'));
  assert.equal(await page.$('.seraphina-portrait[data-motion]'), null);
  await shot(page, 'solo-shortfall');
  await settings(page);
  await page.close();
  console.log('PASS Solo tutorial, purchase, positive and negative cards, cash shortfall, reduced motion and settings');
}

async function settings(page, capture = 'companion-settings') {
  await page.goto(`${origin}/#home`);
  await clickLabel(page, 'Settings & sound');
  const selector = '.seraphina-settings input[type=checkbox]';
  const toggle = await page.waitForSelector(selector);
  assert.ok(await page.$$eval(selector, inputs => inputs.every(input => {
    const label = input.closest('label');
    return input.getBoundingClientRect().width <= 20 && label.scrollWidth <= label.clientWidth;
  })), 'The settings labels fit beside their checkboxes');
  assert.equal(await toggle.evaluate(element => element.checked), true);
  await toggle.click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('monopoly-seraphina')).enabled), false);
  await shot(page, capture);
}

async function api(path, member, method = 'GET', body) {
  const response = await fetch(`${origin}/api/v1${path}`, { method, signal: AbortSignal.timeout(10_000),
    headers: { 'Content-Type': 'application/json', ...(member ? { Authorization: `Bearer ${member.accessToken}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json();
  assert.ok(response.ok, `${method} ${path}: ${response.status} ${data.error?.code ?? ''}`);
  return data.data;
}

async function account(name, viewport) {
  const credentials = { username: `${name}_${randomUUID().slice(0, 6)}`, email: `${randomUUID()}@example.test`, password: randomUUID() };
  const auth = await api('/auth/register', null, 'POST', credentials);
  const page = await newPage(viewport);
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  assert.ok(await page.evaluate(async credentials => (await fetch('/api/v1/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: credentials.email, password: credentials.password }),
  })).ok, credentials));
  return { ...auth, page };
}

async function until(read, predicate) {
  const deadline = Date.now() + 95_000;
  while (Date.now() < deadline) {
    const value = await read();
    if (predicate(value)) return value;
    await new Promise(resolve => setTimeout(resolve, 180));
  }
  throw new Error('The online state did not reach the expected checkpoint');
}

async function online() {
  const ada = await account('Ada', desktop);
  const guest = await account('Benoit', phone);
  const { room, inviteCode } = await api('/rooms', ada, 'POST', {
    mapId: 'central-castle', maxPlayers: 2, isPrivate: true, rulesetId: 'arcade-v2', durationMode: 'unlimited',
  });
  const roomPath = `/rooms/${room.roomId}`;
  await api(`${roomPath}/join`, guest, 'POST', { inviteCode });
  await api(`${roomPath}/ready`, guest, 'PATCH', { isReady: true });
  const { matchId } = await api(`${roomPath}/start`, ada, 'POST', { rulesetId: 'arcade-v2', contentVersion: 'central-castle@2' });
  const matchPath = `/matches/${matchId}`;
  const snapshot = (member = ada) => api(matchPath, member);
  const team = [ada, guest];
  const memberOf = player => team.find(member => player.userId === member.user.id);
  const act = async (member, action, fields = {}) => {
    const view = await snapshot(member);
    assert.ok(view.allowedActions.includes(action), `Expected server to permit ${action}`);
    return api(`${matchPath}/actions/${action}`, member, 'POST', {
      clientActionId: randomUUID(), expectedStateVersion: view.stateVersion, contentVersion: view.contentVersion, ...fields,
    });
  };

  const openMatch = async page => {
    await page.bringToFront();
    await page.goto(`${origin}/#online/match/${matchId}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!document.querySelector('.online-match:not([inert]) .online-connection[data-connected=true]'),
      { timeout: 150_000, polling: 250 });
  };
  // Render one board at a time so the second context does not compete with
  // the phone viewport for a software WebGL context during capture.
  peerSocket = io(`${origin}/game`, { auth: { token: ada.accessToken }, autoConnect: false, reconnection: false });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Test peer did not connect')), 8500);
    peerSocket.once('connect', () => { clearTimeout(timeout); resolve(); });
    peerSocket.once('connect_error', error => { clearTimeout(timeout); reject(error); });
    peerSocket.connect();
  });
  assert.equal((await peerSocket.timeout(8000).emitWithAck('match:join', { matchId })).ok, true);
  await act(ada, 'opening-ready');
  await openMatch(guest.page);
  console.log('Online phone board revealed');
  await waitForPose(guest.page, 'welcome', 'welcome');
  await shot(guest.page, 'online-mobile-welcome');
  await clickLabel(guest.page, 'Skip tour');
  let view = await until(snapshot, state => state.parity.opening?.closeAt || !state.parity.opening);
  while (view.parity.opening?.pending.length) {
    const { round, pending } = view.parity.opening;
    const seat = pending[0];
    const member = memberOf(view.players.find(player => player.seatOrder === seat));
    await act(member, 'opening-roll');
    view = await until(snapshot, state => {
      const opening = state.parity.opening;
      return !opening || opening.round !== round || !opening.pending.includes(seat);
    });
  }
  view = await until(snapshot, state => !state.parity.opening);
  const starter = view.players.find(player => player.playerId === view.currentPlayerId);
  const other = view.players.find(player => player.playerId !== view.currentPlayerId);
  const sender = memberOf(starter);
  const receiver = memberOf(other);
  await act(sender, 'propose-trade', {
    targetPlayerId: other.playerId, offerCash: 25, requestCash: 0, offerProperties: [], requestProperties: [],
  });
  if (receiver === guest) await clickLabel(guest.page, 'Accept trade');
  else await act(receiver, 'accept-trade');
  await waitForPose(guest.page, 'happy', 'trade');
  assert.ok((await guest.page.$eval('.seraphina-copy', element => element.textContent)).includes(ada.user.username));
  assert.ok(await guest.page.evaluate(() => {
    const notice = document.querySelector('.seraphina-bubble').getBoundingClientRect();
    const cue = document.querySelector('.game-turn-cue').getBoundingClientRect();
    return notice.bottom <= cue.top;
  }), 'The phone dialogue leaves the turn cue readable');
  const settled = await snapshot();
  assert.equal(settled.players.find(player => player.playerId === starter.playerId).money, 1475);
  assert.equal(settled.players.find(player => player.playerId === other.playerId).money, 1525);
  await captureMotion(guest.page, 'online-blink', 'happy', [0, 620, 820, 1000, 1760, 1910, 2050, 2180, 2700]);
  await shot(guest.page, 'online-trade');

  await act(ada, 'forfeit');
  await waitForPose(guest.page, 'triumphant', 'victory');
  assert.ok(await guest.page.$('dialog[open].winner-modal .seraphina-dialogue'));
  await shot(guest.page, 'online-victory');
  await guest.page.close();
  await openMatch(ada.page);
  await waitForPose(ada.page, 'crying', 'defeat');
  await shot(ada.page, 'online-defeat');
  await ada.page.close();
  console.log('PASS Online two-player authoritative trade, local peer names, victory and defeat');
}

async function gallery() {
  const page = await newPage(desktop);
  await page.goto(`${origin}/#seraphina`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.seraphina-pose-list');
  await page.$$eval('.seraphina-pose-list img', images => images.forEach(image => { image.loading = 'eager'; }));
  await page.waitForFunction(() => document.querySelectorAll('.seraphina-pose-list img').length === 16 &&
    [...document.querySelectorAll('.seraphina-pose-list img')].every(image => image.naturalWidth === 320));
  await page.setViewport({ ...desktop, height: 1170 });
  await shot(page, 'expression-gallery');
  await page.click('.seraphina-pose-list button[data-pose="shocked"]');
  await page.waitForSelector('.seraphina-preview [data-pose="shocked"][data-motion]');
  await clickLabel(page, 'Replay motion');
  await page.close();
  console.log('PASS expression gallery loads and previews all 16 poses');
}

try {
  if (scenarios === 'all' || scenarios === 'solo') await solo();
  if (scenarios === 'all' || scenarios === 'online') await online();
  if (scenarios === 'all' || scenarios === 'gallery') await gallery();
  if (scenarios === 'settings') {
    const page = await newPage(desktop);
    await settings(page);
    await page.close();
    const mobile = await newPage(phone);
    await settings(mobile, 'companion-settings-mobile');
    await mobile.close();
    console.log('PASS desktop and phone companion controls fit and persist their settings');
  }
  assert.deepEqual(errors, []);
  await writeFile(join(output, `result-${scenarios}.json`), JSON.stringify({ browser: await browser.version(), scenarios, errors }, null, 2) + '\n');
} catch (error) {
  console.error(errors);
  for (const [index, page] of (await browser.pages()).entries()) {
    await shot(page, `failure-${scenarios}-${index}`).catch(() => {});
    console.error(await page.evaluate(() => ({ route: location.hash, dialogs: [...document.querySelectorAll('dialog[open] h2')].map(heading => heading.textContent),
      expression: document.querySelector('.seraphina-dialogue')?.dataset, phase: window.__soloTest?.state().turnPhase })).catch(() => ({})));
  }
  throw error;
} finally {
  peerSocket?.disconnect();
  await browser.close();
}
