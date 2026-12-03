import { Prisma } from '@prisma/client';
import { BOARD_SPACES } from '../game/core/data/boardData';
import { rankNetWorth } from '../game/core/game/netWorth';
import { matchExpired } from '../game/core/game/matchClock';
import { headlessGame } from '../game/core/store/headlessGame';
import type { GameStore } from '../game/core/store/gameRules';
import { deedActions, forfeitAvailable, gameActions } from '../game/parity/commands';
import type { MatchAction } from '../game/parity/actions';
import type { ParityCheckpoint } from '../game/parity/state';
import { allowedDuringSettlement, nextParityTransition, openingActions } from '../game/parity/match';
import type { LoadedMatch } from './match-store';

const json = (value: unknown) => value as Prisma.InputJsonValue;
export const parityCheckpoint = (match: LoadedMatch) => match.gameplayState as unknown as ParityCheckpoint | null;
export const uuidAtSeat = (match: LoadedMatch, seat: number | null | undefined) =>
  match.players.find(player => player.seatOrder === seat)?.id ?? null;

export function parityActions(match: LoadedMatch, state: ParityCheckpoint, userId: string, overdue: string[], now: number, rules?: GameStore) {
  const viewer = match.players.find(player => player.userId === userId);
  if (!viewer || viewer.connectionStatus !== 'CONNECTED' || ['FINISHED', 'ABANDONED'].includes(match.status)) return [];
  if (state.game.opening) return openingActions(state, viewer.seatOrder, now);
  const game = rules ?? headlessGame({ now: () => new Date(now) }, state.game).get();
  const actions = gameActions(game, viewer.seatOrder);
  if (matchExpired(game.matchClock, now)) return allowedDuringSettlement(state, actions, now);
  if (state.decisionAt != null && now >= state.decisionAt) return [];
  if (viewer.userId === match.room.hostUserId && !viewer.isBankrupt && forfeitAvailable(game)) {
    if (overdue.some(id => id !== viewer.id)) actions.push('forfeit-player');
    if (game.matchClock?.mode === 'unlimited' && match.players.every(player => player.id === viewer.id ||
      player.isBankrupt || overdue.includes(player.id))) actions.push('abandon');
  }
  return actions;
}

export function projectParity(match: LoadedMatch, state: ParityCheckpoint, userId: string, overdue: string[], now: number) {
  const { game } = state;
  const rules = headlessGame({ now: () => new Date(now) }, game).get();
  const viewer = match.players.find(player => player.userId === userId);
  const active = game.players[game.currentPlayerIndex];
  const actions = parityActions(match, state, userId, overdue, now, rules);
  const allowedDeeds = viewer && actions.length ? Object.fromEntries(Object.entries(deedActions(rules, viewer.seatOrder))
    .map(([spaceId, choices]) => [spaceId, choices.filter(action => actions.includes(action))])
    .filter(([, choices]) => choices.length)) as Record<number, MatchAction[]> : {};
  return {
    durationMode: match.durationMode,
    dice: state.dice,
    pendingPurchaseSpaceId: game.turnPhase === 'LANDED_ACTION' ? active.position : null,
    allowedActions: actions,
    parity: {
      ruleset: game.ruleset ?? 'classic',
      opening: game.opening ?? null,
      openingRolls: game.openingRolls ?? null,
      turnOrder: game.turnOrder ?? null,
      clock: game.matchClock ?? null,
      serverTime: now,
      decisionAt: state.decisionAt ?? null,
      settlementEndsAt: state.settlementEndsAt ?? null,
      sharedResult: game.timedResult?.shared ?? false,
      forfeitTargetIds: actions.includes('forfeit-player') ? overdue : [],
      pendingDebt: game.pendingDebt ? {
        amount: game.pendingDebt.amount, debtorId: game.pendingDebt.debtorId ?? active?.id,
        creditorId: game.pendingDebt.creditorId, reason: game.pendingDebt.reason, category: game.pendingDebt.category,
        spaceId: game.pendingDebt.spaceId, developmentLevel: game.pendingDebt.developmentLevel,
      } : null,
      auction: game.auction,
      pendingTrade: game.pendingTrade,
      railroadRaid: game.railroadRaid ? { attackerId: game.railroadRaid.attackerId, mode: game.railroadRaid.mode } : null,
      activeCard: rules.activeCard,
      pendingDeck: game.turnPhase === 'CARD_PENDING' ? BOARD_SPACES[active.position].type as 'chance' | 'chest' : null,
      cardDrawId: game.cardDrawId,
      arcadeLanding: game.arcadeLanding,
      deedActions: allowedDeeds,
      landmarks: Object.fromEntries(game.players.map(player => [player.id, player.landmarkLevel])),
      development: Object.fromEntries(Object.values(game.properties).flatMap(property =>
        property.developmentLevel === undefined ? [] : [[property.spaceId, property.developmentLevel]])),
      deedRents: Object.fromEntries(Object.values(game.properties).filter(property => property.ownerId !== null && BOARD_SPACES[property.spaceId].type !== 'utility')
        .map(property => [property.spaceId, rules.calculateRent(property.spaceId, 0)])),
    },
  };
}

export function parityStandings(match: LoadedMatch, state: ParityCheckpoint) {
  const rankings = state.game.timedResult?.rankings ?? rankNetWorth(state.game.players, state.game.properties, state.game.ruleset ?? 'classic');
  return rankings.map(row => ({
    ...row, playerId: uuidAtSeat(match, row.seat)!, money: row.equity.cash, netWorth: row.equity.total,
  }));
}

export async function saveParity(tx: Prisma.TransactionClient, match: LoadedMatch, state: ParityCheckpoint,
  status: string, version: number, now: Date) {
  const ended = status === 'FINISHED' || status === 'ABANDONED';
  const { game } = state;
  const standings = status === 'FINISHED' ? parityStandings(match, state) : [];
  const anyConnected = game.players.some(player => !player.isBankrupt &&
    match.players.some(row => row.seatOrder === player.id && row.connectionStatus === 'CONNECTED'));
  const next = ended ? null : nextParityTransition(state, anyConnected);
  const winnerSeat = game.winner?.id ?? (game.timedResult && !game.timedResult.shared ? game.timedResult.rankings[0]?.seat : null);

  await tx.match.update({ where: { id: match.id }, data: {
    status, stateVersion: version, gameplayState: json(state),
    nextTransitionAt: next === null ? null : new Date(next),
    turnPhase: ended ? 'GAME_OVER' : game.turnPhase, turnNumber: game.turnNumber,
    completedTurns: Math.max(0, game.turnNumber - 1), doublesCount: game.doublesCount,
    currentPlayerId: ended || game.opening ? null : uuidAtSeat(match, game.players[game.currentPlayerIndex]?.id),
    winnerPlayerId: uuidAtSeat(match, winnerSeat), finishReason: game.winner ? 'LAST_PLAYER' : game.timedResult?.reason ?? null,
    diceState: state.dice ? json(state.dice) : Prisma.DbNull,
    pendingPurchaseSpaceId: game.turnPhase === 'LANDED_ACTION' ? game.players[game.currentPlayerIndex]?.position : null,
    pausedAt: status === 'PAUSED' ? match.pausedAt : null, pauseReason: status === 'PAUSED' ? match.pauseReason : null,
    endedAt: ended ? now : null,
    allPlayersOfflineSince: ended || anyConnected ? null : match.allPlayersOfflineSince ?? now,
  } });
  for (const row of match.players) {
    const player = game.players.find(candidate => candidate.id === row.seatOrder)!;
    const cardIds = (game.heldJailCards[player.id] ?? []).map(card => card.id);
    const finalRank = standings.find(candidate => candidate.seat === player.id)?.rank ?? null;
    if (row.money === player.money && row.position === player.position && row.inJail === player.inJail &&
      row.jailTurns === player.jailTurns && row.isBankrupt === player.isBankrupt && row.finalRank === finalRank &&
      JSON.stringify(row.heldJailCardIds) === JSON.stringify(cardIds)) continue;
    await tx.matchPlayer.update({ where: { id: row.id }, data: {
      money: player.money, position: player.position, inJail: player.inJail, jailTurns: player.jailTurns,
      isBankrupt: player.isBankrupt, heldJailCardIds: json(cardIds), finalRank,
    } });
  }
  for (const row of match.ownerships) {
    const property = game.properties[row.spaceId];
    const owner = uuidAtSeat(match, property.ownerId);
    if (row.ownerPlayerId === owner && row.houses === property.houses && row.isMortgaged === property.isMortgaged) continue;
    await tx.propertyOwnership.update({ where: { id: row.id }, data: {
      ownerPlayerId: owner, houses: property.houses, isMortgaged: property.isMortgaged,
    } });
  }
  if (ended) await tx.room.update({ where: { id: match.roomId }, data: { status: 'CLOSED', roomRevision: { increment: 1 } } });
}
