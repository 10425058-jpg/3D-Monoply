import React from 'react';
import { useGameStore } from '../../store/useGameStore';
import { BOARD_SPACES } from '../../data/boardData';
import { ARCADE_STAGES, arcadeLevel, arcadeNextLevel, arcadeRent, arcadeUpgradeCost } from '../../game/arcadeRules';
import { sounds } from '../../utils/audio';
import { RoyalButton, RoyalPresence } from './RoyalUI';
import { auctionDecision, debtDecision, tradeConsent } from './MatchDecisions';

const money = (amount: number) => `$${amount.toLocaleString('en-US')}`;
type Game = ReturnType<typeof useGameStore.getState>;

interface DecisionProps {
  onOpenTrade: () => void;
  tradeOpen: boolean;
  onOpenEvolution: (spaceId: number) => void;
  evolutionOpen: boolean;
}

export function SoloDecisions({ onOpenTrade, tradeOpen, onOpenEvolution, evolutionOpen }: DecisionProps) {
  const game = useGameStore();
  let decision: React.ReactElement | null = null;
  if (!game.winner && game.players[game.currentPlayerIndex]) {
    if (game.pendingTrade) decision = tradeConsent(game);
    else if (game.turnPhase === 'AUCTION' && game.auction) {
      const run = (action: () => void) => {
        if (useGameStore.getState().auction !== game.auction) return;
        sounds.playClick();
        action();
      };
      decision = auctionDecision({ ...game, passAuction: seat => run(() => game.passAuction(seat)),
        placeAuctionBid: (increment, seat, bid) => run(() => game.placeAuctionBid(increment, seat, bid)) });
    }
    else if (game.turnPhase === 'DEBT_RESOLUTION' && game.pendingDebt && !tradeOpen) decision = debtDecision(game, onOpenTrade);
  }
  return <>
    <RoyalPresence key={game.gameId}>{decision}</RoyalPresence>
    {!game.winner && !decision && boardDecision(game, onOpenEvolution, evolutionOpen)}
  </>;
}

function boardDecision(game: Game, onOpenEvolution: DecisionProps['onOpenEvolution'], evolutionOpen: boolean) {
  const active = game.players[game.currentPlayerIndex];
  if (!active || active.isAI || active.isBankrupt || game.railroadRaid) return null;
  if (active.inJail && game.turnPhase === 'PRE_ROLL') return <section className="solo-decision-strip" aria-label={BOARD_SPACES[10].name + ' options'}>
    <strong>{BOARD_SPACES[10].name} · attempt {active.jailTurns + 1} of 3</strong>
    <RoyalButton variant="primary" disabled={active.money < 50} onClick={game.payJailBail}>Pay $50 bail</RoyalButton>
    <RoyalButton disabled={active.getOutOfJailCards < 1} onClick={game.useJailCard}>Use Jail card</RoyalButton>
    <span>{active.money < 50 && 'Bail requires $50 cash. '}{active.getOutOfJailCards === 0 && 'No Jail card held. '}Roll to try doubles.</span>
  </section>;
  if(game.turnPhase==='LANDED_ACTION'){
    if (evolutionOpen && game.selectedSpaceId === active.position) return null;
    const space = BOARD_SPACES[active.position];
    const price = space.price ?? 0;
    const group = space.type === 'property' ? BOARD_SPACES.filter(candidate => candidate.colorGroup === space.colorGroup) : [];
    const completesGroup = game.ruleset !== 'arcade' && group.length > 0 &&
      group.every(candidate => candidate.id === space.id || game.properties[candidate.id]?.ownerId === active.id);
    return <section className="solo-decision-strip" aria-label="Purchase decision">
      <div className="purchase-details"><strong>{space.name} · {money(price)}</strong>
        <small data-short={active.money < price || undefined}>{active.money >= price ? `${money(active.money-price)} after purchase` : `${money(price-active.money)} short to buy`}</small></div>
      <details className="strategy-details"><summary>Property details</summary><div>
        {space.rent?.[0] ? <p>Base rent {money(space.rent[0])}</p> : <p>Utility rent uses the dice total.</p>}
        {completesGroup && <p>Buying completes your {space.colorGroup} group.</p>}
        {group.length > 0 && <ul>{group.map(deed => {
          const property = game.properties[deed.id];
          const owner = game.players.find(player => player.id === property?.ownerId);
          return <li key={deed.id}>{deed.name} · {owner?.name ?? 'Unowned'}{property?.isMortgaged ? ' · Mortgaged' : ''}</li>;
        })}</ul>}
      </div></details>
      <RoyalButton onClick={game.declineProperty}>Decline purchase</RoyalButton>
    </section>;
  }
  const landing = game.arcadeLanding;
  if (!evolutionOpen && landing && game.canUpgradeProperty(active.id, landing.spaceId)) {
    const space = BOARD_SPACES[landing.spaceId];
    const next = arcadeNextLevel(arcadeLevel(game.properties[space.id]));
    if (next !== undefined) return <section className="solo-decision-strip arcade-upgrade-strip" aria-label="Property development decision">
      <div className="purchase-details"><strong>{space.name}</strong><small>{money(arcadeRent(space, next))} rent after upgrade</small></div>
      <RoyalButton variant="primary" onClick={() => onOpenEvolution(space.id)}>
        Upgrade to {ARCADE_STAGES[next].name} · {money(arcadeUpgradeCost(space, next))}
      </RoyalButton>
    </section>;
  }
  return null;
}
