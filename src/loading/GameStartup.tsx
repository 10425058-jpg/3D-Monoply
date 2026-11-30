import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useMotionPreferences } from '../presentation/useMotionPreferences';
import type { GraphicsQuality } from './graphicsQuality';
import { LoadingScreen, LOADING_TIMEOUT, type LoadingPhase } from './LoadingScreen';
import { SceneAssetPreloader, retrySceneAssets, useSceneAssetStatus } from './SceneAssetPreloader';
import { requiredSceneAssets, type SceneAsset, type SceneAssetState } from './sceneAssets';

export type FrameStage = 'warmup' | 'frame' | 'ready' | 'error';
export type SceneFrameAttempt = { id: string; report: (stage: FrameStage) => void };
const COMPLETE_ASSETS: SceneAsset[] = [];

export function useGameStartup(gameKey: string, quality: GraphicsQuality, { players, properties, ruleset }: SceneAssetState) {
  const [attempt, setAttempt] = useState(0);
  const [readyKey, setReadyKey] = useState('');
  const [revealedKey, setRevealedKey] = useState('');
  const [acceptedFailures, setAcceptedFailures] = useState<ReadonlySet<string>>(() => new Set());
  const [timeoutKey, setTimeoutKey] = useState('');
  const [frame, setFrame] = useState<{ id: string; stage: FrameStage }>();
  const { visible } = useMotionPreferences();
  const id = `${gameKey}/${quality}/${attempt}`;
  const ready = readyKey === gameKey;
  const assets = useMemo(() => ready ? COMPLETE_ASSETS : requiredSceneAssets(quality, { players, properties, ruleset }),
    [ready, quality, players, properties, ruleset]);
  const { pending, failed } = useSceneAssetStatus(assets);
  const stage = frame?.id === id ? frame.stage : undefined;
  const needsConsent = failed.some(asset => !acceptedFailures.has(asset.url));
  const mount = ready || (stage !== 'error' && !pending.length && !needsConsent);
  const report = useCallback((next: FrameStage) => {
    setFrame({ id, stage: next });
    if (next === 'ready') setReadyKey(gameKey);
    if (next === 'error') {
      setReadyKey('');
      setRevealedKey('');
    }
  }, [id, gameKey]);
  const frameAttempt = useMemo(() => mount && !ready ? { id, report } : undefined, [mount, ready, id, report]);

  useEffect(() => {
    if (ready || !visible) return;
    const timeout = window.setTimeout(() => setTimeoutKey(id), LOADING_TIMEOUT);
    return () => window.clearTimeout(timeout);
  }, [id, ready, visible, acceptedFailures]);

  const retry = () => {
    retrySceneAssets(failed);
    setAcceptedFailures(new Set());
    setAttempt(value => value + 1);
  };
  const awaitingFallback = needsConsent && !pending.length;
  const continueWithFallback = awaitingFallback && stage !== 'error' ? () => {
    setAcceptedFailures(new Set([...acceptedFailures, ...failed.map(asset => asset.url)]));
    setTimeoutKey('');
  } : undefined;
  const reveal = useCallback(() => {
    performance.clearMarks('game-loading:revealed');
    performance.mark('game-loading:revealed');
    setRevealedKey(gameKey);
  }, [gameKey]);
  const issue = stage === 'error' ? 'The 3D scene could not render. Retry to restart the renderer.' :
    awaitingFallback ? `${failed.length === 1 ? 'One scene asset' : `${failed.length} scene assets`} could not load.` :
    timeoutKey === id && !ready ? 'Loading is taking longer than expected. You can retry or leave.' : undefined;

  let phase: LoadingPhase = 'assets';
  let progress = 10 + Math.floor(68 * ((assets.length - pending.length) / Math.max(1, assets.length)));
  let status = pending.length ? `Loading ${pending[0].label} · ${assets.length - pending.length} of ${assets.length} processed` : 'Scene assets processed';
  if (mount) [phase, progress, status] = ['scene', 80, 'Building the 3D city…'];
  if (stage === 'warmup') [phase, progress, status] = ['warmup', 90, 'Initializing textures and shaders…'];
  if (stage === 'frame') [phase, progress, status] = ['frame', 97, 'Finishing the first frame…'];
  if (ready) [phase, progress, status] = ['ready', 100, 'The board is ready to play.'];

  return {
    mount, report, frameAttempt, attempt, ready, revealed: ready && revealedKey === gameKey, reveal,
    pending, retry, continueWithFallback, issue, phase, progress, status,
  };
}

type Startup = ReturnType<typeof useGameStartup>;

export function GameStartupOverlay({ startup, onExit, exitLabel }: { startup: Startup; onExit: () => void; exitLabel?: string }) {
  if (startup.revealed) return null;
  return <>
    <SceneAssetPreloader assets={startup.pending} />
    <LoadingScreen phase={startup.phase} progress={startup.progress} status={startup.status} issue={startup.issue}
      onRetry={startup.retry} onContinue={startup.continueWithFallback} onRevealed={startup.reveal} onExit={onExit} exitLabel={exitLabel} />
  </>;
}

export class GameSceneBoundary extends React.Component<{
  children: React.ReactNode; report: (stage: FrameStage) => void;
}, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.report('error'); }
  render() { return this.state.failed ? null : this.props.children; }
}
