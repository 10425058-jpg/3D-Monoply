// Authenticated production browser exercise. Run against a disposable local backend database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { summarizeFrames } from './v23-frame-summary.mjs';

const origin = process.env.V15_TEST_URL ?? 'http://127.0.0.1:5197';
assert(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const output = process.env.V15_TEST_OUT ?? '.online-test/v15-browser';
const measureV23 = process.env.V23_ONLINE_PERF === '1';
const desktop = { width: measureV23 ? 1920 : 1440, height: measureV23 ? 1080 : 900, deviceScaleFactor: 1 };
const mobile = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const pause = delay => new Promise(resolve => setTimeout(resolve, delay));
const cases = [
  { mode: 'standard', rules: 'classic-v2', count: 2, format: desktop },
  { mode: 'quick', rules: 'arcade-v2', count: 3, format: mobile },
  { mode: 'unlimited', rules: 'arcade-v2', count: 4, format: desktop },
].filter(item => !process.env.V15_CASE || process.env.V15_CASE === item.mode);
assert(cases.length);
const errors = [];
const results = [];

async function api(route, token, method = 'GET', body) {
  const resp = await fetch(`${origin}/api/v1${route}`, { method, signal: AbortSignal.timeout(12000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body) });
  const result = await resp.json();
  assert(resp.ok, `${method} ${route} returned ${resp.status} (${result.error?.code ?? 'unknown'})`);
  return result.data;
}

async function until(test, description, timeout = 30_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const result = await test();
    if (result) return result;
    await pause(200);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function click(page, label) {
  await page.bringToFront();
  const button = await page.waitForFunction(text => Array.from((document.querySelector('dialog[open]') ?? document).querySelectorAll('button'))
    .find(candidate => !candidate.disabled && !candidate.closest('[inert]') && candidate.getClientRects().length &&
      (candidate.textContent.trim() === text || candidate.getAttribute('aria-label') === text)), { timeout: 25_000 }, label);
  await button.asElement().click();
  await button.dispose();
}

async function shot(page, name) {
  await page.bringToFront();
  await page.screenshot({ path: join(output, `${name}.jpg`), quality: 88 });
}

async function ready(page, count) {
  await page.bringToFront();
  await (await page.waitForSelector('.online-match:not([inert]) .online-connection[data-connected=true]', { timeout: 90_000 })).dispose();
  await (await page.waitForFunction(expected => window.__phase2Environment?.ready && window.__graphicsAudit?.game()?.players.length === expected,
    { timeout: 90_000 }, count)).dispose();
}

async function measureModeChanges(page, matchId, count) {
  const cdp = await page.createCDPSession();
  const readings = [];
  async function sample(label) {
    await pause(1200); // Allow deferred R3F disposal of the previous canvas.
    await cdp.send('HeapProfiler.collectGarbage');
    const metrics = await page.metrics();
    const { memory, programs, quality } = await page.evaluate(() => window.__graphicsAudit.metadata());
    readings.push({ label, quality, memory, programs,
      heapBytes: metrics.JSHeapUsedSize, nodes: metrics.Nodes, listeners: metrics.JSEventListeners });
  }
  await sample('Initial Online');
  for (let cycle = 1; cycle <= 3; cycle++) {
    await page.evaluate(() => { location.hash = 'solo'; });
    await (await page.waitForFunction(() => window.__soloTest)).dispose();
    await page.evaluate(() => window.__soloTest.fixture('arcade-gallery-empty'));
    await (await page.waitForFunction(() => document.querySelector('.monopoly-app:not([inert])') &&
      window.__phase2Environment?.ready && window.__graphicsAudit && window.__soloTest.state().gameId > 0,
    { timeout: 90_000 })).dispose();
    await click(page, 'Game Settings & New Game');
    for (const quality of ['low', 'high', 'balanced']) {
      await page.select('.setup-modal select:not([name])', quality);
      await (await page.waitForFunction(tier => window.__graphicsAudit?.quality === tier &&
        window.__phase2Environment?.quality === tier && window.__centralCityAudit?.quality === tier, { timeout: 90000 }, quality)).dispose();
      await pause(400);
    }
    await click(page, 'Close settings');
    await sample(`Solo ${cycle} after Low, High, Balanced`);
    await page.evaluate(id => { location.hash = 'online/match/' + id; }, matchId);
    await ready(page, count);
    await sample(`Online ${cycle}`);
  }
  await cdp.detach();
  return readings;
}

async function account(browser, prefix) {
  const username = `${prefix}_${randomUUID().slice(0, 6)}`;
  const credentials = { username, email: `${username}@example.test`, password: randomUUID() };
  const auth = await api('/auth/register', undefined, 'POST', credentials);
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  if (measureV23) {
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().startsWith('https://fonts.googleapis.com/')) void request.respond({ contentType: 'text/css', body: '' });
      else void request.continue();
    });
  }
  await page.evaluateOnNewDocument(quality => localStorage.setItem('monopoly-graphics-quality', quality), process.env.V15_QUALITY ?? 'low');
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  assert(await page.evaluate(async ({ email, password }) => (await fetch('/api/v1/auth/login', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).ok, credentials));
  return { ...auth, page };
}

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, protocolTimeout: 120_000, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    ...(measureV23 && process.env.GPU_ADAPTER_LUID ? [`--use-adapter-luid=${process.env.GPU_ADAPTER_LUID}`] : []),
    ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])] });
const accounts = [];
try {
  for (const name of ['Ada', 'Ben', 'Cleo', 'Dev'].slice(0, Math.max(...cases.map(item => item.count)))) accounts.push(await account(browser, name));
  const host = accounts[0];
  for (const scenario of cases) {
    const { rules, count, mode, format } = scenario;
    const team = accounts.slice(0, count);
    for (const member of team) await member.page.setViewport(format);
    await host.page.goto(`${origin}/#online/lobby`, { waitUntil: 'domcontentloaded' });
    await host.page.waitForSelector('.city-lobby-actions');
    await click(host.page, 'Create a room');
    await host.page.select('select[name=rulesetId]', rules);
    await host.page.select('select[name=durationMode]', mode);
    await host.page.locator(`label:has(input[name=players][value="${count}"])`).click();
    await host.page.locator('label:has(input[name=visibility][value=private])').click();
    const created = host.page.waitForResponse(resp => resp.url().endsWith('/api/v1/rooms') && resp.request().method() === 'POST' && resp.ok());
    await click(host.page, 'Create room');
    const { data: { room, inviteCode } } = await (await created).json();
    assert.equal(room.rulesetId, rules);
    assert.equal(room.durationMode, mode);
    for (const guest of team.slice(1)) {
      await api(`/rooms/${room.roomId}/join`, guest.accessToken, 'POST', { inviteCode });
      await api(`/rooms/${room.roomId}/ready`, guest.accessToken, 'PATCH', { isReady: true });
    }
    const started = host.page.waitForResponse(resp => resp.url().endsWith(`/rooms/${room.roomId}/start`) && resp.ok());
    await click(host.page, 'Start game');
    const { data: { matchId } } = await (await started).json();
    const route = `${origin}/?graphicsAudit${measureV23 ? '&soloTest' : ''}#online/match/${matchId}`;
    const snapshot = (member = host) => api(`/matches/${matchId}`, member.accessToken);
    for (const member of team) {
      await member.page.goto(route, { waitUntil: 'domcontentloaded' });
      await ready(member.page, count);
    }
    let view = await until(async () => { const state = await snapshot(); return state.parity.opening?.closeAt && state; }, 'opening round');
    const originalSeats = view.players.map(player => [player.seatOrder, player.color, player.token]);
    assert.equal(view.currentPlayerId, null);
    assert.equal(view.parity.clock.deadline, null);
    await shot(host.page, `${mode}-opening`);
    let manualRolls = 0;
    for (let attempt = 0; view.parity.opening?.pending.length && attempt < 40; attempt++) {
      const { pending, round } = view.parity.opening;
      const player = view.players.find(row => row.seatOrder === pending[0]);
      const member = team.find(candidate => candidate.user.id === player.userId);
      await click(member.page, 'Roll for turn order');
      manualRolls++;
      view = await until(async () => {
        const current = await snapshot();
        const opening = current.parity.opening;
        return (!opening || opening.round !== round || !opening.pending.includes(player.seatOrder)) && current;
      }, `opening receipt for seat ${player.seatOrder}`);
      assert(view.players.every(row => row.position === 0 && row.money === 1500));
    }
    const order = view.parity.opening?.order ?? view.parity.turnOrder;
    assert.equal(new Set(order).size, count);
    if (view.parity.opening) await shot(host.page, `${mode}-order`);
    view = await until(async () => { const state = await snapshot(); return !state.parity.opening && state; }, 'first gameplay turn');
    assert.deepEqual(view.parity.turnOrder, order);
    assert.deepEqual(view.players.map(player => [player.seatOrder, player.color, player.token]), originalSeats);
    assert.equal(view.players.find(row => row.playerId === view.currentPlayerId).seatOrder, order[0]);
    if (mode === 'unlimited') assert.equal(view.parity.clock.deadline, null);
    else assert.equal(view.parity.clock.deadline - view.parity.clock.startedAt, mode === 'quick' ? 300_000 : 600_000);

    const active = team.find(member => view.players.find(row => row.playerId === view.currentPlayerId).userId === member.user.id);
    const rival = team.find(member => member !== active);
    await active.page.bringToFront();
    await (await active.page.waitForFunction(() => !document.querySelector('dialog[open]'))).dispose();
    if (mode !== 'unlimited') assert.match(await active.page.$eval('.match-clock strong', el => el.textContent), /^\d{2}:\d{2}$/);
    await shot(active.page, `after-online-${mode === 'quick' ? 'mobile' : mode === 'unlimited' ? 'desktop' : 'standard'}`);

    const performance = {};
    if (measureV23) {
      await active.page.evaluate(() => {
        window.__graphicsAudit.camera([0, 35, 37], [0, .5, 0], true);
        window.__graphicsAudit.start();
      });
      await pause(6000);
      const { samples, metadata } = await active.page.evaluate(() => window.__graphicsAudit.stop());
      performance.idle = summarizeFrames(samples);
      performance.renderer = metadata.renderer;
      performance.buffer = metadata.drawingBuffer;
      performance.dpr = metadata.dpr;
    }
    await click(active.page, 'Trade');
    const input = await active.page.waitForSelector('dialog[open] input[type=number]');
    await input.click({ clickCount: 3 }); await input.type('25');
    await click(active.page, 'Send offer');
    const pending = await until(async () => { const state = await snapshot(); return state.parity.pendingTrade && state; }, 'pending trade');
    const receiver = team.find(member => pending.players.find(row => row.seatOrder === pending.parity.pendingTrade.toPlayerId).userId === member.user.id);
    if (measureV23) {
      await receiver.page.bringToFront();
      await receiver.page.evaluate(() => {
        window.__graphicsAudit.camera([0, 35, 37], [0, .5, 0], true);
        window.__graphicsAudit.start();
      });
    }
    await click(receiver.page, 'Accept trade');
    const trade = await until(async () => { const state = await snapshot(); return !state.parity.pendingTrade && state.players.some(row => row.money === 1525) && state; }, 'trade settlement');
    assert.equal(trade.players.find(row => row.userId === active.user.id).money, 1475);
    assert.equal(trade.players.find(row => row.userId === receiver.user.id).money, 1525);
    assert.equal(trade.players.reduce((sum, row) => sum + row.money, 0), count * 1500);
    if (measureV23) {
      await pause(2400);
      performance.trade = summarizeFrames(await receiver.page.evaluate(() => window.__graphicsAudit.stop().samples));
      await active.page.bringToFront();
      await active.page.evaluate(() => window.__graphicsAudit.start());
    }

    const [rollResponse] = await Promise.all([
      active.page.waitForResponse(response => response.request().method() === 'POST' &&
        response.url().endsWith(`/matches/${matchId}/actions/roll-dice`)),
      click(active.page, 'Roll dice'),
    ]);
    assert(rollResponse.ok(), `Manual roll returned HTTP ${rollResponse.status()}`);
    const { data: receipt } = await rollResponse.json();
    assert.equal(receipt.stateVersion, trade.stateVersion + 1);
    const rolled = await until(async () => {
      const state = await snapshot();
      return state.stateVersion >= receipt.stateVersion && state.dice && state;
    }, 'gameplay dice');
    await active.page.waitForFunction(expected => window.__graphicsAudit?.game().players.every(player =>
      player.position === expected.find(row => row.seatOrder === player.id).position), { timeout: 30_000 }, rolled.players);
    const mirrored = await snapshot(rival);
    assert.deepEqual(mirrored.players, rolled.players);
    assert.deepEqual(mirrored.dice, rolled.dice);
    assert(!('gameplayState' in mirrored) && !('chanceDeck' in mirrored.parity));
    if (measureV23) {
      performance.rollAndMove = summarizeFrames(await active.page.evaluate(() => window.__graphicsAudit.stop().samples));
    }
    let landing = rolled.turnPhase;
    if (rolled.turnPhase === 'LANDED_ACTION' && (await snapshot(active)).allowedActions.includes('buy-property')) {
      await click(active.page, 'Buy property');
      const spaceId = rolled.pendingPurchaseSpaceId;
      const bought = await until(async () => {
        const state = await snapshot(active);
        return state.properties.find(property => property.spaceId === spaceId)?.ownerPlayerId === rolled.currentPlayerId && state;
      }, 'purchased property');
      landing = 'PURCHASED';
      if (bought.allowedActions.includes('upgrade-property')) {
        await click(active.page, 'Build');
        const upgrade = await active.page.waitForSelector('.evolution-footer button.is-primary:not(:disabled)', { visible: true });
        await upgrade.click();
        await until(async () => (await snapshot(active)).parity.development[spaceId] === 1, 'property development');
        landing = 'DEVELOPED';
        await shot(active.page, `${mode}-development`);
      }
    } else if (rolled.turnPhase === 'CARD_PENDING') {
      await click(active.page, 'Draw Card');
      await click(active.page, 'Confirm');
      await until(async () => (await snapshot(active)).stateVersion >= rolled.stateVersion + 2, 'manual card committed');
      landing = 'CARD_CONFIRMED';
    }
    if (mode !== 'quick') {
      // Reloading the rival's 3D scene can take longer than the active seat's decision window.
      await rival.page.reload({ waitUntil: 'domcontentloaded' });
      await ready(rival.page, count);
      assert.deepEqual((await snapshot(rival)).parity.openingRolls, trade.parity.openingRolls);
    }
    if (measureV23) performance.modeChanges = await measureModeChanges(active.page, matchId, count);
    results.push({ mode, rules, count, viewport: format, manualRolls, seats: originalSeats, order, clock: view.parity.clock,
      ...(measureV23 && { performance }),
      tradeBalances: trade.players.map(row => row.money), gameplayDice: rolled.dice.values, landing });
    console.log(`PASS ${count} authenticated ${rules} browser seats in ${mode}, opening, trade, committed movement and synchronization`);
    for (const member of team) await member.page.goto(origin, { waitUntil: 'domcontentloaded' });
  }

  if (!process.env.V15_CASE) {
    const solo = accounts[0].page;
    await solo.setViewport(desktop);
    await solo.goto(`${origin}/?graphicsAudit#solo`, { waitUntil: 'domcontentloaded' });
    await solo.waitForSelector('dialog[open] select[name=durationMode]');
    await solo.select('select[name=durationMode]', 'quick');
    await click(solo, 'Start game');
    await solo.waitForFunction(() => document.querySelector('dialog[open]')?.textContent.includes('Opening Dice Roll'));
    await shot(solo, 'solo-opening');
    while (await solo.$('dialog[open].opening-match')) {
      const enabled = await solo.evaluate(() => [...document.querySelectorAll('dialog[open] button')].some(el => el.textContent.trim() === 'Roll for turn order' && !el.disabled));
      if (enabled) await click(solo, 'Roll for turn order');
      await pause(250);
    }
    await solo.waitForSelector('.match-clock');
    await shot(solo, 'after-solo-desktop');
    await solo.reload({ waitUntil: 'domcontentloaded' });
    await solo.waitForSelector('.monopoly-app:not([inert]) .match-clock');
    results.push({ mode: 'solo-quick', timer: await solo.$eval('.match-clock strong', node => node.textContent) });
    console.log('PASS Solo Quick opening, automatic rival rolls, match clock and session restore');
  }
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'browser-results.json'), JSON.stringify({ chrome: await browser.version(), results, errors }, null, 2) + '\n');
} catch (error) {
  for (const [index, member] of accounts.entries()) {
    await shot(member.page, `failure-${index}`).catch(() => {});
    console.error(await member.page.evaluate(() => ({ hash: location.hash, dialog: document.querySelector('dialog[open]')?.textContent.slice(0, 420),
      connection: document.querySelector('.online-connection')?.textContent, phase: window.__graphicsAudit?.game()?.turnPhase })).catch(() => ({})));
  }
  throw error;
} finally { await browser.close(); }
