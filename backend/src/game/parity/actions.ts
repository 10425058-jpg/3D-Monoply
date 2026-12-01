import type { ActionName } from '../rules/types';

export const parityActionNames = [
  'opening-ready', 'opening-roll', 'upgrade-landmark', 'build-house', 'upgrade-property', 'sell-building', 'mortgage-property',
  'unmortgage-property', 'start-auction', 'bid-auction', 'pass-auction', 'propose-trade',
  'accept-trade', 'reject-trade', 'draw-card', 'resolve-card', 'pay-debt', 'declare-bankruptcy',
  'start-heist', 'open-vault', 'shutdown-landmark', 'skip-raid',
] as const;

export type ParityAction = typeof parityActionNames[number];
export type MatchAction = ActionName | ParityAction;

export interface MatchActionFields {
  spaceId?: number;
  cardId?: string;
  targetPlayerId?: string;
  increment?: number;
  vaultIndex?: number;
  offerCash?: number;
  requestCash?: number;
  offerProperties?: number[];
  requestProperties?: number[];
}

export const actionFields: Record<MatchAction, readonly (keyof MatchActionFields)[]> = {
  'roll-dice': [], 'opening-ready': [], 'opening-roll': [], 'end-turn': [], 'pay-jail-bail': [], 'use-jail-card': ['cardId'],
  'buy-property': ['spaceId'], 'decline-property': ['spaceId'], 'start-auction': ['spaceId'],
  'build-house': ['spaceId'], 'upgrade-property': ['spaceId'], 'sell-building': ['spaceId'],
  'mortgage-property': ['spaceId'], 'unmortgage-property': ['spaceId'], 'upgrade-landmark': [],
  'bid-auction': ['increment'], 'pass-auction': [], 'propose-trade': ['targetPlayerId', 'offerCash', 'requestCash', 'offerProperties', 'requestProperties'],
  'accept-trade': [], 'reject-trade': [], 'draw-card': [], 'resolve-card': [], 'pay-debt': [], 'declare-bankruptcy': [],
  'start-heist': [], 'open-vault': ['vaultIndex'], 'shutdown-landmark': ['targetPlayerId'], 'skip-raid': [],
  forfeit: [], 'forfeit-player': ['targetPlayerId'], abandon: [],
};
