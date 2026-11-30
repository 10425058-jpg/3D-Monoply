import React from 'react';
import { Banknote, Camera, Crown, Gem, Settings, type LucideIcon } from 'lucide-react';
import { sounds } from '../../utils/audio';
import { AudioControls } from './AudioControls';
import { BalanceText } from './BalanceText';

type HeaderProps = {
  balance?: { value: number; playerKey: string | number; epoch?: number; title: string; onClick?: () => void };
  stars?: number;
  camera: { mode: string; toggle: () => void };
  tool?: { label: string; Icon: LucideIcon; onClick?: () => void };
  status?: React.ReactNode;
  onOpenSettings: () => void;
  settingsLabel: string;
};

export function TopHeader({ balance, stars, camera, tool, status, onOpenSettings, settingsLabel }: HeaderProps) {
  const CashPill = balance?.onClick ? 'button' : 'div';
  return <header className="fantasy-header">
    <div className="kingdom-brand"><Crown aria-hidden="true" /><div><strong>3D MONOPOLY</strong>
      <span>MINIATURE CITY EDITION</span></div></div>
    <div className="resource-bar">
      {balance && <CashPill className="resource-pill" role={balance.onClick ? undefined : 'group'} onClick={balance.onClick} title={balance.title}
        aria-label={`Cash balance: $${balance.value.toLocaleString()}`}>
        <Banknote aria-hidden="true" /><BalanceText as="span" key={balance.playerKey} value={balance.value}
          epoch={balance.epoch} className="resource-value" />
      </CashPill>}
      {stars !== undefined && <button className="resource-pill stars" onClick={() => sounds.playPurchase()} title="Sticker stars"
        aria-label={`Sticker stars: ${stars}`}><Gem aria-hidden="true" /><span className="resource-value">{stars}</span><small>Stars</small></button>}
      {status}
      <button className="royal-icon camera-toggle" onClick={() => { sounds.playClick(); camera.toggle(); }}
        title={camera.mode === 'top' ? 'Switch to 3D Isometric View' : 'Switch to Top-Down View'} aria-label="Toggle overhead camera"><Camera /></button>
      {tool && <button className="royal-icon" onClick={() => { sounds.playClick(); tool.onClick?.(); }} title={tool.label} aria-label={tool.label}><tool.Icon /></button>}
      <AudioControls compact />
      <button className="royal-icon" onClick={() => { sounds.playClick(); onOpenSettings(); }}
        title={settingsLabel} aria-label={settingsLabel}><Settings /></button>
    </div>
  </header>;
}
