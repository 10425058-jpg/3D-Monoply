import React, { useState } from 'react';
import { Users, Crown, ChevronDown, Castle } from 'lucide-react';
import { CharacterAvatar } from './Avatars';
import { sounds } from '../../utils/audio';
import { BalanceText } from './BalanceText';

export type SidebarPlayer = {
  id: string | number;
  name: string;
  avatar?: string;
  color: string;
  money: number;
  status: string;
  isBankrupt: boolean;
  inJail: boolean;
  turnBadge?: string;
};

export function PlayerSidebar({ players, epoch, summary, children }: {
  players: readonly SidebarPlayer[];
  epoch?: number;
  summary: { label: string; balance?: { id: string | number; money: number } };
  children?: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return <aside className={`fantasy-players royal-panel ${expanded ? 'is-expanded' : ''}`} aria-label="Players">
    <button className="players-collapse" aria-expanded={expanded} aria-controls="kingdom-players"
      onClick={() => { sounds.playClick(); setExpanded(v => !v); }}>
      <Crown size={17} /><span>{summary.label}</span>
      {summary.balance && <BalanceText key={summary.balance.id} value={summary.balance.money} epoch={epoch} />}
      <ChevronDown size={15} />
    </button>
    <div className="players-content" id="kingdom-players">
      <div className="panel-heading"><Users size={18} /><h2>Players</h2><span>{players.filter(p => !p.isBankrupt).length}/{players.length}</span></div>
      {children}
      <div className="kingdom-player-list">{players.map(player => {
        const activeTurn = !!player.turnBadge;
        return <article key={player.id} className={`kingdom-player ${activeTurn ? 'is-active' : ''} ${player.isBankrupt ? 'is-bankrupt' : ''} ${player.inJail ? 'is-jailed' : ''}`}
          aria-current={activeTurn ? 'true' : undefined} style={{ '--player-color': player.color } as React.CSSProperties}>
          <div className="player-portrait"><CharacterAvatar character={player.avatar ?? player.name} color={player.color} size={48} hasCrown={activeTurn} /></div>
          <div className="player-details"><div className="player-name">{player.name}{activeTurn && <Crown size={13} />}</div>
            <BalanceText value={player.money} epoch={epoch} className="player-money" />
            <span className="player-status">{player.status}</span>
          </div>
          {activeTurn && <span className="turn-badge">{player.turnBadge}</span>}
        </article>;
      })}</div>
      <div className="panel-seal" aria-hidden="true"><span /> <Castle size={19} /> <span /></div>
    </div>
  </aside>;
}
