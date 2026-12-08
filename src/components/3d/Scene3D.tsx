import React from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { Board3D } from './Board3D';
import { CenterCity3D } from './CenterCity3D';
import { TokensAndBuildings } from './TokensAndBuildings';
import { Dice3D } from './Dice3D';
import { GameplayEffects } from './GameplayEffects';
import { PlayerIslands3D } from './PlayerIslands3D';
import { FantasySkyBackground } from './FantasySkyBackground';
import { CinematicCamera } from './CinematicCamera';
import { GraphicsAudit, graphicsAuditEnabled } from './GraphicsAudit';
import { BoardShadowLight } from './BoardShadowLight';
import { useReducedMotion } from '../../presentation/useMotionPreferences';
import { boardPointerEvents } from './boardPointerEvents';
import type { GraphicsQuality } from '../../loading/graphicsQuality';
import type { SceneFrameAttempt } from '../../loading/GameStartup';
import { SceneFirstFrame } from '../../loading/SceneFirstFrame';
import { BOARD_SPACES, boardSpaceSubtitle } from '../../data/boardData';
import { useSceneState } from '../../presentation/SceneStore';
import { retainGameRendererResources } from '../environment/cachedGpuResources';

const CAMERA = { position: [0, 29, 27] as [number, number, number], fov: 40, near: .5, far: 400 };

function BoardSpacePicker() {
  const selected = useSceneState(s => s.selectedSpaceId);
  const select = useSceneState(s => s.selectSpace);
  return <select aria-label="Inspect a board space" value={selected ?? ''}
    className="sr-only focus:not-sr-only focus:absolute focus:left-1/2 focus:top-6 focus:z-50 focus:-translate-x-1/2 focus:rounded-md focus:bg-white focus:p-2 focus:text-slate-900"
    onChange={event => select(event.target.value === '' ? null : Number(event.target.value))}>
    <option value="">Inspect a board space</option>
    {BOARD_SPACES.map(space => <option key={space.id} value={space.id}>
      {space.name} · {boardSpaceSubtitle(space)}
      {(space.type === 'chance' || space.type === 'chest') && ` · Space ${space.id}`}
    </option>)}
  </select>;
}

export const Scene3D = React.memo<{ quality?: GraphicsQuality; mount?: boolean; frameAttempt?: SceneFrameAttempt }>(
  ({ quality = 'balanced', mount = true, frameAttempt }) => {
  const reducedMotion = useReducedMotion();
  const root = React.useRef<RootState | null>(null);
  const [visible, setVisible] = React.useState(() => !document.hidden);
  const activeLoop = mount ? 'always' : 'demand';
  React.useEffect(retainGameRendererResources, []);

  React.useEffect(() => {
    const sync = () => {
      const next = !document.hidden;
      const state = root.current?.get();
      const frameloop = next ? activeLoop : 'never';
      if (state && state.frameloop !== frameloop) {
        const { clock } = state;
        const { startTime, oldTime, elapsedTime } = clock;
        state.setFrameloop(frameloop);
        // Fiber resets the clock when changing loop modes. Preserve the elapsed
        // time for sparkles and the legacy city animations after the tab resumes.
        Object.assign(clock, { startTime, oldTime, elapsedTime });
      }
      setVisible(next);
    };
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => document.removeEventListener('visibilitychange', sync);
  }, [activeLoop]);

  return <div className="relative h-full w-full">
    {mount && <BoardSpacePicker />}
    <Canvas camera={CAMERA} events={boardPointerEvents}
      shadows={quality === 'low' ? false : 'soft'}
      frameloop={visible ? activeLoop : 'never'}
      dpr={quality === 'low' ? [0.75, 0.9] : quality === 'high' ? [1, 1.25] : [0.85, 1]}
      onCreated={state => {
        root.current = state;
        const { gl } = state;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      gl={{ antialias: quality !== 'low', alpha: false, powerPreference: 'high-performance' }}>
      {mount && <>
      <color attach="background" args={['#35244f']} />
      <fog attach="fog" args={['#79668d', 48, 150]} />
      <FantasySkyBackground quality={quality} />
      <ambientLight intensity={0.16} color="#f4ecdf" />
      <hemisphereLight args={['#d9e9ff', '#9d7972', 0.82]} />
      <BoardShadowLight enabled={quality !== 'low'} size={quality === 'high' ? 2048 : 1024} />
      {/* The key sun owns all directional shadows; sky fill stays restrained. */}
      <directionalLight position={[10, 14, -16]} intensity={0.42} color="#d6e6ff" />
      {!reducedMotion && quality !== 'low' && <Sparkles count={quality === 'high' ? 48 : 24}
        position={[0, 2.4, -0.5]} scale={[13, 4, 12]} size={2.2} speed={0.16}
        opacity={0.45} color="#ffe0a1" raycast={() => {}} />}
      <CinematicCamera reducedMotion={reducedMotion} />
      <Board3D low={quality === 'low'} />
      <CenterCity3D quality={quality} />
      <TokensAndBuildings quality={quality} />
      <Dice3D quality={quality} />
      <GameplayEffects quality={quality} />
      <PlayerIslands3D reducedMotion={reducedMotion} quality={quality} />
      {graphicsAuditEnabled() && <GraphicsAudit quality={quality} />}
      {frameAttempt && <SceneFirstFrame attempt={frameAttempt} />}
      </>}
    </Canvas>
  </div>;
});

export default Scene3D;
