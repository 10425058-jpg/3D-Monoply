// Real authenticated UI + Nest + disposable PostgreSQL. The isolated card
// fixture runs the actual engine and persists its result under the match lock.
// Requires the built backend, running same-origin server, and DATABASE_URL.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';

const origin = process.env.ONLINE_TEST_URL || 'http://localhost:3000';
assert.ok(process.env.DATABASE_URL, 'Use a disposable PostgreSQL DATABASE_URL');
for (const url of [origin, process.env.DATABASE_URL]) {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname), 'Card fixtures require loopback test services');
}
const requireBackend = createRequire(new URL('../backend/package.json', import.meta.url));
const {io} = requireBackend('socket.io-client');
const {PrismaClient} = requireBackend('@prisma/client');
const {applyAction} = requireBackend('./dist/game/rules/engine');
const {CONTENT, lockMatch, loadMatch, toEngineState, saveEngineState, appendEvents} = requireBackend('./dist/matches/match-store');
const prisma = new PrismaClient();
const output = `${process.env.ONLINE_TEST_OUT || '.online-test/rules-audit'}/utility-card`;
await mkdir(output, {recursive: true});
const users = [];
let roomId, browser, page, guestSocket;
async function api(method, path, token, body) {
  const response = await fetch(`${origin}/api/v1${path}`, {method,
    headers: {...(token ? {Authorization: `Bearer ${token}`} : {}), ...(body === undefined ? {} : {'Content-Type': 'application/json'})},
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(12000)});
  const result = await response.json();
  assert.ok(response.ok, `${method} ${path}: ${JSON.stringify(result.error)}`);
  return result.data;
}
try {
  for (let index = 0; index < 2; index++) {
    const username = `utility_${randomUUID().slice(0, 8)}`;
    const email = `${username}@example.test`, password = randomUUID();
    const session = await api('POST', '/auth/register', null, {username, email, password});
    users.push({...session, email, password});
  }
  const room = (await api('POST', '/rooms', users[0].accessToken,
    {mapId: 'central-castle', maxPlayers: 2, isPrivate: false})).room;
  roomId = room.roomId;
  await api('POST', `/rooms/${roomId}/join`, users[1].accessToken, {});
  await api('PATCH', `/rooms/${roomId}/ready`, users[1].accessToken, {isReady: true});
  const {matchId} = await api('POST', `/rooms/${roomId}/start`, users[0].accessToken,
    {rulesetId: 'mini-v1', contentVersion: 'central-castle@1'});
  guestSocket = io(`${origin}/game`, {auth: {token: users[1].accessToken}, autoConnect: false});
  await new Promise((resolve, reject) => {
    guestSocket.once('connect', resolve);
    guestSocket.once('connect_error', reject);
    guestSocket.connect();
  });
  assert.equal((await guestSocket.timeout(8000).emitWithAck('match:join', {matchId})).ok, true);
  await prisma.$transaction(async tx => {
    assert.equal(await lockMatch(tx, matchId), true);
    const before = await loadMatch(tx, matchId), state = toEngineState(before);
    state.players[0].position = 4;
    state.decks.chance = ['ch_4', ...state.decks.chance.filter(id => id !== 'ch_4')];
    state.owners[12] = state.players[1].playerId;
    const faces = [0, 1], now = new Date(), version = before.stateVersion + 1;
    const result = applyAction(state, {type: 'roll-dice', actorPlayerId: state.players[0].playerId},
      {content: CONTENT, now: now.toISOString(), stateVersion: version, rng: {int: maximum => {
        assert.equal(maximum, 6); assert.ok(faces.length); return faces.shift();
      }}});
    assert.equal(result.state.players[0].money, 1470);
    assert.equal(result.state.players[1].money, 1530);
    await saveEngineState(tx, before, result.state, version, now);
    await appendEvents(tx, matchId, version, result.events, now);
  });
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: process.env.CI ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
  });
  page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('monopoly-seraphina', '{"enabled":false}'));
  await page.setViewport({width: 1440, height: 900});
  await page.goto(`${origin}/#online/lobby`);
  await page.waitForSelector('input[name=email]');
  await page.type('input[name=email]', users[0].email);
  await page.type('input[name=password]', users[0].password);
  const signIn = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Sign in'));
  await signIn.asElement().click(); await signIn.dispose();
  await page.waitForSelector('.city-lobby-actions');
  await page.goto(`${origin}/?graphicsAudit#online/match/${matchId}`);
  await page.waitForSelector('.online-match:not([inert]) .royal-utility', {timeout: 120000});
  assert.equal(await page.$('.landmark-upgrade, .fantasy-shortcuts, .resource-pill.stars, [aria-label="Fast playback"]'), null);
  await page.click('button[title="Monopoly Rules & Guide"]');
  await page.waitForSelector('dialog[open].rules-modal');
  assert.match(await page.$eval('dialog[open].rules-modal', element => element.textContent), /Mini-v1 rules.*Pay \$50 bail/);
  await page.click('dialog[open] button[aria-label="Close rules"]');
  await page.waitForSelector('dialog[open].rules-modal', {hidden: true});
  await page.click('button[title="Game Statistics & Portfolio"]');
  await page.waitForSelector('dialog[open] .match-activity-toggle');
  await page.click('dialog[open] .match-activity-toggle');
  const cardDetails = 'dialog[open] [data-activity-kind="card"] .activity-event-details';
  await page.click(`${cardDetails} summary`);
  const instructions = await page.$eval(`${cardDetails} p`, element => element.textContent);
  assert.match(instructions, /10 times/);
  assert.match(instructions, /same two dice.*land on Wheel of Fate/);
  assert.match(instructions, /Do not roll again/);
  assert.match(instructions, /unowned.*buy/i);
  await page.setViewport({width: 390, height: 844});
  await page.waitForFunction(selector => {
    const bounds = document.querySelector(selector)?.getBoundingClientRect();
    return bounds && bounds.width > 0 && bounds.left >= 0 && bounds.right <= innerWidth;
  }, {}, `${cardDetails} p`);
  assert.deepEqual(errors, []);
  await page.screenshot({path: `${output}/online-utility-mobile.png`});
  await page.setViewport({width: 1440, height: 900});
  // Start from a legal purchase decision, then submit through the real UI and
  // action endpoint. The server's engine, ledger, and broadcasts stay live.
  await prisma.$transaction(async tx => {
    assert.equal(await lockMatch(tx, matchId), true);
    const before = await loadMatch(tx, matchId), state = toEngineState(before);
    state.players[0].position = 3;
    state.pendingPurchaseSpaceId = 3;
    state.turnPhase = 'LANDED_ACTION';
    await saveEngineState(tx, before, state, before.stateVersion + 1, new Date());
  });
  await page.reload({waitUntil: 'domcontentloaded'});
  const buy = 'button[aria-label="Buy property"]:enabled';
  await page.waitForSelector(buy, {timeout: 60_000});
  assert.match(await page.$eval(buy, button => button.title), /Oakwood Village for \$60/);
  await page.click('.turn-cue-action');
  const deed = '.fantasy-deed[aria-label="Oakwood Village title deed"]';
  await page.waitForSelector(deed);
  assert.equal(await page.$('.turn-cue-action'), null, 'The deed preview is already open');
  assert.match(await page.$eval(deed, element => element.textContent), /Unowned.*Purchase price\$60.*Base rent\$4/);
  assert.doesNotMatch(await page.$eval(deed, element => element.textContent), /Mortgage|With 1 house/);
  await page.screenshot({path: `${output}/online-deed.png`});
  await page.click(`${deed} button[aria-label="Close property card"]`);
  await page.waitForSelector(deed, {hidden: true});
  await page.waitForFunction(() => !!window.__graphicsAudit && !!window.__phase2Environment?.ready, {timeout: 90_000});
  await page.evaluate(() => window.__graphicsAudit.start());
  const [receiptResponse] = await Promise.all([
    page.waitForResponse(response => response.ok() && response.url().endsWith('/actions/buy-property')),
    page.click(buy),
  ]);
  const receipt = (await receiptResponse.json()).data;
  await page.waitForSelector('.receipt-purchase', {timeout: 60_000});
  const purchase = await page.$eval('.receipt-purchase', element => element.textContent);
  assert.match(purchase, /Purchased Oakwood Village.*\$60.*1,410.*Bank/);
  assert.equal(await page.$$eval('.receipt-purchase', elements => elements.length), 1);
  await page.screenshot({path: `${output}/online-purchase.png`});
  const {samples} = await page.evaluate(() => window.__graphicsAudit.stop());
  assert.ok(samples.length > 0);
  const replay = await api('POST', `/matches/${matchId}/actions/buy-property`, users[0].accessToken, JSON.parse(receiptResponse.request().postData()));
  assert.equal(replay.actionId, receipt.actionId);
  assert.equal(replay.stateVersion, receipt.stateVersion);
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => window.__graphicsAudit?.game().properties[3]?.ownerId === 0 &&
    document.querySelector('.online-match:not([inert]) .online-connection[data-connected="true"]'), {timeout: 60_000});
  assert.equal(await page.$('.receipt-purchase'), null);
  assert.deepEqual(errors, []);
  await writeFile(`${output}/results.json`, JSON.stringify({
    passed: ['UI-01 authenticated Online card instructions and existing-dice 10x rent', 'Royal Rules and supported Online mini-v1 controls',
      'Shared deed preview with Online rent schedule and purchase price',
      'One committed purchase receipt with exact balance and no replay on reload'],
    purchase: { amount: 60, balance: 1410, version: receipt.stateVersion, frames: samples.length,
      peakDrawCalls: Math.max(...samples.map(sample => sample.calls)) }, errors,
  }, null, 2));
  console.log('Passed restored Online card instructions, live purchase, action replay, and quiet reload.');
} catch (error) {
  if (page && !page.isClosed()) {
    console.error('Online purchase diagnostics', await page.evaluate(() => ({
      connection: document.querySelector('.online-connection')?.textContent,
      actions: [...document.querySelectorAll('.action-tray button')].map(button => [button.textContent, button.disabled]),
      notice: document.querySelector('.city-error,.game-turn-cue')?.textContent,
    })).catch(() => ({})));
    await page.screenshot({path: `${output}/failure.png`}).catch(() => {});
  }
  throw error;
} finally {
  await browser?.close();
  guestSocket?.disconnect();
  if (roomId) {
    await prisma.match.deleteMany({where: {roomId}});
    await prisma.room.deleteMany({where: {id: roomId}});
  }
  await prisma.user.deleteMany({where: {id: {in: users.map(user => user.user.id)}}});
  await prisma.$disconnect();
}
