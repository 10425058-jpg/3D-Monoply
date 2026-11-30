import { RoyalButton, RoyalModalsEnabled, RoyalPresence } from '../components/ui/RoyalUI';
import React, { useEffect, useState } from 'react';
import { ArrowRight, Dice5, DoorOpen, RefreshCw, Settings2, Trophy, Users, Wifi, X } from 'lucide-react';
import { useStore } from 'zustand';
import { Scene3D } from '../components/3d/Scene3D';
import { SceneStoreProvider, useSceneState } from '../presentation/SceneStore';
import { PresentationProvider } from '../presentation/PresentationProvider';
import { GameplayFeedback, VictoryCelebration } from '../components/ui/GameplayFeedback';
import { BalanceText } from '../components/ui/BalanceText';
import { ActivityLog, MatchActivityNotices } from '../components/ui/ActivityLog';
import { BOARD_SPACES } from '../data/boardData';
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS } from '../data/cardsData';
import { Brand, Busy, Dialog, ErrorNotice, cash, tokenNames, useSession, type Quality } from './components';
import type { OnlineController } from './onlineController';
import type { ActionName } from './types';
import { sounds } from '../utils/audio';
import { GameSceneBoundary, GameStartupOverlay, useGameStartup } from '../loading/GameStartup';
import '../app-ui.css';
import '../fantasy-hud.css';
import '../game-effects.css';

const labels: Record<ActionName, string> = { 'roll-dice': 'Roll dice', 'buy-property': 'Buy property', 'decline-property': 'Pass on property', 'end-turn': 'End turn', 'pay-jail-bail': 'Pay $50 bail', 'use-jail-card': 'Use jail card', forfeit: 'Forfeit', 'forfeit-player': 'Forfeit absent player', abandon: 'Abandon match' };
const cards = new Map([...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS].map(card => [card.id, card]));
export function OnlineMatch({ controller, quality, settings, onLobby }: { controller: OnlineController; quality: Quality; settings: () => void; onLobby: () => void }) {
  const state = useStore(controller.state); const auth = useSession(); const match = state.match;
  const selectedId = useSceneState(s => s.selectedSpaceId); const select = useSceneState(s => s.selectSpace);
  const speed = useSceneState(s => s.gameSpeed);
  const scenePlayers = useSceneState(s => s.players);
  const sceneProperties = useSceneState(s => s.properties);
  const sceneEpoch = useSceneState(s => s.gameId);
  const presentationPhase = useSceneState(s => s.turnPhase);
  const startup = useGameStartup(`online-${match?.matchId}`, quality, { players: scenePlayers, properties: sceneProperties });
  const animatedCardId = useSceneState(s => s.committedEffects?.find(effect => effect.kind === 'card')?.activityId);
  const [confirm, setConfirm] = useState<{ action: ActionName; target?: string } | null>(null);
  const [playersOpen, setPlayersOpen] = useState(() => window.innerWidth > 760);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)');
    const resize = () => setPlayersOpen(!query.matches);
    query.addEventListener('change', resize); return () => query.removeEventListener('change', resize);
  }, []);
  if (!match) return <main className="city-shell"><Busy text="Rejoining the city…" /><ErrorNotice message={state.error} /><button className="city-button outline" onClick={onLobby}>Back to lobby</button></main>;
  const active = match.players.find(p => p.playerId === match.currentPlayerId);
  const viewer = match.players.find(p => p.userId === auth.user?.id);
  const terminal = match.status === 'FINISHED' || match.status === 'ABANDONED';
  const selected = selectedId === null ? null : BOARD_SPACES[selectedId];
  const owner = match.players.find(p => p.playerId === match.properties.find(p => p.spaceId === selectedId)?.ownerPlayerId);
  const card = match.lastCardResolved ? cards.get(match.lastCardResolved.cardId) : null;
  const disabled = !startup.revealed || !!state.pending || state.animating || state.syncing || !!state.uncertain || state.connection !== 'connected';
  const actions = match.allowedActions.filter(a => !['forfeit', 'forfeit-player', 'abandon'].includes(a));
  const purchase = match.pendingPurchaseSpaceId === null ? null : BOARD_SPACES[match.pendingPurchaseSpaceId];
  const cue = state.syncing ? 'Synchronizing game state' : state.pending ? 'Waiting for the server' :
    state.animating ? presentationPhase === 'ROLLING' ? 'Rolling dice' : 'Moving across the board' :
    terminal ? 'Match complete' : match.status === 'PAUSED' ? 'Match paused' :
    match.currentPlayerId === viewer?.playerId ?
      match.turnPhase === 'PRE_ROLL' ? viewer?.inJail ? 'Choose how to leave Jail' : match.pendingExtraRoll ? 'Doubles · Roll again' : 'Your roll' :
      match.turnPhase === 'LANDED_ACTION' ? 'Choose whether to buy' : 'End your turn' : `${active?.username ?? 'The active player'} is playing`;
  const hud = startup.ready && <RoyalModalsEnabled.Provider value={startup.revealed}>
    <GameplayFeedback online activityNotices localSeat={viewer?.seatOrder} />
    <MatchActivityNotices events={state.activity} matchId={match.matchId} layout="online"
      animating={state.animating} animatedCardId={animatedCardId} paused={!!confirm || state.syncing || state.connection !== 'connected' || (terminal && !state.animating)} />
    <header className="city-match-header"><Brand /><div className="city-match-turn"><span className="city-eyebrow">ONLINE · MINI-V1 · TURN {match.turnNumber}</span>
      <strong>{terminal && !state.animating ? 'Match complete' : match.status === 'PAUSED' ? 'Game paused' : `${active?.username ?? 'Player'}’s turn`}</strong>
      <span className="city-game-cue" role="status">{cue}</span></div><span className={`city-connection ${state.connection}`} role="status"><Wifi size={17} />{state.syncing || state.connection !== 'connected' ? state.connection === 'offline' ? 'Offline' : 'Reconnecting…' : 'Connected'}</span><button className="city-icon" onClick={settings} aria-label="Settings"><Settings2 /></button></header>
    <details className="city-match-players" open={playersOpen} onToggle={event => setPlayersOpen(event.currentTarget.open)}><summary><Users size={18} />Players <span>{match.players.length}</span></summary><div>{[...match.players].sort((left, right) => left.seatOrder - right.seatOrder).map(p => {
      const shown = scenePlayers.find(player => player.id === p.seatOrder) ?? p;
      return <article className={`city-match-player ${p.playerId === match.currentPlayerId ? 'active' : ''} ${shown.isBankrupt ? 'eliminated' : ''}`} aria-current={p.playerId === match.currentPlayerId ? 'true' : undefined} key={p.playerId}>
      <span className="city-avatar" style={{ background: p.color }}>{p.username[0].toUpperCase()}</span><div><strong>{p.username}{p.userId === auth.user?.id ? ' (you)' : ''}</strong><BalanceText as="b" value={shown.money} epoch={sceneEpoch} /><small>{tokenNames[p.token]} · {Object.values(sceneProperties).filter(v => v.ownerId === p.seatOrder).length} properties{shown.inJail ? ' · In Jail' : ''}</small><span>{shown.isBankrupt ? 'Eliminated' : p.connectionStatus === 'DISCONNECTED' ? 'Disconnected' : p.playerId === match.currentPlayerId ? 'Taking a turn' : 'Waiting'}</span></div></article>;
    })}</div></details>
    {(state.connection !== 'connected' || match.status === 'PAUSED') && !terminal && <aside className="city-reconnect" role="status"><RefreshCw className="city-spin" size={23} /><div><strong>{state.connection !== 'connected' ? 'Finding our way back…' : 'Waiting for friends to reconnect'}</strong><p>Your last committed state is safe on the server. {match.status === 'PAUSED' ? 'The same game resumes when everyone returns.' : 'We’ll continue as soon as the connection returns.'}</p></div><button className="city-link" onClick={() => void controller.reconcile()}>Refresh</button></aside>}
    {selected && !terminal && <aside className="city-inspector"><button className="city-icon" aria-label="Close property" onClick={() => select(null)}><X size={17} /></button><span className="city-eyebrow">AROUND THE BOARD</span><h2 style={{ borderTopColor: selected.colorHex }}>{selected.name}</h2><p>{selected.price ? `${cash(selected.price)} · ${owner?.username ?? 'Unowned'}` : selected.type.replace(/_/g, ' ')}</p>{selected.rent && <small>Base rent {cash(selected.rent[0])}</small>}</aside>}
    <aside className="city-match-tools">{match.allowedActions.includes('forfeit') && <button className="city-link" disabled={disabled} onClick={() => setConfirm({ action: 'forfeit' })}><DoorOpen size={16} />Forfeit</button>}{viewer?.isBankrupt && <button className="city-link" onClick={onLobby}>Back to lobby</button>}</aside>
    <section className="city-online-dock" aria-label="Your actions"><ErrorNotice message={state.error} />
      {state.uncertain && <div className="city-info" role="status">Waiting to confirm your last action.<button className="city-link" disabled={!!state.pending || state.syncing || state.connection !== 'connected'} onClick={() => void controller.act(state.uncertain!.action, {}, true)}>Retry {labels[state.uncertain.action]}</button></div>}
      {card && !state.animating && <details className="city-last-card" key={`${card.id}-${match.lastCardResolved?.stateVersion}`} open data-deck={card.deck}><summary>{card.deck === 'chance' ? 'Chance' : 'Community Chest'} · {card.title}</summary><p>{card.description}</p></details>}
      {purchase && !disabled && viewer?.playerId === match.currentPlayerId && <p className="city-purchase-cue"><strong>{purchase.name}</strong> · {cash(viewer.money - (purchase.price ?? 0))} after purchase</p>}
      <div className="city-dock-inner"><div className="city-dice-result"><Dice5 size={26} aria-hidden="true" /><div>
        <strong>{presentationPhase === 'ROLLING' ? 'Rolling' : match.dice ? `${match.dice.values.join(' + ')} = ${match.dice.total}` : 'Roll dice'}</strong>
        <small>{match.dice && presentationPhase !== 'ROLLING' ? 'Server result' : 'Dice'}</small>
      </div><button type="button" className="city-playback-speed" aria-label="Fast playback" aria-pressed={speed === 2}
        onClick={() => { sounds.playClick(); controller.presenter.setSpeed(speed === 1 ? 2 : 1); }}>{speed}×</button></div>
      <div className="city-dock-actions">{actions.length ? actions.map(action => <button className={`city-button ${action === 'roll-dice' ? 'gold' : action === 'decline-property' ? 'outline' : 'blue'}`} key={action} disabled={disabled}
        onClick={() => { sounds.playClick(); void controller.act(action, { ...(['buy-property', 'decline-property'].includes(action) ? { spaceId: match.pendingPurchaseSpaceId! } : {}), ...(action === 'use-jail-card' ? { cardId: viewer?.heldJailCardIds[0] } : {}) }); }}>
        {state.pending === action ? 'One moment…' : labels[action]}{action === 'buy-property' && purchase ? ` · ${cash(purchase.price ?? 0)}` : ''}</button>) : <span className="city-waiting-action">{cue}</span>}</div></div>
      {match.allowedActions.includes('forfeit-player') && <div className="city-host-actions"><label>Disconnected player<select id="absent-player">{match.players.filter(p => p.playerId !== viewer?.playerId && !p.isBankrupt && p.connectionStatus === 'DISCONNECTED').map(p => <option value={p.playerId} key={p.playerId}>{p.username}</option>)}</select></label><button className="city-link" disabled={disabled} onClick={() => setConfirm({ action: 'forfeit-player', target: (document.getElementById('absent-player') as HTMLSelectElement).value })}>Forfeit absent player</button></div>}
      {match.allowedActions.includes('abandon') && <button className="city-link" disabled={disabled} onClick={() => setConfirm({ action: 'abandon' })}>Abandon paused match</button>}
    </section>
    <RoyalPresence>{confirm && !terminal && <Dialog key="confirm" danger title={confirm.action === 'forfeit' ? 'Leave this adventure?' : confirm.action === 'abandon' ? 'End the match for everyone?' : 'Remove the absent player?'} onClose={() => setConfirm(null)}><p>{confirm.action === 'forfeit' ? 'You’ll forfeit your cash and properties. The other players can continue.' : confirm.action === 'abandon' ? 'This paused match will end without a winner.' : 'The server will check the player’s disconnect grace period before forfeiting them.'}</p><div className="city-dialog-actions"><RoyalButton onClick={() => setConfirm(null)}>Keep playing</RoyalButton><RoyalButton variant="danger" onClick={() => { void controller.act(confirm.action, confirm.target ? { targetPlayerId: confirm.target } : {}); setConfirm(null); }}>{labels[confirm.action]}</RoyalButton></div></Dialog>}</RoyalPresence>
    <RoyalPresence>{terminal && !state.animating && <Dialog key="standings" result title={match.status === 'ABANDONED' ? 'Match abandoned' : 'Final standings'} onClose={onLobby}><div className="city-results"><Trophy size={55} aria-hidden="true" /><h2>{match.status === 'ABANDONED' ? 'This match has ended.' : `${match.players.find(p => p.playerId === match.winnerPlayerId)?.username} wins!`}</h2>
      <VictoryCelebration />
      {match.status === 'FINISHED' && <p>{match.finishReason === 'TURN_LIMIT' ? 'Highest net worth after 80 completed turns' : 'Last player standing'}</p>}
      {card && match.lastCardResolved?.stateVersion === match.stateVersion &&
        <p><strong>{card.deck === 'chance' ? 'Chance' : 'Community Chest'} · {card.title}</strong><br />{card.description}</p>}
      {match.standings?.map(row => <div className="city-result-row" key={row.playerId}><strong>{row.rank}. {match.players.find(p => p.playerId === row.playerId)?.username}</strong><span>{cash(row.netWorth)} net · {cash(row.money)} cash · {match.properties.filter(p => p.ownerPlayerId === row.playerId).length} deeds</span></div>)}
      <ActivityLog events={state.activity} matchId={match.matchId} layout="results" />
      <RoyalButton variant="primary" onClick={onLobby}>Back to lobby<ArrowRight size={18} /></RoyalButton></div></Dialog>}</RoyalPresence>
  </RoyalModalsEnabled.Provider>;

  return <>
    <main className="city-match" ref={element => { if (element) element.inert = !startup.revealed; }}>
      <div className="world-layer">
        <GameSceneBoundary key={startup.attempt} report={startup.report}>
          <Scene3D quality={quality} mount={startup.mount} frameAttempt={startup.frameAttempt} />
        </GameSceneBoundary>
      </div>
      <div className="city-match-vignette" />
      {hud}
    </main>
    <GameStartupOverlay startup={startup} onExit={onLobby} exitLabel="Back to lobby" />
  </>;
}

/** Loaded only after an authorized REST snapshot confirms the server match. */
export default function OnlineMatchScreen(props: { controller: OnlineController; quality: Quality; settings: () => void; onLobby: () => void }) {
  useEffect(() => {
    props.controller.setSpaceNames(new Map(BOARD_SPACES.map(space => [space.id, space.name])), id => cards.get(id));
    return () => props.controller.setSpaceNames(null);
  }, [props.controller]);
  return <SceneStoreProvider value={props.controller.presenter.store}><PresentationProvider><OnlineMatch {...props} /></PresentationProvider></SceneStoreProvider>;
}
