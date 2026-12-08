import React from 'react';
import { advance, Canvas, useStore, type RootState } from '@react-three/fiber';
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
import { hasActiveGameRenderer, onLastGameRendererExit, retainGameRendererResources } from '../environment/cachedGpuResources';
import { clearTransientPlaquePool } from './IslandPlaque';

const NOOP = () => {};

/** Static empty state passed to R3F's advance() once the last Canvas unmounts so
 * R3F v8's module-level last-frame subscriber pointers release the retired tree. */
const EMPTY_FIBER_STATE = {
  frameloop: 'demand',
  clock: { getDelta: () => 0, elapsedTime: 0, oldTime: 0 },
  internal: {
    priority: 1,
    frames: 0,
    subscribers: [{ ref: { current: NOOP }, priority: 0, store: { getState: () => EMPTY_FIBER_STATE } }],
  },
  gl: {},
  scene: null,
  camera: null,
} as unknown as RootState;

type FiberStore = ReturnType<typeof useStore>;
type RetiredState = Record<string, unknown>;

function scrubRetiredState(state: RetiredState) {
  try {
    if (state.internal && typeof state.internal === 'object') {
      const internal = state.internal as Record<string, unknown>;
      if (Array.isArray(internal.subscribers)) {
        for (let i = 0; i < internal.subscribers.length; i++) {
          const entry = internal.subscribers[i] as Record<string, unknown> | undefined;
          if (!entry) continue;
          if (entry.ref && typeof entry.ref === 'object') (entry.ref as { current: unknown }).current = NOOP;
          entry.store = null;
        }
        internal.subscribers.length = 0;
      }
      if (Array.isArray(internal.interaction)) internal.interaction.length = 0;
      if (internal.hovered instanceof Map) internal.hovered.clear();
      if (internal.capturedMap instanceof Map) internal.capturedMap.clear();
      internal.lastEvent = { current: null };
    }
    if (state.events && typeof state.events === 'object') {
      (state.events as Record<string, unknown>).connected = undefined;
    }
    for (const key of Object.keys(state)) {
      delete state[key];
    }
  } catch { /* State already cleared */ }
}

onLastGameRendererExit(() => {
  clearTransientPlaquePool();
  // R3F's unmountComponentAtNode waits 500ms before calling gl.forceContextLoss(),
  // dispose(state), and roots.delete(canvas). Clear module-level loop retainers after.
  window.setTimeout(() => {
    if (hasActiveGameRenderer()) return;
    try { advance(0, false, EMPTY_FIBER_STATE); } catch { /* Ignore if renderer remounted */ }
  }, 850);
});

function FiberStoreTracker({
  storeRef,
  statesRef,
}: {
  storeRef: React.MutableRefObject<FiberStore | null>;
  statesRef: React.MutableRefObject<Set<RetiredState>>;
}) {
  const store = useStore();
  React.useLayoutEffect(() => {
    storeRef.current = store;
    const states = statesRef.current;
    states.add(store.getState() as unknown as RetiredState);
    const unsub = store.subscribe(next => {
      states.add(next as unknown as RetiredState);
    });
    return () => {
      states.add(store.getState() as unknown as RetiredState);
      unsub();
    };
  }, [store, storeRef, statesRef]);
  return null;
}

/** Release R3F v8's createLoop closure `let state` and module-level subscriber
 * retainers strictly AFTER R3F's 500ms unmountComponentAtNode teardown completes. */
function detachRetiredFiberRoot(
  rootState: RootState | null,
  store: FiberStore | null,
  states: Set<RetiredState>,
) {
  if (rootState) states.add(rootState.get() as unknown as RetiredState);
  let unsubLate: (() => void) | undefined;
  if (store) {
    try {
      states.add(store.getState() as unknown as RetiredState);
      // Capture any state snapshots produced during R3F's async unmount pass
      // (e.g. OrbitControls resetting state.controls after Scene3D unmounts).
      unsubLate = store.subscribe(next => {
        states.add(next as unknown as RetiredState);
      });
    } catch { /* ignore */ }
  }
  const gl = rootState?.gl;
  const finish = () => {
    unsubLate?.();
    if (rootState) {
      try { states.add(rootState.get() as unknown as RetiredState); } catch { /* ignore */ }
    }
    if (store) {
      try { states.add(store.getState() as unknown as RetiredState); } catch { /* ignore */ }
    }
    for (const state of states) scrubRetiredState(state);
    states.clear();
    if (store) {
      try {
        (store.setState as (next: Record<string, unknown>, replace?: boolean) => void)({}, true);
        (store as unknown as { destroy?: () => void }).destroy?.();
      } catch { /* Store already disposed */ }
    }
    if (!hasActiveGameRenderer()) {
      try { advance(0, false, EMPTY_FIBER_STATE); } catch { /* Ignore if renderer remounted */ }
    }
  };
  let attempts = 0;
  const poll = () => {
    attempts++;
    const disposed = !gl || (() => {
      try { return gl.getContext().isContextLost(); } catch { return true; }
    })();
    if (disposed || attempts >= 8) {
      // Yield one macrotask so roots.delete(canvas) finishes after forceContextLoss().
      window.setTimeout(finish, 20);
      return;
    }
    window.setTimeout(poll, 80);
  };
  window.setTimeout(poll, 560);
}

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
  const storeRef = React.useRef<FiberStore | null>(null);
  const statesRef = React.useRef<Set<RetiredState>>(new Set());
  const [visible, setVisible] = React.useState(() => !document.hidden);
  const activeLoop = mount ? 'always' : 'demand';
  React.useEffect(() => {
    const release = retainGameRendererResources();
    return () => {
      const retired = root.current;
      const retiredStore = storeRef.current;
      root.current = null;
      storeRef.current = null;
      release();
      detachRetiredFiberRoot(retired, retiredStore, statesRef.current);
    };
  }, []);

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
      // R3F v8's setFrameloop('always') does not restart a stopped demand/never loop.
      if (state && frameloop === 'always') state.invalidate();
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
        statesRef.current.add(state as unknown as RetiredState);
        const { gl } = state;
        gl.debug.checkShaderErrors = false;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      gl={{ antialias: quality !== 'low', alpha: false, powerPreference: 'high-performance' }}>
      {mount && <>
      <FiberStoreTracker storeRef={storeRef} statesRef={statesRef} />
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
