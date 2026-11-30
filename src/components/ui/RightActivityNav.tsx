import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { sounds } from '../../utils/audio';

export function RightActivityNav({ items }: {
  items: readonly { name: string; Icon: LucideIcon; action: () => void; badge?: boolean }[];
}) {
  if (items.length === 0) return null;
  return <nav className="fantasy-shortcuts" aria-label="City activities">{items.map(({ name, Icon, action, badge }) =>
    <button className="royal-shortcut" key={name} aria-label={name} aria-describedby={badge ? `reward-${name}` : undefined} onClick={() => { sounds.playClick(); action(); }}>
      <Icon aria-hidden="true" /><span>{name}</span>{badge && <><i className="reward-dot" aria-hidden="true" /><span className="sr-only" id={`reward-${name}`}>Reward available</span></>}
    </button>)}</nav>;
}
