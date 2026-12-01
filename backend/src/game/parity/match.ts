import { headlessGame } from '../core/store/headlessGame';
import type { GameData, PlayerSetupConfig } from '../core/store/gameRules';
import type { EffectTrace, ParityCheckpoint } from './state';
import type { DiceState, Rng } from '../rules/types';
import { gameCommand } from './commands';
import type { MatchAction, MatchActionFields } from './actions';
import { canRollOpening, commitOpeningRoll, expireOpeningRound, openingDue, readyForOpening } from '../core/game/opening';
import { beginOrderedMatch, matchExpired, SETTLEMENT_MS } from '../core/game/matchClock';
import { hasCommittedDecision, settleCommittedDecision, timeLimitResult } from '../core/game/settlement';
import type { MatchMode } from '../../matchConfig';

const DECISION_MS = 45_000;
const settlementActions = new Set<MatchAction>(['draw-card', 'resolve-card', 'pay-debt', 'declare-bankruptcy',
  'sell-building', 'mortgage-property', 'pass-auction', 'reject-trade', 'skip-raid']);

interface ParityTransition {
  changed: boolean;
  state: ParityCheckpoint;
  trace: EffectTrace;
}

export function startParityGame(players: PlayerSetupConfig[], ruleset: 'classic' | 'arcade', rng: Rng, now: Date,
  mode?: MatchMode): ParityCheckpoint {
  const engine = headlessGame({ nextInt: rng.int, now: () => now });
  engine.execute(game => game.startNewGame(players, ruleset, mode));
  return { version: 1, game: engine.checkpoint(), dice: null };
}

export function playParityCommand(checkpoint: ParityCheckpoint, seat: number, playerId: string, action: MatchAction,
  fields: MatchActionFields & { targetSeat?: number }, rng: Rng, now: Date, proposalId: string): ParityTransition {
  const opening = checkpoint.game.opening;
  if (opening && (action === 'opening-ready' || action === 'opening-roll')) {
    const at = now.getTime();
    const next = action === 'opening-ready' ? readyForOpening(opening, seat, at) : commitOpeningRoll(opening, seat, at, rng.int);
    return { changed: next !== opening, state: { ...checkpoint, game: { ...checkpoint.game, opening: next } },
      trace: { activity: [], logs: [], motion: [], ...(action === 'opening-roll' && next !== opening && { openingRolls: [next.rolls[seat]] }) } };
  }
  const result = runParityCommand(checkpoint, rng, now, engine => {
    let changed: boolean;
    if (action === 'forfeit' || action === 'forfeit-player') {
      forfeitSeat(engine, action === 'forfeit' ? seat : fields.targetSeat ?? -1);
      changed = true;
    } else {
      changed = engine.execute(game => gameCommand(game, seat, action, fields, proposalId));
    }
    const game = engine.get();
    if (changed && game.players[game.currentPlayerIndex].isBankrupt && game.turnPhase === 'END_TURN' && !game.pendingDebt) {
      engine.execute(state => state.endTurn());
    }
    return changed;
  }, action === 'roll-dice' ? playerId : undefined);
  return { ...result, state: withDecisionDeadline(checkpoint, result.state, now.getTime()) };
}

export function runParityCommand(checkpoint: ParityCheckpoint, rng: Rng, now: Date,
  command: (engine: ReturnType<typeof headlessGame>) => boolean, rollingPlayerId?: string): ParityTransition {
  const motion: EffectTrace['motion'] = [];
  const engine = headlessGame({ nextInt: rng.int, now: () => now }, checkpoint.game, (before, after) => {
    if (before.players === after.players) return;
    for (const player of after.players) {
      const prior = before.players.find(candidate => candidate.id === player.id);
      if (prior && prior.position !== player.position) {
        motion.push({ seat: player.id, position: player.position, inJail: player.inJail });
      }
    }
  });
  const changed = command(engine);
  const game = engine.checkpoint();
  const beforeSequence = checkpoint.game.activity.at(-1)?.sequence ?? 0;
  const roll: DiceState | undefined = rollingPlayerId && changed ? {
    values: game.dice, total: game.dice[0] + game.dice[1], rolledByPlayerId: rollingPlayerId,
  } : undefined;
  return {
    changed,
    state: { ...checkpoint, game, dice: roll ?? checkpoint.dice },
    trace: { motion, roll, activity: game.activity.filter(entry => entry.sequence > beforeSequence),
      logs: newLogs(checkpoint.game.logs, game.logs) } satisfies EffectTrace,
  };
}

export function openingActions(state: ParityCheckpoint, seat: number, now: number): MatchAction[] {
  const opening = state.game.opening;
  if (!opening) return [];
  if (canRollOpening(opening, seat, now)) return ['opening-roll'];
  return opening.closeAt === null && now < opening.readyBy && opening.pending.includes(seat) && !opening.ready.includes(seat)
    ? ['opening-ready'] : [];
}

export function allowedDuringSettlement(state: ParityCheckpoint, actions: MatchAction[], now: number): MatchAction[] {
  const deadline = state.game.matchClock?.deadline;
  if (deadline == null || now < deadline) return actions;
  if (now >= deadline + SETTLEMENT_MS) return [];
  return actions.filter(action => settlementActions.has(action) &&
    (!['sell-building', 'mortgage-property'].includes(action) || !!state.game.pendingDebt));
}

function decisionKey(game: GameData): string {
  const active = game.players[game.currentPlayerIndex];
  if (game.pendingTrade) return `trade:${game.pendingTrade.proposalId}`;
  if (game.auction) return `auction:${game.auction.currentBidderId}:${game.auction.currentBid}`;
  if (game.pendingDebt) return `debt:${game.pendingDebt.debtorId ?? active.id}:${game.pendingDebt.reason}:${game.pendingDebt.remainingPayments?.length}`;
  if (game.railroadRaid) return `raid:${game.railroadRaid.attackerId}:${game.railroadRaid.mode}`;
  return `${game.turnNumber}:${active.id}:${game.turnPhase}:${game.cardDrawId}`;
}

export function withDecisionDeadline(before: ParityCheckpoint, after: ParityCheckpoint, now: number, force = false): ParityCheckpoint {
  const { game } = after;
  if (!game.matchClock || game.opening || game.winner || game.timedResult || matchExpired(game.matchClock, now)) return after;
  return force || after.decisionAt == null || decisionKey(before.game) !== decisionKey(game)
    ? { ...after, decisionAt: now + DECISION_MS } : after;
}

export function nextParityTransition(state: ParityCheckpoint, hasConnectedPlayer: boolean) {
  const { game } = state;
  if (game.winner || game.timedResult) return null;
  if (game.opening) return openingDue(game.opening);
  if (!hasConnectedPlayer && game.matchClock?.mode === 'unlimited') return null;
  if (state.settlementEndsAt != null && hasCommittedDecision(game)) return state.settlementEndsAt;
  const at = Math.min(game.matchClock?.deadline ?? Infinity, state.decisionAt ?? Infinity);
  return Number.isFinite(at) ? at : null;
}

function settleOutstanding(engine: ReturnType<typeof headlessGame>) {
  // Board size bounds 5 sales per property, 28 mortgages, three rival payments and one auction.
  let changed = false;
  for (let step = 0; step < 256 && hasCommittedDecision(engine.get()); step++) {
    if (!engine.execute(settleCommittedDecision)) break;
    changed = true;
  }
  return changed;
}

export function advanceParity(checkpoint: ParityCheckpoint, rng: Rng, now: Date, playerIdAt: (seat: number) => string | null): ParityTransition {
  const at = now.getTime();
  const { game } = checkpoint;
  const empty: EffectTrace = { activity: [], logs: [], motion: [] };
  if (game.opening) {
    if (game.opening.startAt !== null && at >= game.opening.startAt) {
      const state = { ...checkpoint, game: { ...game, ...beginOrderedMatch(game, at) } };
      return { changed: true, state: withDecisionDeadline(checkpoint, state, at), trace: { ...empty, notice: 'OPENING_COMPLETE' } };
    }
    const result = expireOpeningRound(game.opening, at, rng.int);
    return { changed: result.state !== game.opening, state: { ...checkpoint, game: { ...game, opening: result.state } },
      trace: { ...empty, openingRolls: result.rolls } };
  }

  if (matchExpired(game.matchClock, at)) {
    const limit = game.matchClock!.deadline! + SETTLEMENT_MS;
    if (hasCommittedDecision(game) && at < limit) {
      return { changed: checkpoint.settlementEndsAt === undefined, state: { ...checkpoint, settlementEndsAt: limit },
        trace: { ...empty, notice: 'TIME_EXPIRED' } };
    }
    const transition = runParityCommand(checkpoint, rng, now, engine => {
      settleOutstanding(engine);
      const final = engine.get();
      if (!final.winner) engine.set({ timedResult: timeLimitResult(final), turnPhase: 'GAME_OVER' });
      return true;
    });
    return { ...transition, trace: { ...transition.trace, notice: 'TIME_EXPIRED' } };
  }

  if (checkpoint.decisionAt == null || at < checkpoint.decisionAt) return { changed: false, state: checkpoint, trace: empty };
  const active = game.players[game.currentPlayerIndex];
  const rolling = game.turnPhase === 'PRE_ROLL' && !hasCommittedDecision(game) ? playerIdAt(active.id) ?? undefined : undefined;
  const result = runParityCommand(checkpoint, rng, now, engine => game.pendingDebt && !game.pendingTrade ? settleOutstanding(engine) : engine.execute(state => {
    if (hasCommittedDecision(state)) return settleCommittedDecision(state);
    if (state.turnPhase === 'PRE_ROLL') return state.rollDice();
    if (state.turnPhase === 'LANDED_ACTION') return state.declineProperty();
    if (state.turnPhase === 'END_TURN') return state.endTurn();
  }), rolling);
  return { ...result, changed: true, state: withDecisionDeadline(checkpoint, result.state, at, true),
    trace: { ...result.trace, notice: 'DECISION_EXPIRED' } };
}

function newLogs(before: GameData['logs'], after: GameData['logs']) {
  const known = new Set(before.map(log => log.id));
  return after.filter(log => !known.has(log.id));
}

/** Reuse the bankruptcy settlement path for a seat that voluntarily returns its estate to the Bank. */
export function forfeitSeat(engine: ReturnType<typeof headlessGame>, seat: number) {
  const before = engine.get();
  const current = before.players[before.currentPlayerIndex]?.id === seat;
  engine.set({ pendingDebt: { debtorId: seat, creditorId: null, reason: 'Forfeit', amount: before.liquidationValue(seat) + 1 },
    turnPhase: 'DEBT_RESOLUTION' });
  engine.execute(game => game.declareBankruptcy());
  if (!current && !engine.get().winner) engine.set({ turnPhase: before.turnPhase });
}
