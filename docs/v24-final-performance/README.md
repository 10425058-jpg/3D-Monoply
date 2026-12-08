# V24 — Final Lossless Performance & Release Stabilization

V24 completes the final performance, frame-pacing, memory-stability, and loading-reliability work on `10425058-jpg/3D-Monoply` before the final university project presentation, building directly on V23 (`45be991`) with **strict zero visual degradation** and **zero gameplay or architectural changes**.

## Deliverables in This Folder

- [`README.md`](README.md) — optimization summary and architecture notes (this file).
- [`PERFORMANCE.md`](PERFORMANCE.md) — reproducible V22 / V23 / V24 benchmarks across RTX 5060 (production DirectComposition + diagnostic `--disable-direct-composition` + Chrome trace), AMD Radeon 610M iGPU, and emulated mobile viewport.
- [`MEMORY.md`](MEMORY.md) — 8-exit detached-DOM verification (`8 → 1 → 0` retained gameplay trees), preset/route transitions, 10 consecutive restarts, and 30-minute continuous live gameplay memory stability.
- [`VISUAL.md`](VISUAL.md) — all **57 / 57** matched visual comparisons across Low, Balanced, and High graphics presets with WebP before/after evidence.
- [`TESTING.md`](TESTING.md) — automated frontend/backend unit tests, TypeScript checks, production builds, 40-tile board picking, browser regression suites, and CI verification.
- [`PRESENTATION.md`](PRESENTATION.md) — concise Basic English summary formatted for university presentation slides.

## Summary of Implemented V24 Optimizations

### 1. Frame Pacing, Shader Warm-Up & Micro-Stutter Elimination
- **Startup PSO & shader warm-up (`src/loading/SceneFirstFrame.tsx`, `src/components/3d/Scene3D.tsx`)**:
  - Switched `SceneFirstFrame` to `useLayoutEffect`, disabled synchronous WebGL shader error checks in production (`gl.debug.checkShaderErrors = false`), and executed `gl.compileAsync(scene, camera)` plus a single covered canvas warm-up pass (once per hardware `WebGLRenderer`, skipped on software renderers) revealing initially hidden gameplay meshes and shadow casters so GPU drivers JIT-compile gameplay PSOs during loading instead of stalling mid-match.
  - Reduced startup `LINK_STATUS` sync stalls from `24.7 ms` to `0.2 ms` (-99.2%) and cut `first-frame-ready` latency by **31.8%** (`4,679 ms → 3,190 ms` on RTX 5060; `5,353 ms → 3,981 ms` on Radeon 610M).
  - Improved Dice (`ROLLING`) 1% low FPS by **+222%** (`15.4 → 49.5 FPS` alternating mean; `64.8 FPS` R1) and cut Purchase + Coin Transfer P99 by **-40.8%** (`53.9 → 31.9 ms`).
- **Preallocated gameplay & construction resources (`src/components/3d/ArcadePropertyLots.tsx`, `src/components/3d/ContactOcclusion.tsx`, `src/components/3d/GameplayEffects.tsx`, `src/components/3d/BoardTileDetails.tsx`, `src/components/3d/IslandPlaque.tsx`, `src/components/3d/PlayerIslandMoney.tsx`)**:
  - Kept `PropertyBatch` and fixed-capacity `ContactOcclusion` mounted with hidden shader warm-up proxies, bucketed `DevelopmentPart` high-water capacities (`nextCapacity`), shared unit geometries in `ConstructionBurst`, `Pulse`, and `MoneySignal`, pre-allocated `instanceColor` on empty board overlays (`USE_INSTANCING_COLOR` warm-up), and pooled transient currency plaque canvases/textures with startup 2D canvas warm-up.
  - Reduced dynamic `createBuffer / deleteBuffer` churn during dense upgrades from `74/76` (V22) and `36/38` (V23) down to **`3/3`** (**-91.7%** vs V23, **-96.0%** vs V22), and eliminated all gameplay long tasks (`3 → 0`).

### 2. Lossless CPU & GPU Rendering Optimizations
- **Instance culling & partial GPU buffer uploads (`src/components/environment/GltfEnvironmentModel.tsx`, `src/components/environment/SakuraTree3D.tsx`, `src/components/3d/CenterCity3D.tsx`, `src/components/3d/mascotIslandDetails.ts`, `src/components/3d/PlayerIslands3D.tsx`)**:
  - Removed per-cull `computeBoundingSphere()` during camera orbit/zoom; avoided all GPU matrix uploads on single-placement environment models; switched dynamic culled batches to `THREE.DynamicDrawUsage` with exact `addUpdateRange` spans; skipped 0-triangle `sakura-flowers` draw calls on scenic tier while preserving scene graph invariants; added conservative per-island frustum culling across the 4 mascot-island detail batches; and enabled `cullInstances` on `board-sakura` for non-High tiers.
  - Eliminated V23's camera orbit/zoom regression: RTX 5060 Orbit/Zoom jumped from `98.5 / 98.7 FPS` (V23) to **`118.4 / 119.2 FPS`** (V24, **+20%**) with 1% lows above `51 FPS`; Radeon 610M iGPU Zoom jumped **+20.3%** (`13.8 → 16.6 FPS`).
- **Bit-exact mipmap downsampling (`src/components/environment/sakuraAtlas.ts`)**: Unrolled RGB channel accumulation and hoisted reciprocal alpha division for faster sakura blossom atlas preparation with bit-exact output.
- **Granular React / Zustand subscriptions (`src/App.tsx`, `src/game/SoloHud.tsx`)**: Replaced full-store `useGameStore()` subscription in `App.tsx` with `useShallow` and memoized `SoloTopHeader`, `SoloPlayerSidebar`, and `SoloActionDock` so hover/dice/camera updates do not re-render unrelated HUD trees.

### 3. Memory & Detached DOM Tree Resolution
- **Eliminated the last retained gameplay DOM tree (`src/components/3d/Scene3D.tsx`, `src/components/environment/cachedGpuResources.ts`)**:
  - Heap snapshot retainer analysis proved `@react-three/fiber` v8's `createLoop` closure variable `let state` retained the final unmounted root's state snapshot (keeping `.gl → <canvas>` and `.events.connected → <div> → <main class="monopoly-app">` reachable after `unmountComponentAtNode`).
  - Tracked each Canvas's store state snapshots through R3F's async unmount pass, waited for `gl.getContext().isContextLost()` to confirm R3F's 500 ms `unmountComponentAtNode` teardown finished, scrubbed retired state snapshots, cleared pooled transient plaques on last renderer exit, and advanced R3F's module-level subscriber slot with a static empty state.
  - Across 8 consecutive Solo exits, retained gameplay DOM trees dropped from **`8` (V22) → `1` (V23) → `0` (V24)**, Menu DOM nodes dropped from **`5,478` → `802` → `125`**, and event listeners dropped from **`314` → `167` → `146`** while preserving the shared 21-GLB CPU asset cache.

### 4. Loading, Render-Loop & SwiftShader CI Reliability
- **Render-loop resume fix (`src/components/3d/Scene3D.tsx`)**: Called `state.invalidate()` whenever transitioning into `frameloop === 'always'` because `@react-three/fiber` v8's `setFrameloop('always')` does not restart a stopped `'never'`/`'demand'` loop after tab-visibility changes.
- **First-frame fence & reveal reliability (`src/loading/SceneFirstFrame.tsx`, `src/loading/LoadingScreen.tsx`)**: Added `setTimeout(40)` backup polling alongside `rAF` for WebGL2 `clientWaitSync`, `150 ms` `invalidate()` retry before first draw, and a `750 ms` reveal completion fallback if CSS `onAnimationEnd` is dropped during backgrounded or multi-tab reloads.
- **SwiftShader dice-observation synchronization (`src/presentation/animationMath.ts`, `src/components/3d/Dice3D.tsx`)**: Added `anchorLandedDiceTime` so slow software WebGL frames (`> 100 ms` stall) anchor the 2.2 s dice linger window to the first actually rendered landed frame rather than expiring before painting.

### 5. Reverted Optimizations (Strict Zero Visual Degradation)
Three candidate optimizations were tested and **reverted** because the 57-view pixel comparison caught subtle differences:
- `DistantMountains.tsx` angular sector split (changed transparent layer alpha order).
- `RoyalBoardDiorama.tsx` static geometry merging (4–19 single-pixel sub-pixel MSAA edge rounding differences vs GPU `instanceMatrix` FMA).
- `seraphina.css` `contain: layout style` (broke `.seraphina-dock` notification positioning).
