import React, { useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { useReducedMotion } from '../presentation/useMotionPreferences';
import { expressions, type Expression } from './dialogue';
import { useCompanionPreferences } from './preferences';
import { SeraphinaPortrait, spriteUrl } from './SeraphinaDialogue';
import './seraphina-gallery.css';

const poses = Object.keys(expressions) as Expression[];
const moments: Record<Expression, string> = {
  happy: 'Receiving rent', welcome: 'Starting a match', excited: 'Rolling doubles',
  celebration: 'Buying a deed', proud: 'Upgrading a property', surprised: 'A favorable card',
  dance: 'Opening a heist vault', sad: 'Paying rent', disappointed: 'An unfavorable card',
  worried: 'Running short on cash', shocked: 'A costly loss', crying: 'Losing a match',
  thinking: 'Weighing a purchase', pointing: 'Following a tutorial', determined: 'Recovering after a Shutdown',
  triumphant: 'Winning the match',
};

export default function SeraphinaGallery() {
  const [selected, setSelected] = useState<Expression>('welcome');
  const [playback, setPlayback] = useState(0);
  const reduced = useReducedMotion();
  const { animation } = useCompanionPreferences();
  const animated = !reduced && animation;
  return <main className="seraphina-gallery">
    <div className="seraphina-gallery-inner">
      <a href="#home" className="seraphina-back"><ArrowLeft size={17} aria-hidden="true" /> Main menu</a>
      <header className="seraphina-gallery-header">
        <div>
          <h1>Seraphina</h1>
          <p>Expression gallery</p>
        </div>
        <div className="seraphina-preview" aria-label="Selected expression">
          <SeraphinaPortrait key={`${selected}:${playback}`} pose={selected} animated={animated} />
          <div>
            <h2>{expressions[selected]}</h2>
            <p>{moments[selected]}</p>
            <button type="button" onClick={() => setPlayback(value => value + 1)} disabled={!animated}>
              <Play size={15} aria-hidden="true" /> Replay motion
            </button>
          </div>
        </div>
      </header>
      <ul className="seraphina-pose-list" aria-label="Compare expressions">
        {poses.map(pose => <li key={pose}>
          <button type="button" data-pose={pose} aria-pressed={selected === pose}
            onClick={() => { setSelected(pose); setPlayback(value => value + 1); }}>
            <img src={spriteUrl(pose)} alt="" width="320" height="320" loading="lazy" decoding="async" />
            <strong>{expressions[pose]}</strong>
            <span>{moments[pose]}</span>
          </button>
        </li>)}
      </ul>
    </div>
  </main>;
}
