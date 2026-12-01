import { BOARD_SPACES } from '../data/boardData';
import type { Player, PropertyState, SoloRuleset } from '../types/game';
import { arcadeDevelopmentValue, arcadeLevel } from './arcadeRules';
import { landmarkCost, unmortgageCost } from './soloRules';

export interface NetWorth {
  cash: number;
  deeds: number;
  development: number;
  landmark: number;
  mortgages: number;
  debt: number;
  total: number;
}

export function netWorth(player: Player, properties: Record<number, PropertyState>, ruleset: SoloRuleset, debt = 0): NetWorth {
  let deeds = 0, development = 0, mortgages = 0;
  for (const property of Object.values(properties)) {
    if (property.ownerId !== player.id) continue;
    const space = BOARD_SPACES[property.spaceId];
    deeds += space.price ?? 0;
    development += ruleset === 'arcade' ? arcadeDevelopmentValue(space, arcadeLevel(property)) :
      Math.floor((space.houseCost ?? 0) / 2) * property.houses;
    if (property.isMortgaged) mortgages += unmortgageCost(space.mortgageValue ?? 0);
  }
  let landmark = 0;
  for (let level = 0; level < player.landmarkLevel; level++) landmark += landmarkCost(level);
  const cash = player.money;
  return { cash, deeds, development, landmark, mortgages, debt, total: cash + deeds + development + landmark - mortgages - debt };
}

export function rankNetWorth(players: readonly Player[], properties: Record<number, PropertyState>, ruleset: SoloRuleset,
  debtBySeat: Readonly<Record<number, number>> = {}) {
  const compare = (a: { eliminated: boolean; equity: NetWorth }, b: { eliminated: boolean; equity: NetWorth }) =>
    Number(a.eliminated) - Number(b.eliminated) || b.equity.total - a.equity.total || b.equity.cash - a.equity.cash;
  const ordered = players.map(player => ({
    seat: player.id, eliminated: player.isBankrupt, equity: netWorth(player, properties, ruleset, debtBySeat[player.id]),
  })).sort((a, b) => compare(a, b) || a.seat - b.seat);
  let rank = 1;
  return ordered.map((row, index) => {
    if (index > 0 && compare(row, ordered[index - 1]) !== 0) rank = index + 1;
    return { ...row, rank };
  });
}
