import type { ActionFields, ActionName, Connection, Match, OnlinePlayer } from './types';

export const matchManagementActions = ['forfeit', 'forfeit-player', 'abandon'] as const;
export type MatchManagementAction = typeof matchManagementActions[number];

export const matchActionLabels: Record<ActionName, string> = {
  'opening-ready': 'Confirm board readiness', 'opening-roll': 'Roll for turn order',
  'build-house': 'Build', 'upgrade-property': 'Upgrade property', 'sell-building': 'Sell building',
  'mortgage-property': 'Mortgage', 'unmortgage-property': 'Release mortgage',
  'start-auction': 'Start auction', 'bid-auction': 'Bid', 'pass-auction': 'Pass bid',
  'propose-trade': 'Send offer', 'accept-trade': 'Accept trade', 'reject-trade': 'Reject trade',
  'draw-card': 'Draw Card', 'resolve-card': 'Confirm', 'pay-debt': 'Pay debt', 'declare-bankruptcy': 'Declare bankruptcy',
  'upgrade-landmark': 'Upgrade landmark', 'start-heist': 'Bank Heist', 'open-vault': 'Open vault',
  'shutdown-landmark': 'Shutdown', 'skip-raid': 'Skip this event',
  'roll-dice': 'Roll dice',
  'buy-property': 'Buy property',
  'decline-property': 'Pass on property',
  'end-turn': 'End Turn',
  'pay-jail-bail': 'Pay $50 bail',
  'use-jail-card': 'Use Jail card',
  forfeit: 'Forfeit',
  'forfeit-player': 'Forfeit absent player',
  abandon: 'Abandon match',
};

const turnPhases = {
  'roll-dice': 'PRE_ROLL',
  'pay-jail-bail': 'PRE_ROLL',
  'use-jail-card': 'PRE_ROLL',
  'buy-property': 'LANDED_ACTION',
  'decline-property': 'LANDED_ACTION',
  'end-turn': 'END_TURN',
} as const;

export function isAbsentOpponent(player: OnlinePlayer, viewer?: OnlinePlayer) {
  return player.playerId !== viewer?.playerId && !player.isBankrupt && player.connectionStatus === 'DISCONNECTED';
}

export function canSendMatchAction(revealed: boolean, { connection, pending, syncing, animating }: {
  connection: Connection; pending: string | null; syncing: boolean; animating: boolean;
}) {
  return revealed && connection === 'connected' && !pending && !syncing && !animating;
}

/** Read the viewer's authorized actions and take request fields from that same snapshot. */
export function matchActionFields(match: Match, viewerUserId: string | undefined, action: ActionName, extra?: string | ActionFields): ActionFields | null {
  if (!match.allowedActions.includes(action) || match.status === 'FINISHED' || match.status === 'ABANDONED') return null;
  const viewer = match.players.find(player => player.userId === viewerUserId);
  if (!viewer) return null;
  const selected = typeof extra === 'string' ? { targetPlayerId: extra } : extra ?? {};
  const target = match.players.find(player => player.playerId === selected.targetPlayerId);
  if (match.parity) {
    if (viewer.connectionStatus !== 'CONNECTED' || viewer.isBankrupt || match.status !== 'IN_PROGRESS') return null;
    if (action === 'forfeit-player') return target && match.parity.forfeitTargetIds?.includes(target.playerId)
      ? { targetPlayerId: target.playerId } : null;
    if (['build-house', 'upgrade-property', 'sell-building', 'mortgage-property', 'unmortgage-property'].includes(action)) {
      return selected.spaceId !== undefined && match.parity.deedActions[selected.spaceId]?.includes(action)
        ? { spaceId: selected.spaceId } : null;
    }
    if (action === 'start-auction') return match.pendingPurchaseSpaceId === null ? null : { spaceId: match.pendingPurchaseSpaceId };
    if (action === 'shutdown-landmark') return target && target.playerId !== viewer.playerId && !target.isBankrupt
      ? { targetPlayerId: target.playerId } : null;
    if (action === 'propose-trade') return target && target.playerId !== viewer.playerId && !target.isBankrupt ? selected : null;
    if (action === 'open-vault') return selected.vaultIndex !== undefined && [0, 1, 2].includes(selected.vaultIndex) ? selected : null;
    if (action === 'bid-auction') return selected.increment && match.parity.auction &&
      match.parity.auction.currentBid + selected.increment <= viewer.money ? selected : null;
    if (action !== 'buy-property' && action !== 'decline-property' && action !== 'use-jail-card' && action !== 'pay-jail-bail') return {};
  }

  if (action === 'forfeit') return viewer.isBankrupt ? null : {};
  if (action === 'abandon') return match.status === 'PAUSED' ? {} : null;
  if (action === 'forfeit-player') {
    return match.status === 'PAUSED' && target && isAbsentOpponent(target, viewer) ? { targetPlayerId: target.playerId } : null;
  }
  if (!Object.prototype.hasOwnProperty.call(turnPhases, action)) return null;
  if (match.status !== 'IN_PROGRESS' || match.currentPlayerId !== viewer.playerId ||
    match.turnPhase !== turnPhases[action as keyof typeof turnPhases] || viewer.isBankrupt) return null;

  if (action === 'buy-property' || action === 'decline-property') {
    return match.pendingPurchaseSpaceId === null ? null : { spaceId: match.pendingPurchaseSpaceId };
  }
  if (action === 'use-jail-card') {
    const cardId = viewer.heldJailCardIds[0];
    return viewer.inJail && cardId ? { cardId } : null;
  }
  if (action === 'pay-jail-bail' && !viewer.inJail) return null;
  return {};
}
