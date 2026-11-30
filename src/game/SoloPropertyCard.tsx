import React from 'react';
import { Coins, Hammer, Home } from 'lucide-react';
import { PropertyCard, type DeedRow } from '../components/ui/PropertyCard';
import { RoyalButton } from '../components/ui/RoyalUI';
import { ARCADE_STAGES, arcadeLevel, arcadeRent, arcadeSellRefund } from './arcadeRules';
import { unmortgageCost } from './soloRules';
import { useGameStore } from '../store/useGameStore';
import type { BoardSpace, Player, PropertyState } from '../types/game';

const money = (value: number) => `$${value.toLocaleString('en-US')}`;

export function SoloPropertyCard({ space, state, owner, onClose, onOpenEvolution }: {
  space: BoardSpace; state?: PropertyState; owner?: Player; onClose: () => void; onOpenEvolution: (spaceId: number) => void;
}) {
  const activePlayer = useGameStore(s => s.players[s.currentPlayerIndex]);
  const phase = useGameStore(s => s.turnPhase);
  const arcade = useGameStore(s => s.ruleset === 'arcade') && space.type === 'property';
  const level = arcadeLevel(state);
  const canBuildHouse = useGameStore(s => s.canBuildHouse);
  const canSellHouse = useGameStore(s => s.canSellHouse);
  const buildHouse = useGameStore(s => s.buildHouse);
  const sellHouse = useGameStore(s => s.sellHouse);
  const toggleMortgage = useGameStore(s => s.toggleMortgage);
  const buyCurrentProperty = useGameStore(s => s.buyCurrentProperty);
  const isOwner = !!activePlayer && state?.ownerId === activePlayer.id;
  const isHuman = activePlayer && !activePlayer.isAI && !activePlayer.isBankrupt;
  const canBuild = isOwner && isHuman && canBuildHouse(activePlayer.id, space.id);
  const canSell = isOwner && isHuman && canSellHouse(activePlayer.id, space.id);
  const releaseCost = space.mortgageValue === undefined ? undefined : unmortgageCost(space.mortgageValue);
  const canMortgage = isOwner && isHuman && useGameStore.getState().canToggleMortgage(activePlayer.id,space.id);
  const canBuy = isHuman && phase === 'LANDED_ACTION' && activePlayer.position === space.id &&
    state?.ownerId === null && space.price !== undefined && activePlayer.money >= space.price;
  const rentLabels = ['Base rent', 'With 1 house', 'With 2 houses', 'With 3 houses', 'With 4 houses', 'With hotel'];
  const rentRows: DeedRow[] = arcade ? ([0, 1, 2, 3] as const).map(stage => [ARCADE_STAGES[stage].name, money(arcadeRent(space, stage))]) :
    space.type === 'property' ? (space.rent ?? []).map((rent, index) => [rentLabels[index], money(rent)]) :
    space.type === 'railroad' ? (space.rent ?? []).map((rent, index) => [`${index + 1} railroad${index ? 's' : ''} owned`, money(rent)]) :
    space.type === 'utility' ? [['1 utility owned', '4 × dice total'], ['2 utilities owned', '10 × dice total']] : [];
  const currentRent = state && state.ownerId !== null && space.type !== 'utility' ?
    useGameStore.getState().calculateRent(space.id, 0) : null;
  const facts: DeedRow[] = [];
  if (space.mortgageValue !== undefined) facts.push(['Mortgage value', money(space.mortgageValue)]);
  if (state?.isMortgaged) facts.push(['Mortgage status', 'Mortgaged']);
  if (arcade && owner) facts.push(['Development', `Level ${level} · ${ARCADE_STAGES[level].name}`]);
  if (space.type === 'property' && !arcade && state) facts.push(['Buildings', state.houses === 5 ? 'Hotel' : `${state.houses} houses`]);
  if (currentRent !== null) facts.push(['Current rent', money(currentRent)]);
  const rentNote = space.type === 'property' && !arcade ? 'Unimproved rent doubles with a complete color group.' :
    space.type === 'railroad' || space.type === 'utility' ?
      `Based on the owner's unmortgaged ${space.type === 'railroad' ? 'railroads' : 'utilities'}. Card instructions may override rent.` : undefined;

  return <PropertyCard space={space} owner={state ? owner?.name ?? null : undefined} facts={facts} rentRows={rentRows}
    rentNote={rentNote} mortgaged={state?.isMortgaged} onClose={onClose}>
    {canBuy && <RoyalButton variant="primary" className="is-primary" onClick={() => { buyCurrentProperty(); }}><Coins size={17} />Buy for {money(space.price!)}</RoyalButton>}
    {arcade && <RoyalButton variant="secondary" className="deed-evolution" onClick={() => onOpenEvolution(space.id)}>
      <Hammer size={16} aria-hidden="true" />Property Evolution
    </RoyalButton>}
    {arcade && isOwner && isHuman && level > 0 && <RoyalButton variant="secondary" disabled={!canSell}
      onClick={() => sellHouse(space.id, level)}>Sell stage {money(arcadeSellRefund(space, level))}</RoyalButton>}
    {!arcade && isOwner && isHuman && space.type === 'property' && <>
      <RoyalButton variant="secondary" disabled={!canBuild} title={canBuild ? 'Build on this property' : 'Requires a full color group, funds and even building'}
        onClick={() => { buildHouse(space.id); }}><Home size={16} />Build {space.houseCost !== undefined && money(space.houseCost)}</RoyalButton>
      <RoyalButton variant="secondary" disabled={!canSell} title="Sell a building using the existing even-selling rule"
        onClick={() => { sellHouse(space.id, state?.houses); }}>Sell {space.houseCost !== undefined && money(Math.floor(space.houseCost / 2))}</RoyalButton>
    </>}
    {isOwner && isHuman && space.mortgageValue !== undefined && <RoyalButton variant="secondary" className="deed-mortgage" disabled={!canMortgage}
      title={canMortgage ? 'Change mortgage status' : state?.isMortgaged ? 'Insufficient cash to unmortgage' :
        arcade ? 'Sell development down to Land first' : 'Sell all buildings in this group first'}
      onClick={event => { if(event.detail<=1)toggleMortgage(space.id,state?.isMortgaged); }}><Coins size={16} />{state?.isMortgaged ? `Unmortgage ${money(releaseCost!)}` : `Mortgage ${money(space.mortgageValue)}`}</RoyalButton>}
  </PropertyCard>;
}
