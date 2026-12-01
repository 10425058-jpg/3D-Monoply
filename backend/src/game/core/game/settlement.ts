import type { GameData, GameStore, PendingDebt } from '../store/gameRules';
import type { Player } from '../types/game';
import { arcadeLevel } from './arcadeRules';
import type { TimedResult } from './matchClock';
import { rankNetWorth } from './netWorth';

/** Liquidation keeps the original obligation and applies the same sales, mortgages and bankruptcy as Solo. */
export function settleDebtAutomatically(game: GameStore, player: Player, debt: PendingDebt) {
  if (player.money >= debt.amount) return game.settlePendingDebt(debt);
  if (game.liquidationValue(player.id) < debt.amount) return game.declareBankruptcy(debt);
  const owned = Object.values(game.properties).filter(property => property.ownerId === player.id);
  const build = owned.find(property => game.canSellHouse(player.id, property.spaceId));
  if (build) return game.sellHouse(build.spaceId, game.ruleset === 'arcade' ? arcadeLevel(build) : build.houses);
  const mortgage = owned.find(property => !property.isMortgaged && game.canToggleMortgage(player.id, property.spaceId));
  if (mortgage) return game.toggleMortgage(mortgage.spaceId, false);
  // A remaining contingent balance is included as a liability if a legal liquidation is unavailable.
}

export function hasCommittedDecision(game: GameData) {
  return Boolean(game.pendingTrade || game.auction || game.pendingDebt || game.railroadRaid ||
    ['ROLLING', 'MOVING', 'CARD_PENDING', 'CARD_DRAWN'].includes(game.turnPhase));
}

/** Complete a single existing decision. Browsers can wait for movement between steps. */
export function settleCommittedDecision(game: GameStore) {
  if (game.pendingTrade) return game.rejectTrade();
  if (game.auction) return game.passAuction(game.auction.currentBidderId ?? undefined);
  if (game.pendingDebt) {
    const debtor = game.players.find(player => player.id === (game.pendingDebt!.debtorId ?? game.players[game.currentPlayerIndex].id));
    if (debtor) return settleDebtAutomatically(game, debtor, game.pendingDebt);
    return;
  }
  if (game.turnPhase === 'CARD_PENDING') return game.drawPendingCard(game.cardDrawId);
  if (game.turnPhase === 'CARD_DRAWN') return game.applyActiveCard(game.cardDrawId);
  if (game.railroadRaid) return game.skipRailroadRaid();
}

export function timeLimitResult(game: GameData): TimedResult {
  const debts: Record<number, number> = {};
  if (game.pendingDebt) {
    debts[game.pendingDebt.debtorId ?? game.players[game.currentPlayerIndex].id] = game.pendingDebt.amount;
    for (const payment of game.pendingDebt.remainingPayments ?? []) {
      debts[payment.debtorId] = (debts[payment.debtorId] ?? 0) + payment.amount;
    }
  }
  const rankings = rankNetWorth(game.players, game.properties, game.ruleset ?? 'classic', debts);
  return { reason: 'TIME_LIMIT', rankings, shared: rankings.filter(row => row.rank === 1).length > 1 };
}
