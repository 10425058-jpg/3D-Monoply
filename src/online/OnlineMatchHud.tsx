import React, { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Coins, DoorOpen, Flag, Home, ScrollText, SkipForward, Wifi, WifiOff } from 'lucide-react';
import { useStore } from 'zustand';
import { ActivityLog, MatchActivityNotices } from '../components/ui/ActivityLog';
import { seatPortraits } from '../components/ui/Avatars';
import { BottomActionDock, type DockAction, type TurnCue } from '../components/ui/BottomActionDock';
import { GameplayFeedback } from '../components/ui/GameplayFeedback';
import { PlayerSidebar } from '../components/ui/PlayerSidebar';
import { PropertyCard, type DeedRow } from '../components/ui/PropertyCard';
import { RoyalButton, RoyalPresence } from '../components/ui/RoyalUI';
import { RulesModal, type Rule } from '../components/ui/RulesModal';
import { StatsModal, summarizePortfolios } from '../components/ui/StatsModal';
import { TopHeader } from '../components/ui/TopHeader';
import { BOARD_SPACES } from '../data/boardData';
import type { BoardSpace, DeckCard } from '../types/game';
import { useSceneState } from '../presentation/SceneStore';
import { sounds } from '../utils/audio';
import { cash } from './components';
import type { OnlineController } from './onlineController';
import { OnlineMatchOptions, OnlineStandings } from './OnlineMatchDialogs';
import { canSendMatchAction, matchActionFields, matchActionLabels, matchManagementActions } from './matchHudActions';
import type { ActionName, Match } from './types';

const miniRules: readonly Rule[] = [
  ['Roll & move', 'Roll two dice and travel clockwise. Collect $200 when you pass GO.'],
  ['Acquire property', 'Buy or pass on an affordable unowned deed. End your turn once your decisions are complete.'],
  ['Collect rent', 'The server pays rent automatically when you land on an opponent’s deed. A complete street group doubles its base rent. Railroad and utility rent depend on how many the owner holds.'],
  ['Chance & Community Chest', 'The server draws and resolves cards when you land on either deck. Open Stats to review the instructions and outcome.'],
  ['Watch the dice', 'Roll again on doubles after any purchase decision. Three consecutive doubles send you to Jail.'],
  ['Jail options', 'Pay $50 bail, use a held Jail card, or roll for doubles. Doubles release you without an extra roll. A third failed attempt requires bail before you can move using that roll.'],
  ['Win the match', 'Win as the last player standing or by having the highest cash and deed value after 80 completed turns.'],
];

const connectionLabels = {
  connected: 'Connected',
  connecting: 'Connecting',
  reconnecting: 'Reconnecting',
  offline: 'Offline',
};

function getDeedRent(space: BoardSpace): { rows: DeedRow[]; note?: string } {
  if (space.type === 'property' && space.rent) {
    return { rows: [['Base rent', cash(space.rent[0])]], note: 'Base rent doubles with a complete color group.' };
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
  const [panel, setPanel] = useState<'stats' | 'rules' | 'match' | null>(null);
  const closePanel = () => setPanel(null);

  const viewer = match.players.find(player => player.userId === viewerUserId);
  const local = players.find(player => player.id === viewer?.seatOrder);
  const ownTurn = !!active && active.id === viewer?.seatOrder;
  const terminal = (match.status === 'FINISHED' || match.status === 'ABANDONED') && !state.animating;
  const connected = state.connection === 'connected';
  const motion = phase === 'ROLLING' || phase === 'MOVING' ? phase : undefined;
  const ready = canSendMatchAction(revealed, state) && !state.uncertain;
  const canSubmit = (action: ActionName, target?: string) => ready && !!matchActionFields(match, viewerUserId, action, target);

  const submit = (action: ActionName, target?: string) => {
    const current = controller.state.getState();
    if (!current.match || current.match.matchId !== match.matchId || current.match.stateVersion !== match.stateVersion ||
      !canSendMatchAction(revealed, current) || current.uncertain) return false;
    const fields = matchActionFields(current.match, viewerUserId, action, target);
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
  const actions: DockAction[] = [
    { name: 'Buy', Icon: Home, enabled: buy, primary: buy, label: matchActionLabels['buy-property'],
      hint: buy && purchase ? `Buy ${purchase.name} for ${cash(purchase.price ?? 0)}` : 'Buy an available deed on your turn',
      run: () => submit('buy-property') },
    { name: 'Pass', Icon: SkipForward, enabled: pass, label: matchActionLabels['decline-property'],
      hint: 'Pass on the available property', run: () => submit('decline-property') },
    { name: 'End Turn', Icon: Flag, enabled: end, primary: end, hint: 'Finish your turn', run: () => submit('end-turn') },
  ];
  if (match.allowedActions.includes('pay-jail-bail')) {
    actions.unshift({ name: 'Pay bail', Icon: Coins, label: matchActionLabels['pay-jail-bail'], enabled: canSubmit('pay-jail-bail'),
      hint: 'Pay $50 to leave Jail', run: () => submit('pay-jail-bail') });
  }
  if (match.allowedActions.includes('use-jail-card')) {
    actions.unshift({ name: 'Use Jail card', Icon: ScrollText, enabled: canSubmit('use-jail-card'),
      hint: 'Use a Get Out of Jail Free card', run: () => submit('use-jail-card') });
  }

  const nextAction = motion === 'ROLLING' ? 'Rolling dice' : motion === 'MOVING' ? 'Moving across the board' :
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
  const rent = selected && getDeedRent(selected);
  const localBalance = local?.money ?? viewer?.money;

  return <>
    <GameplayFeedback online activityNotices localSeat={viewer?.seatOrder} />
    <MatchActivityNotices events={state.activity} matchId={match.matchId} animating={state.animating}
      animatedCardId={animatedCardId} paused={panel !== null || state.syncing || !connected || terminal} />
    <TopHeader onOpenSettings={settings} settingsLabel="Game Settings"
      balance={viewer && localBalance !== undefined ? { value: localBalance, playerKey: viewer.playerId, epoch, title: 'Your cash balance' } : undefined}
      camera={{ mode: cameraMode, toggle: () => setCameraMode(cameraMode === 'top' ? 'isometric' : 'top') }}
      tool={terminal ? undefined : hasManagement ? { label: 'Match options', Icon: DoorOpen, onClick: () => setPanel('match') } :
        viewer?.isBankrupt ? { label: 'Back to lobby', Icon: DoorOpen, onClick: onLobby } : undefined}
      status={<span className="online-connection" data-connected={connected} title="Match connection">
        {state.connection === 'offline' ? <WifiOff size={16} aria-hidden="true" /> : <Wifi size={16} aria-hidden="true" />}
        <span>{connectionLabels[state.connection]}</span>
      </span>} />
    <PlayerSidebar players={rows} epoch={epoch} summary={{ label: turnLabel }} />
    <BottomActionDock actions={actions} cue={cue} roll={{
      enabled: canSubmit('roll-dice'), motion, hint: motion ? nextAction : cue?.text ?? nextAction, run: () => submit('roll-dice'),
    }} onOpenStats={() => setPanel('stats')} onOpenRules={() => setPanel('rules')} />
    <AnimatePresence mode="wait">
      {selected && rent && !terminal && <PropertyCard key={selected.id} space={selected}
        owner={deed ? owner?.name ?? null : undefined} rentRows={rent.rows} rentNote={rent.note} onClose={() => select(null)}>
        {buy && purchase?.id === selected.id && <RoyalButton variant="primary" onClick={() => submit('buy-property')}>
          <Coins size={17} aria-hidden="true" />Buy for {cash(purchase.price ?? 0)}
        </RoyalButton>}
      </PropertyCard>}
    </AnimatePresence>
    <StatsModal isOpen={panel === 'stats' && !terminal} onClose={closePanel} portfolios={panel === 'stats' ?
      summarizePortfolios(players, properties).map(player => ({ ...player, avatar: seatPortraits[player.id] })) : []}>
      <ActivityLog events={state.activity} matchId={match.matchId} layout="embedded" />
    </StatsModal>
    <RulesModal isOpen={panel === 'rules' && !terminal} description="Online · Mini-v1 rules" rules={miniRules} onClose={closePanel} />
    <RoyalPresence>
      {terminal ? <OnlineStandings key="standings" match={match} activity={state.activity} onLobby={onLobby}
        card={match.lastCardResolved?.stateVersion === match.stateVersion ? card : undefined} /> :
        panel === 'match' ? <OnlineMatchOptions key="options" match={match} viewer={viewer}
          canSubmit={canSubmit} submit={submit} onClose={closePanel} onLobby={onLobby} /> : null}
    </RoyalPresence>
  </>;
}
