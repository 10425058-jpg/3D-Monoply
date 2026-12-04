import React from 'react';
import { RoyalButton } from './RoyalUI';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronRight, Coins, Crown, Hammer, MapPin, X } from 'lucide-react';
import { ARCADE_STAGES, arcadeLevel, arcadeNextLevel, arcadeRent, arcadeUpgradeCost } from '../../game/arcadeRules';
import type { ArcadeLevel, BoardSpace, Player, PropertyState } from '../../types/game';
import { boardSpaceSubtitle } from '../../data/boardData';
import { tileEnamel } from '../../data/boardHeraldry';
import './property-evolution.css';

const stages = [0, 1, 2, 3] as const;
const money = (amount: number) => `$${amount.toLocaleString('en-US')}`;
const stageLabel = (level: ArcadeLevel) => `Level ${level} · ${ARCADE_STAGES[level].name}`;

export function PropertyEvolution({ space, state, owner, onClose, status, rent, purchasePending, canBuy, canPass = true,
  canUpgrade, onBuy, onPass, onUpgrade, children }: {
  space: BoardSpace; state?: PropertyState; owner?: Player; onClose: () => void;
  status?: string; rent: number; purchasePending: boolean; canBuy: boolean; canPass?: boolean; canUpgrade: boolean;
  onBuy: () => void; onPass: () => void; onUpgrade: () => void; children?: React.ReactNode;
}) {
  const level = arcadeLevel(state);
  const next = arcadeNextLevel(level);
  const cost = next === undefined ? 0 : arcadeUpgradeCost(space, next);
  const reduced = useReducedMotion();
  const previewPath = new URL(`${import.meta.env.BASE_URL}assets/royal-developments/${space.colorGroup}`, document.baseURI).href;
  const colors = { '--property-color': tileEnamel(space), '--development-owner': owner?.color } as React.CSSProperties;
  return <motion.section className="fantasy-deed property-evolution" aria-label={`Property Evolution for ${space.name}`} style={colors}
    initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : 8 }}
    transition={{ duration: reduced ? 0 : .18 }} onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
    <span className="deed-crown" aria-hidden="true"><Crown size={21} /></span>
    <button type="button" className="deed-close royal-icon" aria-label="Close property evolution" onClick={onClose}><X size={20} /></button>
    <header className="deed-header evolution-header">
      <h2>{space.name}</h2>
      <div><span><MapPin size={17} aria-hidden="true" />{boardSpaceSubtitle(space)}</span><strong>{owner ? stageLabel(level) : 'Unowned'}</strong></div>
    </header>
    <div className="deed-scroll evolution-scroll">
      <ol className="evolution-stages">
        {stages.map((stage, i) => {
          const entry = ARCADE_STAGES[stage];
          const current = !!owner && stage === level;
          return <li key={stage} aria-current={current ? 'step' : undefined} data-stage={entry.name.toLowerCase()}>
            {i > 0 && <ChevronRight className="evolution-arrow" size={16} aria-hidden="true" />}
            <span className="evolution-stage-art" style={owner ? {
              '--development-mask': `url("${previewPath}-${stage}-owner.webp")`,
            } as React.CSSProperties : undefined}>
              <img src={`${previewPath}-${stage}.webp`} alt="" width={320} height={280} />
            </span>
            <div className="evolution-stage-name"><small>Level {stage}</small><strong>{entry.name}</strong></div>
            <p>{entry.description}</p>
            <span className="evolution-stage-rent">{money(arcadeRent(space, stage))} rent</span>
          </li>;
        })}
      </ol>
      {owner && <dl className="evolution-facts">
        <div><dt>Owner</dt><dd>{owner.name}</dd></div>
        <div><dt>Purchase price</dt><dd>{money(space.price ?? 0)}</dd></div>
        <div><dt>Current rent</dt><dd>{money(rent)}</dd></div>
        {next !== undefined && <div><dt>Next upgrade cost</dt><dd>{money(cost)}</dd></div>}
        {next !== undefined && <div><dt>Next rent</dt><dd>{money(arcadeRent(space, next))}</dd></div>}
      </dl>}
    </div>
    <footer className="evolution-footer">
      {status && <p>{status}</p>}
      {purchasePending && <div className="evolution-purchase-actions">
        <RoyalButton variant="primary" className="is-primary" disabled={!canBuy} onClick={onBuy}>
          <Coins size={17} aria-hidden="true" />Buy land for {money(space.price!)}
        </RoyalButton>
        <RoyalButton variant="secondary" disabled={!canPass} onClick={onPass}>Decline purchase</RoyalButton>
      </div>}
      {!!owner && next !== undefined && <RoyalButton variant="primary" className="is-primary" disabled={!canUpgrade} onClick={onUpgrade}><Hammer size={19} aria-hidden="true" />Upgrade to {ARCADE_STAGES[next].name} · {money(cost)}</RoyalButton>}
      {children}
    </footer>
  </motion.section>;
}
