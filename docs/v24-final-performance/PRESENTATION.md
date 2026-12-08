# V24 Final Performance Summary (University Presentation)

This summary uses simple, clear English and measured numbers only so it can be placed directly onto university presentation slides.

---

## 1. Test Hardware & Benchmark Method

- **Computer**: AMD Ryzen 9 8945HX CPU, 15.3 GiB RAM, Windows 11 (`Balanced` power plan).
- **Graphics Cards Tested**:
  1. **Discrete GPU**: NVIDIA GeForce RTX 5060 Laptop GPU (`1920×1080`, Balanced graphics, DPR 1).
  2. **Integrated GPU**: AMD Radeon 610M (`1920×1080`, Balanced graphics, DPR 1).
- **Browser**: Google Chrome `158.0.8127.108` (normal desktop Chrome window, no special browser flags for main results; `--disable-direct-composition` used only as a diagnostic check).
- **Method**: We built and tested three exact versions — **V22** (before optimization), **V23** (previous milestone), and **V24** (final release) — in alternating order (`V22 → V23 → V24 → V24 → V23 → V22`) with the same camera paths, game saves, and no background GPU load. We also ran a **30-minute continuous match** (247 turns) and an **8-exit memory test**.

---

## 2. Before / After Performance Table (RTX 5060, 1080p Balanced)

| Metric | V22 (Before) | V23 (Previous) | V24 (Final) | V24 vs V22 | V24 vs V23 |
|---|---:|---:|---:|---:|---:|
| **First Frame Ready** | 4,624 ms | 4,679 ms | **3,190 ms** | **-31.0%** faster | **-31.8%** faster |
| **Loading Screen Revealed** | 5,204 ms | 5,270 ms | **3,800 ms** | **-27.0%** faster | **-27.9%** faster |
| **Idle Average FPS** | 101.9 FPS | 98.7 FPS | **115.4 FPS** | **+13.3%** | **+17.0%** |
| **Camera Orbit FPS (1% Low)** | 89.0 (31.6) | 98.5 (44.0) | **118.4 (51.8)** | **+33.0% (+63.9%)** | **+20.2% (+17.7%)** |
| **Camera Zoom FPS (1% Low)** | 101.2 (41.4) | 98.7 (58.5) | **119.2 (51.1)** | **+17.9% (+23.4%)** | **+20.9%** (-12.6%) |
| **Dice Roll 1% Low FPS** | 14.9 FPS | 15.4 FPS | **49.5 FPS** *(R1: 64.8)* | **+233%** | **+222%** |
| **Property Buy P99 Frame Time** | 72.8 ms | 53.9 ms | **31.9 ms** | **-56.2%** | **-40.8%** |
| **Property Buy 1% Low FPS** | 11.3 FPS | 14.5 FPS | **25.4 FPS** | **+124%** | **+75.2%** |
| **Dense Upgrade 1% Low (No DirectComp)** | 69.3 FPS | 46.7 FPS | **78.9 FPS** | **+13.9%** | **+68.9%** |
| **Dense Upgrade P99 (No DirectComp)** | 11.5 ms | 14.8 ms | **7.5 ms** | **-34.8%** | **-49.3%** |
| **Gameplay Long Tasks (`> 50 ms`)** | 2 | 3 | **0** | **-100%** | **-100%** |
| **GPU Buffer Churn (Dense Upgrade)** | 74 created | 36 created | **3 created** | **-96.0%** | **-91.7%** |
| **Shader Link Sync Stall** | 16.0 ms | 24.7 ms | **0.2 ms** | **-98.8%** | **-99.2%** |
| **Retained DOM Trees (8 Solo Exits)** | 8 trees | 1 tree | **0 trees** | **-100%** | **-100%** |
| **Menu DOM Nodes (after 8th Exit)** | 5,478 | 802 | **125** | **-97.7%** | **-84.4%** |
| **Post-GC Menu JS Heap (8th Exit)** | 18.28 MB | 13.69 MB | **12.93 MB** | **-29.3%** | **-5.6%** |

### Integrated GPU Summary (AMD Radeon 610M, 2 CU, 1080p Balanced)

| Metric | V22 | V23 | V24 | V24 vs V22 | V24 vs V23 |
|---|---:|---:|---:|---:|---:|
| **First Frame Ready** | 5,769 ms | 5,353 ms | **3,981 ms** | **-31.0%** | **-25.6%** |
| **Zoom Average FPS** | 12.7 FPS | 13.8 FPS | **16.6 FPS** | **+30.7%** | **+20.3%** |
| **Orbit P99 Frame Time** | 208.5 ms | 175.8 ms | **146.5 ms** | **-29.7%** | **-16.7%** |
| **Late Game Average FPS** | 14.9 FPS | 14.9 FPS | **16.4 FPS** | **+10.1%** | **+10.1%** |

### 30-Minute Continuous Match (V24, 247 Turns)

- **Heap**: `19.74 MB` (Turn 1) → `22.13 MB` (15 min) → **`22.27 MB`** (30 min, bounded).
- **DOM Nodes**: `810` → **`736`** (no growth).
- **Event Listeners**: `204` → **`199`** (no growth).
- **Speed**: **`164.7 FPS`** average (`6.1 ms` P50, `7.0 ms` P95, `7.5 ms` P99, `128.5 FPS` 1% low) with no slowdown over 30 minutes.

---

## 3. Main Bottlenecks & Implemented Solutions

1. **Mid-Game Stutters on First Dice Roll, Purchase, and Upgrade**
   - *Cause*: Hidden 3D objects (dice, property buildings, construction effects, board owner overlays) compiled shaders and allocated GPU buffers for the first time during gameplay.
   - *Solution*: Added asynchronous shader compilation (`gl.compileAsync`) plus one covered warm-up pass on hardware GPUs during loading, pre-allocated empty overlay color buffers, pooled money plaque canvases, and kept property/contact-shadow batches mounted with bucketed capacities.
2. **Camera Orbit & Zoom Overhead**
   - *Cause*: Environment culling recomputed bounding spheres and re-uploaded full instance buffers on camera motion.
   - *Solution*: Removed redundant bounding-sphere recalculations, skipped uploads for single-instance models, switched dynamic batches to partial buffer updates (`addUpdateRange`), and added conservative per-island culling for mascot-island details.
3. **Retained Detached Gameplay DOM Tree After Exiting to Menu**
   - *Cause*: `@react-three/fiber` v8 kept a closure reference (`let state`) to the last rendered root after `unmountComponentAtNode`, keeping `<canvas>` and `<main class="monopoly-app">` (467 nodes) alive.
   - *Solution*: Waited for R3F's 500 ms teardown (`isContextLost()`), scrubbed retired store state snapshots, cleared pooled plaque textures on exit, and reset R3F's loop slot. Retained trees dropped from `8 → 1 → 0`.
4. **Loading Timeouts, Tab-Resume Stall & CI SwiftShader Dice Timeout**
   - *Cause*: R3F's `setFrameloop('always')` did not restart a stopped loop; `SceneFirstFrame` relied solely on `rAF` without retry; slow software WebGL frames could outlast the 2.2 s dice linger window.
   - *Solution*: Called `state.invalidate()` on `'always'` transitions, added backup timers for GPU fence polling and reveal animation completion, and anchored the landed dice timer to the first rendered landed frame on stalls `> 100 ms`.

---

## 4. Visual Quality Preservation Evidence

- **All 57 / 57 visual comparisons PASSED** (`19` camera & gameplay views × `3` presets: Low, Balanced, High) comparing V23 vs V24 at `1920×1080`.
- **Seraphina notification card**: `0` changed pixels (`bit-exact`) across all three presets.
- **Zero visual degradation**: resolution, DPR, shadows, textures, board geometry, 40 tiles, Royal Capital, mascot islands, waterfalls, clouds, and animations are completely unchanged. Three optimization ideas that caused small visual differences (`DistantMountains` split, `RoyalBoardDiorama` CPU merge, `seraphina.css` containment) were immediately reverted.

---

## 5. Total Passed & Failed Tests

- **Frontend & Backend TypeScript Checks + Production Builds**: **4 / 4 passed**, `0` failed.
- **Automated Unit Tests**: **337 / 337 passed** (`266` frontend + `71` backend), `0` failed, `0` skipped.
- **Visual Equivalence Comparisons**: **57 / 57 passed**, `0` failed.
- **40 Board Picking Targets**: **80 / 80 passed** (all 40 tiles tested at `1920×1080` and `1440×900`, raycast + mouse hover).
- **Local Real-Browser Suites**: `board-v5-regression`, `board-v5-resilience`, `rules-audit-browser`, `menu-browser`, `environment-regression`, `v23-detached` (8 exits), preset/route/restart stability, and 30-min session — **all passed**, `0` failures.
- **Online Live-PostgreSQL Browser E2E**: Verified by GitHub Actions `browser-e2e` CI job on the pull request (local Docker Desktop Linux engine was stopped on the Windows test laptop).

---

## 6. Remaining Limitations (Honest Assessment)

1. **Windows Hybrid-GPU DirectComposition Presentation Jitter**: On Windows 11 hybrid laptops (NVIDIA GPU rendering to an AMD iGPU display), Chrome's `DXGISwapChainImageBacking::Present` adds `14–22 ms` P95–P99 flip-queue waits even on an empty WebGL canvas (`82 FPS / 20.6 FPS 1% low`). Our scene itself renders in `~3 ms` CPU and `~1.4 ms` GPU (`161–163 FPS` with `7 ms` P95 when DirectComposition is bypassed diagnostically).
2. **One-Time First-Buy Skia Graphite Rasterization**: Chrome 158's Skia Graphite (Dawn) takes ~18 ms the very first time a purchase HUD overlay rasterizes, keeping first-buy 1% low around `25–35 FPS` (though P99 dropped from `72.8 ms` to `31.9 ms`). Subsequent upgrades stay smooth (`6.8 ms` P95 in scene profile).
3. **Entry-Level 2-CU Integrated GPU**: On an AMD Radeon 610M iGPU at 1080p Balanced, the 1.5M-triangle scene is GPU-limited to `16–18 FPS` (improved +10% to +31% over V22). Reaching 60 FPS on a 2-CU iGPU is not possible without lowering visual fidelity, which was strictly prohibited.
4. **No Real Mobile Phone Benchmark**: Mobile numbers (`113–137 FPS`) were measured with desktop Chrome mobile viewport emulation (`390×844`, DPR 2) on an RTX 5060, not on a physical smartphone.

---

## 7. Honest Final Conclusion

V24 achieves stable `97–119 FPS` average (and `161–163 FPS` scene submission), `7.5–10.6 ms` median frame times, `31.8%` faster first-frame loading, **zero gameplay long tasks**, **zero retained gameplay DOM trees** across repeated exits, bounded memory across 30 minutes of continuous play (247 turns), and **57/57 verified zero-degradation visual parity** on mid-range desktop hardware. The remaining frame-pacing ceiling on Windows hybrid laptops is bounded by browser/OS DirectComposition presentation and first-time Skia Graphite UI rasterization rather than Three.js scene rendering, and entry-level 2-CU integrated GPUs remain hardware-limited at 1080p Balanced.
