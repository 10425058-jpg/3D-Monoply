import React, { useState } from 'react';
import { ArrowRight, Handshake } from 'lucide-react';
import { RoyalButton, RoyalModal } from '../components/ui/RoyalUI';
import { TradeTerms } from '../components/ui/TradeTerms';
import { BOARD_SPACES } from '../data/boardData';
import { groupHasBuildings } from '../game/soloRules';
import type { Player, PropertyState, TradeOffer } from '../types/game';
import type { DecisionAction } from './OnlineParityDecisions';
import type { Match, OnlinePlayer } from './types';

export function OnlineTradeOffer({ match, players, properties, viewer, can, submit, feedback, close }: {
  match: Match; players: Player[]; properties: Record<number, PropertyState>; viewer: OnlinePlayer;
  can: DecisionAction; submit: DecisionAction; close: () => void; feedback?: React.ReactNode;
}) {
  const rivals = match.players.filter(player => player.playerId !== viewer.playerId && !player.isBankrupt);
  const [targetId, setTargetId] = useState(rivals[0]?.playerId ?? '');
  const [offered, setOffered] = useState('');
  const [requested, setRequested] = useState('');
  const [offerCash, setOfferCash] = useState('0');
  const [requestCash, setRequestCash] = useState('0');
  const from = players.find(player => player.id === viewer.seatOrder);
  const target = rivals.find(player => player.playerId === targetId);
  const to = players.find(player => player.id === target?.seatOrder);
  if (!from || !to || !target) return null;
  const deeds = (seat: number) => BOARD_SPACES.filter(space => properties[space.id]?.ownerId === seat && !properties[space.id].isMortgaged &&
    (match.parity?.ruleset !== 'classic' || !groupHasBuildings(space, properties)));
  const offer: TradeOffer = { fromPlayerId: from.id, toPlayerId: to.id, offerCash: Number(offerCash), requestCash: Number(requestCash),
    offerProperties: offered ? [Number(offered)] : [], requestProperties: requested ? [Number(requested)] : [] };
  const extra = { targetPlayerId: target.playerId, offerCash: offer.offerCash, requestCash: offer.requestCash,
    offerProperties: offer.offerProperties, requestProperties: offer.requestProperties };
  const valid = Number.isSafeInteger(offer.offerCash) && Number.isSafeInteger(offer.requestCash) &&
    offer.offerCash >= 0 && offer.offerCash <= viewer.money && offer.requestCash >= 0 && offer.requestCash <= target.money &&
    (offer.offerCash > 0 || offer.requestCash > 0 || !!offered || !!requested);
  const sides = [{ title: 'You offer', player: from, value: offered, setDeed: setOffered, cash: offerCash, setCash: setOfferCash },
    { title: `${to.name} offers`, player: to, value: requested, setDeed: setRequested, cash: requestCash, setCash: setRequestCash }];
  return <RoyalModal title="Trade Offer" icon={Handshake} size="large" className="trade-modal" priority="decision" onClose={close}
    description="Exchange cash and up to one clear deed per player." footer={<>
      <RoyalButton onClick={close}>Cancel</RoyalButton>
      <RoyalButton variant="primary" disabled={!valid || !can('propose-trade', extra)}
        onClick={() => submit('propose-trade', extra)}>Send offer <ArrowRight size={15} /></RoyalButton>
    </>}>
    <label className="trade-field">Trade with<select value={targetId} onChange={event => { setTargetId(event.target.value); setRequested(''); }}>
      {rivals.map(player => <option key={player.playerId} value={player.playerId}>{player.username}</option>)}
    </select></label>
    <div className="trade-sides">{sides.map(side => <section className="trade-side" key={side.player.id}>
      <h3>{side.title}</h3>
      <label className="trade-field">Deed<select value={side.value} onChange={event => side.setDeed(event.target.value)}>
        <option value="">No deed</option>{deeds(side.player.id).map(space => <option key={space.id} value={space.id}>{space.name}</option>)}
      </select></label>
      <label className="trade-field">Cash<input type="number" min={0} max={side.player.money} step={1} value={side.cash}
        onChange={event => side.setCash(event.target.value)} /></label>
    </section>)}</div>
    <TradeTerms from={from} to={to} offer={offer} ruleset={match.parity?.ruleset} properties={properties} />
    {feedback}
  </RoyalModal>;
}
