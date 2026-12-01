// The fixtures change only disposable match checkpoints. Each asserted action runs through real HTTP and PostgreSQL.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { io } from 'socket.io-client';
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS } from '../dist/game/core/data/cardsData.js';
import { lockMatch, loadMatch } from '../dist/matches/match-store.js';
import { parityCheckpoint, saveParity } from '../dist/matches/parity-store.js';

const origin = process.env.V15_TEST_URL ?? 'http://127.0.0.1:5197';
const database = new URL(process.env.DATABASE_URL);
const loopback = ['localhost', '127.0.0.1'];
assert(loopback.includes(database.hostname) && database.pathname.startsWith('/monopoly_v15') && loopback.includes(new URL(origin).hostname),
  'Use a dedicated loopback monopoly_v15 database and local NestJS server.');
const db = new PrismaClient();
const sockets = [];
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function api(path, token, method = 'GET', body, status = 200) {
  const reply = await fetch(`${origin}/api/v1${path}`, { method, signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  const result = await reply.json();
  assert.equal(reply.status, status, `${method} ${path}: ${JSON.stringify(result.error)}`);
  return reply.ok ? result.data : result.error;
}

async function account() {
  const name = `v15qa_${randomUUID().slice(0, 8)}`;
  return api('/auth/register', null, 'POST', { username: name, email: `${name}@example.test`, password: randomUUID() }, 201);
}

async function arena(team, rulesetId, durationMode) {
  const { room } = await api('/rooms', team[0].accessToken, 'POST', { mapId: 'central-castle', rulesetId, durationMode, maxPlayers: team.length }, 201);
  for (const guest of team.slice(1)) {
    await api(`/rooms/${room.roomId}/join`, guest.accessToken, 'POST', {});
    await api(`/rooms/${room.roomId}/ready`, guest.accessToken, 'PATCH', { isReady: true });
  }
  const contentVersion = 'central-castle@2';
  const { matchId } = await api(`/rooms/${room.roomId}/start`, team[0].accessToken, 'POST', { rulesetId, contentVersion }, 201);
  const channel = [];
  for (const member of team) {
    const socket = io(`${origin}/game`, { autoConnect: false, auth: { token: member.accessToken }, transports: ['websocket'] });
    sockets.push(socket); channel.push(socket); socket.connect();
    assert.equal((await socket.timeout(8000).emitWithAck('match:join', { matchId })).ok, true);
  }
  const uri = `/matches/${matchId}`;
  const view = (seat = 0) => api(uri, team[seat].accessToken);
  const action = async (seat, name, fields = {}, status = 200, request) => {
    const body = request ?? { contentVersion, clientActionId: randomUUID(), expectedStateVersion: (await view(seat)).stateVersion };
    return api(`${uri}/actions/${name}`, team[seat].accessToken, 'POST', { ...body, ...fields }, status);
  };
  const fixture = async update => {
    await db.$transaction(async tx => {
      assert(await lockMatch(tx, matchId));
      const match = await loadMatch(tx, matchId);
      assert.equal(match.rulesetId, rulesetId);
      const state = parityCheckpoint(match);
      state.decisionAt = Date.now() + 120_000;
      state.game.opening = null;
      state.game.turnOrder = state.game.players.map(player => player.id);
      state.game.currentPlayerIndex = 0;
      state.game.matchClock = { mode: durationMode, startedAt: Date.now(), deadline: durationMode === 'unlimited' ? null : Date.now() + 120_000 };
      state.game.turnPhase = 'PRE_ROLL';
      update(state.game, state);
      await saveParity(tx, match, state, 'IN_PROGRESS', match.stateVersion + 1, new Date());
    });
  };
  return { action, channel, view, fixture, contentVersion, matchId };
}

async function until(test, description, timeout = 20000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    const result = await test();
    if (result) return result;
    await pause(200);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

try {
  const team = await Promise.all(Array.from({ length: 4 }, account));
  const classic = await arena(team.slice(0, 2), 'classic-v2', 'standard');
  await classic.fixture(game => { game.players[0].position = 3; game.turnPhase = 'LANDED_ACTION'; game.properties[1].ownerId = 0; });
  await classic.action(0, 'buy-property', { spaceId: 3 });
  for (const expected of [1, 2, 3, 4, 5]) {
    await classic.action(0, 'build-house', { spaceId: 1 });
    await classic.action(0, 'build-house', { spaceId: 3 });
    assert.equal((await classic.view()).properties.find(prop => prop.spaceId === 3).houses, expected);
  }
  for (let remaining = 5; remaining > 0; remaining--) {
    await classic.action(0, 'sell-building', { spaceId: 3 });
    await classic.action(0, 'sell-building', { spaceId: 1 });
  }
  await classic.action(0, 'mortgage-property', { spaceId: 1 });
  assert((await classic.view()).properties.find(prop => prop.spaceId === 1).isMortgaged);
  await classic.action(0, 'unmortgage-property', { spaceId: 1 });
  assert(!(await classic.view()).properties.find(prop => prop.spaceId === 1).isMortgaged);

  await classic.fixture(game => { game.players[0].position = 6; game.turnPhase = 'LANDED_ACTION'; });
  await classic.action(0, 'start-auction', { spaceId: 6 });
  const bidding = await classic.view();
  const bidder = bidding.parity.auction.currentBidderId;
  await classic.action(1 - bidder, 'bid-auction', { increment: 50 }, 409);
  const bid = { clientActionId: randomUUID(), expectedStateVersion: bidding.stateVersion, contentVersion: classic.contentVersion };
  const receipts = await Promise.all([classic.action(bidder, 'bid-auction', { increment: 10 }, 200, bid),
    classic.action(bidder, 'bid-auction', { increment: 10 }, 200, bid)]);
  assert.deepEqual(receipts[0], receipts[1]);
  assert.equal((await classic.view()).parity.auction.currentBid, 10);
  await classic.action(bidder, 'bid-auction', { increment: 50 }, 409, { ...bid, clientActionId: randomUUID() });
  await classic.action(1 - bidder, 'pass-auction');
  const awarded = await classic.view();
  assert.equal(awarded.properties.find(prop => prop.spaceId === 6).ownerPlayerId, awarded.players[bidder].playerId);
  assert.equal(awarded.parity.auction, null);

  const funds = awarded.players.map(player => player.money);
  await classic.action(0, 'propose-trade', { targetPlayerId: awarded.players[1].playerId, offerCash: 25, requestCash: 0, offerProperties: [], requestProperties: [] });
  const waiting = await classic.view();
  assert.deepEqual(waiting.players.map(player => player.money), funds);
  await classic.action(0, 'accept-trade', {}, 409);
  const consent = { clientActionId: randomUUID(), expectedStateVersion: waiting.stateVersion, contentVersion: classic.contentVersion };
  const [accepted, retried] = await Promise.all([classic.action(1, 'accept-trade', {}, 200, consent), classic.action(1, 'accept-trade', {}, 200, consent)]);
  assert.deepEqual(accepted, retried);
  await classic.action(1, 'reject-trade', {}, 409, { ...consent, clientActionId: randomUUID() });
  assert.deepEqual((await classic.view()).players.map(player => player.money), [funds[0] - 25, funds[1] + 25]);

  await classic.fixture(game => {
    game.players[0].position = 7; game.dice = [2, 3]; game.turnPhase = 'CARD_PENDING'; game.properties[12].ownerId = 1;
    const card = CHANCE_CARDS.find(row => row.id === 'ch_4');
    game.chanceDeck = [card, ...game.chanceDeck.filter(row => row.id !== card.id)];
  });
  await classic.action(1, 'draw-card', {}, 409);
  await classic.action(0, 'draw-card');
  const revealed = await classic.view();
  assert.equal(revealed.parity.activeCard.id, 'ch_4');
  await classic.action(0, 'resolve-card');
  const owing = await classic.view();
  assert.equal(owing.parity.pendingDebt.amount, 50);
  assert.equal(owing.players[0].position, 12);
  assert.deepEqual(owing.players.map(player => player.money), revealed.players.map(player => player.money));
  await classic.action(0, 'pay-debt');
  assert.deepEqual((await classic.view()).players.map(player => player.money), [owing.players[0].money - 50, owing.players[1].money + 50]);

  const jailCard = CHANCE_CARDS.find(card => card.id === 'ch_7');
  await classic.fixture(game => { game.players[0].position = 10; game.players[0].inJail = true; game.players[0].getOutOfJailCards = 1;
    game.heldJailCards[0] = [jailCard]; game.chanceDeck = game.chanceDeck.filter(card => card.id !== jailCard.id); });
  await classic.action(0, 'use-jail-card', { cardId: 'bogus' }, 409);
  await classic.action(0, 'use-jail-card', { cardId: jailCard.id });
  assert.equal((await classic.view()).players[0].inJail, false);
  await classic.fixture(game => { game.players[0].inJail = true; });
  await classic.action(0, 'pay-jail-bail');
  assert.equal((await classic.view()).players[0].inJail, false);
  console.log('PASS Classic purchase, even construction and hotel, asset sales and mortgages, concurrent auction/trade, manual Chance and rent, Jail');

  const arcade = await arena(team, 'arcade-v2', 'quick');
  await arcade.fixture(game => { game.players[0].position = 6; game.turnPhase = 'LANDED_ACTION';
    game.arcadeLanding = { id: 'qa-first-visit', playerId: 0, spaceId: 6, upgraded: false }; });
  await arcade.action(0, 'buy-property', { spaceId: 6 });
  for (const level of [1, 2, 3]) {
    if (level > 1) await arcade.fixture(game => { game.turnPhase = 'END_TURN'; game.arcadeLanding = { id: `qa-visit-${level}`, playerId: 0, spaceId: 6, upgraded: false }; });
    await arcade.action(0, 'upgrade-property', { spaceId: 6 });
    assert.equal((await arcade.view()).parity.development[6], level);
    await arcade.action(0, 'upgrade-property', { spaceId: 6 }, 409);
  }
  await arcade.fixture(game => { game.players[0].position = 2; game.turnPhase = 'CARD_PENDING';
    const card = COMMUNITY_CHEST_CARDS.find(row => row.id === 'cc_2');
    game.chestDeck = [card, ...game.chestDeck.filter(row => row.id !== card.id)]; });
  await arcade.action(0, 'draw-card');
  assert.equal((await arcade.view()).parity.activeCard.id, 'cc_2');
  await arcade.action(0, 'resolve-card');
  await arcade.fixture(game => { game.players[0].money = 1000; });
  await arcade.action(0, 'upgrade-landmark');
  assert.equal((await arcade.view()).parity.landmarks[0], 1);
  await arcade.fixture(game => { game.turnPhase = 'END_TURN'; game.railroadRaid = { mode: 'choose', attackerId: 0, vaultRewards: [150, 250, 550] }; });
  await arcade.action(0, 'start-heist');
  assert(!JSON.stringify(await arcade.view()).includes('vaultRewards'));
  const preHeist = (await arcade.view()).players[0].money;
  await arcade.action(0, 'open-vault', { vaultIndex: 1 });
  assert.equal((await arcade.view()).players[0].money, preHeist + 250);
  await arcade.fixture(game => { game.turnPhase = 'END_TURN'; game.players[1].landmarkLevel = 2;
    game.railroadRaid = { mode: 'choose', attackerId: 0, vaultRewards: [150, 250, 550] }; });
  await arcade.action(0, 'shutdown-landmark', { targetPlayerId: (await arcade.view()).players[1].playerId });
  assert.equal((await arcade.view()).parity.landmarks[1], 1);

  await arcade.fixture(game => { game.players[0].money = 100; game.turnPhase = 'DEBT_RESOLUTION';
    game.pendingDebt = { debtorId: 0, creditorId: 1, amount: 50, category: 'rent', reason: 'Rent', spaceId: 3 };
    game.matchClock.deadline = Date.now() + 3500; });
  const clock = (await arcade.view()).parity.clock;
  arcade.channel[0].disconnect();
  await until(async () => (await arcade.view(1)).players[0].connectionStatus === 'DISCONNECTED', 'disconnect');
  await arcade.action(0, 'pay-debt', {}, 409);
  arcade.channel[0].connect();
  assert.equal((await arcade.channel[0].timeout(8000).emitWithAck('match:join', { matchId: arcade.matchId })).ok, true);
  assert.deepEqual((await arcade.view()).parity.clock, clock);
  const expiring = await until(async () => { const state = await arcade.view(); return state.parity.settlementEndsAt && state; }, 'server settlement');
  assert.equal(expiring.parity.settlementEndsAt - clock.deadline, 12_000);
  assert.deepEqual(expiring.allowedActions.filter(action => action === 'pay-debt' || action === 'upgrade-landmark'), ['pay-debt']);
  await arcade.action(0, 'upgrade-landmark', {}, 409);
  const finished = await until(async () => { const state = await arcade.view(); return state.status === 'FINISHED' && state; }, 'financial standings');
  assert.equal(finished.finishReason, 'TIME_LIMIT');
  assert.equal(finished.parity.pendingDebt, null);
  assert.equal(finished.players[0].money, 50);
  assert.equal(finished.players[1].money, expiring.players[1].money + 50);
  assert.equal(finished.standings.length, 4);
  assert(finished.standings.every(row => row.equity && row.equity.total === row.netWorth));
  assert.deepEqual(finished.allowedActions, []);
  console.log('PASS Arcade Land through Hotel, manual Community Chest, landmark, private vault outcomes, shutdown, reconnect, server expiry and exact four-seat standings');

  await classic.fixture(game => { game.players[0].money = 0; game.turnPhase = 'DEBT_RESOLUTION';
    game.pendingDebt = { debtorId: 0, creditorId: 1, amount: 5000, reason: 'Rent', category: 'rent', spaceId: 16 }; });
  await classic.action(0, 'declare-bankruptcy');
  assert.equal((await classic.view()).finishReason, 'LAST_PLAYER');
  assert.equal((await classic.view()).players[0].isBankrupt, true);
  console.log('PASS elimination ends a timed match immediately when one player remains');

  const tied = await arena(team.slice(0, 2), 'arcade-v2', 'quick');
  await tied.fixture(game => { game.matchClock.deadline = Date.now() + 400; });
  const shared = await until(async () => { const state = await tied.view(); return state.status === 'FINISHED' && state; }, 'shared timed result');
  assert.equal(shared.winnerPlayerId, null);
  assert.equal(shared.parity.sharedResult, true);
  assert.deepEqual(shared.standings.map(row => row.rank), [1, 1]);

  const unlimited = await arena(team.slice(0, 2), 'classic-v2', 'unlimited');
  await unlimited.fixture(game => { game.turnNumber = 100; game.turnPhase = 'END_TURN'; });
  await unlimited.action(0, 'end-turn');
  assert.equal((await unlimited.view()).turnNumber, 101);
  await unlimited.action(0, 'forfeit');
  const forfeited = await unlimited.view();
  assert.equal(forfeited.winnerPlayerId, forfeited.players[1].playerId);
  assert.equal(forfeited.status, 'FINISHED');
  console.log('PASS an exact timed tie shares first place and Unlimited passes turn 100 and ends by forfeit');
} finally {
  for (const socket of sockets) socket.disconnect();
  await db.$disconnect();
}
