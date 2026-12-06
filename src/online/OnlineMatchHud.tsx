import { PARDON_CARD_TITLE } from '../data/cardsData';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, Coins, DoorOpen, Flag, Gavel, Hammer, Home, Landmark, ScrollText, SkipForward, Wifi, WifiOff } from 'lucide-react';
import { useStore } from 'zustand';
import { ActivityLog, MatchActivityNotices } from '../components/ui/ActivityLog';
import { seatPortraits } from '../components/ui/Avatars';
import { BottomActionDock, type DockAction, type TurnCue } from '../components/ui/BottomActionDock';
import { GameplayFeedback } from '../components/ui/GameplayFeedback';
import { decisionCue, resultCue, type CompanionMode } from '../companion/reactions';
import { PlayerSidebar } from '../components/ui/PlayerSidebar';
import { LandmarkUpgrade } from '../components/ui/LandmarkUpgrade';
import { MatchCountdown } from '../components/ui/MatchTiming';
import { PropertyCard, type DeedRow } from '../components/ui/PropertyCard';
import { PropertyEvolution } from '../components/ui/PropertyEvolution';
import { RoyalButton, RoyalModal, RoyalNotice, RoyalPresence } from '../components/ui/RoyalUI';
import { RulesModal, type Rule } from '../components/ui/RulesModal';
import { StatsModal, summarizePortfolios } from '../components/ui/StatsModal';
import { TopHeader } from '../components/ui/TopHeader';
import { BOARD_SPACES, DECK_NAMES } from '../data/boardData';
import { arcadeLevel, arcadeSellRefund } from '../game/arcadeRules';
import { gameplayRules } from '../game/gameplayRules';
import { landmarkCost, unmortgageCost } from '../game/soloRules';
import type { BoardSpace, DeckCard } from '../types/game';
import { useSceneState } from '../presentation/SceneStore';
import { sounds } from '../utils/audio';
import { cash } from './components';
import type { OnlineController } from './onlineController';
import { OnlineMatchOptions, OnlineStandings } from './OnlineMatchDialogs';
import { OnlineParityDecisions } from './OnlineParityDecisions';
import { OnlineTradeOffer } from './OnlineTradeOffer';
import { canSendMatchAction, matchActionFields, matchActionLabels, matchManagementActions } from './matchHudActions';
import type { ActionFields, ActionName, Match } from './types';

const miniRules: readonly Rule[] = [
  ['Roll & move', 'Roll two dice and travel clockwise. Collect $200 when you pass the ' + BOARD_SPACES[0].name + ' (GO).'],
  ['Acquire property', 'Buy or pass on an affordable unowned deed. End your turn once your decisions are complete.'],
  ['Collect rent', 'The server pays rent automatically when you land on an opponent’s deed. A complete street group doubles its base rent. Railroad and utility rent depend on how many the owner holds.'],
  [DECK_NAMES.chance + ' & ' + DECK_NAMES.chest, 'The server draws and resolves cards when you land on either deck. Open Stats to review the instructions and outcome.'],
  ['Watch the dice', 'Roll again on doubles after any purchase decision. Three consecutive doubles send you to Jail.'],
  [BOARD_SPACES[10].name + ' (Jail)', 'Pay $50 bail, use a held Jail card, or roll for doubles. Doubles release you without an extra roll. A third failed attempt requires bail before you can move using that roll.'],
  ['Win the match', 'Win as the last player standing or by having the highest cash and deed value after 80 completed turns.'],
];

const connectionLabels = {
  connected: 'Connected',
  connecting: 'Connecting',
  reconnecting: 'Reconnecting',
  offline: 'Offline',
};

function getDeedRent(space: BoardSpace, development: boolean): { rows: DeedRow[]; note?: string } {
  if (space.type === 'property' && space.rent) {
    const labels = ['Base rent', '1 house', '2 houses', '3 houses', '4 houses', 'Hotel'];
    return { rows: space.rent.slice(0, development ? labels.length : 1).map((value, index) => [labels[index], cash(value)]),
      note: 'Base rent doubles with a complete color group.' };
  }
  if (space.type === 'railroad') {
    return { rows: (space.rent ?? []).map((rent, index) => [`${index + 1} railroad${index ? 's' : ''} owned`, cash(rent)]) };
  }
  if (space.type === 'utility') {
    return { rows: [['1 utility owned', '4 × dice total'], ['2 utilities owned', '10 × dice total']],
      note: 'Card instructions may override rent.' };
  }
  return { rows: [] };
}

export function OnlineMatchHud({ controller, match, viewerUserId, revealed, card, settings, onLobby }: {
  controller: OnlineController;
  match: Match;
  viewerUserId?: string;
  revealed: boolean;
  card?: DeckCard;
  settings: () => void;
  onLobby: () => void;
}) {
  const state = useStore(controller.state);
  const players = useSceneState(s => s.players);
  const properties = useSceneState(s => s.properties);
  const active = useSceneState(s => s.players[s.currentPlayerIndex]);
  const epoch = useSceneState(s => s.gameId);
  const phase = useSceneState(s => s.turnPhase);
  const selectedId = useSceneState(s => s.selectedSpaceId);
  const select = useSceneState(s => s.selectSpace);
  const cameraMode = useSceneState(s => s.cameraMode);
  const setCameraMode = useSceneState(s => s.setCameraMode);
  const animatedCardId = useSceneState(s => s.committedEffects?.find(effect => effect.kind === 'card')?.activityId);
  const [panel, setPanel] = useState<'stats' | 'rules' | 'match' | 'trade' | 'build' | 'mortgage' | null>(null);
  const closePanel = () => setPanel(null);
  const attemptedReady = useRef<number>();

  const viewer = match.players.find(player => player.userId === viewerUserId);
  const local = players.find(player => player.id === viewer?.seatOrder);
  const ownTurn = !!active && active.id === viewer?.seatOrder;
  const terminal = (match.status === 'FINISHED' || match.status === 'ABANDONED') && !state.animating;
  const connected = state.connection === 'connected';
  const motion = phase === 'ROLLING' || phase === 'MOVING' ? phase : undefined;
  const ready = canSendMatchAction(revealed, state) && !state.uncertain;
  const canSubmit = (action: ActionName, fields?: string | ActionFields) => ready && !!matchActionFields(match, viewerUserId, action, fields);
  const parity = match.parity;
  const readyForOpening = !!parity?.opening && canSubmit('opening-ready');
  useEffect(() => {
    if (!readyForOpening || attemptedReady.current === match.stateVersion) return;
    attemptedReady.current = match.stateVersion;
    void controller.act('opening-ready');
  }, [controller, readyForOpening, match.stateVersion]);
  useEffect(() => {
    if (parity?.pendingTrade && panel === 'trade') setPanel(null);
  }, [parity?.pendingTrade, panel]);

  const submit = (action: ActionName, extra?: string | ActionFields) => {
    const current = controller.state.getState();
    if (!current.match || current.match.matchId !== match.matchId || current.match.stateVersion !== match.stateVersion ||
      !canSendMatchAction(revealed, current) || current.uncertain) return false;
    const fields = matchActionFields(current.match, viewerUserId, action, extra);
    if (!fields) return false;
    sounds.playClick();
    void controller.act(action, fields);
    return true;
  };
  const retry = () => {
    const current = controller.state.getState();
    if (!current.uncertain || !canSendMatchAction(revealed, current)) return;
    void controller.act(current.uncertain.action, {}, true);
  };
  const refresh = () => { if (revealed) void controller.reconcile(); };

  const purchase = match.pendingPurchaseSpaceId === null ? undefined : BOARD_SPACES[match.pendingPurchaseSpaceId];
  const buy = canSubmit('buy-property');
  const pass = canSubmit('decline-property');
  const end = canSubmit('end-turn');
  const canTrade = ready && match.allowedActions.includes('propose-trade');
  const build = ['build-house', 'upgrade-property'] as const;
  const mortgage = ['mortgage-property', 'unmortgage-property', 'sell-building'] as const;
  const buildSpace = Object.entries(parity?.deedActions ?? {}).find(([, options]) => options.includes('upgrade-property'))?.[0];
  const hasDeedAction = (options: readonly ActionName[]) => Object.values(parity?.deedActions ?? {}).some(actions => actions.some(action => options.includes(action)));
  const buyAction: DockAction = { name: 'Buy', Icon: Home, enabled: buy, primary: buy, label: matchActionLabels['buy-property'],
    hint: buy && purchase ? `Buy ${purchase.name} for ${cash(purchase.price ?? 0)}` : 'Buy an available deed on your turn',
    run: () => submit('buy-property') };
  const actions: DockAction[] = parity ? [buyAction,
    { name: 'Build', Icon: Hammer, enabled: ready && hasDeedAction(build), hint: 'Develop an eligible property',
      run: () => { if (buildSpace !== undefined) select(Number(buildSpace)); else setPanel('build'); } },
    { name: 'Mortgage', Icon: Landmark, enabled: ready && hasDeedAction(mortgage), hint: 'Mortgage, release or sell development', run: () => setPanel('mortgage') },
    { name: 'Trade', Icon: ArrowLeftRight, enabled: canTrade, hint: 'Offer cash or clear deeds', run: () => setPanel('trade') },
    { name: 'Auction', Icon: Gavel, enabled: canSubmit('start-auction'), hint: 'Auction the property you landed on', run: () => submit('start-auction') },
    { name: 'End Turn', Icon: Flag, enabled: end, primary: end, hint: 'Finish your turn', run: () => submit('end-turn') },
  ] : [
    buyAction,
    { name: 'Pass', Icon: SkipForward, enabled: pass, label: matchActionLabels['decline-property'],
      hint: 'Pass on the available property', run: () => submit('decline-property') },
    { name: 'End Turn', Icon: Flag, enabled: end, primary: end, hint: 'Finish your turn', run: () => submit('end-turn') },
  ];
  if (match.allowedActions.includes('pay-jail-bail')) {
    actions.unshift({ name: 'Pay bail', Icon: Coins, label: matchActionLabels['pay-jail-bail'], enabled: canSubmit('pay-jail-bail'),
      hint: 'Pay $50 to leave the ' + BOARD_SPACES[10].name, run: () => submit('pay-jail-bail') });
  }
  if (match.allowedActions.includes('use-jail-card')) {
    actions.unshift({ name: 'Use Jail card', Icon: ScrollText, enabled: canSubmit('use-jail-card'),
      hint: 'Use a ' + PARDON_CARD_TITLE + ' card', run: () => submit('use-jail-card') });
  }

  const nextAction = motion === 'ROLLING' ? 'Rolling dice' : motion === 'MOVING' ? 'Moving across the board' :
    parity?.opening ? 'Rolling for turn order' : parity?.settlementEndsAt ? 'Settling committed transactions' :
    parity?.pendingTrade ? 'Waiting for a trade response' : parity?.pendingDebt ? 'Settling a payment' :
    parity?.auction ? 'Auction in progress' : parity?.pendingDeck || parity?.activeCard ? 'Card decision' :
    !ownTurn ? 'Waiting for opponent' : phase === 'LANDED_ACTION' ? 'Reviewing the property' :
      phase === 'END_TURN' ? 'End your turn' : viewer?.inJail ? 'Choose how to leave Jail' :
        match.pendingExtraRoll ? 'Doubles · Roll again' : 'Ready to roll';
  const refreshAction = { label: 'Refresh', enabled: revealed && !state.pending, run: refresh };
  let cue: TurnCue | undefined;
  if (!terminal) {
    if (!connected) cue = { text: state.connection === 'offline' ? 'Connection lost' : 'Reconnecting to match', action: refreshAction };
    else if (state.syncing) cue = { text: state.error ?? 'Synchronizing game state', action: state.error ? refreshAction : undefined };
    else if (state.pending && !motion) cue = { text: 'Waiting for the server' };
    else if (state.uncertain) cue = { text: 'Waiting to confirm your action',
      action: { label: `Retry ${matchActionLabels[state.uncertain.action].toLowerCase()}`, enabled: canSendMatchAction(revealed, state), run: retry } };
    else if (state.error) cue = { text: state.error };
    else if (match.status === 'PAUSED') cue = { text: 'Waiting for players to reconnect', action: refreshAction };
    else if (purchase && viewer && (buy || pass)) cue = { name: purchase.name,
      text: `${cash(purchase.price ?? 0)} · ${cash(viewer.money - (purchase.price ?? 0))} after purchase`,
      action: selectedId === purchase.id ? undefined : { label: 'View deed', enabled: true, run: () => select(purchase.id) } };
    else if (buildSpace !== undefined) cue = { name: BOARD_SPACES[Number(buildSpace)].name, text: 'Development available',
      action: { label: 'View upgrade', enabled: ready, run: () => select(Number(buildSpace)) } };
    else cue = { name: ownTurn ? 'You' : active?.name, color: active?.color, text: nextAction };
  }

  const allProperties = Object.values(properties);
  const rows = players.map(player => {
    const snapshot = match.players.find(candidate => candidate.seatOrder === player.id);
    const count = allProperties.filter(property => property.ownerId === player.id).length;
    const status = player.isBankrupt ? 'Bankrupt' : snapshot?.connectionStatus === 'DISCONNECTED' ? 'Disconnected' :
      player.inJail ? 'In jail' : `${count} ${count === 1 ? 'property' : 'properties'}`;
    return {
      ...player, avatar: seatPortraits[player.id],
      status: player.id === viewer?.seatOrder ? `${status} · You` : status,
      turnBadge: !terminal && player.id === active?.id && !player.isBankrupt ?
        ownTurn ? 'Your turn' : 'Taking a turn' : undefined,
    };
  });
  const turnLabel = terminal ? 'Match complete' : ownTurn ? 'Your turn' : active ? `${active.name}’s turn` : 'Players';
  const hasManagement = matchManagementActions.some(action => match.allowedActions.includes(action));
  const selected = selectedId === null ? undefined : BOARD_SPACES[selectedId];
  const deed = selectedId === null ? undefined : properties[selectedId];
  const owner = players.find(player => player.id === deed?.ownerId);
  const rent = selected && getDeedRent(selected, !!parity);
  const deedFacts: DeedRow[] = [];
  if (parity && selected && owner && deed && selected.type === 'property') {
    deedFacts.push(['Development', deed.houses === 5 ? 'Hotel' : `${deed.houses} ${deed.houses === 1 ? 'house' : 'houses'}`],
      ['Current rent', cash(parity.deedRents[selected.id] ?? 0)]);
  }
  const localBalance = local?.money ?? viewer?.money;
  const companionMode: CompanionMode = parity?.ruleset ?? 'mini-v1';
  const companionId = viewer && (parity ? String(viewer.seatOrder) : viewer.playerId);
  const companion = useMemo(() => companionId && viewer ? {
    id: companionId, name: viewer.username, online: true, mode: companionMode,
  } : undefined, [companionId, viewer?.username, companionMode]);
  const debt = parity?.pendingDebt;
  const auction = parity?.auction;
  const leaderIds = match.standings?.filter(row => row.rank === 1).map(row => row.playerId) ??
    (match.winnerPlayerId ? [match.winnerPlayerId] : []);
  const winners = match.players.filter(player => leaderIds.includes(player.playerId)).map(player => ({
    id: parity ? String(player.seatOrder) : player.playerId, name: player.username,
  }));
  const companionCue = companion && viewer ? terminal
    ? match.status === 'FINISHED' && winners.length ? resultCue(companion, winners) : undefined
    : viewer.isBankrupt ? undefined : decisionCue(companion, viewer.money, match.turnNumber,
      debt && (debt.debtorId ?? active?.id) === viewer.seatOrder ? { kind: 'debt', cost: debt.amount, name: debt.reason } :
      auction?.currentBidderId === viewer.seatOrder ? { kind: 'auction', name: BOARD_SPACES[auction.spaceId].name,
        cost: auction.currentBid === 0 ? 10 : auction.currentBid + 1 } :
      ownTurn && purchase?.price !== undefined ? { kind: 'property', name: purchase.name, cost: purchase.price } : undefined)
    : undefined;
  const hasDecision = !!(parity?.opening || parity?.auction || parity?.pendingTrade?.toPlayerId === viewer?.seatOrder && parity?.pendingTrade ||
    parity?.pendingDebt?.debtorId === viewer?.seatOrder && parity?.pendingDebt || parity?.railroadRaid?.attackerId === viewer?.seatOrder && parity?.railroadRaid ||
    (parity?.pendingDeck || parity?.activeCard) && ownTurn);
  const drawer = match.turnPhase === 'CARD_DRAWN' ? match.players.find(player => player.playerId === match.currentPlayerId) : undefined;
  const opponentDraw = revealed && connected && !state.syncing && viewer && drawer && drawer.playerId !== viewer.playerId && parity?.activeCard ?
    { id: parity.cardDrawId, card: parity.activeCard, player: { id: drawer.seatOrder, name: drawer.username, color: drawer.color } } : undefined;
  const feedback = state.uncertain ? <RoyalNotice tone="ruby">Waiting to confirm your action <RoyalButton
    disabled={!canSendMatchAction(revealed, state)} onClick={retry}>Retry</RoyalButton></RoyalNotice> :
    state.error ? <RoyalNotice tone="ruby">{state.error}</RoyalNotice> : !connected ? <RoyalNotice>Reconnecting to match</RoyalNotice> : undefined;
  const deedButtons = (space: BoardSpace, actions: readonly ActionName[]) => (parity?.deedActions[space.id] ?? [])
    .filter(action => actions.includes(action)).map(action => {
      const value = properties[space.id];
      const refund = parity?.ruleset === 'arcade' && space.type === 'property' ? arcadeSellRefund(space, arcadeLevel(value)) : Math.floor((space.houseCost ?? 0) / 2);
      const amount = action === 'sell-building' ? refund : action === 'build-house' ? space.houseCost :
        action === 'mortgage-property' ? space.mortgageValue : action === 'unmortgage-property' ? unmortgageCost(space.mortgageValue ?? 0) : undefined;
      return <RoyalButton key={action} disabled={!canSubmit(action, { spaceId: space.id })} onClick={() => submit(action, { spaceId: space.id })}>
        {matchActionLabels[action]}{amount !== undefined && ` · ${cash(amount)}`}
      </RoyalButton>;
    });

  return <>
    <GameplayFeedback online activityNotices localSeat={viewer?.seatOrder} companionReady={revealed && connected && !state.syncing} />
    <MatchActivityNotices events={state.activity} matchId={match.matchId} animating={state.animating} opponentDraw={opponentDraw}
      viewer={companion} companionReady={revealed && connected && !state.syncing && match.status !== 'PAUSED'} cue={companionCue}
      welcome={match.status === 'IN_PROGRESS' && match.turnNumber === 1 && !viewer?.isBankrupt} opening={!!parity?.opening}
      animatedCardId={animatedCardId} paused={hasDecision || panel !== null || state.syncing || !connected || terminal} />
    <TopHeader onOpenSettings={settings} settingsLabel="Game Settings"
      balance={viewer && localBalance !== undefined ? { value: localBalance, playerKey: viewer.playerId, epoch, title: 'Your cash balance' } : undefined}
      camera={{ mode: cameraMode, toggle: () => setCameraMode(cameraMode === 'top' ? 'isometric' : 'top') }}
      tool={terminal ? undefined : hasManagement ? { label: 'Match options', Icon: DoorOpen, onClick: () => setPanel('match') } :
        viewer?.isBankrupt ? { label: 'Back to lobby', Icon: DoorOpen, onClick: onLobby } : undefined}
      status={<><MatchCountdown clock={parity?.clock} offset={match.serverTimeOffset} final={terminal} />
        <span className="online-connection" data-connected={connected} title={connectionLabels[state.connection]}>
        {state.connection === 'offline' ? <WifiOff size={16} aria-hidden="true" /> : <Wifi size={16} aria-hidden="true" />}
        <span>{connectionLabels[state.connection]}</span>
      </span></>} />
    <PlayerSidebar players={rows} epoch={epoch} summary={{ label: turnLabel }}>
      {parity && viewer && local && !viewer.isBankrupt && !terminal && <LandmarkUpgrade name="Your city" level={local.landmarkLevel}
        unavailable={canSubmit('upgrade-landmark') || local.landmarkLevel >= 5 ? undefined : !ownTurn ? 'Wait for your turn.' :
          local.money < landmarkCost(local.landmarkLevel) ? `Requires ${cash(landmarkCost(local.landmarkLevel))} cash.` : 'Complete the current decision before upgrading.'}
        onUpgrade={() => submit('upgrade-landmark')} />}
    </PlayerSidebar>
    <BottomActionDock actions={actions} cue={cue} roll={{
      enabled: canSubmit('roll-dice'), motion, hint: motion ? nextAction : cue?.text ?? nextAction, run: () => submit('roll-dice'),
    }} onOpenStats={() => setPanel('stats')} onOpenRules={() => setPanel('rules')} />
    <AnimatePresence mode="wait">
      {selected && rent && !terminal && (parity?.ruleset === 'arcade' && selected.type === 'property' ?
        <PropertyEvolution key={selected.id} space={selected} state={deed} owner={owner} onClose={() => select(null)}
          rent={parity.deedRents[selected.id] ?? 0} purchasePending={pass && purchase?.id === selected.id}
          canBuy={buy} canPass={pass} canUpgrade={canSubmit('upgrade-property', { spaceId: selected.id })}
          onBuy={() => submit('buy-property')} onPass={() => submit('decline-property')}
          onUpgrade={() => submit('upgrade-property', { spaceId: selected.id })}>
          {deedButtons(selected, mortgage)}
        </PropertyEvolution> : <PropertyCard key={selected.id} space={selected}
        owner={deed ? owner?.name ?? null : undefined} mortgaged={deed?.isMortgaged} facts={deedFacts}
        rentRows={rent.rows} rentNote={rent.note} onClose={() => select(null)}>
        {buy && purchase?.id === selected.id && <RoyalButton variant="primary" onClick={() => submit('buy-property')}>
          <Coins size={17} aria-hidden="true" />Buy for {cash(purchase.price ?? 0)}
        </RoyalButton>}
        {parity && pass && purchase?.id === selected.id && <RoyalButton onClick={() => submit('decline-property')}>Decline purchase</RoyalButton>}
        {deedButtons(selected, [...build, ...mortgage])}
      </PropertyCard>)}
    </AnimatePresence>
    <StatsModal isOpen={panel === 'stats' && !terminal} onClose={closePanel} portfolios={panel === 'stats' ?
      summarizePortfolios(players, properties).map(player => ({ ...player, avatar: seatPortraits[player.id] })) : []}>
      <ActivityLog events={state.activity} matchId={match.matchId} layout="embedded" />
    </StatsModal>
    <RulesModal isOpen={panel === 'rules' && !terminal} description={parity ? `Online · ${parity.ruleset === 'arcade' ? 'Arcade' : 'Classic'} rules` : 'Online · Mini-v1 rules'}
      rules={parity ? gameplayRules(parity.ruleset === 'arcade', match.durationMode) : miniRules} onClose={closePanel} />
    {!terminal && <OnlineParityDecisions match={match} viewer={viewer} players={players} properties={properties}
      can={canSubmit} submit={submit} openTrade={() => setPanel('trade')} tradeOpen={panel === 'trade'} canTrade={canTrade}
      animating={state.animating} liveOpeningRolls={state.liveOpeningRolls} feedback={feedback} onLobby={onLobby} />}
    <RoyalPresence>
      {terminal ? <OnlineStandings key="standings" match={match} activity={state.activity} onLobby={onLobby}
        card={match.lastCardResolved?.stateVersion === match.stateVersion ? card : undefined} /> :
        panel === 'match' ? <OnlineMatchOptions key="options" match={match} viewer={viewer}
          canSubmit={canSubmit} submit={submit} onClose={closePanel} onLobby={onLobby} /> :
        panel === 'trade' && viewer && !parity?.pendingTrade ? <OnlineTradeOffer key="trade" match={match} viewer={viewer}
          players={players} properties={properties} can={canSubmit} submit={submit} feedback={feedback} close={closePanel} /> :
        panel === 'build' || panel === 'mortgage' ? <RoyalModal key={panel} title={panel === 'build' ? 'Build on a deed' : 'Manage deeds'}
          icon={panel === 'build' ? Hammer : Landmark} onClose={closePanel}>
          <div className="debt-holdings">{BOARD_SPACES.flatMap(space => {
            const controls = deedButtons(space, panel === 'build' ? build : mortgage);
            return controls.length ? [<div className="debt-holding" key={space.id}><span>{space.name}</span>{controls}</div>] : [];
          })}</div>
          {feedback}
        </RoyalModal> : null}
    </RoyalPresence>
  </>;
}
