import type { ActionBody, ActionName, Connection, Match, OnlinePlayer } from './types';

export const matchManagementActions = ['forfeit', 'forfeit-player', 'abandon'] as const;
export type MatchManagementAction = typeof matchManagementActions[number];
type ActionFields = Pick<ActionBody, 'spaceId' | 'cardId' | 'targetPlayerId'>;

export const matchActionLabels: Record<ActionName, string> = {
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
export function matchActionFields(match: Match, viewerUserId: string | undefined, action: ActionName, targetPlayerId?: string): ActionFields | null {
  if (!match.allowedActions.includes(action) || match.status === 'FINISHED' || match.status === 'ABANDONED') return null;
  const viewer = match.players.find(player => player.userId === viewerUserId);
  if (!viewer) return null;

  if (action === 'forfeit') return viewer.isBankrupt ? null : {};
  if (action === 'abandon') return match.status === 'PAUSED' ? {} : null;
  if (action === 'forfeit-player') {
    const target = match.players.find(player => player.playerId === targetPlayerId);
    return match.status === 'PAUSED' && target && isAbsentOpponent(target, viewer) ? { targetPlayerId: target.playerId } : null;
  }
  if (match.status !== 'IN_PROGRESS' || match.currentPlayerId !== viewer.playerId ||
    match.turnPhase !== turnPhases[action] || viewer.isBankrupt) return null;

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
