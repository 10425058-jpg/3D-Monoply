import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dialogue, dialogueParts, dialogueVariant, expressions } from '../src/companion/dialogue';
import { decisionCue, previewCardReaction, reactionFor, resultCue, type CompanionViewer } from '../src/companion/reactions';
import { BOARD_SPACES } from '../src/data/boardData';
import { getBoardCard } from '../src/data/cardsData';
import type { ActivityActor, MatchActivityEvent } from '../src/game/matchActivity';
import { committedActivity } from '../src/online/committedActivity';
import type { Match, PublicActivityEvent } from '../src/online/types';

const local: ActivityActor = { id: '0', name: 'Ada' };
const other: ActivityActor = { id: '1', name: 'Benoit' };
const solo: CompanionViewer = { ...local, mode: 'arcade' };
const online: CompanionViewer = { ...solo, online: true };
const event = (kind: MatchActivityEvent['kind'], extra: Partial<MatchActivityEvent> = {}): MatchActivityEvent => ({
  id: `match:${kind}`, matchId: 'match', sequence: 1, kind, title: '', turn: 3, actor: local, ...extra,
});
const card = (id: string, extra: Partial<MatchActivityEvent> = {}) => {
  const current = getBoardCard(id)!;
  return event('card', {
    card: { id, title: current.title, instruction: current.description, deck: current.deck }, ...extra,
  });
};

test('all 16 poses ship as different transparent WebPs and the dialogue library exceeds 100 variations', () => {
  const files = Object.keys(expressions).map(pose => readFileSync(new URL(`../public/assets/seraphina/${pose}.webp`, import.meta.url)));
  assert.equal(files.length, 16);
  assert.equal(new Set(files.map(bytes => createHash('sha256').update(bytes).digest('hex'))).size, 16);
  for (const frame of files) {
    assert.equal(frame.subarray(8, 12).toString(), 'WEBP');
    assert.equal(frame.subarray(12, 16).toString(), 'VP8X');
    assert.ok(frame[20] & 0x10, 'frame has an alpha channel');
  }
  assert.ok(Object.values(dialogue).flat().length >= 100);
  const first = dialogueVariant('purchase', 'receipt-a');
  assert.notEqual(dialogueVariant('purchase', 'receipt-a', first), first);
  const unusualName = '<Ada> {amount}';
  assert.deepEqual(dialogueParts('Well done, {player}!', { player: unusualName })[1],
    { text: unusualName, emphasis: true });
});

test('confirmed Chance and Community Chest outcomes choose distinct positive, negative and neutral poses', () => {
  const positive = card('ch_6', { transfers: [{ from: null, to: local, amount: 50 }] });
  const negative = card('ch_11', { transfers: [{ from: local, to: null, amount: 15 }] });
  const communityChest = card('cc_2', { transfers: [{ from: null, to: local, amount: 200 }] });
  const moves = card('ch_8', { details: [`Ada moved to ${BOARD_SPACES[33].name}.`], spaceId: 33 });
  const repairs = card('ch_10');
  const penalty = card('ch_9');
  for (const viewer of [solo, online]) {
    assert.equal(reactionFor(positive, viewer, [])?.expression, 'surprised');
    assert.equal(reactionFor(negative, viewer, [])?.expression, 'disappointed');
    assert.equal(reactionFor(communityChest, viewer, [])?.facts.amount, '$200');
    assert.equal(reactionFor(moves, viewer, [])?.expression, 'pointing');
    assert.equal(reactionFor(repairs, viewer, [])?.expression, 'thinking');
    assert.equal(reactionFor(penalty, viewer, [])?.expression, 'shocked');
  }
});

test('every seat receives a personal or observer reaction to positive, negative and neutral draws', () => {
  const seats = [local, other, { id: '2', name: 'Cleo' }, { id: '3', name: 'Dorian' }];
  for (const drawer of seats) {
    const gain = card('ch_6', { actor: drawer, transfers: [{ from: null, to: drawer, amount: 50 }] });
    const loss = card('cc_3', { actor: drawer, transfers: [{ from: drawer, to: null, amount: 50 }] });
    const move = card('ch_2', { actor: drawer, spaceId: 24, details: [`${drawer.name} moved to ${BOARD_SPACES[24].name}.`] });
    for (const seat of seats) {
      for (const online of [false, true]) {
        const viewer: CompanionViewer = { ...seat, mode: 'arcade', online };
        const own = drawer.id === viewer.id;
        assert.equal(reactionFor(gain, viewer, [])?.topic, own ? 'cardGood' : 'cardRivalGain');
        assert.equal(reactionFor(gain, viewer, [])?.expression, own ? 'surprised' : 'excited');
        assert.equal(reactionFor(loss, viewer, [])?.topic, own ? 'cardBad' : 'cardRivalLoss');
        assert.equal(reactionFor(loss, viewer, [])?.expression, 'disappointed');
        assert.equal(reactionFor(move, viewer, [])?.topic, own ? 'cardMove' : 'cardRivalMove');
        assert.equal(reactionFor(move, viewer, [])?.expression, 'pointing');
        assert.equal(reactionFor(move, viewer, [])?.facts.property, BOARD_SPACES[24].name);
        assert.equal(reactionFor(move, viewer, [])?.facts.other, drawer.name);
      }
    }
  }
});

test('card previews use the instruction category without asserting a settled payment', () => {
  const previews = ['ch_6', 'ch_11', 'ch_4', 'cc_3'].map(id => previewCardReaction(getBoardCard(id)!));
  assert.deepEqual(previews.map(reaction => reaction.expression), ['surprised', 'disappointed', 'pointing', 'disappointed']);
  assert.ok(previews.every(reaction => reaction.facts.amount === undefined));
});

test('movement cards use settled cash and opponent draws account for the viewer’s role', () => {
  const transfers = [{ from: local, to: other, amount: 180, reason: `Rent on ${BOARD_SPACES[15].name}` }];
  const rent = event('rent', { spaceId: 15, transfers });
  const drawn = card('ch_5', { spaceId: 15, details: [
    `Ada moved to ${BOARD_SPACES[15].name}.`,
    `Ada paid $180 to Benoit · Rent on ${BOARD_SPACES[15].name}.`,
  ] });
  assert.equal(reactionFor(drawn, online, [rent])?.topic, 'cardBad');
  assert.equal(reactionFor(drawn, online, [rent])?.facts.amount, '$180');
  assert.equal(reactionFor(drawn, { ...other, mode: 'arcade', online: true }, [rent])?.topic, 'cardOtherGain');
  const shared = card('cc_9', { actor: other, transfers: [{ from: local, to: other, amount: 10 }] });
  assert.equal(reactionFor(shared, online, [])?.topic, 'cardOtherLoss');
  assert.equal(reactionFor(shared, { ...other, online: true, mode: 'arcade' }, [])?.topic, 'cardGood');
});

test('the two sides of the same rent receipt get different reactions', () => {
  const rent = event('rent', { spaceId: 19, transfers: [{ from: local, to: other, amount: 240, fromBalance: 200 }] });
  assert.equal(reactionFor(rent, online, [])?.expression, 'shocked');
  const owner = reactionFor(rent, { ...other, mode: 'arcade', online: true }, []);
  assert.equal(owner?.expression, 'happy');
  assert.deepEqual(owner?.facts.other, 'Ada');
  assert.equal(reactionFor(rent, { ...online, id: 'spectator' }, [])?.topic, 'rivalRent');
  assert.equal(reactionFor({ ...rent, silent: true }, online, []), undefined);
});

test('bankruptcy uses the crying pose for the player and observers', () => {
  const result = event('bankruptcy', { title: 'Ada declared bankruptcy.' });
  assert.equal(reactionFor(result, solo, [])?.expression, 'crying');
  assert.equal(reactionFor(result, { ...other, mode: 'arcade' }, [])?.expression, 'crying');
  assert.equal(reactionFor({ ...result, title: 'Ada forfeited the match.' }, solo, []), undefined);
});

test('the live parity projection exposes local dice without replaying restored or stale results', () => {
  const roll = event('roll', { title: 'Ada rolled 3 + 3 = 6 (doubles).', silent: true });
  const snapshot = { matchId: 'online-match', stateVersion: 10, parity: {} } as Match;
  const rows: PublicActivityEvent[] = [{
    type: 'game:parity', eventId: 'commit-10', sequence: 10, stateVersion: 10,
    occurredAt: '', payload: { activity: [roll] },
  }];
  const labels = { spaceName: (id: number) => BOARD_SPACES[id].name, card: getBoardCard };
  const [live] = committedActivity(snapshot, rows, labels);
  const [restored] = committedActivity(snapshot, rows, labels, true);
  const [stale] = committedActivity({ ...snapshot, stateVersion: 11 }, rows, labels);
  assert.equal(reactionFor(live, online, [])?.topic, 'doubles');
  assert.equal(reactionFor(stale, online, []), undefined);
  assert.equal(reactionFor(restored, online, []), undefined);
  assert.equal(reactionFor(roll, solo, [])?.topic, 'doubles');
});

test('decisions use a live shortfall and standings recognize a shared first place', () => {
  const insufficient = decisionCue(solo, 45, 7, { kind: 'debt', cost: 120, name: 'rent' });
  assert.equal(insufficient?.anchor, 'debt');
  assert.equal(insufficient?.reaction.facts.amount, '$75');
  assert.equal(decisionCue(solo, 120, 7, { kind: 'debt', cost: 120, name: 'rent' }), undefined);
  assert.equal(resultCue(solo, [local]).reaction.expression, 'triumphant');
  assert.equal(resultCue(solo, [local, other]).reaction.topic, 'shared');
  assert.equal(resultCue(solo, [other]).reaction.expression, 'crying');
});
