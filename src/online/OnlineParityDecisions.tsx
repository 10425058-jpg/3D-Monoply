import React from 'react';
import { seatPortraits } from '../components/ui/Avatars';
import { CardReveal } from '../components/ui/CardReveal';
import { auctionDecision, debtDecision, RailroadDecision, tradeConsent } from '../components/ui/MatchDecisions';
import { OpeningDialog } from '../components/ui/MatchTiming';
import { RoyalPresence } from '../components/ui/RoyalUI';
import type { OpeningRoll } from '../../backend/src/game/core/game/opening';
import type { Player, PropertyState } from '../types/game';
import type { ActionFields, ActionName, Match, OnlinePlayer } from './types';

export type DecisionAction = (action: ActionName, fields?: ActionFields) => boolean;

export function OnlineParityDecisions({ match, viewer, players, properties, can, submit, openTrade, tradeOpen,
  canTrade, animating, liveOpeningRolls, feedback, onLobby }: {
  match: Match; viewer?: OnlinePlayer; players: Player[]; properties: Record<number, PropertyState>;
  can: DecisionAction; submit: DecisionAction; openTrade: () => void; tradeOpen: boolean; canTrade: boolean;
  animating: boolean; liveOpeningRolls: readonly OpeningRoll[]; feedback?: React.ReactNode; onLobby: () => void;
}) {
  const parity = match.parity;
  if (!parity || !viewer) return null;
  const { opening, clock, auction, pendingDebt, pendingTrade, activeCard, pendingDeck, cardDrawId, railroadRaid, ruleset } = parity;
  const seat = viewer.seatOrder;
  const activeSeat = match.players.find(row => row.playerId === match.currentPlayerId)?.seatOrder;
  const currentPlayerIndex = players.findIndex(player => activeSeat === player.id);
  let decision: React.ReactElement | null = null;
  if (opening && clock) {
    decision = <OpeningDialog key="opening" opening={opening} players={players.map(player => ({ ...player, portrait: seatPortraits[player.id] }))}
      mode={clock.mode} viewer={seat} offset={match.serverTimeOffset} enabled={can('opening-roll')}
      roll={() => submit('opening-roll')} liveRolls={liveOpeningRolls} feedback={feedback} onExit={onLobby} />;
  } else if (!animating) {
    if (pendingTrade?.toPlayerId === seat) {
      decision = tradeConsent({ players, properties, ruleset, pendingTrade, acceptTrade: () => submit('accept-trade'),
        rejectTrade: () => submit('reject-trade') }, !can('reject-trade'), feedback, !can('accept-trade'));
    } else if (auction) {
      decision = auctionDecision({ players, auction, logs: [], passAuction: () => submit('pass-auction'),
        placeAuctionBid: increment => submit('bid-auction', { increment }) }, {
        canPass: can('pass-auction'), canBid: increment => can('bid-auction', { increment }), feedback,
      });
    } else if (pendingDebt && !pendingTrade && !tradeOpen && pendingDebt.debtorId === seat) {
      decision = debtDecision({ players, properties, ruleset, pendingDebt, currentPlayerIndex,
        settlePendingDebt: () => submit('pay-debt'), declareBankruptcy: () => submit('declare-bankruptcy'),
        canSellHouse: (_, spaceId) => can('sell-building', { spaceId }), sellHouse: spaceId => submit('sell-building', { spaceId }),
        canToggleMortgage: (_, spaceId) => can(properties[spaceId]?.isMortgaged ? 'unmortgage-property' : 'mortgage-property', { spaceId }),
        toggleMortgage: (spaceId, mortgaged) => submit(mortgaged ? 'unmortgage-property' : 'mortgage-property', { spaceId }),
      }, openTrade, { canPay: can('pay-debt'), canBankrupt: can('declare-bankruptcy'), canTrade, feedback });
    } else if ((pendingDeck || activeCard) && match.currentPlayerId === viewer.playerId && ['CARD_PENDING', 'CARD_DRAWN'].includes(match.turnPhase)) {
      decision = <CardReveal key={cardDrawId} deck={activeCard?.deck ?? pendingDeck!} card={activeCard} player={viewer.username}
        disabled={!can(activeCard ? 'resolve-card' : 'draw-card')} feedback={feedback}
        onDraw={() => submit('draw-card')} onResolve={() => submit('resolve-card')} />;
    } else if (railroadRaid?.attackerId === seat) {
      decision = <RailroadDecision key="railroad" mode={railroadRaid.mode} attacker={seat} players={players}
        disabled={railroadRaid.mode === 'choose' ? !can('start-heist') : !can('open-vault', { vaultIndex: 0 })}
        canSkip={can('skip-raid')} feedback={feedback}
        onHeist={() => submit('start-heist')} onVault={vaultIndex => submit('open-vault', { vaultIndex })}
        onShutdown={targetSeat => submit('shutdown-landmark', { targetPlayerId: match.players.find(player => player.seatOrder === targetSeat)?.playerId })}
        onSkip={() => submit('skip-raid')} />;
    }
  }
  return <RoyalPresence>{decision}</RoyalPresence>;
}
