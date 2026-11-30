import React from 'react';
import { CharacterAvatar } from './Avatars';

export function FinalStandings({ label, rows }: {
  label: string;
  rows: readonly { id: string | number; name: string; avatar?: string; color: string; details: string; rank?: number }[];
}) {
  return <ul className="solo-results" aria-label={label}>{rows.map(row =>
    <li key={row.id}><strong><CharacterAvatar character={row.avatar ?? row.name} color={row.color} size={32} />
      {row.rank !== undefined ? `${row.rank}. ${row.name}` : row.name}</strong><span>{row.details}</span></li>
  )}</ul>;
}
