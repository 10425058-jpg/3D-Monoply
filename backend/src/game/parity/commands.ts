import { BOARD_SPACES } from '../core/data/boardData';
import { arcadeLevel } from '../core/game/arcadeRules';
import type { GameStore } from '../core/store/gameRules';
import { RuleError } from '../rules/types';
import type { MatchAction, MatchActionFields } from './actions';

const managementPhases = new Set(['PRE_ROLL', 'LANDED_ACTION', 'END_TURN', 'DEBT_RESOLUTION']);
type SeatActionFields = MatchActionFields & { targetSeat?: number };

export function debtorSeat(game: Pick<GameStore, 'pendingDebt' | 'players' | 'currentPlayerIndex'>) {
  return game.pendingDebt?.debtorId ?? game.players[game.currentPlayerIndex]?.id;
}

export function forfeitAvailable(game: GameStore) {
  return !game.winner && managementPhases.has(game.turnPhase) && !game.pendingTrade && !game.pendingDebt && !game.railroadRaid;
}

export function deedActions(game: GameStore, seat: number): Record<number, MatchAction[]> {
  const result: Record<number, MatchAction[]> = {};
  for (const property of Object.values(game.properties)) {
    const { spaceId } = property;
    const actions: MatchAction[] = [];
    if (game.ruleset === 'arcade' ? game.canUpgradeProperty(seat, spaceId) : game.canBuildHouse(seat, spaceId)) {
      actions.push(game.ruleset === 'arcade' ? 'upgrade-property' : 'build-house');
    }
    if (game.canSellHouse(seat, spaceId)) actions.push('sell-building');
    if (game.canToggleMortgage(seat, spaceId)) actions.push(property.isMortgaged ? 'unmortgage-property' : 'mortgage-property');
    if (actions.length) result[spaceId] = actions;
  }
  return result;
}

export function gameActions(game: GameStore, seat: number): MatchAction[] {
  const viewer = game.players.find(player => player.id === seat);
  if (!viewer || viewer.isBankrupt || game.winner || game.turnPhase === 'GAME_OVER') return [];
  const active = game.players[game.currentPlayerIndex];
  const actions: MatchAction[] = forfeitAvailable(game) ? ['forfeit'] : [];
  if (game.pendingTrade) return game.pendingTrade.toPlayerId === seat ? ['accept-trade', 'reject-trade'] : [];
  if (game.auction) {
    if (game.auction.currentBidderId !== seat) return [];
    return viewer.money >= game.auction.currentBid + (game.auction.currentBid ? 1 : 10) ? ['bid-auction', 'pass-auction'] : ['pass-auction'];
  }
  if (game.railroadRaid) {
    if (game.railroadRaid.attackerId !== seat) return [];
    return game.railroadRaid.mode === 'heist' ? ['open-vault', 'skip-raid'] : ['start-heist', 'shutdown-landmark', 'skip-raid'];
  }
  if (game.pendingDebt && game.turnPhase === 'DEBT_RESOLUTION') {
    if (debtorSeat(game) !== seat) return [];
    if (viewer.money >= game.pendingDebt.amount) actions.push('pay-debt');
    else if (game.liquidationValue(seat) < game.pendingDebt.amount) actions.push('declare-bankruptcy');
  } else {
    if (active?.id !== seat) return actions;
    if (game.turnPhase === 'PRE_ROLL') {
      actions.push('roll-dice');
      if (viewer.inJail && viewer.money >= 50) actions.push('pay-jail-bail');
      if (viewer.inJail && game.heldJailCards[seat]?.length) actions.push('use-jail-card');
    }
    if (game.turnPhase === 'LANDED_ACTION' && game.properties[viewer.position]?.ownerId === null) {
      actions.push('decline-property', 'start-auction');
      if (viewer.money >= (BOARD_SPACES[viewer.position].price ?? Infinity)) actions.push('buy-property');
    }
    if (game.turnPhase === 'END_TURN') actions.push('end-turn');
    if (game.turnPhase === 'CARD_PENDING') actions.push('draw-card');
    if (game.turnPhase === 'CARD_DRAWN') actions.push('resolve-card');
    if (['PRE_ROLL', 'END_TURN'].includes(game.turnPhase) && viewer.money >= game.landmarkUpgradeCost(seat)) actions.push('upgrade-landmark');
  }
  if (managementPhases.has(game.turnPhase)) actions.push(...new Set(Object.values(deedActions(game, seat)).flat()));
  if (managementPhases.has(game.turnPhase) && game.players.some(player => player.id !== seat && !player.isBankrupt)) actions.push('propose-trade');
  return actions;
}

function invalid(message: string): never {
  throw new RuleError('INVALID_ACTION', message);
}

/** Run a requested command with legal actor, phase and resource captured from this checkpoint. */
export function gameCommand(game: GameStore, seat: number, action: MatchAction, fields: SeatActionFields = {}, proposalId?: string) {
  if (!gameActions(game, seat).includes(action)) invalid('That action is unavailable for this seat.');
  const actor = game.players.find(player => player.id === seat)!;
  const spaceId = fields.spaceId ?? -1;
  switch (action) {
    case 'roll-dice': return game.rollDice();
    case 'end-turn': return game.endTurn();
    case 'pay-jail-bail': return game.payJailBail();
    case 'use-jail-card':
      if (fields.cardId !== game.heldJailCards[seat]?.[0]?.id) invalid('The selected Jail card is unavailable.');
      return game.useJailCard();
    case 'buy-property':
    case 'decline-property':
    case 'start-auction':
      if (spaceId !== actor.position) invalid('That deed is unavailable for this landing.');
      if (action === 'buy-property') return game.buyCurrentProperty();
      if (action === 'decline-property') return game.declineProperty();
      return game.auctionCurrentProperty();
    case 'build-house':
    case 'upgrade-property':
    case 'sell-building':
    case 'mortgage-property':
    case 'unmortgage-property': {
      if (!deedActions(game, seat)[spaceId]?.includes(action)) invalid('That deed cannot be managed now.');
      if (action === 'build-house') return game.buildHouse(spaceId);
      if (action === 'upgrade-property') return game.upgradeProperty(spaceId, game.arcadeLanding?.id);
      const property = game.properties[spaceId];
      if (action === 'sell-building') return game.sellHouse(spaceId, game.ruleset === 'arcade' ? arcadeLevel(property) : property.houses);
      return game.toggleMortgage(spaceId, property.isMortgaged);
    }
    case 'upgrade-landmark': return game.upgradeLandmark(actor.landmarkLevel, actor.id);
    case 'bid-auction': {
      const bid = game.auction!.currentBid;
      const increment = fields.increment ?? 0;
      if (increment < (bid ? 1 : 10) || bid + increment > actor.money) invalid('The bid is outside your available cash or below the minimum.');
      return game.placeAuctionBid(increment, seat, bid);
    }
    case 'pass-auction': return game.passAuction(seat);
    case 'propose-trade': {
      const offer = game.proposeTrade({
        fromPlayerId: seat, toPlayerId: fields.targetSeat ?? -1, proposalId,
        offerCash: fields.offerCash ?? 0, requestCash: fields.requestCash ?? 0,
        offerProperties: fields.offerProperties ?? [], requestProperties: fields.requestProperties ?? [],
      });
      if (!offer.accepted && !offer.pending) invalid(offer.message);
      return;
    }
    case 'accept-trade': {
      const result = game.acceptTrade(seat);
      if (!result.accepted) invalid(result.message);
      return;
    }
    case 'reject-trade': return game.rejectTrade();
    case 'draw-card': return game.drawPendingCard(game.cardDrawId);
    case 'resolve-card': return game.applyActiveCard(game.cardDrawId);
    case 'pay-debt': return game.settlePendingDebt(game.pendingDebt!);
    case 'declare-bankruptcy': return game.declareBankruptcy(game.pendingDebt!);
    case 'start-heist': return game.startBankHeist();
    case 'open-vault': return game.resolveBankHeist(fields.vaultIndex ?? -1);
    case 'shutdown-landmark': return game.shutdownLandmark(fields.targetSeat ?? -1);
    case 'skip-raid': return game.skipRailroadRaid();
    default: return invalid('That command does not apply to an active turn.');
  }
}
