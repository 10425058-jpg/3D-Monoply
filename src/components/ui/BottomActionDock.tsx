import React from 'react';
import { BarChart3, BookOpen, Dice5, Dice3, Crown, type LucideIcon } from 'lucide-react';
import { sounds } from '../../utils/audio';

export type DockAction = {
  name: string;
  Icon: LucideIcon;
  enabled: boolean;
  primary?: boolean;
  hint: string;
  label?: string;
  run: () => void;
};

export type TurnCue = {
  text: string;
  name?: string;
  color?: string;
  action?: { label: string; enabled: boolean; run: () => void };
};

export function BottomActionDock({ actions, cue, roll, onOpenStats, onOpenRules }: {
  actions: readonly DockAction[];
  cue?: TurnCue;
  roll: { enabled: boolean; motion?: 'ROLLING' | 'MOVING'; hint: string; run: () => void };
  onOpenStats: () => void;
  onOpenRules: () => void;
}) {
  return <footer className="fantasy-dock">
    {cue && <div className="game-turn-cue">
      <div className="turn-cue-status" role="status" aria-atomic="true">
        {cue.color && <i style={{ background: cue.color }} aria-hidden="true" />}{cue.name && <strong>{cue.name}</strong>}<span>{cue.text}</span>
      </div>
      {cue.action && <button className="turn-cue-action" disabled={!cue.action.enabled} onClick={cue.action.run}>{cue.action.label}</button>}
    </div>}
    <nav className="dock-utilities" aria-label="Game information">
      <button className="royal-utility" title="Game Statistics & Portfolio" onClick={() => { sounds.playClick(); onOpenStats(); }}><BarChart3 /><span>Stats</span></button>
      <button className="royal-utility" title="Monopoly Rules & Guide" onClick={() => { sounds.playClick(); onOpenRules(); }}><BookOpen /><span>Rules</span></button>
    </nav>
    <nav className="action-tray" aria-label="Game actions" style={{ '--dock-columns': actions.length } as React.CSSProperties}>
      <span className="dock-crest" aria-hidden="true"><Crown size={20} /></span>
      {actions.map(({ name, Icon, enabled, primary, hint, label, run }) =>
        <button key={name} className={`royal-action dock-action ${primary ? 'is-primary' : ''}`} disabled={!enabled} title={hint}
          aria-label={label} onClick={event => { if (event.detail <= 1) run(); }}>
          <Icon aria-hidden="true" /><span>{name}</span>
        </button>)}
    </nav>
    <div className="dice-controls">
      <button className={`fantasy-roll ${roll.motion ? 'is-rolling' : ''}`} disabled={!roll.enabled} aria-busy={!!roll.motion}
        onClick={roll.run} aria-label={roll.motion ? roll.hint : 'Roll dice'} title={roll.enabled ? 'Roll dice' : roll.hint}>
        <Crown className="roll-crown" size={23} aria-hidden="true" />
        <span className="roll-dice-icons" aria-hidden="true"><Dice5 /><Dice3 /></span>
        <strong>{roll.motion === 'MOVING' ? 'MOVING' : roll.motion ? 'ROLLING' : 'ROLL'}</strong>
      </button>
    </div>
  </footer>;
}
