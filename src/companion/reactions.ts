import { BOARD_SPACES, DECK_NAMES } from '../data/boardData';
import { getBoardCard } from '../data/cardsData';
import type { ActivityTransfer, MatchActivityEvent } from '../game/matchActivity';
import type { DeckCard } from '../types/game';
import type { DialogueFacts, Expression, Topic } from './dialogue';

export type CompanionMode = 'arcade' | 'classic' | 'mini-v1';
export interface CompanionViewer {
  id: string;
  name: string;
  mode: CompanionMode;
  online?: boolean;
}

type DialogueTone = 'positive' | 'warning' | 'neutral';
export interface Reaction {
  topic: Topic;
  expression: Expression;
  tone: DialogueTone;
  priority: number;
  facts: DialogueFacts;
}

export interface CompanionCue {
  id: string;
  reaction: Reaction;
  anchor?: 'auction' | 'debt' | 'result' | 'opening';
  tutorialTip?: boolean;
}

// Priority 1 is a brief update. Priority 2 is an outcome or warning.
// Priority 3 can interrupt an update. Priority 4 belongs in final standings.
const styles: Record<Topic, readonly [Expression, DialogueTone, number]> = {
  welcome: ['welcome', 'neutral', 2],
  turn: ['pointing', 'neutral', 1],
  roll: ['happy', 'neutral', 1],
  doubles: ['excited', 'positive', 2],
  purchase: ['celebration', 'positive', 2],
  upgrade: ['proud', 'positive', 2],
  landmark: ['proud', 'positive', 2],
  rentIn: ['happy', 'positive', 3],
  rentOut: ['sad', 'warning', 3],
  gain: ['happy', 'positive', 1],
  reward: ['dance', 'positive', 2],
  loss: ['sad', 'warning', 2],
  salary: ['happy', 'positive', 1],
  tax: ['sad', 'warning', 2],
  cardGood: ['surprised', 'positive', 3],
  cardBad: ['disappointed', 'warning', 3],
  cardMove: ['pointing', 'neutral', 3],
  cardNeutral: ['thinking', 'neutral', 3],
  cardKeep: ['surprised', 'positive', 3],
  cardJail: ['shocked', 'warning', 3],
  cardOtherGain: ['surprised', 'positive', 3],
  cardOtherLoss: ['worried', 'warning', 3],
  cardRivalGain: ['excited', 'neutral', 3],
  cardRivalLoss: ['disappointed', 'neutral', 3],
  cardRivalMove: ['pointing', 'neutral', 3],
  cardRivalNeutral: ['thinking', 'neutral', 3],
  cardRivalJail: ['shocked', 'neutral', 3],
  cardRivalKeep: ['thinking', 'neutral', 3],
  cardPreviewReward: ['surprised', 'positive', 2],
  cardPreviewCost: ['disappointed', 'warning', 2],
  cardPreviewMove: ['pointing', 'neutral', 2],
  cardPreviewJail: ['shocked', 'warning', 2],
  cardPreviewKeep: ['surprised', 'positive', 2],
  rivalRent: ['thinking', 'neutral', 2],
  rivalEvent: ['thinking', 'neutral', 1],
  rivalBankrupt: ['crying', 'neutral', 3],
  jailEnter: ['shocked', 'warning', 3],
  jailStay: ['worried', 'warning', 2],
  jailLeave: ['happy', 'positive', 2],
  bail: ['determined', 'neutral', 2],
  auction: ['celebration', 'positive', 2],
  trade: ['happy', 'positive', 2],
  mortgage: ['determined', 'neutral', 1],
  release: ['proud', 'positive', 1],
  sale: ['determined', 'neutral', 1],
  heist: ['dance', 'positive', 3],
  shutdown: ['proud', 'positive', 3],
  raidEmpty: ['disappointed', 'neutral', 2],
  shutdownHit: ['determined', 'warning', 3],
  raidHit: ['shocked', 'warning', 3],
  lowCash: ['worried', 'warning', 2],
  shortfall: ['worried', 'warning', 3],
  purchaseTip: ['thinking', 'neutral', 1],
  auctionTip: ['pointing', 'neutral', 1],
  bankrupt: ['crying', 'warning', 3],
  defeat: ['crying', 'warning', 4],
  victory: ['triumphant', 'positive', 4],
  shared: ['triumphant', 'positive', 4],
};

const money = (value: number) => `$${value.toLocaleString('en-US')}`;
const address = (name: string) => name === 'You' ? 'Your Majesty' : name;
const jailName = BOARD_SPACES[10].name;

export function speak(topic: Topic, facts: DialogueFacts, expression?: Expression): Reaction {
  const [pose, tone, priority] = styles[topic];
  return { topic, facts, expression: expression ?? pose, tone, priority };
}

/** A revealed instruction may describe a conditional payment. Quote settled cash only after resolution. */
export function previewCardReaction(card: DeckCard): Reaction {
  switch (card.actionType) {
    case 'collect':
    case 'collect_from_each_player': return speak('cardPreviewReward', {});
    case 'pay':
    case 'pay_each_player':
    case 'repairs': return speak('cardPreviewCost', {});
    case 'go_to_jail': return speak('cardPreviewJail', { property: jailName });
    case 'get_out_of_jail': return speak('cardPreviewKeep', {});
    default: return speak('cardPreviewMove', {});
  }
}

function cashFor(transfers: readonly ActivityTransfer[], id: string) {
  return transfers.reduce((net, transfer) =>
    net + (transfer.to?.id === id ? transfer.amount : 0) -
    (transfer.from?.id === id ? transfer.amount : 0), 0);
}

// Card-linked salary, rent and tax already have their own receipts. Match the
// card's recorded receipt lines to those transfers rather than guessing from
// the card's instructions or comparing two player balances.
function cardMovementTransfers(card: MatchActivityEvent, history: readonly MatchActivityEvent[]) {
  const details = new Set(card.details);
  const linked: ActivityTransfer[] = [];
  if (!details.size) return linked;
  for (const event of history) {
    if (card.turn !== event.turn || !['go', 'rent', 'tax', 'money'].includes(event.kind)) continue;
    for (const transfer of event.transfers ?? []) {
      const from = transfer.from?.name ?? 'The Bank';
      const to = transfer.to?.name ?? 'the Bank';
      const line = `${from} paid ${money(transfer.amount)} to ${to} · ${transfer.reason}.`;
      if (details.delete(line)) linked.push(transfer);
    }
  }
  return linked;
}

function cardReaction(event: MatchActivityEvent, viewer: CompanionViewer,
  history: readonly MatchActivityEvent[], facts: DialogueFacts) {
  const { card, actor } = event;
  if (!card || !actor) return;
  const ownDraw = actor.id === viewer.id;
  const transfers = [...(event.transfers ?? []), ...cardMovementTransfers(event, history)];
  const net = cashFor(transfers, viewer.id);
  const context = { ...facts, card: card.title, deck: DECK_NAMES[card.deck], other: actor.name };
  const action = getBoardCard(card.id)?.actionType;
  if (!ownDraw && net) return speak(net > 0 ? 'cardOtherGain' : 'cardOtherLoss', { ...context, amount: money(Math.abs(net)) });
  if (action === 'go_to_jail') return speak(ownDraw ? 'cardJail' : 'cardRivalJail', { ...context, property: jailName });
  if (action === 'get_out_of_jail') return speak(ownDraw ? 'cardKeep' : 'cardRivalKeep', { ...context, property: jailName });
  const moved = event.details?.some(line => line.startsWith(`${actor.name} moved to `));
  if (ownDraw) {
    if (net) return speak(net > 0 ? 'cardGood' : 'cardBad', { ...context, amount: money(Math.abs(net)) });
    return speak(moved ? 'cardMove' : 'cardNeutral', context);
  }
  const drawerNet = cashFor(transfers, actor.id);
  if (drawerNet) return speak(drawerNet > 0 ? 'cardRivalGain' : 'cardRivalLoss', { ...context, amount: money(Math.abs(drawerNet)) });
  return speak(moved ? 'cardRivalMove' : 'cardRivalNeutral', context);
}

const observedKinds = new Set<MatchActivityEvent['kind']>([
  'purchase', 'upgrade', 'auction', 'trade', 'mortgage', 'landmark', 'jail', 'go', 'tax', 'money',
]);

export function reactionFor(event: MatchActivityEvent, viewer: CompanionViewer,
  history: readonly MatchActivityEvent[]): Reaction | undefined {
  const { id, name } = viewer;
  const mine = event.actor?.id === id;
  // Solo records its roll and turn narration as quiet. Online explicitly marks
  // historical activity quiet, so only its current commit can speak.
  const localProgress = mine && !viewer.online && (event.kind === 'roll' || event.kind === 'turn');
  if (event.silent && !localProgress) return;

  const transfers = event.transfers ?? [];
  const debit = transfers.find(item => item.from?.id === id);
  const credit = transfers.find(item => item.to?.id === id);
  const ownCash = cashFor(transfers, id);
  const property = event.spaceId === undefined ? 'that deed' : BOARD_SPACES[event.spaceId]?.name ?? 'that space';
  const facts: DialogueFacts = { player: address(name), property, amount: money(Math.abs(ownCash) || event.amount || 0),
    other: event.counterparty?.name ?? event.actor?.name ?? 'the Bank',
    level: event.level === undefined ? 'a new level' : `level ${event.level}` };

  // The drawer, payer and payee may all be different players.
  if (event.kind === 'card') return cardReaction(event, viewer, history, facts);
  if (event.kind === 'bankruptcy') {
    if (event.actor && /bankrupt/i.test(event.title.slice(event.actor.name.length))) {
      return speak(mine ? 'bankrupt' : 'rivalBankrupt', { ...facts, other: event.actor.name });
    }
    return;
  }
  if (event.kind === 'rent') {
    if (credit) return speak('rentIn', { ...facts, other: credit.from?.name ?? 'the Bank' });
    if (debit) {
      const costly = debit.amount >= 200 ||
        (debit.amount >= 150 && debit.fromBalance !== undefined && debit.amount > debit.fromBalance);
      return speak('rentOut', { ...facts, other: debit.to?.name ?? 'the Bank' }, costly ? 'shocked' : undefined);
    }
    if (transfers.length) return speak('rivalRent', facts);
    return;
  }
  if (event.kind === 'trade') {
    if (!event.counterparty || !event.actor) return;
    if (!mine && event.counterparty.id !== id) return speak('rivalEvent', { ...facts, other: event.actor.name });
    return speak('trade', { ...facts, other: mine ? event.counterparty.name : event.actor.name });
  }
  if (event.kind === 'railroad') {
    if (event.counterparty?.id === id && event.actor) {
      if (event.level !== undefined && event.previousLevel !== undefined && event.level < event.previousLevel) {
        return speak('shutdownHit', { ...facts, other: event.actor.name });
      }
      if (debit) return speak('raidHit', { ...facts, other: debit.to?.name ?? event.actor.name });
      return;
    }
    if (mine || credit) {
      if (credit?.reason === 'Bank heist') return speak('heist', facts);
      if (credit) return speak('shutdown', facts);
      if (event.counterparty) return speak('raidEmpty', facts);
    }
    return event.actor ? speak('rivalEvent', { ...facts, other: event.actor.name }) : undefined;
  }
  if (!mine && !debit && !credit) {
    return event.actor && observedKinds.has(event.kind) ? speak('rivalEvent', { ...facts, other: event.actor.name }) : undefined;
  }
  switch (event.kind) {
    case 'turn': return mine ? speak('turn', facts) : undefined;
    case 'roll': {
      // The confirmed feed formats the roll identically in Solo and Online.
      const roll = /^ rolled ([1-6]) \+ ([1-6]) = ([0-9]+)/.exec(event.title.slice(event.actor?.name.length));
      if (!roll) return;
      return speak(roll[1] === roll[2] ? 'doubles' : 'roll',
        { ...facts, roll: `${roll[1]} + ${roll[2]} = ${roll[3]}`, die: roll[1] });
    }
    case 'purchase': return debit ? speak('purchase', facts) : undefined;
    case 'upgrade': return debit ? speak('upgrade', facts) : undefined;
    case 'landmark': return speak('landmark', facts);
    case 'go': return credit ? speak('salary', facts) : undefined;
    case 'tax': return debit ? speak('tax', facts) : undefined;
    case 'bail': return debit ? speak('bail', { ...facts, property: jailName }) : undefined;
    case 'auction': return debit ? speak('auction', facts) : undefined;
    case 'mortgage': return credit || debit ? speak(credit ? 'mortgage' : 'release', facts) : undefined;
    case 'sale': return credit ? speak('sale', facts) : undefined;
    case 'jail': {
      const stayed = /\b(?:stayed|stays|remained)\b/i.test(event.title.slice(event.actor?.name.length));
      return speak(event.emphasis === 'important' ? 'jailEnter' : stayed ? 'jailStay' : 'jailLeave', { ...facts, property: jailName });
    }
    case 'money': return ownCash > 0 ? speak(ownCash >= 200 ? 'reward' : 'gain', facts)
      : ownCash < 0 ? speak('loss', { ...facts, reason: debit?.reason ?? 'the payment' }) : undefined;
    default: return;
  }
}

export function decisionCue(viewer: CompanionViewer, balance: number, turn: number, decision?: {
  kind: 'auction' | 'debt' | 'property';
  name: string;
  cost: number;
}): CompanionCue | undefined {
  const facts = { player: address(viewer.name), balance: money(balance) };
  if (decision) {
    const { kind, name, cost } = decision;
    const id = `${kind}:${name}:${turn}`;
    const anchor = kind === 'property' ? undefined : kind;
    if (balance < cost) {
      const reason = kind === 'auction' ? `the next bid on ${name}` : name;
      return { id: `${id}:short`, anchor, reaction: speak('shortfall',
        { ...facts, amount: money(cost - balance), cost: money(cost), reason }) };
    }
    if (kind === 'auction') return { id, anchor, tutorialTip: true, reaction: speak('auctionTip',
      { ...facts, property: name, cost: money(cost) }) };
    if (kind === 'property') return { id, tutorialTip: true, reaction: speak('purchaseTip',
      { ...facts, property: name, cost: money(cost), balance: money(balance - cost) }) };
    return;
  }
  if (balance <= 100) return { id: 'low-cash', reaction: speak('lowCash', facts) };
}

export function resultCue(viewer: CompanionViewer, winners: readonly { id: string; name: string }[]): CompanionCue {
  const result = winners.some(winner => winner.id === viewer.id) ? winners.length > 1 ? 'shared' : 'victory' : 'defeat';
  return { id: 'final-result', anchor: 'result',
    reaction: speak(result, { player: address(viewer.name), other: winners.map(winner => winner.name).join(' and ') }) };
}
