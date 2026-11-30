import React from 'react';
import { RoyalModal, RoyalPanel, RoyalPresence } from './RoyalUI';
import { CharacterAvatar } from './Avatars';
import { BarChart3 } from 'lucide-react';
import { BOARD_SPACES } from '../../data/boardData';
import { sounds } from '../../utils/audio';
import type { Player, PropertyState } from '../../types/game';

type Portfolio = Pick<Player, 'id' | 'name' | 'money' | 'color'> & {
  deedCount: number; propertyValue: number; avatar?: string;
};

export function summarizePortfolios(players: readonly Player[], properties: Record<number, PropertyState>): Portfolio[] {
  const deeds = Object.values(properties);
  return players.map(({ id, name, money, color }) => {
    const owned = deeds.filter(property => property.ownerId === id);
    const propertyValue = owned.reduce((sum, property) => sum + (BOARD_SPACES[property.spaceId]?.price || 0), 0);
    return { id, name, money, color, deedCount: owned.length, propertyValue };
  });
}

export function StatsModal({ isOpen, portfolios, onClose, children }: {
  isOpen: boolean;
  onClose: () => void;
  portfolios: readonly Portfolio[];
  children: React.ReactNode;
}) {
  return <RoyalPresence>{isOpen && <RoyalModal title="Empire Statistics" icon={BarChart3} size="large" dismissOnBackdrop
    onClose={() => { sounds.playClick(); onClose(); }} closeLabel="Close statistics">
    <h3>Player portfolios</h3>
    <div className="portfolio-grid">{portfolios.map(player => (
      <RoyalPanel key={player.id}><h3><CharacterAvatar character={player.avatar ?? player.name} color={player.color} size={38} />{player.name}</h3>
        <dl className="royal-facts"><div><dt>Net worth</dt><dd>${(player.money + player.propertyValue).toLocaleString()}</dd></div>
          <div><dt>Cash</dt><dd>${player.money.toLocaleString()}</dd></div>
          <div><dt>{player.deedCount} properties</dt><dd>${player.propertyValue.toLocaleString()}</dd></div></dl>
      </RoyalPanel>
    ))}</div>
    <h3>Recent game events</h3>
    {children}
  </RoyalModal>}</RoyalPresence>;
}
