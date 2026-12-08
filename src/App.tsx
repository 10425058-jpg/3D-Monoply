import { DECK_NAMES } from './data/boardData';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ArrowLeft,
  Bot,
  Flag,
  RotateCcw,
  Trophy,
  UserRound,
  Wallet,
} from 'lucide-react';

import { Scene3D } from './components/3d/Scene3D';
import { BOARD_SPACES } from './data/boardData';
import { useGameStore } from './store/useGameStore';
import { useShallow } from 'zustand/react/shallow';
import type { BoardSpace, SoloRuleset, TokenType, TradeOffer } from './types/game';
import { SoloActionDock, SoloPlayerSidebar, SoloStatsModal, SoloTopHeader } from './game/SoloHud';
import { SoloPropertyCard } from './game/SoloPropertyCard';
import { RulesModal } from './components/ui/RulesModal';
import { SoloPropertyEvolution } from './game/SoloPropertyEvolution';
import { FinalStandings } from './components/ui/FinalStandings';
import { ActivityLog, MatchActivityNotices } from './components/ui/ActivityLog';
import { RoyalButton, RoyalModal, RoyalModalsEnabled, RoyalNotice, RoyalPresence } from './components/ui/RoyalUI';
import { CharacterAvatar } from './components/ui/Avatars';
import { Handshake, Settings } from 'lucide-react';
import { sounds } from './utils/audio';
import './app-ui.css';
import './fantasy-hud.css';
import './game-effects.css';
import './board-v5.css';
import { GameplayFeedback, VictoryCelebration } from './components/ui/GameplayFeedback';
import { CardReveal } from './components/ui/CardReveal';
import { AudioControls } from './components/ui/AudioControls';
import { CompanionSettings } from './companion/CompanionSettings';
import { decisionCue, resultCue, type CompanionViewer } from './companion/reactions';
import {SoloDecisions} from './components/ui/SoloDecisions';
import { RailroadDecision } from './components/ui/MatchDecisions';
import {aiDecisionDelay, runSoloAiAuction, runSoloAiRaid, runSoloAiStep} from './game/soloAi';
import {useSoloAudit} from './game/useSoloAudit';
import {groupHasBuildings} from './game/soloRules';
import { gameplayRules } from './game/gameplayRules';
import {TradeTerms} from './components/ui/TradeTerms';
import { GameSceneBoundary, GameStartupOverlay, useGameStartup } from './loading/GameStartup';
import type { GraphicsQuality } from './loading/graphicsQuality';
import { OpeningDialog } from './components/ui/MatchTiming';
import { MatchModeOptions } from './components/ui/MatchModeOptions';
import { rollSoloOpening, tickSoloMatch } from './game/soloMatch';
import type { MatchMode } from '../backend/src/matchConfig';

const DEFAULT_SETUP = [
  { name: 'You', isAI: false, token: 'rubber_duck' as TokenType, color: '#f59e0b' },
  { name: 'Victoria', isAI: true, token: 'cat' as TokenType, color: '#ec4899' },
  { name: 'Arthur', isAI: true, token: 'racecar' as TokenType, color: '#3b82f6' },
  { name: 'Elena', isAI: true, token: 'yacht' as TokenType, color: '#10b981' },
];

const money = (value: number) => `$${value.toLocaleString('en-US')}`;

export const App: React.FC<{
  onHome: () => void; quality: GraphicsQuality; setQuality: (quality: GraphicsQuality) => void;
}> = ({ onHome, quality: graphicsQuality, setQuality }) => {
  useSoloAudit();
  const game = useGameStore(useShallow(s => ({
    gameId: s.gameId,
    players: s.players,
    currentPlayerIndex: s.currentPlayerIndex,
    activeCard: s.activeCard,
    cardDrawId: s.cardDrawId,
    turnPhase: s.turnPhase,
    winner: s.winner,
    activity: s.activity,
    logs: s.logs,
    pendingDebt: s.pendingDebt,
    ruleset: s.ruleset,
    opening: s.opening,
    matchClock: s.matchClock,
    timedResult: s.timedResult,
    selectedSpaceId: s.selectedSpaceId,
    properties: s.properties,
    pendingTrade: s.pendingTrade,
    railroadRaid: s.railroadRaid,
    gameSpeed: s.gameSpeed,
    auction: s.auction,
    turnNumber: s.turnNumber,
    selectSpace: s.selectSpace,
    proposeTrade: s.proposeTrade,
    startNewGame: s.startNewGame,
    auctionCurrentProperty: s.auctionCurrentProperty,
    startBankHeist: s.startBankHeist,
    shutdownLandmark: s.shutdownLandmark,
    resolveBankHeist: s.resolveBankHeist,
    skipRailroadRaid: s.skipRailroadRaid,
    drawPendingCard: s.drawPendingCard,
    applyActiveCard: s.applyActiveCard,
  })));
  const [showSetup, setShowSetup] = useState(() => game.gameId === 0 && !new URLSearchParams(location.search).has('soloTest'));
  const [nextRuleset, setNextRuleset] = useState<SoloRuleset>('arcade');
  const [nextMode, setNextMode] = useState<MatchMode>('unlimited');
  const [evolutionSpaceId, setEvolutionSpaceId] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [tradeTargetId, setTradeTargetId] = useState<number>(1);
  const [tradePropertyId, setTradePropertyId] = useState<string>('');
  const [tradeRequestPropertyId, setTradeRequestPropertyId] = useState<string>('');
  const [tradeOfferCash, setTradeOfferCash] = useState<string>('0');
  const [tradeRequestCash, setTradeRequestCash] = useState<string>('150');
  const [tradeFeedback, setTradeFeedback] = useState<string>('');

  const activePlayer = game.players[game.currentPlayerIndex];
  const cardDraw = activePlayer && game.activeCard && game.turnPhase === 'CARD_DRAWN'
    ? { id: game.cardDrawId, card: game.activeCard, player: activePlayer } : undefined;
  const activeTile = BOARD_SPACES[activePlayer?.position]?.type;
  const cardDeck = cardDraw?.card.deck ??
    (game.turnPhase === 'CARD_PENDING' && (activeTile === 'chance' || activeTile === 'chest') ? activeTile : undefined);
  const decisionDeck = activePlayer && !activePlayer.isAI ? cardDeck : undefined;
  const finalCard = game.winner ? game.activity.at(-2)?.card : undefined;
  const bankruptcyMessage = game.logs.find(log => log.message.includes(' declared bankruptcy over '))?.message;
  const humanDefeat = !!game.winner?.isAI && game.players.some(player => !player.isAI && player.isBankrupt);
  const debtPlayer = game.players.find(p=>p.id===(game.pendingDebt?.debtorId??activePlayer?.id));
  const tradePlayer = game.turnPhase === 'DEBT_RESOLUTION' ? debtPlayer : activePlayer;
  const tradeProposal = useRef('');
  useEffect(()=>{
    setShowTradeModal(false);setTradeFeedback('');setShowStats(false);setShowRules(false);
    setEvolutionSpaceId(null);
  },[game.gameId]);
  const arcade = game.ruleset === 'arcade';
  const matchId = `solo-${game.gameId}`;
  const startup = useGameStartup(matchId, graphicsQuality, game);
  useEffect(() => {
    if (!startup.revealed || (!game.opening && game.matchClock?.deadline == null) || game.timedResult || game.winner) return;
    const timer = window.setInterval(() => tickSoloMatch(), game.opening ? 330 : 200);
    return () => window.clearInterval(timer);
  }, [startup.revealed, Boolean(game.opening), game.matchClock?.deadline, game.timedResult, game.winner]);
  const { selectedSpaceId } = game;
  const evolutionOpen = arcade && evolutionSpaceId !== null && evolutionSpaceId === selectedSpaceId;
  const selectedSpace = selectedSpaceId === null ? null : BOARD_SPACES[selectedSpaceId];
  const selectedState = selectedSpace ? game.properties[selectedSpace.id] : undefined;
  const selectedOwner = selectedState?.ownerId === null || selectedState?.ownerId === undefined
    ? undefined
    : game.players.find((player) => player.id === selectedState.ownerId);
  const openEvolution = (spaceId: number) => {
    game.selectSpace(spaceId);
    setEvolutionSpaceId(spaceId);
  };
  const closeProperty = () => {
    setEvolutionSpaceId(null);
    game.selectSpace(null);
  };

  const rivalPlayers = useMemo(
    () => game.players.filter((player) => !player.isBankrupt && player.id !== tradePlayer?.id),
    [game.players, tradePlayer?.id]
  );
  const rival = rivalPlayers.find(player => player.id === tradeTargetId);
  const tradeRestriction = (space: BoardSpace) => game.properties[space.id]?.isMortgaged ? 'Mortgaged' :
    !arcade && groupHasBuildings(space, game.properties) ? 'Group has buildings' : '';
  const deedsOf = (id?: number) => BOARD_SPACES.filter(space => game.properties[space.id]?.ownerId === id);
  const tradeOptions = (id?: number) => deedsOf(id).map(space => {
    const restriction = tradeRestriction(space);
    return <option key={space.id} value={space.id} disabled={!!restriction}>{space.name} · {restriction || 'Clear deed'}</option>;
  });

  // AI Turn handler
  useEffect(() => {
    const delay = aiDecisionDelay[game.turnPhase];
    if (!startup.revealed || !delay || !debtPlayer?.isAI || debtPlayer.isBankrupt || game.winner || game.pendingTrade || game.railroadRaid) return;
    const timer = window.setTimeout(() => runSoloAiStep(game.gameId, debtPlayer.id, game.turnPhase), delay / game.gameSpeed);
    return () => window.clearTimeout(timer);
  }, [startup.revealed, game.gameId, debtPlayer, game.turnPhase, game.winner, game.pendingDebt, game.pendingTrade, game.railroadRaid, game.gameSpeed]);

  // AI Auction handler
  useEffect(() => {
    const auction = game.auction;
    if (!startup.revealed || !auction || !game.players.find(player => player.id === auction.currentBidderId)?.isAI) return;
    const timer = window.setTimeout(() => runSoloAiAuction(game.gameId, auction), 530 / game.gameSpeed);
    return () => window.clearTimeout(timer);
  }, [startup.revealed, game.gameId, game.auction, game.players, game.properties, game.gameSpeed]);

  // AI Railroad Raid handler
  useEffect(() => {
    const raid = game.railroadRaid;
    if (!startup.revealed || !raid) return;
    const attacker = game.players.find((player) => player.id === raid.attackerId);
    if (!attacker?.isAI) return;

    const timer = window.setTimeout(() => runSoloAiRaid(game.gameId, raid), 490 / game.gameSpeed);

    return () => window.clearTimeout(timer);
  }, [startup.revealed, game.gameId, game.railroadRaid, game.players, game.gameSpeed]);

  const openTrade = () => {
    if (!tradePlayer || tradePlayer.isAI || tradePlayer.isBankrupt || game.winner || game.pendingTrade || game.railroadRaid || !['PRE_ROLL','LANDED_ACTION','END_TURN','DEBT_RESOLUTION'].includes(game.turnPhase)) return;
    tradeProposal.current=`${game.gameId}-${crypto.randomUUID()}`;
    setTradeTargetId(rivalPlayers[0]?.id ?? 1);
    const deed = deedsOf(tradePlayer.id).find(space => !tradeRestriction(space));
    setTradePropertyId(deed ? String(deed.id) : '');
    setTradeRequestPropertyId('');
    setTradeOfferCash('0');
    setTradeRequestCash('150');
    setTradeFeedback('');
    setShowTradeModal(true);
  };

  const offer: TradeOffer | null = tradePlayer && rival ? {
      proposalId: tradeProposal.current,
      fromPlayerId: tradePlayer.id,
      toPlayerId: tradeTargetId,
      offerCash: Number(tradeOfferCash),
      requestCash: Number(tradeRequestCash),
      offerProperties: tradePropertyId ? [Number(tradePropertyId)] : [],
      requestProperties: tradeRequestPropertyId ? [Number(tradeRequestPropertyId)] : [],
  } : null;
  const validCash = !!offer && Number.isSafeInteger(offer.offerCash) && Number.isSafeInteger(offer.requestCash) &&
    offer.offerCash >= 0 && offer.requestCash >= 0 && offer.offerCash <= tradePlayer!.money && offer.requestCash <= rival!.money;
  const handleTradeSubmit = () => {
    if (useGameStore.getState().gameId !== game.gameId || !offer || !validCash) return;
    const result = game.proposeTrade(offer);
    setTradeFeedback(result.message);
    if (result.accepted || useGameStore.getState().pendingTrade) setShowTradeModal(false);
  };

  const handleStart = () => {
    sounds.playPurchase();
    game.startNewGame(DEFAULT_SETUP, nextRuleset, nextMode);
    setShowSetup(false);
  };

  const human = game.players.find(player => !player.isAI);
  const companion = useMemo<CompanionViewer | undefined>(() => human && ({
    id: String(human.id), name: human.name, mode: game.ruleset ?? 'classic',
  }), [human?.id, human?.name, game.ruleset]);
  const debt = game.pendingDebt;
  const auction = game.auction;
  const purchase = human && activePlayer?.id === human.id && game.turnPhase === 'LANDED_ACTION'
    ? BOARD_SPACES[human.position] : undefined;
  const leaders = game.timedResult?.rankings.filter(row => row.rank === 1).map(row => row.seat) ??
    (game.winner ? [game.winner.id] : []);
  const winners = game.players.filter(player => leaders.includes(player.id)).map(player => ({ id: String(player.id), name: player.name }));
  const cue = companion && human ? winners.length ? resultCue(companion, winners) : human.isBankrupt ? undefined :
    decisionCue(companion, human.money, game.turnNumber,
      debt && debtPlayer?.id === human.id ? { kind: 'debt', cost: debt.amount, name: debt.reason } :
      auction?.currentBidderId === human.id ? { kind: 'auction', name: BOARD_SPACES[auction.spaceId].name,
        cost: auction.currentBid === 0 ? 10 : auction.currentBid + 1 } :
      purchase?.price !== undefined ? { kind: 'property', name: purchase.name, cost: purchase.price } : undefined)
    : undefined;

  const hud = startup.ready && (
    <RoyalModalsEnabled.Provider value={startup.revealed}>
      <GameplayFeedback activityNotices localSeat={human?.id} companionReady={startup.revealed} />
      <MatchActivityNotices matchId={matchId} events={game.activity} opponentDraw={cardDraw?.player.isAI ? cardDraw : undefined}
        viewer={companion} companionReady={startup.revealed} cue={cue}
        welcome={game.gameId > 0 && game.turnNumber === 1 && !game.winner && !game.timedResult && !human?.isBankrupt}
        opening={!!game.opening} animating={game.turnPhase === 'ROLLING' || game.turnPhase === 'MOVING'}
        paused={!!(decisionDeck || game.pendingTrade || game.pendingDebt || game.auction || game.winner ||
          game.opening || game.timedResult || showStats || showSetup || showRules || showTradeModal || (game.railroadRaid && !activePlayer?.isAI))} />
      <SoloDecisions onOpenTrade={openTrade} tradeOpen={showTradeModal}
        onOpenEvolution={openEvolution} evolutionOpen={evolutionOpen} />
      {/* 1. TOP HUD */}
      <SoloTopHeader onOpenSettings={() => setShowSetup(true)} />

      {/* 2. LEFT PLAYER SIDEBAR */}
      <SoloPlayerSidebar />

      {/* 3. BOTTOM ACTION DOCK */}
      <SoloActionDock
        onOpenStats={() => setShowStats(true)}
        onOpenRules={() => setShowRules(true)}
        onOpenTrade={openTrade}
        onOpenAuction={game.auctionCurrentProperty}
        onOpenEvolution={openEvolution}
      />

      {/* 5. PROPERTY DEED INSPECTOR CARD */}
      <AnimatePresence mode="wait">
      {selectedSpace && (evolutionOpen && selectedSpace.type === 'property' ? (
        <SoloPropertyEvolution key={`evolution-${selectedSpace.id}`} space={selectedSpace} state={selectedState}
          owner={selectedOwner} onClose={closeProperty} />
      ) : (
        <SoloPropertyCard
          key={selectedSpace.id}
          space={selectedSpace}
          state={selectedState}
          owner={selectedOwner}
          onClose={closeProperty}
          onOpenEvolution={openEvolution}
        />
      ))}
      </AnimatePresence>

      {/* 6. STATS & PORTFOLIO MODAL */}
      <SoloStatsModal isOpen={showStats} onClose={() => setShowStats(false)} />

      {/* ============================================================== */}
      {/* 7. GAME MODALS                                                 */}
      {/* ============================================================== */}
      {/* Trade Modal */}
      <RoyalPresence>{showTradeModal && tradePlayer && !tradePlayer.isAI && (
        <RoyalModal key="trade" title="Propose a trade" titleId="trade-title" icon={Handshake} size="large" className="trade-modal"
          onClose={() => setShowTradeModal(false)} closeLabel="Close trade" footer={<>
            <RoyalButton onClick={() => setShowTradeModal(false)}>Cancel</RoyalButton>
            {!!rivalPlayers.length && <RoyalButton variant="primary" disabled={!validCash ||
              (!tradePropertyId && !tradeRequestPropertyId && Number(tradeOfferCash) <= 0 && Number(tradeRequestCash) <= 0)}
              onClick={handleTradeSubmit}>Send offer <ArrowRight size={14} /></RoyalButton>}
          </>}
          description={arcade ? 'Exchange cash and up to one clear deed per player.' : 'Exchange cash and up to one clear deed per player. Sell buildings in a group before trading its deeds.'}>
            {rivalPlayers.length === 0 ? (
              <p>No rival is available to trade with.</p>
            ) : (
              <>
                <label className="trade-field">
                  <span>Trade with</span>
                  <select
                    value={tradeTargetId}
                    onChange={(event) => {
                      setTradeTargetId(Number(event.target.value));
                      setTradeRequestPropertyId('');
                    }}
                  >
                    {rivalPlayers.map((player) => <option key={player.id} value={player.id}>{player.name} · {money(player.money)}</option>)}
                  </select>
                </label>
                <div className="trade-sides">
                  <section className="trade-side">
                    <header className="trade-side-header">
                      <CharacterAvatar character={tradePlayer.name} color={tradePlayer.color} size={40} />
                      <div><h3>{tradePlayer.name === 'You' ? 'You offer' : `${tradePlayer.name} offers`}</h3><strong>{money(tradePlayer.money)}</strong></div>
                    </header>
                    <label className="trade-field">
                      <span>Property to offer</span>
                      <select value={tradePropertyId} onChange={event => setTradePropertyId(event.target.value)}>
                        <option value="">Cash only</option>
                        {tradeOptions(tradePlayer.id)}
                      </select>
                    </label>
                    <label className="trade-field">
                      <span>Cash to offer</span>
                      <input type="number" min="0" step="1" max={tradePlayer.money} value={tradeOfferCash} onChange={event => setTradeOfferCash(event.target.value)} />
                    </label>
                  </section>
                  <section className="trade-side">
                    <header className="trade-side-header">
                      {rival && <CharacterAvatar character={rival.name} color={rival.color} size={40} />}
                      <div><h3>Request from {rival?.name}</h3>{rival && <strong>{money(rival.money)}</strong>}</div>
                    </header>
                    <label className="trade-field">
                      <span>Property to request</span>
                      <select value={tradeRequestPropertyId} onChange={event => setTradeRequestPropertyId(event.target.value)}>
                        <option value="">No property requested</option>
                        {tradeOptions(rival?.id)}
                      </select>
                    </label>
                    <div className="trade-cash-grid"><label className="trade-field">
                      <span>Cash to request</span>
                      <input type="number" min="0" step="1" max={rival?.money} value={tradeRequestCash} onChange={event => setTradeRequestCash(event.target.value)} />
                    </label></div>
                  </section>
                </div>
                {offer && rival && <TradeTerms from={tradePlayer} to={rival} offer={offer} properties={game.properties} ruleset={game.ruleset} />}
                {!validCash && <p className="trade-feedback is-warning">Enter whole-dollar amounts within each player’s available cash.</p>}
                {tradeFeedback && <div role="status" className={`trade-feedback ${tradeFeedback.includes('accepted') ? 'is-success' : 'is-warning'}`}>{tradeFeedback}</div>}
              </>
            )}
        </RoyalModal>
      )}</RoyalPresence>

      <RoyalPresence>{game.railroadRaid && activePlayer && !activePlayer.isAI && !game.winner && (
        <RailroadDecision key="railroad" mode={game.railroadRaid.mode} attacker={activePlayer.id} players={game.players}
          onHeist={game.startBankHeist} onShutdown={game.shutdownLandmark} onVault={game.resolveBankHeist} onSkip={game.skipRailroadRaid} />
      )}</RoyalPresence>

      {/* Setup / New Game Modal */}
      <RoyalPresence>{showSetup && (
        <RoyalModal key="setup" title="Game Settings" titleId="setup-title" icon={Settings} className="setup-modal"
          onClose={game.gameId === 0 ? onHome : () => setShowSetup(false)} closeLabel={game.gameId === 0 ? 'Main menu' : 'Close settings'}
          footer={<RoyalButton variant="primary" className="modal-primary" onClick={handleStart}>
            {game.gameId === 0 ? 'Start game' : 'Restart The Game'} <ArrowRight size={17} />
          </RoyalButton>}>
            <label className="trade-field">Graphics quality
              <select value={graphicsQuality} onChange={event => setQuality(event.target.value as GraphicsQuality)}>
                <option value="low">Low</option><option value="balanced">Balanced</option><option value="high">High</option>
              </select>
            </label>
            <AudioControls />
            <CompanionSettings />
            <div className="setup-facts">
              <div><UserRound size={15} /><strong>1</strong><span>Human player</span></div>
              <div><Bot size={15} /><strong>3</strong><span>AI rivals</span></div>
              <div><Wallet size={15} /><strong>$1,500</strong><span>Starting cash</span></div>
            </div>
            <fieldset className="solo-ruleset">
              <legend>Ruleset for the new match</legend>
              <div className="solo-ruleset-options">
                <label><input type="radio" name="solo-ruleset" value="arcade" checked={nextRuleset === 'arcade'} onChange={() => setNextRuleset('arcade')} />
                  <span><strong>Arcade</strong>Develop each street into a house, apartment, and hotel.</span></label>
                <label><input type="radio" name="solo-ruleset" value="classic" checked={nextRuleset === 'classic'} onChange={() => setNextRuleset('classic')} />
                  <span><strong>Classic</strong>Own a full color group and build houses evenly.</span></label>
              </div>
            </fieldset>
            <label className="trade-field">Match duration
              <select name="durationMode" value={nextMode} onChange={event => setNextMode(event.target.value as MatchMode)}><MatchModeOptions /></select>
            </label>
            {game.gameId !== 0 && <RoyalNotice>Restarting begins a new match with the selected ruleset and duration.</RoyalNotice>}
        </RoyalModal>
      )}</RoyalPresence>

      <RoyalPresence>{game.opening && game.matchClock && !showSetup && (
        <OpeningDialog key="opening" opening={game.opening} mode={game.matchClock.mode} players={game.players}
          viewer={game.players.find(player => !player.isAI)?.id} enabled={startup.revealed}
          roll={() => rollSoloOpening(game.players.find(player => !player.isAI)!.id)} onExit={onHome} />
      )}</RoyalPresence>

      <RulesModal isOpen={showRules} onClose={() => setShowRules(false)} description={`Solo · ${arcade ? 'Arcade' : 'Classic'} rules`} rules={gameplayRules(arcade, game.matchClock?.mode)} />

      {/* Active Card Modal (Chance & Community Chest) */}
        <RoyalPresence key={game.gameId}>{decisionDeck && (
          <CardReveal key={game.cardDrawId} deck={decisionDeck} card={game.activeCard} player={activePlayer?.name}
            onDraw={() => game.drawPendingCard(game.cardDrawId)}
            onResolve={() => game.applyActiveCard(game.cardDrawId)} />
        )}</RoyalPresence>

      {/* Winner / Game Over Modal */}
      <RoyalPresence>{game.winner && !showSetup && (
        <RoyalModal notification key="result" title={game.winner.name === 'You' ? 'You win!' : `${game.winner.name} wins!`} titleId="solo-winner-title" icon={humanDefeat ? Flag : Trophy} tone={humanDefeat ? "ruby" : "gold"}
          className="winner-modal" priority="result" footer={<>
            <RoyalButton onClick={onHome}>Main menu</RoyalButton>
            <RoyalButton variant="primary" onClick={() => { sounds.playClick(); setShowSetup(true); }}>Start a new game <RotateCcw size={16} /></RoyalButton>
          </>}>
            {!humanDefeat && <VictoryCelebration />}
            <p>Last player standing</p>
            {bankruptcyMessage && <RoyalNotice tone="ruby">{bankruptcyMessage}</RoyalNotice>}
            {finalCard && <p><strong>{DECK_NAMES[finalCard.deck]} · {finalCard.title}</strong><br />{finalCard.instruction}</p>}
            <FinalStandings label="Final portfolios" rows={[game.winner, ...game.players.filter(player => player.id !== game.winner?.id)].map(player => {
              const deeds = Object.values(game.properties).filter(property => property.ownerId === player.id).length;
              return { ...player, details: `${money(player.money)} · ${deeds} ${deeds === 1 ? 'deed' : 'deeds'}${player.isBankrupt ? ' · Eliminated' : ''}` };
            })} />
            <ActivityLog matchId={matchId} events={game.activity} layout="embedded" />
        </RoyalModal>
      )}</RoyalPresence>
      <RoyalPresence>{game.timedResult && !showSetup && (
        <RoyalModal notification key="timed-result" title="Final standings" icon={Trophy} className="winner-modal" priority="result"
          footer={<><RoyalButton onClick={onHome}>Main menu</RoyalButton>
            <RoyalButton variant="primary" onClick={() => setShowSetup(true)}>Start a new game <RotateCcw size={16} /></RoyalButton></>}>
          <RoyalNotice>Time expired · {game.timedResult.shared ? 'Shared first place' : 'Highest net worth wins'}</RoyalNotice>
          <FinalStandings label="Net worth standings" rows={game.timedResult.rankings.map(row => {
            const player = game.players.find(candidate => candidate.id === row.seat)!;
            return { ...player, rank: row.rank, equity: row.equity, details: `${money(row.equity.total)} net worth` };
          })} />
          <ActivityLog matchId={matchId} events={game.activity} layout="embedded" />
        </RoyalModal>
      )}</RoyalPresence>
      <button className="city-solo-home" onClick={onHome}><ArrowLeft size={14} />Main menu</button>
    </RoyalModalsEnabled.Provider>
  );

  return <>
    <main className="monopoly-app" ref={element => { if (element) element.inert = !startup.revealed; }}>
      <div className="world-layer">
        <GameSceneBoundary key={startup.attempt} report={startup.report}>
          <Scene3D quality={graphicsQuality} mount={startup.mount} frameAttempt={startup.frameAttempt} />
        </GameSceneBoundary>
      </div>
      <div className="world-vignette" aria-hidden="true" />
      {hud}
    </main>
    <GameStartupOverlay startup={startup} onExit={onHome} />
  </>;
};

export default App;
