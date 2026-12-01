import React from 'react';
import { arcadeLevel, arcadeNextLevel, arcadeUpgradeCost } from './arcadeRules';
import { useGameStore } from '../store/useGameStore';
import { PropertyEvolution } from '../components/ui/PropertyEvolution';
import type { BoardSpace, Player, PropertyState } from '../types/game';

const money = (value: number) => '$' + value.toLocaleString('en-US');

export function SoloPropertyEvolution({ space, state, owner, onClose }: {
  space: BoardSpace;
  state?: PropertyState;
  owner?: Player;
  onClose: () => void;
}) {
  const game = useGameStore();
  const player = game.players[game.currentPlayerIndex];
  const human = player && !player.isAI && !player.isBankrupt;
  const level = arcadeLevel(state);
  const next = arcadeNextLevel(level);
  const cost = next === undefined ? 0 : arcadeUpgradeCost(space, next);
  const landing = game.arcadeLanding?.spaceId === space.id ? game.arcadeLanding : null;
  const canUpgrade = !!(human && landing && game.canUpgradeProperty(player.id, space.id));
  const purchasePending = !!(human && state?.ownerId === null && player.position === space.id && game.turnPhase === 'LANDED_ACTION');
  const canBuy = purchasePending && player.money >= space.price!;
  const status = !owner ? purchasePending && !canBuy ? `You need ${money(space.price! - player.money)} more to buy this street.` :
    `Buy this street for ${money(space.price ?? 0)} to begin development.` :
    next === undefined ? 'This property has reached its highest rent tier.' :
    state?.isMortgaged ? 'Release the mortgage to resume development.' :
    landing?.upgraded ? 'You’ve used this landing’s upgrade. You can upgrade again on a later visit.' :
    owner.id !== player?.id || !human ? `Owned by ${owner.name}.` :
    !landing ? 'Land on this street to upgrade it.' :
    player.money < cost ? `You need ${money(cost - player.money)} more for this upgrade.` : '';
  const resolvePurchase = (action: 'buyCurrentProperty' | 'declineProperty') => {
    const current = useGameStore.getState();
    if (current.gameId === game.gameId && current.players[current.currentPlayerIndex]?.position === space.id) current[action]();
  };

  return <PropertyEvolution space={space} state={state} owner={owner} onClose={onClose} status={status}
    rent={game.calculateRent(space.id, 0)} purchasePending={purchasePending} canBuy={canBuy} canUpgrade={canUpgrade}
    onBuy={() => resolvePurchase('buyCurrentProperty')} onPass={() => resolvePurchase('declineProperty')}
    onUpgrade={() => { if (landing) game.upgradeProperty(space.id, landing.id); }} />;
}
