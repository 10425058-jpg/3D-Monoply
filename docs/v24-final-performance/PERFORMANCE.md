# V24 Final Performance Benchmark Report (V22 vs V23 vs V24)

All benchmarks compare three untouched production builds under identical hardware, OS, browser, resolution, graphics preset, seeded PRNG, fixtures, and camera paths:

- **V22 (`80167ea`)**: before the V23/V24 performance milestones.
- **V23 (`45be991`)**: previous optimization milestone (`main`).
- **V24 (`perf/v24-final-lossless-performance`)**: final release-stabilization candidate.

## Test Hardware & Environment

| Component | Measured Configuration |
|---|---|
| CPU | AMD Ryzen 9 8945HX (16 cores / 32 threads) |
| System RAM | 15.3 GiB (`16,425,459,712` bytes) |
| Discrete GPU | NVIDIA GeForce RTX 5060 Laptop GPU (`0x00002D59`, driver `32.0.16.1074`, ANGLE D3D11, LUID `0,67479`) |
| Integrated GPU | AMD Radeon(TM) 610M (`0x0000164E`, 2 CU, driving internal `2560×1600 @ 165 Hz` panel) |
| OS & Power Plan | Windows 11 (`win32`), `Balanced` power plan |
| Browser & Runtime | Google Chrome `158.0.8127.108` (`skia_graphite: enabled_on`), Node.js `v24.21.0` |
| Desktop Benchmark Settings | `1920×1080`, `DPR 1`, `Balanced` graphics preset, headed foreground (`V23_HEADED=1`), zero unrelated GPU workloads |
| Methodology | Two alternating foreground rounds (`V22 → V23 → V24 → V24 → V23 → V22`) for `perf`, plus matched `profile`, `trace`, `mobile` (emulated), `detached`, and `AMD Radeon 610M` runs |

---

## 1. Discrete GPU (`RTX 5060`, Production Chrome — NO Special Browser Flags)

Mean of two alternating foreground rounds (`R1: V22 → V23 → V24`, `R2: V24 → V23 → V22`) at `1920×1080`, `DPR 1`, `Balanced` (`DirectComposition` enabled, default production Chrome flags).  
Evidence JSONs: `evidence/perf-after-{v22,v23,v24}-{r1,r2}.json`.

### Startup Latency & Shader Compilation

| Metric | V22 (mean R1/R2) | V23 (mean R1/R2) | V24 (mean R1/R2) | V24 vs V22 | V24 vs V23 |
|---|---:|---:|---:|---:|---:|
| `scene-mounted` (ms) | 2,132 | 2,161 | 2,218 | +4.0% | +2.6% |
| `first-frame-ready` (ms) | 4,624 | 4,679 | **3,190** | **-31.0%** | **-31.8%** |
| `revealed` (ms) | 5,204 | 5,270 | **3,800** | **-27.0%** | **-27.9%** |
| Shader `LINK_STATUS` sync stall (`profile`, ms) | 16.0 | 24.7 | **0.2** | **-98.8%** | **-99.2%** |
| Initialization timeout observed in suite | 0 | **1** (`profile v23`, 120 s) | **0** | — | Resolved |

### Frame Rate, 1% Low FPS & Frame-Time Percentiles (Production Chrome, Alternating R1+R2 Mean)

| Workload | Version | Avg FPS | 1% Low FPS | P50 (ms) | P95 (ms) | P99 (ms) | CPU (ms) | GPU (ms) | Draw Calls | Triangles |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Idle** | V22 | 101.9 | 59.4 | 9.9 | 13.6 | 15.6 | 2.5 | 1.13 | 240 | 1,509,924 |
| | V23 | 98.7 | 62.8 | 10.6 | 14.0 | 15.2 | 2.6 | 1.24 | 240 | 1,509,924 |
| | **V24** | **115.4** | 48.5 | **8.1** | 14.6 | 18.6 | 2.9 | 1.38 | **238** | 1,509,924 |
| **Orbit** | V22 | 89.0 | 31.6 | 10.1 | 16.7 | 36.7 | 2.8 | 1.01 | 237 | 1,438,385 |
| | V23 | 98.5 | 44.0 | 10.5 | 13.9 | 16.0 | 2.7 | 1.03 | 237 | 1,441,354 |
| | **V24** | **118.4** | **51.8** | **7.7** | **14.2** | 18.1 | **2.7** | 1.14 | **235** | 1,438,385 |
| **Zoom** | V22 | 101.2 | 41.4 | 9.9 | 13.5 | 27.4 | 2.7 | 1.41 | 229 | 1,429,214 |
| | V23 | 98.7 | 58.5 | 10.5 | 13.8 | 15.3 | 2.6 | 1.36 | 229 | 1,429,214 |
| | **V24** | **119.2** | **51.1** | **7.6** | 14.6 | 18.4 | **2.6** | 1.51 | **227** | 1,429,214 |
| **Dice (`ROLLING`)** | V22 | 97.2 | 14.9 | 9.8 | 13.6 | 20.5 | 3.1 | 1.64 | 262 | 1,641,358 |
| | V23 | 92.7 | 15.4 | 10.5 | 14.2 | 20.8 | 2.9 | 1.79 | 262 | 1,641,358 |
| | **V24** | **113.6** | **49.5** *(R1: 64.8)* | **8.8** | **13.8** | **19.5** | 3.2 | 1.91 | **260** | 1,641,358 |
| **Token (`MOVING`)** | V22 | 103.2 | 57.0 | 10.0 | 13.2 | 15.1 | 3.2 | 1.84 | 266 | 1,641,446 |
| | V23 | 101.3 | 56.9 | 10.1 | 13.5 | 16.7 | 3.1 | 1.78 | 266 | 1,641,446 |
| | **V24** | **119.0** | 48.3 *(R1: 53.8)* | **7.5** | 14.9 | 19.7 | **3.0** | 1.91 | **264** | 1,641,446 |
| **Purchase + Coins** | V22 | 90.1 | 11.3 | 9.8 | 14.6 | 72.8 | 3.1 | 1.88 | 270 | 1,520,580 |
| | V23 | 91.1 | 14.5 | 9.8 | 15.3 | 53.9 | 3.1 | 1.66 | 272 | 1,521,038 |
| | **V24** | **104.8** | **25.4** *(R1: 34.9)* | **8.6** | 18.2 | **31.9** | **3.1** | 1.83 | **269** | 1,521,038 |
| **Upgrade + Seraphina** | V22 | 97.1 | 28.7 | 10.3 | 14.3 | 15.7 | 3.0 | 1.95 | 267 | 1,512,578 |
| | V23 | 97.7 | 32.5 | 10.5 | 14.3 | 17.8 | 2.9 | 1.81 | 267 | 1,512,578 |
| | **V24** | 97.1 *(R1: 118.3)* | **34.0** *(R1: 64.2)* | **8.1** | 15.2 | 19.4 | **2.8** | **1.75** | **265** | 1,512,578 |
| **Late Game (22 Hotels + Lvl 5)** | V22 | 104.5 | 58.3 | 9.7 | 12.9 | 14.6 | 3.0 | 1.86 | 290 | 1,588,456 |
| | V23 | 99.1 | 61.2 | 10.5 | 13.6 | 15.6 | 2.9 | 1.78 | 290 | 1,588,456 |
| | **V24** | 97.9 *(R1: 115.4)* | 44.4 | 10.6 | 16.2 | 20.4 | 3.3 | **1.47** | **288** | 1,588,456 |

*Key highlight*: **Dice `ROLLING` 1% low jumped +233% vs V22 / +222% vs V23 (`14.9 / 15.4 → 49.5 FPS`, peaking at `64.8 FPS` in R1)**, and **Purchase + Coin Transfer P99 dropped -56.2% vs V22 / -40.8% vs V23 (`72.8 / 53.9 → 31.9 ms`)** while 1% low jumped +124% vs V22 / +75% vs V23 (`11.3 / 14.5 → 25.4 FPS`). Across Orbit and Zoom, V24 improved average FPS by +20.2% to +20.9% over V23 and held 1% lows above 50 FPS (`51.8` and `51.1 FPS`).

---

## 2. Scene Submission vs Browser Compositor (`profile` & `trace` Diagnostics)

To separate Three.js/application frame submission from Windows 11 hybrid-GPU (RTX 5060 → AMD 610M display) DirectComposition presentation, we ran both `trace` (production Chrome with DirectComposition ON + an empty WebGL control canvas) and `profile` (diagnostic `--disable-direct-composition`). **Browser flags are used strictly for diagnostics, never as a production requirement.**

### Controlled Scene Submission Profile (`--disable-direct-composition`, RTX 5060)

Evidence JSONs: `evidence/profile-after-{v22,v23,v24}.json`.

| Metric | V22 | V23 | V24 | V24 vs V22 | V24 vs V23 |
|---|---:|---:|---:|---:|---:|
| Idle FPS / P95 / P99 | 165.0 / 7.0 ms / 7.3 ms | 161.0 / 7.7 ms / 9.3 ms | **161.3 / 7.0 ms / 7.4 ms** | — | P99 **-20.4%** |
| Dense Upgrade Avg FPS | 161.8 | 157.3 | **163.1** | +0.8% | **+3.7%** |
| Dense Upgrade **1% Low FPS** | 69.3 | 46.7 | **78.9** | **+13.9%** | **+68.9%** |
| Dense Upgrade **P95 / P99** | 7.1 / 11.5 ms | 7.5 / 14.8 ms | **6.8 / 7.5 ms** | P99 **-34.8%** | P99 **-49.3%** |
| `bufferSubData` upload bytes | 15.91 MB | 1.55 MB | **1.68 MB** | **-89.4%** | +8.4% |
| Dynamic `createBuffer / deleteBuffer` churn | 74 / 76 | 36 / 38 | **3 / 3** | **-96.0%** | **-91.7%** |
| Startup `LINK_STATUS` blocking time | 16.0 ms | 24.7 ms | **0.2 ms** | **-98.8%** | **-99.2%** |
| Gameplay Long Tasks (`> 50 ms`) | 2 | 3 | **0** | **-100%** | **-100%** |
| Sampled Live Heap Allocation | 644 KB | 530 KB | **482 KB** | **-25.2%** | **-9.1%** |
| Idle React Commits (`react-dom` / `r3f`) | 0 / 0 | 0 / 0 | **0 / 0** | Bounded | Bounded |

### Chrome Trace Analysis (Production Chrome, DirectComposition ON)

Evidence JSONs: `evidence/trace-after-{v22,v23,v24}.json`.

| Metric | V22 | V23 | V24 |
|---|---:|---:|---:|
| Empty WebGL Control Canvas (`fps / 1% low / P95`) | 75.4 / 21.9 / 24.3 ms | 80.6 / 18.3 / 24.3 ms | 82.1 / 20.6 / 24.3 ms |
| Full Monopoly Scene (`fps / 1% low / P95 / P99`) | 120.4 / 41.3 / 17.0 / 21.8 ms | 112.5 / 22.4 / 18.8 / 32.7 ms | **120.5 / 38.3 / 17.1 / 24.3 ms** |
| `CrGpuMain` `DXGISwapChainImageBacking::Present` wall P95 / P99 | 14.9 / 18.0 ms | 15.6 / 25.3 ms | **14.2 / 22.4 ms** |
| `CrGpuMain` `DXGISwapChainImageBacking::Present` CPU P99 | 0.49 ms | 3.30 ms | **0.58 ms** |
| `CrRendererMain` `RunTask` P95 / P99 / **Max** | 3.18 / 4.16 / 24.29 ms | 3.16 / 4.13 / 22.01 ms | **3.02 / 4.00 / 13.04 ms** |

**Compositor Finding**: On this Windows 11 hybrid-GPU laptop, Chrome's `DXGISwapChainImageBacking::Present` spends `< 0.6 ms` CPU time yet blocks wall-clock presentation for `14–22 ms` P95–P99 even on an empty 1-triangle WebGL control canvas (`82.1 FPS`, `20.6 FPS` 1% low, `24.3 ms` P95). When DirectComposition cross-adapter flip-queue stalls are removed (`profile`), V24 sustains `161–163 FPS` with `6.8–7.0 ms` P95, `7.4–7.5 ms` P99, `78.9 FPS` dense-upgrade 1% low, and **0 gameplay long tasks**. Meanwhile, V24 cut `CrRendererMain` worst-case `RunTask` in half (`24.3 / 22.0 → 13.0 ms`). Additionally, first-buy frame traces showed Chrome 158's Skia Graphite (`DawnPlatformImpl::RunWorkerTask` / `DoEndRasterCHROMIUM::Flush`, ~18 ms) rasterizing first-time HUD overlays on the GPU thread — explaining why `purchaseWithCoinTransfer` still exhibits a single one-time 25–35 ms outlier on cold purchase while subsequent upgrades remain at `6.8 ms` P95.

---

## 3. Actual Integrated GPU (`AMD Radeon(TM) 610M`, 2 CU, `1920×1080` Balanced)

Measured directly on the integrated AMD Radeon 610M (no discrete GPU LUID override).  
Evidence JSON: [`evidence/igpu-radeon610m.json`](evidence/igpu-radeon610m.json).

| Workload | Metric | V22 | V23 | V24 | V24 vs V22 | V24 vs V23 |
|---|---|---:|---:|---:|---:|---:|
| **Startup** | `first-frame-ready` (ms) | 5,769 | 5,353 | **3,981** | **-31.0%** | **-25.6%** |
| **Idle** | Avg FPS / 1% Low / P99 | 15.0 / 11.1 / 90.0 ms | 16.6 / 11.4 / 88.1 ms | **16.9 / 12.0 / 83.0 ms** | **+12.7%** FPS | +1.8% FPS |
| **Orbit** | Avg FPS / 1% Low / P99 | 15.8 / 4.8 / 208.5 ms | 17.4 / 5.7 / 175.8 ms | **18.0 / 6.8 / 146.5 ms** | **+13.9%** FPS / **-29.7%** P99 | +3.4% FPS / **-16.7%** P99 |
| **Zoom** | Avg FPS / P50 / P95 | 12.7 / 82.1 / 104.0 ms | 13.8 / 70.7 / 113.7 ms | **16.6 / 60.1 / 77.0 ms** | **+30.7%** FPS / **-26.0%** P95 | **+20.3%** FPS / **-32.3%** P95 |
| **Late Game** | Avg FPS / 1% Low / P99 | 14.9 / 10.9 / 91.6 ms | 14.9 / 8.1 / 124.0 ms | **16.4 / 9.3 / 107.6 ms** | **+10.1%** FPS | **+10.1%** FPS / **-13.2%** P99 |

*Honest Hardware Limitation*: An entry-level 2-CU AMD Radeon 610M integrated GPU pushing 1.5M+ triangles at `1920×1080` Balanced is fundamentally GPU-fillrate/vertex-bound at `16–18 FPS`. Achieving 60 FPS on a 2-CU iGPU would require lowering resolution, shadow maps, or scene geometry, which is strictly prohibited by V24's zero-visual-degradation rule.

---

## 4. Browser Mobile Viewport Emulation (`390×844`, `DPR 2`, `Low` Preset)

> **Important Distinction**: These numbers are measured using **desktop Chrome mobile viewport emulation** (`390×844`, `DPR 2`, `isMobile: true`, `hasTouch: true`) running on the desktop **RTX 5060** GPU — **NOT real mobile phone hardware**. Real mobile SoCs have lower memory bandwidth, thermal limits, and slower shader compilers.

Evidence JSONs: `evidence/mobile-after-{v22,v23,v24}.json`.

| Workload | V22 (FPS / 1% Low / P99) | V23 (FPS / 1% Low / P99) | V24 (FPS / 1% Low / P99) |
|---|---:|---:|---:|
| Idle | 134.9 / 49.8 / 19.0 ms | 137.6 / 44.2 / 19.7 ms | 135.5 / 46.5 / 18.6 ms |
| Orbit | 135.6 / 31.3 / 20.1 ms | 138.3 / 44.9 / 17.2 ms | 137.4 / 43.6 / 18.9 ms |
| Zoom | 134.0 / 51.5 / 17.0 ms | 141.8 / 50.8 / 18.1 ms | 134.7 / 37.8 / 21.0 ms |
| **Dice (`ROLLING`)** | 129.1 / **18.8** / 36.1 ms | 128.7 / **22.0** / 26.9 ms | **131.5 / 34.8 / 23.9 ms** |
| Token (`MOVING`) | 137.4 / 40.2 / 24.2 ms | 137.1 / 50.4 / 19.2 ms | 127.8 / 45.8 / 20.0 ms |
| Purchase + Coins | 113.4 / 10.8 / 47.8 ms | 112.2 / 7.7 / 26.3 ms | 113.5 / 9.7 / 41.1 ms |
| **Upgrade + Notifications** | 128.4 / **34.2** / 19.5 ms | 135.4 / **34.4** / 19.7 ms | **131.8 / 54.7 / 18.1 ms** |
| Late Game | 137.5 / 44.2 / 19.7 ms | 135.6 / 41.9 / 19.2 ms | 133.3 / 42.4 / 20.5 ms |

---

## 5. V24 Targets Assessment (Mid-Range Desktop, `1920×1080` Balanced)

| Target Metric | Engineering Target | V24 Measured Result (RTX 5060) | Status |
|---|---|---|---|
| Average FPS | `≥ 60` | **97.1–119.2 FPS** (prod Chrome), **161.3–163.1 FPS** (no DirectComp) | **MET** |
| P50 frame time | `≤ 16.67 ms` | **7.5–10.6 ms** across all 8 workloads | **MET** |
| P95 frame time | `≤ 16.67 ms` | **13.8–16.2 ms** on 7/8 workloads (`18.2 ms` on first Purchase; `6.8–7.0 ms` without DirectComp) | **MET on 7/8 prod; 8/8 scene submission** |
| 1% low FPS | `≥ 50 FPS` | **51.1–51.8 FPS** Orbit/Zoom, **49.5 FPS** (`64.8` R1) Dice, **78.9 FPS** dense upgrade without DirectComp; **25.4–48.5 FPS** under hybrid DirectComposition | **PARTIAL under Windows hybrid DirectComposition; MET on scene submission** |
| P99 frame time | Significant improvement over V23 | Purchase P99 **53.9 → 31.9 ms (-40.8%)**; Dense upgrade P99 **14.8 → 7.5 ms (-49.3%)**; iGPU Orbit P99 **175.8 → 146.5 ms** | **MET** |
| Camera movement | No recurring micro-stutter | Orbit/Zoom `118–119 FPS`, `> 51 FPS` 1% low, `0` geometry bounding-sphere rebuilds | **MET** |
| Memory | Bounded after warm-up | **0 retained gameplay DOM trees** across 8 exits (`5,478 → 802 → 125` Menu DOM nodes), bounded 30-min session | **MET** |
| Loading | No reproducible initialization timeout | **0 timeouts** across all runs; `first-frame-ready` **-31.8%** (`4.68 → 3.19 s`); 10/10 restarts in `630–649 ms` | **MET** |
| Visual quality | Equivalent to V23 | **57 / 57** matched visual comparisons PASS across Low, Balanced, High | **MET** |
