import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Box, Check, ChevronRight, Crown, Dice5, Image, Layers3, Sparkles } from 'lucide-react';
import { useReducedMotion } from '../presentation/useMotionPreferences';
import { MiniatureCityWordmark } from '../menu/MainMenu';
import loadingArtwork from '../assets/loading-kingdom.webp';
import './loading-screen.css';

export { loadingArtwork };
export const LOADING_TIMEOUT = 60_000;

const steps = [
  { id: 'initialize', label: 'Initialize', icon: Box },
  { id: 'assets', label: 'Load assets', icon: Image },
  { id: 'scene', label: 'Build scene', icon: Layers3 },
  { id: 'warmup', label: 'Warm up', icon: Sparkles },
  { id: 'frame', label: 'First frame', icon: Dice5 },
] as const;
export type LoadingPhase = typeof steps[number]['id'] | 'ready';

const tips = [
  'Select a tile to inspect its deed, rent, and owner.',
  'Unowned streets can earn rent once you buy them.',
  'Drag the board to orbit. Scroll or pinch to zoom.',
  'Passing GO earns $200 in base salary.',
];

export function LoadingScreen({ phase = 'initialize', progress = 0, status = 'Opening your 3D city…',
  issue, onRetry, retryLabel = 'Retry', onContinue, onExit, exitLabel = 'Main menu', onRevealed }: {
  phase?: LoadingPhase;
  progress?: number;
  status?: string;
  issue?: string;
  onRetry?: () => void;
  retryLabel?: string;
  onContinue?: () => void;
  onExit: () => void;
  exitLabel?: string;
  onRevealed?: () => void;
}) {
  const reduced = useReducedMotion();
  const headingId = useId();
  const ready = phase === 'ready';
  const [tip, setTip] = useState(0);
  const revealedRef = useRef(false);
  const completeReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    onRevealed?.();
  }, [onRevealed]);
  useEffect(() => {
    if (!ready) revealedRef.current = false;
  }, [ready]);
  useLayoutEffect(() => {
    if (ready && reduced) completeReveal();
  }, [ready, reduced, completeReveal]);
  useEffect(() => {
    if (!ready || reduced) return;
    // Fallback if the 500ms CSS reveal animation is skipped or interrupted during
    // a backgrounded tab, rapid restart, or multi-tab reload.
    const timer = window.setTimeout(completeReveal, 750);
    return () => window.clearTimeout(timer);
  }, [ready, reduced, completeReveal]);
  useEffect(() => {
    if (ready || issue || reduced) return;
    const rotation = window.setInterval(() => setTip(index => (index + 1) % tips.length), 6200);
    return () => window.clearInterval(rotation);
  }, [ready, issue, reduced]);

  if (ready && reduced) return null;
  const active = ready ? steps.length : steps.findIndex(step => step.id === phase);
  return <section className="kingdom-loading" data-phase={phase} aria-hidden={ready || undefined}
    aria-labelledby={headingId}
    onAnimationEnd={event => {
      if (ready && event.target === event.currentTarget && event.animationName === 'kingdom-loading-reveal') completeReveal();
    }}>
    <img className="kingdom-loading-art" src={loadingArtwork} alt="" fetchPriority="high" decoding="async" width="1600" height="900" />
    <div className="kingdom-loading-shade" aria-hidden="true" />
    <div className="kingdom-loading-frame" aria-hidden="true"><i /><i /><i /><i /></div>
    <div className="kingdom-loading-particles" aria-hidden="true">{[9, 19, 32, 49, 63, 77, 85, 94].map((left, index) =>
      <i key={left} style={{ left: `${left}%`, animationDelay: `${-index * 1.8}s` }} />)}</div>
    <header className="kingdom-loading-crest">
      <span aria-hidden="true"><Crown size={28} strokeWidth={1.6} /></span>
      <MiniatureCityWordmark />
      <p>Fantasy Edition</p>
    </header>
    <div className="kingdom-loading-panel">
      <h2 id={headingId}><Dice5 aria-hidden="true" />{issue ? 'Loading interrupted' : ready ? 'City ready' : 'Loading…'}<Dice5 aria-hidden="true" /></h2>
      <p className="kingdom-loading-status" role={issue ? 'alert' : 'status'}>{issue ?? status}</p>
      <div className="kingdom-loading-progress" role="progressbar" aria-label="Game loading"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <div style={{ transform: `scaleX(${progress / 100})` }} />
        <span>{progress}%</span>
      </div>
      <ol className="kingdom-loading-steps" aria-label="Loading stages">
        {steps.map(({ id, label, icon: Icon }, index) => <li key={id} data-complete={index < active || undefined}
          aria-current={index === active ? 'step' : undefined}>
          <span className="kingdom-loading-step-icon"><Icon aria-hidden="true" />
            {index < active && <Check className="kingdom-loading-check" aria-label="Complete" />}</span>
          <span>{label}</span>
          {index < steps.length - 1 && <ChevronRight className="kingdom-loading-chevron" aria-hidden="true" />}
        </li>)}
      </ol>
      <div className="kingdom-loading-footer">
        {!issue && <p className="kingdom-loading-tip" key={tip}><Sparkles aria-hidden="true" />{tips[tip]}</p>}
        {!ready && <div className="kingdom-loading-actions">
          {issue && onRetry && <button type="button" onClick={onRetry}>{retryLabel}</button>}
          {issue && onContinue && <button type="button" onClick={onContinue}>Use fallback scenery</button>}
          <button type="button" className="kingdom-loading-exit" onClick={onExit}>{exitLabel}</button>
        </div>}
      </div>
    </div>
  </section>;
}
