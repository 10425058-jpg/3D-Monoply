import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_SPACES } from '../src/game/core/data/boardData';
import { CHANCE_CARDS } from '../src/game/core/data/cardsData';
import { headlessGame } from '../src/game/core/store/headlessGame';
import { gameActions } from '../src/game/parity/commands';
import { advanceParity, allowedDuringSettlement, nextParityTransition, openingActions, playParityCommand, startParityGame } from '../src/game/parity/match';
import { OPENING_READY_MS, OPENING_RESULTS_MS } from '../src/game/core/game/opening';
import { SETTLEMENT_MS, startMatchClock } from '../src/game/core/game/matchClock';
import { rankNetWorth } from '../src/game/core/game/netWorth';
import type { MatchAction, MatchActionFields } from '../src/game/parity/actions';
import type { ParityCheckpoint } from '../src/game/parity/state';

const now = new Date('2026-12-01T00:00:00.000Z');
const rng = { int: () => 0 };
const options = [
  { id: 0, name: 'Amber', token: 'rubber_duck', color: '#f59e0b', isAI: false },
  { id: 2, name: 'Blue', token: 'racecar', color: '#3b82f6', isAI: false },
  { id: 3, name: 'Green', token: 'yacht', color: '#10b981', isAI: false },
] as const;
const start = (ruleset: 'classic' | 'arcade' = 'classic') => startParityGame([...options], ruleset, rng, now);
const allow = (state: ParityCheckpoint, seat: number) => gameActions(headlessGame({}, state.game).get(), seat);

test('only tied seats reroll and the final turn order survives without changing seat order', () => {
  let state = startParityGame([...options], 'classic', rng, now, 'quick');
  const command = (seat: number, action: MatchAction, dice: number[] = []) => {
    const played = playParityCommand(state, seat, `seat-${seat}`, action, {}, { int: () => (dice.shift() ?? 1) - 1 }, now, 'test');
    state = played.state;
    return played;
  };
  assert.equal(state.game.matchClock?.deadline, null);
  assert.deepEqual(openingActions(state, 2, now.getTime()), ['opening-ready']);
  for (const seat of [0, 2, 3]) assert(command(seat, 'opening-ready').changed);
  assert.deepEqual(openingActions(state, 2, now.getTime()), ['opening-roll']);
  assert.deepEqual(command(0, 'opening-roll', [3, 5]).trace.openingRolls?.[0].dice, [3, 5]);
  assert.equal(command(0, 'opening-roll', [6, 6]).changed, false);
  command(2, 'opening-roll', [6, 2]);
  command(3, 'opening-roll', [4, 3]);
  assert.deepEqual(state.game.opening?.pending, [0, 2]);
  command(0, 'opening-roll', [1, 2]);
  command(2, 'opening-roll', [2, 1]);
  assert.equal(state.game.opening?.round, 3);
  assert.deepEqual(openingActions(state, 3, now.getTime()), []);
  command(0, 'opening-roll', [1, 1]);
  command(2, 'opening-roll', [2, 1]);
  assert.deepEqual(state.game.opening?.order, [2, 0, 3]);
  assert.deepEqual(state.game.players.map(player => [player.id, player.position, player.money]), [[0, 0, 1500], [2, 0, 1500], [3, 0, 1500]]);
  const starts = new Date(now.getTime() + OPENING_RESULTS_MS);
  state = advanceParity(JSON.parse(JSON.stringify(state)), rng, starts, () => null).state;
  assert.equal(state.game.players[state.game.currentPlayerIndex].id, 2);
  assert.equal(state.game.matchClock?.deadline, starts.getTime() + 300_000);
  assert.deepEqual(state.game.turnOrder, [2, 0, 3]);
  assert.equal(state.game.openingRolls?.[3].round, 1);
  state.game.turnPhase = 'END_TURN';
  state = act(state, 2, 'end-turn').state;
  assert.equal(state.game.players[state.game.currentPlayerIndex].id, 0);
});

test('unready opening seats receive bounded server rolls and Unlimited can pass turn 80', () => {
  let state = startParityGame([...options], 'arcade', rng, now, 'unlimited');
  const until = new Date(now.getTime() + OPENING_READY_MS);
  assert.equal(nextParityTransition(state, false), until.getTime());
  assert.deepEqual(openingActions(state, 0, until.getTime()), []);
  const values = [5, 5, 1, 1, 2, 2];
  const result = advanceParity(state, { int: () => values.shift()! }, until, () => null);
  assert(result.trace.openingRolls?.every(roll => roll.automatic));
  assert.deepEqual(result.state.game.opening?.order, [0, 3, 2]);
  state = advanceParity(result.state, rng, new Date(until.getTime() + OPENING_RESULTS_MS), () => null).state;
  assert.equal(state.game.matchClock?.deadline, null);
  assert.equal(nextParityTransition(state, false), null);
  assert(nextParityTransition(state, true));
  state.game.turnNumber = 100;
  state.game.turnPhase = 'END_TURN';
  state = act(state, 0, 'end-turn').state;
  assert.equal(state.game.turnNumber, 101);
  assert.equal(state.game.winner, null);
});

test('a slow client gets an automatic opening roll while ready clients retain manual control', () => {
  let state = startParityGame([...options], 'arcade', rng, now, 'unlimited');
  for (const seat of [0, 3]) {
    state = playParityCommand(state, seat, `seat-${seat}`, 'opening-ready', {}, rng, now, 'ready').state;
  }
  const timeout = new Date(now.getTime() + OPENING_READY_MS);
  const transition = advanceParity(state, rng, timeout, () => null);
  assert.deepEqual(transition.trace.openingRolls?.map(roll => roll.seat), [2]);
  assert.deepEqual(transition.state.game.opening?.pending, [0, 3]);
  assert.deepEqual(openingActions(transition.state, 0, timeout.getTime()), ['opening-roll']);
});

test('Standard blocks voluntary actions at the exact deadline and settles real rent at the bounded cutoff', () => {
  const state = start();
  state.game.matchClock = startMatchClock('standard', now.getTime());
  const deadline = state.game.matchClock.deadline!;
  assert.equal(deadline - now.getTime(), 600_000);
  state.game.pendingDebt = { amount: 50, creditorId: 2, debtorId: 0, category: 'rent', reason: 'Rent', spaceId: 3 };
  state.game.turnPhase = 'DEBT_RESOLUTION';
  assert.deepEqual(allowedDuringSettlement(state, ['pay-debt', 'propose-trade', 'upgrade-landmark'], deadline), ['pay-debt']);
  const expired = advanceParity(state, rng, new Date(deadline), () => null);
  assert.equal(expired.state.settlementEndsAt, deadline + SETTLEMENT_MS);
  assert.equal(expired.state.game.players[0].money, 1500);
  assert.deepEqual(allowedDuringSettlement(expired.state, ['pay-debt'], deadline + SETTLEMENT_MS), []);
  const settled = advanceParity(expired.state, rng, new Date(deadline + SETTLEMENT_MS), () => null);
  assert.equal(settled.state.game.pendingDebt, null);
  assert.deepEqual(settled.state.game.players.map(player => player.money), [1450, 1550, 1500]);
  assert.equal(settled.state.game.timedResult?.rankings[0].seat, 2);
  assert.equal(settled.state.game.turnPhase, 'GAME_OVER');
});

test('rankings include each financial component and exact ties share the rank', () => {
  const { game } = start();
  assert.deepEqual(rankNetWorth(game.players, game.properties, 'classic').map(row => row.rank), [1, 1, 1]);
  game.players[0].landmarkLevel = 1;
  game.properties[1] = { spaceId: 1, ownerId: 0, houses: 1, isMortgaged: false };
  game.properties[3] = { spaceId: 3, ownerId: 0, houses: 0, isMortgaged: true };
  const [first] = rankNetWorth(game.players, game.properties, 'classic', { 0: 75 });
  assert.deepEqual(first.equity, { cash: 1500, deeds: 120, development: 25, landmark: 400, mortgages: 33, debt: 75, total: 1937 });
});

test('parity applies printed tax and sends a third double directly to Jail', () => {
  let state = start();
  state.game.players[0].position = 1;
  const taxed = act(state, 0, 'roll-dice', {}, [1, 2]);
  assert.equal(taxed.state.game.players[0].position, 4);
  assert.equal(taxed.state.game.players[0].money, 1300);
  assert(taxed.trace.activity.some(event => event.kind === 'tax'));
  state = start('arcade');
  state.game.doublesCount = 2;
  const jailed = act(state, 0, 'roll-dice', {}, [2, 2]);
  assert.equal(jailed.state.game.players[0].position, 10);
  assert.equal(jailed.state.game.players[0].inJail, true);
  assert.deepEqual(jailed.trace.motion.map(move => move.position), [10]);
});
function act(state: ParityCheckpoint, seat: number, action: MatchAction, fields: MatchActionFields & { targetSeat?: number } = {},
  dice = [1, 2]) {
  const result = playParityCommand(state, seat, `seat-${seat}`, action, fields, {
    int: max => max === 6 ? (dice.shift() ?? 1) - 1 : 0,
  }, now, `test:${state.game.activity.at(-1)?.sequence}`);
  assert.ok(result.changed, action);
  return result;
}

test('remote Classic uses the shared building, sale and mortgage rules', () => {
  let state = start();
  assert.deepEqual(state.game.players.map(player => player.id), [0, 2, 3]);
  const roll = act(state, 0, 'roll-dice');
  assert.deepEqual(roll.trace.roll?.values, [1, 2]);
  assert.deepEqual(roll.trace.motion.map(item => item.position), [1, 2, 3]);
  assert.equal(state.game.players[0].position, 0);
  state = act(roll.state, 0, 'buy-property', { spaceId: 3 }).state;
  state.game.properties[1].ownerId = 0;
  assert.throws(() => act(state, 2, 'build-house', { spaceId: 3 }), /unavailable/);
  state = act(state, 0, 'build-house', { spaceId: 3 }).state;
  assert.equal(state.game.properties[3].houses, 1);
  assert.throws(() => act(state, 0, 'mortgage-property', { spaceId: 3 }), /unavailable/);
  state = act(state, 0, 'sell-building', { spaceId: 3 }).state;
  state = act(state, 0, 'mortgage-property', { spaceId: 3 }).state;
  assert.equal(state.game.properties[3].isMortgaged, true);
  const balance = state.game.players[0].money;
  state = act(state, 0, 'unmortgage-property', { spaceId: 3 }).state;
  assert.equal(state.game.players[0].money, balance - 33);
});

test('remote Arcade buys Land and develops once per visit through House, Apartment and Hotel', () => {
  let state = act(start('arcade'), 0, 'roll-dice').state;
  state = act(state, 0, 'buy-property', { spaceId: 3 }).state;
  for (let level = 1; level <= 3; level++) {
    if (level > 1) {
      state.game.arcadeLanding = { id: `visit:${level}`, playerId: 0, spaceId: 3, upgraded: false };
    }
    state = act(state, 0, 'upgrade-property', { spaceId: 3 }).state;
    assert.equal(state.game.properties[3].developmentLevel, level);
    assert.equal(allow(state, 0).includes('upgrade-property'), false);
  }
  state = act(state, 0, 'sell-building', { spaceId: 3 }).state;
  assert.equal(state.game.properties[3].developmentLevel, 2);
  assert.equal(state.game.properties[3].houses, 0);
});

test('manual card draw and rent are committed separately and survive checkpoint serialization', () => {
  let state = start();
  state.game.players[0].position = 4;
  state.game.properties[12].ownerId = 2;
  const card = CHANCE_CARDS.find(item => item.id === 'ch_4')!;
  state.game.chanceDeck = [card, ...state.game.chanceDeck.filter(item => item !== card)];
  const roll = act(state, 0, 'roll-dice');
  assert.equal(roll.state.game.turnPhase, 'CARD_PENDING');
  assert.equal(roll.state.game.activeCard, null);
  assert.throws(() => act(roll.state, 2, 'draw-card'), /unavailable/);
  state = act(JSON.parse(JSON.stringify(roll.state)), 0, 'draw-card').state;
  assert.equal(state.game.activeCard?.id, card.id);
  state = act(state, 0, 'resolve-card').state;
  assert.equal(state.game.pendingDebt?.amount, 30);
  assert.equal(state.game.players[0].money, 1500);
  assert.equal(allow(state, 0).includes('end-turn'), false);
  const paid = act(state, 0, 'pay-debt');
  assert.deepEqual(paid.state.game.players.map(player => player.money), [1470, 1530, 1500]);
  assert.equal(paid.trace.activity.filter(entry => entry.kind === 'rent').length, 1);
});

test('bids rotate by seat and only the addressed player can settle an offer', () => {
  let state = act(start(), 0, 'roll-dice').state;
  state = act(state, 0, 'start-auction', { spaceId: 3 }).state;
  assert.throws(() => act(state, 0, 'bid-auction', { increment: 1 }), /minimum/);
  state = act(state, 0, 'bid-auction', { increment: 10 }).state;
  state = act(state, 2, 'bid-auction', { increment: 1 }).state;
  state = act(state, 3, 'pass-auction').state;
  state = act(state, 0, 'pass-auction').state;
  assert.equal(state.game.properties[3].ownerId, 2);
  assert.equal(state.game.players[1].money, 1489);
  state = act(state, 0, 'propose-trade', { targetSeat: 2, offerCash: 65, requestProperties: [3] }).state;
  assert.throws(() => act(state, 3, 'accept-trade'), /unavailable/);
  state = act(state, 2, 'reject-trade').state;
  assert.equal(state.game.properties[3].ownerId, 2);
  state = act(state, 0, 'propose-trade', { targetSeat: 2, offerCash: 65, requestProperties: [3] }).state;
  state = act(state, 2, 'accept-trade').state;
  assert.equal(state.game.properties[3].ownerId, 0);
  assert.deepEqual(state.game.players.map(player => player.money), [1435, 1554, 1500]);
});

test('landmark salary, Bank Heist and shutdown come from the Solo economy', () => {
  let state = act(start(), 0, 'upgrade-landmark').state;
  state.game.players[0].position = 39;
  state = act(state, 0, 'roll-dice', {}, [3, 3]).state;
  assert.equal(state.game.players[0].money, 1350);
  assert.equal(BOARD_SPACES[state.game.players[0].position].type, 'railroad');
  state = act(state, 0, 'decline-property', { spaceId: 5 }).state;
  assert.throws(() => act(state, 2, 'start-heist'), /unavailable/);
  state = act(state, 0, 'start-heist').state;
  const reward = state.game.railroadRaid!.vaultRewards[1];
  state = act(state, 0, 'open-vault', { vaultIndex: 1 }).state;
  assert.equal(state.game.players[0].money, 1350 + reward);
  state.game.players[1].landmarkLevel = 2;
  state.game.players[0].position = 5;
  state.game.turnPhase = 'LANDED_ACTION';
  state = act(state, 0, 'decline-property', { spaceId: 5 }).state;
  state = act(state, 0, 'shutdown-landmark', { targetSeat: 2 }).state;
  assert.equal(state.game.players[1].landmarkLevel, 1);
  assert.equal(state.game.players[0].money, 1450 + reward);
});

test('server commands honor Jail payment, insolvency and remaining-player victory', () => {
  let state = start();
  state.game.players[0].position = 27;
  state = act(state, 0, 'roll-dice').state;
  assert.equal(state.game.players[0].position, 10);
  assert.equal(state.game.players[0].inJail, true);
  state.game.turnPhase = 'PRE_ROLL';
  state = act(state, 0, 'pay-jail-bail').state;
  assert.equal(state.game.players[0].money, 1450);
  assert.equal(state.game.players[0].inJail, false);
  state.game.players[0].money = 0;
  state.game.pendingDebt = { creditorId: 2, amount: 4, debtorId: 0, reason: 'Rent on Baltic Avenue', category: 'rent' };
  state.game.turnPhase = 'DEBT_RESOLUTION';
  state = act(state, 0, 'declare-bankruptcy').state;
  assert.equal(state.game.players[0].isBankrupt, true);
  state = act(state, 3, 'forfeit').state;
  assert.equal(state.game.winner?.id, 2);
});
