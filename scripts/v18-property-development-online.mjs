import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const origin = process.env.DEVELOPMENT_ONLINE_URL ?? 'http://127.0.0.1:4321';
const database = new URL(process.env.DATABASE_URL);
const loopback = ['127.0.0.1', 'localhost'];
assert(loopback.includes(new URL(origin).hostname) && loopback.includes(database.hostname) &&
  database.pathname.startsWith('/monopoly_v15_'), 'Use the local backend and a disposable monopoly_v15_* database');

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');
const { lockMatch, loadMatch } = require('./dist/matches/match-store.js');
const { parityCheckpoint, saveParity } = require('./dist/matches/parity-store.js');
const db = new PrismaClient();
const output = process.env.DEVELOPMENT_OUTPUT ?? 'docs/v18-property-developments/evidence';
const contentVersion = 'central-castle@2';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, pipe: true, protocolTimeout: 120_000,
  args: ['--enable-unsafe-swiftshader', '--no-first-run'],
});
const errors = [];

async function api(path, token, method = 'GET', body) {
  const reply = await fetch(`${origin}/api/v1${path}`, { method, signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body) });
  const result = await reply.json();
  assert(reply.ok, `${method} ${path} failed with ${reply.status} ${result.error?.code ?? ''}`);
  return result.data;
}

async function player(name) {
  const email = `${name}-${randomUUID()}@example.test`, password = randomUUID();
  const { accessToken } = await api('/auth/register', null, 'POST', { username: `${name}${randomUUID().slice(0, 5)}`, email, password });
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('monopoly-graphics-quality', 'low'));
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  assert(await page.evaluate(async ({ email, password }) => (await fetch('/api/v1/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
  })).ok, { email, password }), 'Browser login failed');
  return { accessToken, page };
}

async function prepare(matchId, update) {
  await db.$transaction(async tx => {
    assert(await lockMatch(tx, matchId));
    const match = await loadMatch(tx, matchId);
    const state = parityCheckpoint(match);
    state.decisionAt = Date.now() + 300_000;
    state.game.opening = null;
    state.game.turnOrder = state.game.players.map(player => player.id);
    state.game.currentPlayerIndex = 0;
    state.game.matchClock = { mode: 'unlimited', startedAt: Date.now(), deadline: null };
    state.game.turnPhase = 'END_TURN';
    update(state.game);
    await saveParity(tx, match, state, 'IN_PROGRESS', match.stateVersion + 1, new Date());
  });
}

await mkdir(output, { recursive: true });
const wait = (page, fn, ...args) => page.waitForFunction(fn, { polling: 120, timeout: 90_000 }, ...args);
try {
  const team = [await player('Builder'), await player('Observer')];
  const [host, guest] = team;
  const stages = {};
  for (const rulesetId of ['arcade-v2', 'classic-v2']) {
    const arcade = rulesetId === 'arcade-v2';
    const { room } = await api('/rooms', host.accessToken, 'POST', {
      mapId: 'central-castle', rulesetId, durationMode: 'unlimited', maxPlayers: 2,
    });
    await api(`/rooms/${room.roomId}/join`, guest.accessToken, 'POST', {});
    await api(`/rooms/${room.roomId}/ready`, guest.accessToken, 'PATCH', { isReady: true });
    const { matchId } = await api(`/rooms/${room.roomId}/start`, host.accessToken, 'POST', { rulesetId, contentVersion });
    const path = `/matches/${matchId}`;
    const spaceId = arcade ? 6 : 1;
    await prepare(matchId, game => {
      game.players[0].position = spaceId;
      game.properties[spaceId].ownerId = 0;
      if (arcade) {
        game.properties[14] = { ...game.properties[14], ownerId: 1, developmentLevel: 2 };
        game.arcadeLanding = { id: 'v181-visit-1', playerId: 0, spaceId, upgraded: false };
      } else game.properties[3].ownerId = 0;
    });

    for (const { page } of team) {
      await page.bringToFront();
      await page.goto(`${origin}/?graphicsAudit#online/match/${matchId}`, { waitUntil: 'domcontentloaded' });
      await wait(page, () => window.__graphicsAudit && window.__phase2Environment?.ready &&
        document.querySelector('.online-match:not([inert]) .online-connection[data-connected="true"]'));
    }

    const action = async (name, tile) => {
      const { stateVersion } = await api(path, host.accessToken);
      await api(`${path}/actions/${name}`, host.accessToken, 'POST', {
        spaceId: tile, contentVersion, clientActionId: randomUUID(), expectedStateVersion: stateVersion,
      });
    };
    const snapshot = await api(path, host.accessToken);
    const ownerColors = [0, 1].map(seat => snapshot.players.find(player => player.seatOrder === seat).color.toLowerCase());
    const verified = [];
    for (let level = arcade ? 0 : 1; level <= (arcade ? 3 : 5); level++) {
      if (arcade && level > 0) {
        if (level > 1) await prepare(matchId, game => {
          game.arcadeLanding = { id: `v181-visit-${level}`, playerId: 0, spaceId, upgraded: false };
        });
        await action('upgrade-property', spaceId);
      } else if (!arcade) {
        await action('build-house', spaceId);
        await action('build-house', 3);
      }

      for (const member of team) {
        await member.page.bringToFront();
        await wait(member.page, (tile, stage, isArcade, colors) => {
          const audit = window.__graphicsAudit;
          if (!isArcade) return audit.actors().buildings.some(model =>
            model.spaceId === tile && model.level === stage && model.models === (stage === 5 ? 1 : stage));
          const { buildings } = audit.arcade();
          return buildings.some(model => model.spaceId === tile && model.level === stage && model.color === colors[0]) &&
            buildings.some(model => model.spaceId === 14 && model.level === 2 && model.color === colors[1]);
        }, spaceId, level, arcade, ownerColors);
      }
      verified.push(level);
      console.log(`Both Chrome clients rendered ${rulesetId} stage ${level}`);
    }

    await guest.page.bringToFront();
    if (arcade) {
      await guest.page.select('select[aria-label="Inspect a board space"]', String(spaceId));
      await wait(guest.page, () => {
        const images = [...document.querySelectorAll('.evolution-stage-art img')];
        return images.length === 4 && images.every(image => image.naturalWidth === 320 &&
          getComputedStyle(image.parentElement, '::after').maskImage.includes('-owner.webp'));
      });
    } else {
      await guest.page.evaluate(() => window.__graphicsAudit.camera([6.8, 5.6, 14.5], [5.4, .64, 8.55], true));
      await guest.page.evaluate(() => new Promise(resolve => {
        const stop = window.__graphicsAudit.observeRender(() => { stop(); resolve(); });
      }));
    }
    await guest.page.screenshot({ path: join(output, `online-${arcade ? 'arcade' : 'classic'}.jpg`), quality: 89 });
    stages[rulesetId] = { clients: team.length, stages: verified, ownerColors };
    for (const { page } of team) await page.goto(origin, { waitUntil: 'domcontentloaded' });
  }
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'online-results.json'), JSON.stringify(stages, null, 2) + '\n');
} finally {
  await browser.close();
  await db.$disconnect();
}
