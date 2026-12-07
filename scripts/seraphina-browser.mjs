import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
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
const pages = new Set();
const frameIntervals = {};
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
  pages.add(page);
  page.once('close', () => pages.delete(page));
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

async function holdNoticeOnArrival(page, selector) {
  await page.evaluate(selector => {
    const observer = new MutationObserver(() => {
      const button = document.querySelector(selector);
      if (!button) return;
      observer.disconnect();
      setTimeout(() => button.focus({ preventScroll: true }), 100);
    });
    observer.observe(document.body, { childList: true, attributes: true, subtree: true });
  }, selector);
}

async function waitForPose(page, pose, topic) {
  await page.waitForFunction((pose, topic) => {
    const bubble = document.querySelector(`.seraphina-dialogue[data-expression="${pose}"]${topic ? `[data-topic="${topic}"]` : ''}`);
    return bubble && !bubble.closest('[aria-hidden="true"]') && bubble.getClientRects().length > 0 &&
      Number(getComputedStyle(bubble).opacity) > .95 && bubble.querySelector('img')?.naturalWidth;
  }, { polling: 120, timeout: 55_000 }, pose, topic);
}

// Printed text is independent of the companion line and stays intact at both stages.
const draws = [
  { id: 'ch_6', deck: 'Wheel of Fate', title: 'Treasury Dividend',
    instruction: 'The Bank issues a royal dividend. Collect $50.', amount: '$50',
    preview: 'cardPreviewReward', own: 'cardGood', observer: 'cardRivalGain' },
  { id: 'cc_3', deck: 'Kingdom Treasury', title: 'Court Healer’s Fee',
    instruction: 'The court healer sends a bill. Pay $50.', amount: '$50',
    preview: 'cardPreviewCost', own: 'cardBad', observer: 'cardRivalLoss' },
  { id: 'ch_2', deck: 'Wheel of Fate', title: 'Advance to Dragon Fortress',
    instruction: 'Advance to Dragon Fortress. If you pass Royal Gateway (GO), collect $200.',
    preview: 'cardPreviewMove', own: 'cardMove', observer: 'cardRivalMove' },
];

async function checkReveal(page, card, actor, enabled = true) {
  await page.waitForSelector('dialog[open].card-reveal .card-parchment');
  const view = await page.$eval('dialog[open].card-reveal', element => ({
    deck: element.querySelector('.royal-dialog-title').textContent,
    art: !!element.querySelector('.royal-dialog-header .royal-art'),
    title: element.querySelector('.card-parchment h3').textContent,
    instruction: element.querySelector('.card-instructions').textContent,
    actor: element.querySelector('.card-drawer').textContent,
    topic: element.querySelector('.card-spread .royal-notification')?.dataset.topic,
    confirm: element.querySelector('.modal-primary').textContent.trim(),
    separate: !!document.querySelector('.seraphina-dock'),
  }));
  assert.deepEqual(view, { deck: card.deck, art: true, title: card.title, instruction: card.instruction,
    actor: `${actor} drew this card`, topic: enabled ? card.preview : undefined, confirm: 'Confirm', separate: false });
}

async function checkResult(page, card, actor, topic) {
  const selector = `.match-notice[data-card-id="${card.id}"][data-card-status="resolved"]:not([aria-hidden])`;
  await page.waitForFunction((selector, topic) => {
    const panel = document.querySelector(selector);
    const line = panel?.querySelector('.royal-notification[data-topic]');
    return panel && (topic ? line?.dataset.topic === topic && line.querySelector('img')?.naturalWidth : !line);
  }, { polling: 120, timeout: 55_000 }, selector, topic);
  const view = await page.$eval(selector, element => ({
    deck: element.querySelector('.match-announcement-label').textContent,
    art: !!element.querySelector('.match-announcement-heading .royal-art'),
    title: element.querySelector('h2').textContent,
    instruction: element.querySelector('.match-card-instructions').textContent,
    actor: element.querySelector('.match-announcement-actor').textContent,
    receipt: element.querySelector('.activity-transfer')?.textContent,
    dismissals: element.querySelectorAll('button').length,
    dismissLabel: element.querySelector('button').getAttribute('aria-label'),
    notices: document.querySelectorAll('.match-notice:not([aria-hidden])').length,
    separate: !!document.querySelector('.seraphina-dock'),
  }));
  const { receipt, ...body } = view;
  assert.deepEqual(body, { deck: card.deck, art: true, title: card.title, instruction: card.instruction,
    actor: `${actor[0]}${actor} drew this card`, dismissals: 1, dismissLabel: 'Dismiss live notice', notices: 1, separate: false });
  if (card.amount) {
    assert.ok(receipt?.includes(card.amount));
    assert.ok(receipt.includes(actor) && receipt.includes('Bank'), receipt);
    assert.match(receipt, card.id === 'ch_6' ? /balance/ : /left/);
  }
  return selector;
}

async function captureMotion(page, label, pose, times) {
  if (!process.env.V21_CAPTURE_MOTION) return;
  const selector = `.seraphina-dialogue[data-expression="${pose}"]`;
  const region = await page.$(selector);
  const dismiss = await region.evaluateHandle(element =>
    element.closest('.match-notice')?.querySelector('.match-notice-close') ?? element.querySelector('.seraphina-dismiss'));
  await dismiss.evaluate(element => element.focus({ preventScroll: true }));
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
    element.querySelector('.seraphina-portrait').getAnimations({ subtree: true }).forEach(animation => animation.play());
  });
  await dismiss.evaluate(element => element.blur());
  await dismiss.dispose();
}

async function solo() {
  const page = await newPage(desktop);
  await page.bringToFront();
  await page.goto(`${origin}/?soloTest#solo`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__soloTest && !!document.querySelector('.monopoly-app:not([inert])'), { timeout: 150_000, polling: 250 });
  console.log('Solo board revealed');
  const fixture = async name => {
    const previous = await page.evaluate(name => {
      const revealed = performance.getEntriesByName('game-loading:revealed').at(-1)?.startTime ?? 0;
      window.__soloTest.fixture(name);
      return revealed;
    }, name);
    await page.waitForFunction(previous => document.querySelector('.monopoly-app:not([inert])') &&
      performance.getEntriesByName('game-loading:revealed').at(-1)?.startTime > previous, { timeout: 90_000 }, previous);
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

  if (['all', 'solo', 'solo-transactions'].includes(scenarios)) await soloTransactions(page, fixture, roll, draw);
  if (['all', 'solo', 'solo-cards'].includes(scenarios)) await soloCards(page, fixture, draw);
  if (['all', 'solo', 'solo-assistant'].includes(scenarios)) await soloAssistant(page, fixture, roll);
  if (scenarios === 'royal-captures') await royalCaptures(page, fixture, roll, draw);
  await page.close();
}

async function royalCaptures(page, fixture, roll, draw) {
  const baseline = process.env.V22_BASELINE === 'true';
  const capture = async (kind, selector, topic) => {
    await page.waitForFunction((selector, topic) => {
      const panel = document.querySelector(selector);
      return panel?.querySelector(`[data-topic="${topic}"] img`)?.naturalWidth && +getComputedStyle(panel).opacity > .98;
    }, { polling: 150, timeout: 55_000 }, selector, topic);
    if (!baseline) {
      const layout = await page.$eval(selector, panel => {
        const surface = panel.querySelector('.royal-notification');
        const bounds = panel.getBoundingClientRect();
        const presenter = surface.querySelector('.royal-notification-presenter').getBoundingClientRect();
        const content = surface.querySelector('.royal-notification-main').getBoundingClientRect();
        return { rows: document.querySelectorAll('.match-notice:not([data-closing])').length,
          tone: getComputedStyle(surface).backgroundColor, separate: !!surface.querySelector('.seraphina-bubble'),
          name: surface.querySelector('.royal-notification-nameplate')?.textContent.trim(),
          separateColumns: presenter.left < content.left && presenter.top < content.bottom,
          left: bounds.left, top: bounds.top, rightGap: innerWidth - bounds.right, bottom: bounds.bottom, height: innerHeight,
          centerX: (bounds.left + bounds.right - innerWidth) / 2, centerY: (bounds.top + bounds.bottom - innerHeight) / 2 };
      });
      assert.equal(layout.tone, 'rgb(255, 248, 232)');
      assert.deepEqual([layout.rows, layout.separate, layout.name, layout.separateColumns], [1, false, 'Seraphina', true]);
      assert.ok(layout.left >= 0 && layout.rightGap >= 0 && layout.bottom < layout.height, JSON.stringify(layout));
      if (kind === 'purchase') assert.ok(Math.abs(layout.rightGap - 20) < 2 && Math.abs(layout.top - 124) < 2, JSON.stringify(layout));
      else assert.ok(Math.abs(layout.centerX) < 2 && Math.abs(layout.centerY) < 2, JSON.stringify(layout));
    }
    await shot(page, kind);
    frameIntervals[kind] = await page.evaluate(() => new Promise(resolve => {
      const intervals = [];
      let previous;
      const sample = now => {
        if (previous !== undefined) intervals.push(now - previous);
        previous = now;
        if (intervals.length < 35) requestAnimationFrame(sample);
        else resolve(intervals);
      };
      requestAnimationFrame(sample);
    }));
    console.log(`Captured ${kind}`);
  };
  await page.evaluate(() => {
    localStorage.setItem('monopoly-seraphina-tutorial-arcade', 'seen');
    localStorage.setItem('monopoly-seraphina-tutorial-classic', 'seen');
  });
  await fixture('arcade-evolution');
  await roll(2, 4, 'LANDED_ACTION');
  const purchase = '.match-notice[data-activity-notice="purchase"]';
  await holdNoticeOnArrival(page, `${purchase} .match-notice-close`);
  await clickLabel(page, 'Buy');
  await capture('purchase', purchase, 'purchase');
  assert.match(await page.$eval(`${purchase} .activity-transfer`, element => element.textContent), /You.*\$100.*Bank/);

  const rent = '.match-notice[data-activity-notice="rent"]';
  await fixture('arcade-rent');
  await roll(1, 2, 'DEBT_RESOLUTION');
  const amount = await page.evaluate(() => window.__soloTest.state().pendingDebt.amount);
  await holdNoticeOnArrival(page, `${rent} .match-notice-close`);
  await clickLabel(page, `Pay $${amount}`);
  await capture('rent', rent, 'rentOut');
  assert.match(await page.$eval(`${rent} .activity-transfer`, element => element.textContent), /You.*Victoria/);
  assert.equal(await page.$eval(`${rent} [data-topic="rentOut"]`, element => element.dataset.expression), 'shocked');

  const jailCard = { id: 'ch_9', deck: 'Wheel of Fate', title: 'Royal Summons',
    instruction: 'Go directly to the Royal Dungeon (Jail). Skip the Royal Gateway (GO) and forfeit the $200 salary.' };
  for (const [kind, card, seat, actor, topic] of [
    ['positive-card', draws[0], 0, 'You', 'cardGood'],
    ['negative-card', draws[1], 0, 'You', 'cardBad'],
    ['jail', jailCard, 2, 'Arthur', 'cardRivalJail'],
  ]) {
    await fixture('arcade-activity');
    const selector = `.match-notice[data-card-id="${card.id}"][data-card-status="resolved"]`;
    await holdNoticeOnArrival(page, `${selector} .match-notice-close`);
    await page.evaluate(({ seat, id }) => window.__soloTest.prepareCard(seat, id), { seat, id: card.id });
    if (kind === 'positive-card' && !baseline) {
      await clickLabel(page, 'Draw Card');
      await checkReveal(page, card, actor);
      await shot(page, 'card-confirmation');
      await clickLabel(page, 'Confirm');
    } else if (seat === 0) await draw();
    await capture(kind, selector, topic);
    const content = await page.$eval(selector, element => element.textContent);
    assert.ok(content.includes(card.title) && content.includes(card.instruction) && content.includes(`${actor} drew this card`));
    if (kind === 'jail' && !baseline) {
      await page.setViewport({ ...desktop, width: phone.width, height: phone.height });
      await capture('jail-mobile', selector, topic);
    }
  }
}

async function soloTransactions(page, fixture, roll, draw) {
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
  assert.match(await page.$eval('[data-topic="purchase"] .seraphina-copy', element => element.textContent), /\$100/);
  assert.match(await page.$eval('.match-notice[data-activity-notice="purchase"] .activity-transfer', element => element.textContent), /You.*\$100.*Bank/);
  await captureMotion(page, 'solo-clap', 'celebration', [0, 105, 210, 335, 460, 570, 715, 900, 1180]);
  await shot(page, 'solo-purchase');
  await clickLabel(page, 'Dismiss live notice');
  if (!await page.$('.evolution-footer button')) await clickLabel(page, 'Build');
  await page.click('.evolution-footer button:not(:disabled)');
  await waitForPose(page, 'proud', 'upgrade');
  assert.match(await page.$eval('.match-notice[data-activity-notice="upgrade"]', element => element.textContent), /\$50/);
  await shot(page, 'solo-upgrade');

  await fixture('chance');
  await roll(1, 2, 'CARD_PENDING');
  await clickLabel(page, 'Draw Card');
  await checkReveal(page, draws[0], 'You');
  await shot(page, 'solo-card-confirmation');
  await clickLabel(page, 'Confirm');
  await checkResult(page, draws[0], 'You', 'cardGood');
  await waitForPose(page, 'excited', 'cardGood');
  assert.match(await page.$eval('[data-topic="cardGood"] .seraphina-copy', element => element.textContent), /\$50/);
  await shot(page, 'solo-card-reward');

  await fixture('railroad-rent');
  await roll(1, 3, 'CARD_PENDING');
  await draw();
  await page.waitForSelector('dialog[open].rent-payment');
  const rent = await page.evaluate(() => window.__soloTest.state().pendingDebt.amount);
  await clickLabel(page, `Pay $${rent}`);
  await waitForPose(page, 'sad', 'rentOut');
  assert.match(await page.$eval('.match-notice[data-activity-notice="rent"] .activity-transfer', element => element.textContent), /You.*Rival 1/);
  await shot(page, 'solo-rent-payment');
  if (await page.waitForSelector('dialog[open].raid-modal', { timeout: 3500 }).catch(() => null)) {
    await clickLabel(page, 'Skip this event');
  }
  await page.evaluate(() => document.querySelector('.match-notice:not([aria-hidden]):has([data-topic="rentOut"]) .match-notice-close')?.click());
  await waitForPose(page, 'disappointed', 'cardBad');
  assert.match(await page.$eval('[data-topic="cardBad"] .seraphina-copy', element => element.textContent), new RegExp(`\\$${rent}`));
  await shot(page, 'solo-card-expense');

  await holdNoticeOnArrival(page, '.match-notice:has([data-topic="rentIn"]) .match-notice-close');
  await fixture('ai-rent');
  await page.waitForFunction(() => window.__soloTest.state().activity.some(event => event.kind === 'rent'));
  await waitForPose(page, 'happy', 'rentIn');
  assert.match(await page.$eval('.match-notice[data-activity-notice="rent"] .activity-transfer', element => element.textContent), /Rival 1.*You/);
  assert.equal(await page.$('.seraphina-dock'), null);
  await shot(page, 'solo-rent-received');
  console.log('PASS Solo tutorial, purchase, upgrade, card confirmation and both sides of rent');
}

async function soloCards(page, fixture, draw) {
  await page.evaluate(() => localStorage.setItem('monopoly-activity-notices', 'important'));
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'monopoly-activity-notices' })));
  for (const [seat, actor] of ['You', 'Victoria', 'Arthur', 'Elena'].entries()) {
    for (const card of draws) {
      await fixture('arcade-activity');
      const trackPreview = seat === 1 && card.id === 'ch_6';
      if (trackPreview) await page.evaluate(id => {
        window.__firstPreview = null;
        const observer = new MutationObserver(() => {
          const article = document.querySelector(`.match-notice[data-card-id="${id}"][data-card-status="drawn"]`);
          if (article) {
            window.__firstPreview = article;
            observer.disconnect();
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }, card.id);
      await page.evaluate(({ seat, id }) => window.__soloTest.prepareCard(seat, id), { seat, id: card.id });
      if (seat === 0) {
        await clickLabel(page, 'Draw Card');
        await checkReveal(page, card, actor);
        await clickLabel(page, 'Confirm');
      }
      const selector = await checkResult(page, card, actor, seat === 0 ? card.own : card.observer);
      if (trackPreview) {
        assert.ok(await page.$eval(selector, article => article === window.__firstPreview), 'The existing AI card gains its receipt in place');
      }
      if (seat === 1) await shot(page, `solo-ai-${card.id}`);
      console.log(`Verified Solo ${actor} · ${card.title}`);
    }
  }
  const jailCard = { id: 'ch_9', deck: 'Wheel of Fate', title: 'Royal Summons',
    instruction: 'Go directly to the Royal Dungeon (Jail). Skip the Royal Gateway (GO) and forfeit the $200 salary.' };
  await fixture('arcade-activity');
  await page.evaluate(() => window.__soloTest.prepareCard(0, 'ch_9'));
  await draw();
  const jailResult = await checkResult(page, jailCard, 'You', 'cardJail');
  await page.click(`${jailResult} .match-notice-close`);
  await page.waitForSelector(jailResult, { hidden: true });
  assert.equal(await page.$('.match-notice[data-activity-notice="jail"]'), null);
  assert.ok(await page.evaluate(() => window.__soloTest.state().activity.some(event => event.kind === 'jail')));
  console.log('PASS Solo three card outcomes for all four seats and direct Jail deduplication');
}

async function soloAssistant(page, fixture, roll) {
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await fixture('arcade-rent-short');
  await roll(1, 2, 'DEBT_RESOLUTION');
  await waitForPose(page, 'worried', 'shortfall');
  assert.ok(await page.$('dialog[open].debt-resolution .seraphina-dialogue'));
  assert.equal(await page.$('.seraphina-portrait[data-motion]'), null);
  await shot(page, 'solo-shortfall');
  await settings(page);
  await page.goto(`${origin}/?soloTest#solo`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__soloTest && !!document.querySelector('.monopoly-app:not([inert])'), { timeout: 150_000 });
  await fixture('arcade-activity');
  await holdNoticeOnArrival(page, '.match-notice[data-card-id="ch_2"][data-card-status="resolved"] .match-notice-close');
  await page.evaluate(() => window.__soloTest.prepareCard(1, 'ch_2'));
  await checkResult(page, draws[2], 'Victoria');
  await shot(page, 'solo-assistant-off');
  console.log('PASS Solo cash shortfall, reduced motion and standard card with Seraphina disabled');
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

async function onlineCards(page, matchId, guest, other, act) {
  const database = process.env.DATABASE_URL;
  assert.ok(database && ['127.0.0.1', 'localhost'].includes(new URL(database).hostname), 'Use a disposable loopback database');
  const require = createRequire(new URL('../backend/package.json', import.meta.url));
  const { PrismaClient } = require('@prisma/client');
  const { getBoardCard } = require('./dist/game/core/data/cardsData');
  const { loadMatch, lockMatch } = require('./dist/matches/match-store');
  const { parityCheckpoint, saveParity } = require('./dist/matches/parity-store');
  const prisma = new PrismaClient();
  const prepare = (member, id) => prisma.$transaction(async tx => {
    assert.equal(await lockMatch(tx, matchId), true);
    const match = await loadMatch(tx, matchId);
    const checkpoint = parityCheckpoint(match);
    const { game } = checkpoint;
    const player = match.players.find(player => player.userId === member.user.id);
    const card = getBoardCard(id);
    const deck = card.deck === 'chance' ? 'chanceDeck' : 'chestDeck';
    game.currentPlayerIndex = game.players.findIndex(row => row.id === player.seatOrder);
    game.players[game.currentPlayerIndex].position = card.deck === 'chance' ? 7 : 2;
    game[deck] = [card, ...game[deck].filter(entry => entry.id !== id)];
    game.turnPhase = 'CARD_PENDING';
    game.cardDrawId++;
    checkpoint.decisionAt = null;
    // Set up the legal draw at the current version. Draw and confirm are real
    // server commands that append and broadcast their own versioned results.
    await saveParity(tx, match, checkpoint, match.status, match.stateVersion, new Date());
  });
  try {
    for (const member of [guest, other]) {
      const own = member === guest;
      for (const card of draws) {
        await prepare(member, card.id);
        await act(member, 'draw-card');
        if (own) {
          await checkReveal(page, card, member.user.username);
          await clickLabel(page, 'Confirm');
        } else {
          const preview = await page.waitForSelector(`.match-notice[data-card-id="${card.id}"][data-card-status="drawn"]`);
          assert.match(await preview.evaluate(panel => panel.textContent), new RegExp(member.user.username));
          await act(member, 'resolve-card');
          await preview.evaluate(panel => { window.__onlineCardPreview = panel; });
          await preview.dispose();
        }
        const selector = await checkResult(page, card, member.user.username, own ? card.own : card.observer);
        if (!own) assert.ok(await page.$eval(selector, panel => panel === window.__onlineCardPreview));
        if (card.id === 'ch_2' || !own) await shot(page, `online-${own ? 'own' : 'opponent'}-${card.id}`);
        if (own && card === draws[0]) {
          const startedExit = await page.$eval(selector, panel => new Promise(resolve => {
            const observer = new MutationObserver(() => {
              if (!panel.hasAttribute('data-closing')) return;
              observer.disconnect();
              resolve(true);
            });
            observer.observe(panel, { attributes: true, attributeFilter: ['data-closing'] });
            setTimeout(() => { observer.disconnect(); resolve(false); }, 2000);
            panel.querySelector('.match-notice-close').click();
          }));
          assert.ok(startedExit, 'The current notification fades before the next one enters');
        } else await page.click(`${selector} .match-notice-close`);
        await page.waitForSelector(selector, { hidden: true });
      }
    }
  } finally {
    await prisma.$disconnect();
  }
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
  assert.ok((await guest.page.$eval('[data-topic="trade"] .seraphina-copy', element => element.textContent)).includes(ada.user.username));
  assert.match(await guest.page.$eval('.match-notice[data-activity-notice="trade"] .activity-transfer', element => element.textContent), /\$25/);
  assert.ok(await guest.page.evaluate(() => {
    const notice = document.querySelector('[data-topic="trade"]').getBoundingClientRect();
    const cue = document.querySelector('.game-turn-cue').getBoundingClientRect();
    return notice.bottom <= cue.top;
  }), 'The phone dialogue leaves the turn cue readable');
  const settled = await snapshot();
  assert.equal(settled.players.find(player => player.playerId === starter.playerId).money, 1475);
  assert.equal(settled.players.find(player => player.playerId === other.playerId).money, 1525);
  await captureMotion(guest.page, 'online-blink', 'happy', [0, 620, 820, 1000, 1760, 1910, 2050, 2180, 2700]);
  await shot(guest.page, 'online-trade');

  if (process.env.DATABASE_URL) {
    await clickLabel(guest.page, 'Dismiss live notice');
    await onlineCards(guest.page, matchId, guest, ada, act);
    console.log('PASS Online confirmed positive, negative and neutral cards from both seats');
  }

  await guest.page.mouse.move(0, 0);
  await act(ada, 'forfeit');
  await guest.page.waitForSelector('dialog[open].winner-modal', { timeout: 60_000 });
  const resultReceipt = await guest.page.$('dialog[open].winner-modal .match-notice-close:not(:disabled)');
  if (resultReceipt) await resultReceipt.click();
  await waitForPose(guest.page, 'triumphant', 'victory');
  assert.ok(await guest.page.$('dialog[open].winner-modal .seraphina-dialogue'));
  await shot(guest.page, 'online-victory');
  await guest.page.close();
  await openMatch(ada.page);
  await ada.page.waitForSelector('dialog[open].winner-modal [data-topic="defeat"]', { timeout: 60_000 });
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
  if (scenarios === 'all' || ['solo', 'solo-cards', 'solo-transactions', 'solo-assistant', 'royal-captures'].includes(scenarios)) await solo();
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
  await writeFile(join(output, `result-${scenarios}.json`), JSON.stringify({ browser: await browser.version(), scenarios, errors, frameIntervals }, null, 2) + '\n');
} catch (error) {
  console.error(errors);
  for (const [index, page] of [...pages].entries()) {
    await shot(page, `failure-${scenarios}-${index}`).catch(() => {});
    console.error(await page.evaluate(() => ({ route: location.hash, dialogs: [...document.querySelectorAll('dialog[open] h2')].map(heading => heading.textContent),
      expressions: [...document.querySelectorAll('.seraphina-dialogue')].map(line => ({ ...line.dataset,
        hidden: !!line.closest('[aria-hidden="true"]'), opacity: getComputedStyle(line).opacity,
        image: line.querySelector('img')?.naturalWidth })), phase: window.__soloTest?.state().turnPhase,
      notice: document.querySelector('.match-notice')?.textContent, recent: window.__soloTest?.state().activity.slice(-4) })).catch(() => ({})));
  }
  throw error;
} finally {
  peerSocket?.disconnect();
  await browser.close();
}
