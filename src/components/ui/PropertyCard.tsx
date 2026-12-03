import React, { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { X, Crown, TrainFront, Zap, Droplets, Castle } from 'lucide-react';
import type { BoardSpace } from '../../types/game';
import { boardSpaceSubtitle } from '../../data/boardData';
import { BOARD_EMBLEMS, tileEnamel } from '../../data/boardHeraldry';
import { sounds } from '../../utils/audio';

const money = (value: number) => `$${value.toLocaleString('en-US')}`;

function PropertyArtwork({ space }: { space: BoardSpace }) {
  const id = useId().replace(/:/g, '');
  const color = tileEnamel(space);
  return <svg className="deed-artwork" viewBox="0 0 320 110" aria-hidden="true">
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="#fff3df" /><stop offset="1" stopColor="#e9d4b4" /></linearGradient></defs>
    <rect width="320" height="110" fill={'url(#' + id + ')'} />
    <path d="M12 19L21 9H299L308 19V91L299 101H21L12 91Z" fill="none" stroke="#b78b45" />
    <path d="M20 25L29 17H291L300 25V85L291 93H29L20 85Z" fill="none" stroke="#d2ae72" />
    <path d="M20 55H117M203 55H300M44 44L55 55L44 66L33 55ZM276 44L287 55L276 66L265 55Z" fill="none" stroke={color} />
    <circle cx="160" cy="55" r="37" fill={color} stroke="#a97739" strokeWidth="2" />
    <circle cx="160" cy="55" r="31" fill="none" stroke="#f9dfad" strokeOpacity=".7" />
    <path d={BOARD_EMBLEMS[space.id]} transform="translate(160 55)" fill="none" stroke="#fff0ca"
      strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

export type DeedRow = [label: string, value: string];

export function PropertyCard({ space, owner, facts, rentRows, rentNote, mortgaged, onClose, children }: {
  space: BoardSpace;
  owner?: string | null;
  facts?: readonly DeedRow[];
  rentRows: readonly DeedRow[];
  rentNote?: string;
  mortgaged?: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const group = boardSpaceSubtitle(space);
  const kind = space.price === undefined ? 'Board space' : 'Title deed';
  const Icon = space.type === 'railroad' ? TrainFront : space.type === 'utility' ? (space.id === 12 ? Zap : Droplets) : Castle;
  return <motion.section className="fantasy-deed" aria-label={space.name + ' ' + kind.toLowerCase()}
    style={{ '--property-color': tileEnamel(space) } as React.CSSProperties}
    initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : 8 }}
    transition={{ duration: reduced ? 0 : 0.18 }} onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
    <div className="deed-crown" aria-hidden="true"><Crown size={21} /></div>
    <button className="deed-close royal-icon" aria-label="Close property card" onClick={() => { sounds.playClick(); onClose(); }}><X size={20} /></button>
    <header className="deed-header"><span>{kind}</span><h2>{space.name}</h2></header>
    <div className="deed-scroll">
      <div className="deed-group"><i />{group}</div>
      <div className="deed-illustration"><PropertyArtwork space={space} /></div>
      <dl className="deed-facts">
        {owner !== undefined && <div><dt>Owner</dt><dd className={owner ? 'has-owner' : ''}>{owner ?? 'Unowned'}</dd></div>}
        {space.price !== undefined && <div><dt>Purchase price</dt><dd>{money(space.price)}</dd></div>}
        {facts?.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        {space.taxAmount !== undefined && <div><dt>Tax due</dt><dd>{money(space.taxAmount)}</dd></div>}
      </dl>
      {rentRows.length > 0 && <div className="deed-rents"><h3><Icon size={18} /> Rent schedule</h3>
        <table aria-label={`${space.name} rent schedule`}><tbody>{rentRows.map(([label, value]) =>
          <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody></table>
        {rentNote && <p>{rentNote}</p>}
      </div>}
      {mortgaged && <p className="deed-warning">Mortgaged · No rent collected</p>}
      <div className="deed-actions">{children}</div>
    </div><div className="deed-footer" aria-hidden="true">◇ ✦ ◇</div>
  </motion.section>;
}
