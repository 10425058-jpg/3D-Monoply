import React from 'react';
import { Coins, Droplets, Flag, Gavel, Handshake, Scale, ShieldCheck, TrainFront, Vault, Zap, ArrowRight } from 'lucide-react';
import { BOARD_SPACES } from '../../data/boardData';
import { unmortgageCost } from '../../game/soloRules';
import { currentBoardCopy } from '../../game/boardHistory';
import { ARCADE_STAGES, arcadeLevel, arcadeSellRefund } from '../../game/arcadeRules';
import type { GameStore } from '../../../backend/src/game/core/store/gameRules';
import type { BoardSpace, Player } from '../../types/game';
import { CharacterAvatar } from './Avatars';
import { RoyalArt, RoyalButton, RoyalModal, RoyalNotice, RoyalPanel } from './RoyalUI';
import { TradeTerms } from './TradeTerms';

const money = (amount: number) => `$${amount.toLocaleString('en-US')}`;

export function tradeConsent(game: Pick<GameStore, 'pendingTrade' | 'players' | 'properties' | 'ruleset' | 'rejectTrade'> & {
  acceptTrade: (seat: number) => void;
}, disabled = false, feedback?: React.ReactNode, acceptDisabled = disabled) {
  const offer = game.pendingTrade!;
  const from = game.players.find(player => player.id === offer.fromPlayerId)!;
  const to = game.players.find(player => player.id === offer.toPlayerId)!;
  return <RoyalModal notification key="trade-consent" title="Review trade" titleId="trade-consent-title" icon={Handshake} priority="decision"
    description={`${to.name}, accept or reject the offer from ${from.name}.`}
    footer={<>
      <RoyalButton variant="danger" disabled={disabled} onClick={game.rejectTrade}>Reject trade</RoyalButton>
      <RoyalButton variant="primary" disabled={acceptDisabled} onClick={() => game.acceptTrade(to.id)}>Accept trade</RoyalButton>
    </>}>
    <TradeTerms from={from} to={to} offer={offer} properties={game.properties} ruleset={game.ruleset} />
    {feedback}
  </RoyalModal>;
}

export function auctionDecision(game: Pick<GameStore, 'auction' | 'players' | 'logs' | 'passAuction' | 'placeAuctionBid'>, options?: {
  canPass: boolean; canBid: (increment: number) => boolean; feedback?: React.ReactNode;
}) {
  const auction = game.auction!;
  const bidder = game.players.find(player => player.id === auction.currentBidderId);
  const highest = game.players.find(player => player.id === auction.highestBidderId);
  const space = BOARD_SPACES[auction.spaceId];
  const minimumBid = auction.currentBid === 0 ? 10 : auction.currentBid + 1;
  const increments = auction.currentBid === 0 ? [10, 50] : [1, 10, 50];


  return <RoyalModal notification key="auction" title="Auction" titleId="auction-title" icon={Gavel} size="large" priority="decision" className="auction-modal"
    footer={<>
      <RoyalButton disabled={options ? !options.canPass : !bidder || bidder.isAI} onClick={event => {
        if (event.detail <= 1) game.passAuction(bidder!.id);
      }}><Flag size={17} aria-hidden="true" />Pass bid</RoyalButton>
      {increments.map((increment, index) => <RoyalButton key={increment} variant={index === 0 ? 'primary' : 'secondary'}
        disabled={options ? !options.canBid(increment) : !bidder || bidder.isAI || bidder.money < auction.currentBid + increment}
        onClick={event => {
          if (event.detail <= 1) game.placeAuctionBid(increment, bidder!.id, auction.currentBid);
        }}>Bid {money(auction.currentBid + increment)}</RoyalButton>)}
    </>}>
      <div className="auction-stage">
        <div className="auction-deed" style={{ '--deed-color': space.colorHex ?? '#9e8050' } as React.CSSProperties}>
          <h3>{space.name}</h3>
          {space.type === 'property' ? <img src={`${import.meta.env.BASE_URL}assets/models/arcade-properties/house.png`} alt="" /> : <Coins aria-hidden="true" size={52} />}
          <small>Original price</small><strong>{money(space.price ?? 0)}</strong>
          <small>{space.rent?.[0] ? `Base rent ${money(space.rent[0])}` : space.type === 'utility' ? 'Rent follows the dice' : 'Railroad'}</small>
        </div>
        <div className="auction-offer"><RoyalArt prop="gavel" />
          <span>Highest bid</span><strong>{highest ? money(auction.currentBid) : 'Opening bid'}</strong>
          <span>{highest ? `Held by ${highest.name}` : 'No bids yet'}</span>
          <p>Minimum next bid <b>{money(minimumBid)}</b></p>
        </div>
      </div>
      <div className="bidder-list">{game.players.filter(player => !player.isBankrupt).map(player =>
        <div key={player.id} className="bidder-seat" data-current={player.id === bidder?.id || undefined}
          style={{ '--seat': player.color } as React.CSSProperties}>
          <CharacterAvatar character={player.name} color={player.color} size={35} />
          <span><b>{player.name}</b><strong>{money(player.money)}</strong></span>
        </div>)}</div>
      <div className="auction-status" role="status">
        {bidder && <strong>{bidder.isAI ? `${bidder.name} is considering a bid` : `${bidder.name} to bid or pass`}</strong>}
        <small>{game.logs[0]?.message}</small>
      </div>
      {!!bidder && bidder.money < minimumBid && <RoyalNotice tone="ruby">Available cash is below the minimum bid.</RoyalNotice>}
    {options?.feedback}
  </RoyalModal>;
}

function RentSummary({ debt, payer, owner, space, arcade }: {
  debt: NonNullable<GameStore['pendingDebt']>;
  payer: Player;
  owner?: Player;
  space: BoardSpace;
  arcade: boolean;
}) {
  const level = debt.developmentLevel ?? 0;
  const stage = arcade ? ARCADE_STAGES[level]?.name : level === 5 ? 'Hotel' : level > 0 ? `${level} ${level === 1 ? 'house' : 'houses'}` : 'Land';
  const image = arcade ? stage : level === 5 ? 'Hotel' : level > 0 ? 'House' : 'Land';
  const UtilityIcon = space.id === 28 ? Droplets : Zap;
  const remaining = payer.money - debt.amount;
  return <>
    <RoyalPanel className="rent-property">
      <div className="rent-preview" style={{ '--deed-color': space.colorHex } as React.CSSProperties} aria-hidden="true">
        {space.type === 'property' ? <img src={`${import.meta.env.BASE_URL}assets/models/arcade-properties/${image?.toLowerCase()}.png`} alt="" />
          : space.type === 'railroad' ? <TrainFront size={42} /> : <UtilityIcon size={42} />}
      </div>
      <div className="rent-property-details">
        <h3>{space.name}</h3>
        <div className="rent-owner" style={{ '--owner-color': owner?.color } as React.CSSProperties}>
          {owner && <CharacterAvatar character={owner.name} color={owner.color} size={32} />}
          <span><small>Owned by</small><strong>{owner?.name}</strong></span>
        </div>
        {space.type === 'property' && <p>Development <strong>Level {level} · {stage}</strong></p>}
      </div>
    </RoyalPanel>
    <div className="rent-amount"><span><Coins size={20} aria-hidden="true" />Rent due</span><strong>{money(debt.amount)}</strong></div>
    <dl className="rent-balances">
      <div><dt>Current cash</dt><dd>{money(payer.money)}</dd></div>
      <div><dt>Cash after payment</dt><dd data-short={remaining < 0 || undefined}>
        {remaining < 0 ? `−${money(-remaining)}` : money(remaining)}
      </dd></div>
    </dl>
  </>;
}

export function debtDecision(game: Pick<GameStore, 'pendingDebt' | 'players' | 'currentPlayerIndex' | 'properties' | 'ruleset' |
  'settlePendingDebt' | 'declareBankruptcy' | 'canSellHouse' | 'sellHouse' | 'canToggleMortgage' | 'toggleMortgage'> &
  Partial<Pick<GameStore, 'liquidationValue'>>,
  onOpenTrade: () => void, options?: { canPay: boolean; canBankrupt: boolean; canTrade: boolean; feedback?: React.ReactNode }) {
  const debt = game.pendingDebt!;
  const payer = game.players.find(player => player.id === (debt.debtorId ?? game.players[game.currentPlayerIndex].id))!;
  const creditor = game.players.find(player => player.id === debt.creditorId);
  const shortfall = debt.amount - payer.money;
  if (debt.category === 'rent' && payer.isAI && shortfall <= 0) return null;
  const rentSpace = debt.category === 'rent' && debt.spaceId !== undefined && !payer.isAI ? BOARD_SPACES[debt.spaceId] : undefined;
  const showFunding = !rentSpace || shortfall > 0;
  const holdings = showFunding ? BOARD_SPACES.filter(space => game.properties[space.id]?.ownerId === payer.id) : [];
  const insolvent = options ? options.canBankrupt : shortfall > 0 && (game.liquidationValue?.(payer.id) ?? Infinity) < debt.amount;
  return <RoyalModal notification key={rentSpace ? 'rent' : 'debt'} title={rentSpace ? 'Rent Payment' : `${payer.name} owes ${money(debt.amount)}`}
    titleId="debt-title" icon={rentSpace ? Coins : Scale} tone={rentSpace ? 'gold' : 'ruby'}
    priority="decision" className={rentSpace ? 'debt-resolution rent-payment' : 'debt-resolution'} footer={<>
      {showFunding && <>
        <RoyalButton disabled={options ? !options.canTrade : payer.isAI} onClick={onOpenTrade}>Trade to raise funds</RoyalButton>
        <RoyalButton variant="danger" disabled={options ? !options.canBankrupt : payer.isAI || !insolvent}
          title={insolvent ? 'Insufficient liquidation value to pay' : 'Raise funds from your holdings before declaring bankruptcy'}
          onClick={() => game.declareBankruptcy(debt)}>Declare bankruptcy</RoyalButton>
      </>}
      <RoyalButton variant="primary" disabled={options ? !options.canPay : payer.isAI || shortfall > 0}
        onClick={() => game.settlePendingDebt(debt)}>
        {rentSpace && <Coins size={20} aria-hidden="true" />}{rentSpace ? 'Pay' : 'Settle'} {money(debt.amount)}
      </RoyalButton>
    </>}>
    {rentSpace ? <RentSummary debt={debt} payer={payer} owner={creditor} space={rentSpace} arcade={game.ruleset === 'arcade'} /> :
    <RoyalNotice tone={shortfall > 0 ? 'ruby' : 'emerald'}>
      {currentBoardCopy(debt.reason)} · Pay {creditor?.name ?? 'the Bank'}. Cash available <strong>{money(payer.money)}</strong>.
    </RoyalNotice>}
    {rentSpace && shortfall > 0 && <RoyalNotice tone="ruby">Raise {money(shortfall)} to pay rent.</RoyalNotice>}
    {!rentSpace && <p>{payer.isAI ? 'The AI is raising funds using the same legal actions.' : game.ruleset === 'arcade' ?
      'Trade, sell development stages or mortgage eligible deeds, then settle the payment.' :
      'Trade, sell buildings evenly or mortgage eligible deeds, then settle the payment.'}</p>}
    {!!holdings.length && <div className="debt-holdings">{holdings.map(space => {
      const property = game.properties[space.id];
      const arcade = game.ruleset === 'arcade' && space.type === 'property';
      const level = arcadeLevel(property);
      const sale = arcade ? arcadeSellRefund(space, level) : Math.floor((space.houseCost ?? 0) / 2);
      const development = arcade ? ARCADE_STAGES[level].name : property.houses === 5 ? 'Hotel' : `${property.houses} houses`;
      return <div className="debt-holding" key={space.id}><span>{space.name}<small>{development}{property.isMortgaged && ' · Mortgaged'}</small></span>
        <RoyalButton disabled={payer.isAI || !game.canSellHouse(payer.id, space.id)}
          onClick={() => game.sellHouse(space.id, arcade ? level : property.houses)}>Sell {money(sale)}</RoyalButton>
        <RoyalButton disabled={payer.isAI || !game.canToggleMortgage(payer.id, space.id)}
          onClick={event => { if (event.detail <= 1) game.toggleMortgage(space.id, property.isMortgaged); }}>
          {property.isMortgaged ? `Release ${money(unmortgageCost(space.mortgageValue ?? 0))}` : `Mortgage ${money(space.mortgageValue ?? 0)}`}
        </RoyalButton>
      </div>;
    })}</div>}
    {options?.feedback}
  </RoyalModal>;
}


export function RailroadDecision({ mode, attacker, players, onHeist, onShutdown, onVault, onSkip, canSkip, disabled, feedback }: {
  mode: 'choose' | 'heist'; attacker: number; players: readonly Player[];
  onHeist: () => void; onShutdown: (seat: number) => void; onVault: (index: number) => void; onSkip: () => void;
  canSkip?: boolean; disabled?: boolean; feedback?: React.ReactNode;
}) {
  return <RoyalModal title={mode === 'choose' ? 'Railroad bonus' : 'Bank Heist'} titleId="raid-title"
          notification icon={mode === 'choose' ? TrainFront : Vault} priority="decision" size="large" className="raid-modal">
            {mode === 'choose' ? (
              <>

                <p>Use your railroad connection to raid the bank or disrupt a rival city landmark.</p>
                <div className="raid-option-grid">
                  <button className="raid-option raid-heist" disabled={disabled} onClick={onHeist}>
                    <RoyalArt prop="vault" />
                    <strong>Bank Heist</strong>
                    <small>Pick one of three vaults. Rewards range from $150 to $550.</small>
                  </button>
                  <div className="raid-shutdown-list">
                    <div className="raid-list-title"><ShieldCheck size={15} /> Shutdown a rival</div>
                    {players.filter(player => !player.isBankrupt && player.id !== attacker).map((player) => (
                      <button className="raid-target" key={player.id} aria-label={`Attack ${player.name}’s landmark`} disabled={disabled} onClick={() => onShutdown(player.id)}>
                        <CharacterAvatar character={player.name} color={player.color} size={36} />
                        <span className="raid-target-name">{player.name}</span>
                        <span className="raid-target-level">{player.landmarkLevel ? `Level ${player.landmarkLevel} → ${player.landmarkLevel - 1}` : 'Empty site'}</span>
                        <ArrowRight size={14} />
                      </button>
                    ))}
                  </div>
                </div>
                <RoyalButton variant="secondary" className="raid-skip" disabled={disabled && !canSkip} onClick={onSkip}>Skip this event</RoyalButton>
              </>
            ) : (
              <>

                <p>Three vaults are locked. Choose one to reveal your bank heist reward.</p>
                <div className="vault-grid">
                  {[0, 1, 2].map((vaultIndex) => (
                    <button className="vault-choice" key={vaultIndex} disabled={disabled} onClick={() => onVault(vaultIndex)}>
                      <RoyalArt prop="vault" />
                      <strong>Vault {vaultIndex + 1}</strong>

                    </button>
                  ))}
                </div>
              </>
            )}
            {mode === 'heist' && canSkip && <RoyalButton onClick={onSkip}>Skip this event</RoyalButton>}
    {feedback}
  </RoyalModal>;
}
