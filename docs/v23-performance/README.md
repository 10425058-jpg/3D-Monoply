# V23 lossless performance optimization

V23 reduces buffer work, fixes an Arcade rendering defect, and releases GPU bindings on game exit. The optimizations preserve the authored triangles, material and texture settings, per-preset render resolution, shadow settings, and effects. The final 1080p Balanced comparison averaged 79.4–87.3 FPS across the eight Solo workloads. P95 frame times were 22.2–24.6 ms and 1% lows were 8.4–27.0 FPS, so the stable 60 FPS target remains unmet. [Visual comparison](VISUAL.md)

## What changed

| Area | Implementation and measured impact |
| --- | --- |
| Static geometry | Index bit-identical vertices in small procedural primitives and retain indexed vertices when merging Classic buildings and mascot islands. The expanded positions, normals, UVs, and colors hash to the same values in triangle order. Classic model buffers use 33.4% fewer bytes across eight cottage and eight hotel models. |
| Arcade construction | Upload only the range of instance matrices affected by animation. Reuse live buffers when a batch keeps its size. In the 22-lot diagnostic, dynamic vertex data uploaded during the upgrade fell from 15.91 MB to 1.63 MB. WebGL buffer creations fell from 74 to 36. The upload totals cover the full interaction window and include other scene effects. |
| Buffer lifetime | Dispose an Arcade instance buffer when its mesh detaches or is replaced. The previous cleanup deleted buffers still referenced by cached vertex bindings. The upgrade regression found zero stale draws on V23 in all three presets. Board tiles explicitly release their owned geometries and materials when their scene unmounts. |
| React and draw submission | Memoize static board architecture across ownership and hover updates. Keep empty tile overlays out of renderer traversal and preserve their capacity for future ownership. Idle renderer submission was 5.25 → 3.05 ms at the renderer checkpoint and 2.60 → 2.50 ms in the final comparison. Camera and turn results varied between runs. |
| Scene loading | Reuse the existing 216 KiB cloud density field across scene mounts. Each renderer owns its texture and uploads the same texels. The measured cold scenes requested 21 GLBs per build. The measured cold reveal times overlapped across builds. |
| Scene exit | Release GPU bindings for shared model, texture, and sprite caches after the last game Canvas exits. Keep the decoded CPU copies for reuse. An eight-exit test reduced retained gameplay trees from eight to one, with flat DOM and listener counts on V23. [Memory report](MEMORY.md) |

The geometry audit checks the entire triangle stream for the procedural assets it covers. GPU buffers in the table use byte counts from index and vertex arrays. [Before](evidence/geometry-before.json) · [After](evidence/geometry-after.json)

| Geometry set | Triangles | Before bytes | After bytes |
| --- | ---: | ---: | ---: |
| Board primitives | 880 | 50,800 | 37,264 |
| Development primitives | 466 | 32,944 | 27,012 |
| Classic houses and hotels | 12,256 | 1,299,744 | 865,296 |
| Four mascot islands | 192,844 | 9,500,316 | 9,267,324 |

The Balanced startup scene's inventory measured 34.17 → 33.93 MB of geometry array data. It recorded 0.694 MB of instance attributes and 35.87 MB of RGBA texture estimates in both builds. These are scene inventories. Driver allocation and compression may change the residency reported by GPU tools. [Before scene inventory](evidence/profile-before-rtx.json) · [After scene inventory](evidence/profile-after-rtx.json)

## 1080p foreground benchmarks

The reference is a clean production build from main at `80167ea` and the candidate is the production renderer at `2744def`. The laptop used an AMD Ryzen 9 8945HX, 15.3 GiB RAM, and an RTX 5060 Laptop GPU via ANGLE D3D11. Chrome 158.0.8127.108 ran at 1920 × 1080 and DPR 1 with Balanced graphics, the default compositor, normal animation, and the Windows Balanced power plan on AC power. Each build ran twice in A–B–B–A order. The sample uses the same viewport, fixtures and scripted camera paths. Dice and token measurements pool three identical rolls per run. The late-game board has 22 hotels and the fully developed capital. The separate Radeon 610M GPU ran the candidate soak during this comparison, sharing the laptop's CPU and power budget.

Each cell shows the average of two run summaries, before → after. The 1% low derives from the mean of the slowest 1% of the frame intervals in each run. The FPS measures scene submissions, while Chrome traces record compositor presentation separately. [Before first](evidence/perf-final-before-1.json) · [After first](evidence/perf-final-after-2.json) · [After second](evidence/perf-final-after-3.json) · [Before second](evidence/perf-final-before-4.json)

| Workload | Average FPS | 1% low FPS | P50 ms | P95 ms | P99 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Idle | 83.2 → 85.3 | 23.8 → 24.1 | 9.8 → 9.9 | 26.1 → 24.6 | 35.4 → 36.1 |
| Orbit | 85.9 → 85.5 | 30.0 → 27.0 | 10.2 → 10.0 | 23.8 → 24.1 | 29.2 → 34.4 |
| Zoom | 84.8 → 82.6 | 28.7 → 25.3 | 9.8 → 10.8 | 24.3 → 23.8 | 32.4 → 33.0 |
| Dice | 73.0 → 79.4 | 8.7 → 8.4 | 11.5 → 9.3 | 24.3 → 24.3 | 45.6 → 51.9 |
| Token movement | 83.1 → 84.9 | 30.6 → 25.3 | 10.5 → 9.8 | 23.9 → 23.1 | 32.0 → 35.1 |
| Purchase and coin transfer | 72.6 → 82.6 | 10.4 → 11.8 | 10.9 → 9.8 | 32.5 → 22.9 | 86.8 → 77.6 |
| Upgrade and notifications | 75.2 → 84.6 | 17.5 → 18.6 | 10.8 → 10.2 | 28.7 → 22.9 | 40.8 → 36.3 |
| Late game | 84.0 → 87.3 | 26.3 → 27.0 | 10.2 → 9.8 | 24.1 → 22.2 | 31.9 → 33.7 |

| Workload | Median render CPU ms | Median WebGL GPU ms | Draw calls | Submitted triangles |
| --- | ---: | ---: | ---: | ---: |
| Idle | 2.60 → 2.50 | 1.15 → 1.15 | 240 → 240 | 1,509,924 → 1,509,924 |
| Orbit | 2.65 → 2.75 | 1.04 → 1.03 | 237 → 237 | 1,438,385 → 1,438,385 |
| Zoom | 2.50 → 2.85 | 1.21 → 1.22 | 229 → 229 | 1,429,214 → 1,429,214 |
| Dice | 3.20 → 2.75 | 1.26 → 1.25 | 262 → 262 | 1,641,358 → 1,641,358 |
| Token movement | 3.15 → 3.15 | 1.25 → 1.27 | 266 → 266 | 1,641,446 → 1,641,446 |
| Purchase and coin transfer | 2.90 → 2.80 | 1.29 → 1.28 | 271 → 265 | 1,521,038 → 1,519,793 |
| Upgrade and notifications | 3.00 → 2.60 | 1.24 → 1.22 | 267 → 267 | 1,512,578 → 1,512,578 |
| Late game | 2.80 → 2.85 | 1.22 → 1.23 | 290 → 290 | 1,588,456 → 1,588,456 |

Orbit passes through different culling boundaries when the browser submits different samples along the same path. Active animation draws depend on the sampled phase and shadow invalidation. All presets retained their existing frustum bounds and shadow policies. Renderer CPU measures Three's render submission, and the asynchronously sampled GPU timer covers submitted WebGL work. The geometry totals describe submitted triangles, including shadow passes where active.

The deterministic Balanced shadow test counted zero shadow passes during stationary and camera-only windows in both builds. It counted four for the dice, seven during token movement, and one for a capital change. [Matched shadow counters](evidence/visual-final-balanced.json)

The earlier `6cdf922` checkpoint series also used foreground RTX Chrome and the A–B–B–A sequence. It measured larger orbit and zoom FPS regressions, faster idle submission, and a 21.4 → 16.8 ms late-game P95. The differences between series limit the size of any defensible performance claim to the work directly measured, including uploaded bytes and buffer lifetimes. [Earlier before first](evidence/perf-before-1.json) · [Earlier after first](evidence/perf-after-2.json) · [Earlier after second](evidence/perf-after-3.json) · [Earlier before second](evidence/perf-before-4.json)

## Bottlenecks and limits

1. **Presentation and frame pacing on the discrete GPU.** The separate foreground trace measured 15.0 → 15.7 ms P95 wall time in DXGI Present and 0.32 → 0.36 ms GPU-process CPU time in the same span. The clear-only WebGL control varied from 66.8 to 85.6 FPS across the two runs. Chrome confirmation of frame presentation can account for a large share of the tail. These traces do not attribute the entire orbit or zoom result to the compositor. [Main trace](evidence/trace-before.json) · [V23 trace](evidence/trace-after.json)
2. **GPU throughput on integrated hardware.** One initial Radeon 610M sample at 1080p measured 74.5 ms median WebGL GPU time against 4.2 ms median CPU submission. This single run diagnoses an expensive render workload on that adapter. Idle used around 1.51 million triangles. The dense turn scenes also submit the cached board shadow updates when casters move. [Initial integrated GPU sample](evidence/profile-before.json)
3. **Uploads and initial construction.** The RTX diagnostic recorded 50 → 48 program links and 21.1 → 18.4 ms waiting for link status. Main-thread startup tasks lasted up to 2.53 → 2.40 seconds. The cold gameplay reveal was 5.65 and 14.39 seconds on main and 5.78 and 6.14 seconds on the renderer checkpoint. Scene generation, asset decoding, render submission, and the first-frame fence all contribute. The 22-lot transaction was the largest measured opportunity to reduce dynamic buffer uploads. Updating only the changed matrices and keeping referenced buffers addressed that cost. [Before profile](evidence/profile-before-rtx.json) · [After profile](evidence/profile-after-rtx.json)

The RTX layer diagnostic toggled only the near cloud deck during idle and restored it. Median WebGL GPU time changed by less than 0.05 ms in both repeats. During the dense upgrade, sampling recorded 0.59 → 0.61 MB of live allocations with the React probe. That result describes a sample of retained allocations at the end of the transaction window. [Before layer and allocation probe](evidence/profile-before-react.json) · [After layer and allocation probe](evidence/profile-after-react.json)

The renderer main thread recorded one minor collection in each four-second idle trace, lasting 1.37 ms on main and 1.71 ms on V23. The console and trace checks cover the tested workloads, with the soak responsible for longer-term memory behavior. [Main-thread trace summary](evidence/trace-main-thread.json)

The production React probe recorded zero React DOM or React Three Fiber commits during either idle window. The upgrade produced 6 DOM and 5 Fiber commits per build. The scoped batch lifetime reduced buffer creation even as Fiber reported 1,165 → 1,304 committed component-work flags. These counts use React 18's flag on the committed tree. [Main React probe](evidence/profile-before-react.json) · [V23 React probe](evidence/profile-after-react.json)

The existing renderer uses shared and instanced scenery, quality-specific GLBs and atlases, a baked sky, static shadow caching, and bounded coin and particle effects. Existing picking separates world scenery from the 40 play spaces. Online presentation derives its effects from committed match state. The source changes target redundant rendering work in those systems.

The next lossless experiments are conservative spatial partitioning for oversized scenery batches, profiling on another Windows driver and a comparable desktop GPU, and moving deterministic scene generation off the main thread.

### Optional graphics trade-offs

An explicitly selected render scale could lower pixel work on integrated adapters. An additional atmosphere tier could reduce volumetric shader work on the same hardware. Each option would change appearance and requires approval and a separate visual comparison. V23 ships with the existing graphics controls and presets.

## Functional verification

- Frontend and backend TypeScript checks, both production builds, and 263 frontend and 71 backend tests passed with Node 24.21.0.
- The browser matched all 40 board picking targets, city bounds, island statues, environment assets, and fallback counts. Desktop mouse and mobile viewport touch both opened the same deed. The live water clocks advanced, froze with reduced motion or a hidden document, and resumed as expected. [Browser regression](evidence/board-regression.json)
- The menu and route checks passed at four viewport sizes. Pixel comparisons after WebGL context recovery passed at Low, Balanced, and High. [Menu](evidence/menu-regression.json) · [Low recovery](evidence/context-low.json) · [Balanced recovery](evidence/context-balanced.json) · [High recovery](evidence/context-high.json)
- Both builds completed the 30-minute restart soak and a separate 30-minute continuous match. The V23 continuous match completed 244 turns and ended at 21.98 MB of post-GC heap. [Memory report](MEMORY.md)
- A local NestJS and PostgreSQL server backed two authenticated browser seats. Both builds verified opening rolls, a $25 trade, committed dice and movement, purchase synchronization, and reconnecting to the same match. The live server generated the opening and turn dice. [Main Online](evidence/online-before.json) · [V23 Online](evidence/online-after.json)
- The Solo browser suite passed, including movement, rent, buildings, cards, auctions, AI, restart, all three context recovery checks, and eight focused rules scenarios. The longer Online suite exposed an intermittent first-frame timeout on hard reload on both main and V23. A diagnostic V23 run completed all 11 scenarios with the gameplay tab activated before reload and startup fence instrumentation enabled. A subsequent run without the probe still hit the timeout. [Online diagnostic](evidence/online-browser-diagnostic.json)
- Hosted CI passed the build, all 11 Online scenarios, the authenticated rules check, and the menu browser tests. The Online hard reload used the existing Retry button once. The remaining CI failure was the Solo dice observer on SwiftShader. Its trace jumped from a pre-roll frame to a settled board 5.9 seconds later and missed the visible dice window. The same Solo suite passed locally with hardware-backed Chrome. [Hosted CI](https://github.com/10425058-jpg/3D-Monoply/actions/runs/48015837971)

## Online and mobile measurements

The Online timings use Balanced at 1920 × 1080 on the same RTX laptop with two isolated browser profiles. These individual windows ran while the separate integrated GPU hosted the V23 soak. They represent this combined load on the laptop. The live roll sample includes server and client presentation, and both recorded the same faces on their independently rolled turn.

| Online workload | Average FPS | P95 ms | Median CPU ms | Median GPU ms |
| --- | ---: | ---: | ---: | ---: |
| Idle | 32.2 → 45.8 | 68.7 → 42.6 | 3.1 → 1.8 | 1.10 → 1.04 |
| Two-seat trade | 33.0 → 40.1 | 75.5 → 47.7 | 3.3 → 2.8 | 1.15 → 1.13 |
| Live roll and movement | 31.0 → 33.5 | 70.8 → 67.6 | 4.5 → 3.4 | 1.28 → 1.29 |

The mobile check uses a 390 × 844 touch viewport with browser DPR 2 and the existing Low preset. That preset drew a 351 × 759 buffer on laptop Chrome. Idle was 79.4 → 84.4 FPS and late game was 67.4 → 70.8 FPS. Mobile hardware and thermal performance remain unverified. [Main mobile viewport](evidence/mobile-before.json) · [V23 mobile viewport](evidence/mobile-after.json)

## Reproduce

Build the baseline and candidate from their respective source trees with the checked-in dependency lockfile. The scripts use Chrome at the default Windows install path unless `CHROME_PATH` is set. Set `GPU_ADAPTER_LUID` for the test GPU when using a hybrid Windows laptop. `V23_HEADED=1` uses a foreground window for the primary benchmark. The restart soak, continuous match, and detailed WebGL profiling commands disable DirectComposition in their dedicated test browser. The `session` workload stays in the same match for 30 minutes and measures memory after each turn.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd --prefix backend run lint
npm.cmd --prefix backend test
$specs = @(Get-ChildItem tests -File -Filter '*.test.*' | Select-Object -ExpandProperty FullName)
node --import tsx --test @specs
$baselineDist = 'C:/path/to/main-80167ea/dist'
$env:V23_OUTPUT = '.v23-reproduce.local'
node scripts/v23-captures.mjs $baselineDist dist
$env:V23_HEADED = '1'
node scripts/v23-review.mjs perf $baselineDist before
node scripts/v23-review.mjs perf dist after
node scripts/v23-review.mjs trace $baselineDist before
node scripts/v23-review.mjs trace dist after
Remove-Item Env:V23_HEADED
node scripts/v23-review.mjs profile $baselineDist before
node scripts/v23-review.mjs profile dist after
node scripts/v23-review.mjs mobile $baselineDist before
node scripts/v23-review.mjs mobile dist after
node scripts/v23-review.mjs soak $baselineDist before
node scripts/v23-review.mjs soak dist after
node scripts/v23-review.mjs session $baselineDist before
node scripts/v23-review.mjs session dist after
$env:V23_EXIT_CYCLES = '8'
node scripts/v23-detached.mjs $baselineDist before
$env:V23_EXPECT_BOUNDED = '1'
node scripts/v23-detached.mjs dist after
```

For the Online run, set `DATABASE_URL` to a disposable loopback PostgreSQL database and apply the repository migrations. Build the backend with `npm.cmd --prefix backend run build`. Run `node scripts/v23-online.mjs $baselineDist before` and `node scripts/v23-online.mjs dist after`.
