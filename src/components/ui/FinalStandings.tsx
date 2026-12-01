import React from 'react';
import { CharacterAvatar } from './Avatars';
import type { NetWorth } from '../../../backend/src/game/core/game/netWorth';

const finance: readonly [keyof NetWorth, string][] = [
  ['cash', 'Cash'], ['deeds', 'Deeds'], ['development', 'Development'], ['landmark', 'Landmark'],
  ['mortgages', 'Mortgages'], ['debt', 'Debt'],
];

export function FinalStandings({ label, rows }: {
  label: string;
  rows: readonly { id: string | number; name: string; avatar?: string; color: string; details: string; rank?: number; equity?: NetWorth }[];
}) {
  return <ul className="solo-results" aria-label={label}>{rows.map(row =>
    <li key={row.id}><strong><CharacterAvatar character={row.avatar ?? row.name} color={row.color} size={32} />
      {row.rank !== undefined ? `${row.rank}. ${row.name}` : row.name}</strong><span>{row.details}</span>
      {row.equity && <dl className="v15-net-worth">{finance.map(([key, title]) => <div key={key}>
        <dt>{title}</dt><dd>{['mortgages', 'debt'].includes(key) && row.equity![key] > 0 ? '−' : ''}${row.equity![key].toLocaleString('en-US')}</dd>
      </div>)}</dl>}
    </li>
  )}</ul>;
}
