import React from 'react';
import { ArrowLeftRight, Castle, ClipboardCheck, Disc3, Flag, Gavel, Gift, Hammer, Home, Landmark, Layers, Mail } from 'lucide-react';
import { BOARD_SPACES } from '../data/boardData';
import { DAILY_MISSIONS } from '../data/metaGameData';
import { useGameStore } from '../store/useGameStore';
import { sounds } from '../utils/audio';
import { BottomActionDock } from '../components/ui/BottomActionDock';
import { PlayerSidebar } from '../components/ui/PlayerSidebar';
import { RightActivityNav } from '../components/ui/RightActivityNav';
import { StatsModal, summarizePortfolios } from '../components/ui/StatsModal';
import { TopHeader } from '../components/ui/TopHeader';

export function SoloTopHeader({ onOpenSettings }: { onOpenSettings: () => void }) {
  const active = useGameStore(s => s.players[s.currentPlayerIndex] || s.players[0]);
  const gameId = useGameStore(s => s.gameId);
  const cameraMode = useGameStore(s => s.cameraMode);
  const setCameraMode = useGameStore(s => s.setCameraMode);
  const stars = useGameStore(s => s.metaProgress.stickerStars);
  return <TopHeader onOpenSettings={onOpenSettings} settingsLabel="Game Settings & New Game" stars={stars}
    balance={{ value: active?.money ?? 0, playerKey: active?.id ?? 0, epoch: gameId, title: 'Current player cash balance',
      onClick: () => sounds.playCash() }}
    camera={{ mode: cameraMode, toggle: () => setCameraMode(cameraMode === 'top' ? 'isometric' : 'top') }}
    tool={{ label: 'Inbox & Rewards', Icon: Mail }} />;
}

export function SoloPlayerSidebar() {
  const players = useGameStore(s => s.players);
  const gameId = useGameStore(s => s.gameId);
  const currentPlayerIndex = useGameStore(s => s.currentPlayerIndex);
  const properties = useGameStore(s => s.properties);
  const phase = useGameStore(s => s.turnPhase);
  const pendingTrade = useGameStore(s => s.pendingTrade);
  const raid = useGameStore(s => s.railroadRaid);
  const winner = useGameStore(s => s.winner);
  const upgradeLandmark = useGameStore(s => s.upgradeLandmark);
  const landmarkUpgradeCost = useGameStore(s => s.landmarkUpgradeCost);
  const active = players[currentPlayerIndex] || players[0];
  if (!active) return null;

  const maximumLevel = active.landmarkLevel >= 5;
  const upgradeCost = landmarkUpgradeCost(active.id);
  let upgradeUnavailable = '';
  if (maximumLevel) upgradeUnavailable = 'Maximum landmark level reached.';
  else if (winner || active.isBankrupt) upgradeUnavailable = 'This player cannot upgrade after elimination or match completion.';
  else if (active.isAI) upgradeUnavailable = 'Wait for your own turn to upgrade.';
  else if (pendingTrade || raid || !['PRE_ROLL', 'END_TURN'].includes(phase)) upgradeUnavailable = 'Complete the current action before upgrading.';
  else if (active.money < upgradeCost) upgradeUnavailable = `Requires $${upgradeCost.toLocaleString()} cash.`;

  const rows = players.map((player, index) => {
    const count = Object.values(properties).filter(p => p.ownerId === player.id).length;
    const activeTurn = index === currentPlayerIndex && !player.isBankrupt;
    return {
      ...player,
      status: player.isBankrupt ? 'Bankrupt' : player.inJail ? 'In jail' :
        `${count} ${count === 1 ? 'property' : 'properties'} · ${player.isAI ? 'AI' : 'Player'}`,
      turnBadge: activeTurn ? player.isAI ? 'AI turn' : 'Your turn' : undefined,
    };
  });
  return <PlayerSidebar players={rows} epoch={gameId} summary={{ label: `${active.name}'s turn`, balance: active }}>
    <section className="landmark-upgrade" aria-label={`${active.name}'s landmark`}>
      <div className="landmark-heading"><Castle size={16} aria-hidden="true" /><strong>Landmark · Level {active.landmarkLevel}/5</strong></div>
      <p className="landmark-income">GO income <b>${200 + active.landmarkLevel * 50}</b></p>
      {!maximumLevel && <p>Next level earns ${250 + active.landmarkLevel * 50} on GO (+$50).</p>}
      <button className="royal-action" disabled={!!upgradeUnavailable} aria-describedby="landmark-upgrade-status"
        onClick={event => { if (event.detail <= 1) upgradeLandmark(active.landmarkLevel, active.id); }}>
        {maximumLevel ? 'Maximum level' : `Upgrade for $${upgradeCost.toLocaleString()}`}
      </button>
      <p id="landmark-upgrade-status" role="status">{upgradeUnavailable || 'Available before rolling or at the end of your turn.'}</p>
    </section>
  </PlayerSidebar>;
}

export function SoloActivityNav({ onOpenDaily, onOpenSpin, onOpenAlbum, onOpenMissions }: {
  onOpenDaily: () => void; onOpenSpin: () => void; onOpenAlbum: () => void; onOpenMissions: () => void;
}) {
  const progress = useGameStore(s => s.metaProgress);
  const date = new Date();
  const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const missionsReady = progress.missionDate === today && DAILY_MISSIONS.some(m =>
    !progress.missionClaimed.includes(m.id) && progress.missionProgress[m.stat] >= m.target);
  return <RightActivityNav items={[
    { name: 'Daily', Icon: Gift, action: onOpenDaily, badge: progress.lastDailyClaimDate !== today },
    { name: 'Spin', Icon: Disc3, action: onOpenSpin },
    { name: 'Album', Icon: Layers, action: onOpenAlbum },
    { name: 'Missions', Icon: ClipboardCheck, action: onOpenMissions, badge: missionsReady },
  ]} />;
}

export const SoloActionDock: React.FC<{
  onOpenStats: () => void; onOpenRules: () => void; onOpenTrade: () => void; onOpenAuction: () => void;
  onOpenEvolution: (spaceId: number) => void;
}> = ({ onOpenStats, onOpenRules, onOpenTrade, onOpenAuction, onOpenEvolution }) => {
  const phase = useGameStore(s => s.turnPhase);
  const players = useGameStore(s => s.players);
  const currentIndex = useGameStore(s => s.currentPlayerIndex);
  const properties = useGameStore(s => s.properties);
  const selectedId = useGameStore(s => s.selectedSpaceId);
  const rollDice = useGameStore(s => s.rollDice);
  const buyCurrentProperty = useGameStore(s => s.buyCurrentProperty);
  const endTurn = useGameStore(s => s.endTurn);
  const buildHouse = useGameStore(s => s.buildHouse);
  const toggleMortgage = useGameStore(s => s.toggleMortgage);
  const canBuildHouse = useGameStore(s => s.canBuildHouse);
  const canUpgradeProperty = useGameStore(s => s.canUpgradeProperty);
  const arcade = useGameStore(s => s.ruleset === 'arcade');
  const arcadeLanding = useGameStore(s => s.arcadeLanding);
  const canToggleMortgage = useGameStore(s => s.canToggleMortgage);
  const raid = useGameStore(s => s.railroadRaid);
  const pendingTrade = useGameStore(s => s.pendingTrade);
  const pendingDebt = useGameStore(s => s.pendingDebt);
  const doublesCount = useGameStore(s => s.doublesCount);
  const active = players[currentIndex];
  const tradePlayer = phase === 'DEBT_RESOLUTION' ? players.find(player => player.id === (pendingDebt?.debtorId ?? active?.id)) : active;
  const human = !!active && !active.isAI && !active.isBankrupt;
  const canRoll = human && phase === 'PRE_ROLL' && !raid && !pendingTrade;
  const rolling = phase === 'ROLLING' || phase === 'MOVING';
  const landed = active ? BOARD_SPACES[active.position] : undefined;
  const canBuy = human && phase === 'LANDED_ACTION' && landed?.price !== undefined &&
    properties[landed.id]?.ownerId === null && active.money >= landed.price;
  const canAuction = human && phase === 'LANDED_ACTION' && !!landed?.price && properties[landed.id]?.ownerId === null;
  const canUpgrade = !!(arcade && human && arcadeLanding && canUpgradeProperty(active.id, arcadeLanding.spaceId));
  const selectedStreet = selectedId !== null && BOARD_SPACES[selectedId]?.type === 'property' ? selectedId : null;
  const evolutionId = canUpgrade ? arcadeLanding!.spaceId : selectedStreet ?? arcadeLanding?.spaceId ?? null;
  const canBuild = arcade ? human && evolutionId !== null && !raid && !pendingTrade &&
    ['PRE_ROLL', 'LANDED_ACTION', 'END_TURN'].includes(phase) : selectedId !== null && human && canBuildHouse(active.id, selectedId);
  const canMortgage = human && selectedId !== null && canToggleMortgage(active.id, selectedId);
  const canEnd = human && phase === 'END_TURN' && !raid && !pendingTrade;
  const extraRoll = phase === 'END_TURN' && doublesCount > 0 && !active?.inJail;
  const cardDecision = phase === 'CARD_PENDING' || phase === 'CARD_DRAWN';
  const nextAction = phase === 'ROLLING' ? 'Rolling dice' : phase === 'MOVING' ? 'Moving across the board' :
    cardDecision ? 'Revealing a card' : raid ? 'Railroad bonus' :
    phase === 'LANDED_ACTION' ? 'Reviewing the property' :
    phase === 'END_TURN' ? canUpgrade ? 'Development available' : extraRoll ? 'Doubles · End turn to roll again' : 'End your turn' : 'Ready to roll';
  const showCue = !!active && !canUpgrade && !pendingTrade && !['AUCTION','DEBT_RESOLUTION','GAME_OVER','SETUP'].includes(phase) &&
    (active.isAI || (phase !== 'LANDED_ACTION' && !cardDecision && !(phase === 'PRE_ROLL' && active.inJail)));
  const actions = [
    { name: 'Buy', Icon: Home, enabled: canBuy, primary: canBuy,
      hint: canBuy ? `Buy ${landed?.name} for $${landed?.price}` : 'Land on an unowned property with enough cash to buy',
      run: () => { if (canBuy) { buyCurrentProperty(); } } },
    { name: 'Build', Icon: Hammer, enabled: canBuild, primary: canUpgrade,
      hint: arcade ? 'Open Property Evolution for this street' :
        canBuild ? 'Build on selected property' : 'Select a property in a complete color group with enough cash',
      run: () => {
        if (!canBuild) return;
        if (arcade && evolutionId !== null) onOpenEvolution(evolutionId);
        else if (selectedId !== null) buildHouse(selectedId);
      } },
    { name: 'Mortgage', Icon: Landmark, enabled: canMortgage, primary: false,
      hint: canMortgage ? 'Mortgage or unmortgage selected property' : arcade ?
        'Select an eligible deed. Street development must be at Land before mortgage.' :
        'Select your property; sell group buildings or raise unmortgage funds first',
      run: () => { if (canMortgage && selectedId !== null) { toggleMortgage(selectedId,properties[selectedId].isMortgaged); } } },
    { name: 'Trade', Icon: ArrowLeftRight, enabled: !!tradePlayer && !tradePlayer.isAI && !tradePlayer.isBankrupt && ['PRE_ROLL','LANDED_ACTION','END_TURN','DEBT_RESOLUTION'].includes(phase) && !raid && !pendingTrade, primary: false, hint: 'Trade properties and cash with a rival to raise funds',
      run: () => { sounds.playClick(); onOpenTrade(); } },
    { name: 'Auction', Icon: Gavel, enabled: canAuction, primary: false, hint: canAuction ? 'Auction this unowned property' : 'Land on an unowned property to start an auction',
      run: () => { sounds.playClick(); onOpenAuction(); } },
    { name: 'End Turn', Icon: Flag, enabled: canEnd, primary: canEnd && !canUpgrade, hint: canEnd ? 'Finish your turn' : 'Complete your current action first',
      run: () => { if (canEnd) { sounds.playClick(); endTurn(); } } },
  ];
  return <BottomActionDock actions={actions} onOpenStats={onOpenStats} onOpenRules={onOpenRules}
    cue={showCue ? { color: active.color, name: `${active.name}${active.isAI ? ' · AI' : ''}`, text: nextAction } : undefined}
    roll={{ enabled: canRoll, motion: rolling ? phase : undefined, hint: nextAction, run: () => { if (canRoll) rollDice(); } }} />;
};

export function SoloStatsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const players = useGameStore(s => s.players);
  const properties = useGameStore(s => s.properties);
  const logs = useGameStore(s => s.logs);
  return <StatsModal isOpen={isOpen} onClose={onClose} portfolios={isOpen ? summarizePortfolios(players, properties) : []}>
    {isOpen && <ul className="royal-ledger">{logs.slice(0, 15).map(log =>
      <li key={log.id}><span>{log.message}</span><small>{log.timestamp}</small></li>)}</ul>}
  </StatsModal>;
}
