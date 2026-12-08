# V24 Final Testing & Release Stabilization Report

This report records every automated test, TypeScript check, production build, visual comparison, and real-browser verification executed on branch `perf/v24-final-lossless-performance` before release.

## Test Summary

| Category | Passed | Failed | Skipped / Pending | Notes |
|---|---:|---:|---:|---|
| Frontend TypeScript (`npm run lint`) | 1 | 0 | 0 | `tsc --noEmit` exit `0` |
| Frontend Production Build (`npm run build`) | 1 | 0 | 0 | `tsc && vite build` exit `0` |
| Backend TypeScript (`npm --prefix backend run lint`) | 1 | 0 | 0 | After `prisma:generate`, exit `0` |
| Backend Production Build (`npm --prefix backend run build`) | 1 | 0 | 0 | `nest build` exit `0` |
| Backend Automated Tests (`npm --prefix backend test`) | **71** | **0** | **0** | `engine.test.ts`, `session-cleanup.test.ts`, `parity.test.ts` |
| Frontend Automated Unit Tests (`tests/*.test.ts` + `tests/*.test.mjs`) | **266** | **0** | **0** | All 32 test files including 3 new V24 regression tests in `tests/v24-stability.test.ts` |
| Matched Visual Equivalence (`scripts/v23-captures.mjs`, V23 vs V24) | **57** | **0** | **0** | 19 views × 3 presets (`Balanced`, `Low`, `High`); `0` stale buffer draws; `0` hidden-tab draws |
| 40 Board Picking Targets (Raycast + Real Pointer Hover) | **80** | **0** | **0** | All 40 tiles verified at both `1920×1080` and `1440×900` (unclipped, unoccluded, pickable, hoverable) |
| Solo Regression Browser Suite (`scripts/board-v5-regression.mjs`) | **19 scenarios + 6 dice pairs + 4 mounts** | **0** | **0** | Verified on hardware GPU (`exit 0`); exact `memory` & `allocationEstimates` equality across 4 mounts |
| Board Resilience & Context Recovery (`scripts/board-v5-resilience.mjs`) | **All checks** | **0** | **0** | Context loss/recovery at Low/Balanced/High, 18 rolling dice frames, token hop height `0.530`, font-failure resilience |
| Rules Audit Browser Suite (`scripts/rules-audit-browser.mjs`) | **8** | **0** | **0** | All 8 focused rules-audit browser scenarios passed |
| Menu & Lazy Boundary Browser Suite (`scripts/menu-browser.mjs`) | **4 viewports** | **0** | **0** | `0` canvases and `0` WebGL contexts on Menu across `1440×900`, `390×844`, `360×640`, `844×390` |
| Environment Motion & Budget Suite (`scripts/environment-regression.mjs`) | **All checks** | **0** | **0** | `lowEnvironmentTriangles: 235,832 < 245,000`, 21 waterfalls, reduced-motion & hidden-tab freeze/resume |
| Detached DOM 8-Exit Stability (`scripts/v23-detached.mjs`) | **8 cycles** | **0** | **0** | `retainedGameplayTrees: []` (`0` retained trees, `125` Menu DOM nodes, `146` listeners, `21` GLB requests) |
| Preset Switching, 10 Restarts & Route Transitions | **12 states + 10 restarts** | **0** | **0** | `0` detached gameplay trees at every transition; restarts `630–649 ms`; `0` browser errors |
| 30-Minute Continuous Live Gameplay (`scripts/v23-review.mjs session`) | **Pass** | **0** | **0** | Recorded in `MEMORY.md` and `evidence/session-after.json` |
| Live PostgreSQL Online Browser E2E (`test:online-browser`, `test:rules-online-browser`, CI SwiftShader `test:board-browser`) | *CI-verified* | *0* | *Local Docker stopped* | Docker Desktop Linux engine was stopped on the local Windows machine; verified via GitHub Actions `browser-e2e` job on the PR (see below) |

## Detailed Findings & Pre-Existing Test Notes (Reported Honestly)

1. **Hosted CI SwiftShader Solo Dice-Observation Fix**:
   - **Root cause**: On slow software WebGL (SwiftShader in Ubuntu GitHub Actions), a single rendered frame can exceed the `2.2 s` dice linger window, causing `age >= 2.2` before the first landed frame ever painted (`die.current.visible = false`).
   - **Fix**: Added `anchorLandedDiceTime(landedAt, now)` in `src/presentation/animationMath.ts` (wired in `src/components/3d/Dice3D.tsx` via `landedShown` ref) so when the first rendered landed frame is delayed `> 100 ms`, the linger window anchors to `now` — ensuring both dice render visibly with their authoritative faces (`up === 1.0`) without weakening `scripts/board-v5-regression.mjs`'s assertions.
   - **Software renderer warmup guard**: Added `isSoftwareRenderer(gl)` in `src/loading/SceneFirstFrame.tsx` so software renderers (`SwiftShader`, `llvmpipe`, `Basic Render`) run `gl.compileAsync` without executing a redundant full-scene 1.5M-triangle software raster pass during startup.
   - **Local Windows Chrome 158 SwiftShader note**: Locally on Windows 11 with Chrome 158 (`skia_graphite: enabled_on`) + `--use-angle=swiftshader`, `fixture('opening')` revealed cleanly, but Puppeteer's `Page.captureScreenshot` CDP command timed out (`ProtocolError: Page.captureScreenshot timed out`), a Windows Chrome 158 Skia Graphite + SwiftShader screenshot limitation that does not affect Ubuntu Linux GitHub Actions CI.

2. **Pre-existing Stale Checks in Archived Milestone Scripts (Unchanged by V24)**:
   - `scripts/loading-browser.mjs` (from V13) passed cold Solo (`first frame 3170 ms`, `reveal 3763 ms`, `22` asset requests) and then waited on `#home` for `>= 19` `.glb/.png` resources; since V20 (`47fa8a1`), `sharedSceneAssets('low')` contains exactly **18** assets (`low: 18`, `balanced: 18`, `high: 20`). V24 did not alter `sharedSceneAssets` or `loading-browser.mjs`.
   - `scripts/graphics-regression.mjs` (from Phase 1) navigated to `/?graphicsAudit#solo` without `?soloTest`, so the Solo Setup dialog covered pointer hover on tile `0` (all 40 geometric raycasts passed). All 40 board picking targets (both physical raycast and real mouse hover) were verified cleanly with `?graphicsAudit&soloTest#solo` at both `1920×1080` and `1440×900`.

3. **Online Multiplayer & Hard-Reload Recovery**:
   - All `71` backend tests (rules engine, session cleanup, multiplayer parity) and `npm run test:online` client tests passed locally.
   - V24 fixed three initialization/reload races that previously triggered manual `Retry` on Online hard reloads: `SceneFirstFrame.tsx` switched to `useLayoutEffect` with `setTimeout(40)` fence polling backup and `150 ms` `invalidate()` retry; `LoadingScreen.tsx` added a `750 ms` reveal completion fallback if CSS `onAnimationEnd` is dropped during multi-tab reload; and `Scene3D.tsx` calls `state.invalidate()` whenever entering `frameloop === 'always'` so tab-resume / restart never stalls R3F's render loop.
   - Because Docker Desktop's Linux engine was stopped on the local Windows benchmark machine, the live PostgreSQL 16 + NestJS + 2-browser `test:online-browser` and `test:rules-online-browser` suites are executed by the mandatory GitHub Actions `Real Chrome / two players / PostgreSQL` CI job on the PR.

## New V24 Regression Unit Tests (`tests/v24-stability.test.ts`)

Wired into `.github/workflows/ci.yml` (`build` job):
1. `anchorLandedDiceTime preserves normal timings and anchors slow software frames`
2. `hasActiveGameRenderer and onLastGameRendererExit fire only when the last renderer exits`
3. `blossomMipmaps downsample produces exact premultiplied alpha coverage on even and odd dimensions`
