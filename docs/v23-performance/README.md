# V23 lossless performance optimization

V23 reduces buffer work and fixes an Arcade rendering defect. The optimizations preserve the authored triangles, material and texture settings, per-preset render resolution, shadow settings, and effects. Foreground Chrome on the RTX 5060 Laptop averaged at least 60 FPS across the paired Balanced workload summaries. Frame-time tails still missed the 18.5 ms P95 and 50 FPS 1% low targets in several scenarios. [Visual comparison](VISUAL.md)

## What changed

| Area | Implementation and measured impact |
| --- | --- |
| Static geometry | Index bit-identical vertices in small procedural primitives and retain indexed vertices when merging Classic buildings and mascot islands. The expanded positions, normals, UVs, and colors hash to the same values in triangle order. Classic model buffers use 33.4% fewer bytes across eight cottage and eight hotel models. |
| Arcade construction | Upload only the range of instance matrices affected by animation. Reuse live buffers when a batch keeps its size. In the 22-lot diagnostic, dynamic vertex data uploaded during the upgrade fell from 15.91 MB to 1.63 MB. WebGL buffer creations fell from 74 to 36. The upload totals cover the full interaction window and include other scene effects. |
| Buffer lifetime | Dispose an Arcade instance buffer when its mesh detaches or is replaced. The previous cleanup deleted buffers still referenced by cached vertex bindings. The upgrade regression found zero stale draws on V23 in all three presets. Board tiles explicitly release their owned geometries and materials when their scene unmounts. |
| React and draw submission | Memoize static board architecture across ownership and hover updates. Keep empty tile overlays out of renderer traversal and preserve their capacity for future ownership. Idle renderer submission was 5.25 → 3.05 ms in the foreground comparison. Several camera and turn results varied between repeats, so the table gives per-workload timing. |
| Scene loading | Reuse the existing 216 KiB cloud density field across scene mounts. Each renderer owns its texture and uploads the same texels. The measured cold scenes requested 21 GLBs per build. The measured cold reveal times overlapped across builds. |

The geometry audit checks the entire triangle stream for the procedural assets it covers. GPU buffers in the table use byte counts from index and vertex arrays. [Before](evidence/geometry-before.json) · [After](evidence/geometry-after.json)

| Geometry set | Triangles | Before bytes | After bytes |
| --- | ---: | ---: | ---: |
| Board primitives | 880 | 50,800 | 37,264 |
| Development primitives | 466 | 32,944 | 27,012 |
| Classic houses and hotels | 12,256 | 1,299,744 | 865,296 |
| Four mascot islands | 192,844 | 9,500,316 | 9,267,324 |

## 1080p foreground benchmarks

The reference is a clean production build from main at `80167ea`. The laptop used an AMD Ryzen 9 8945HX, 15.3 GiB RAM, and an RTX 5060 Laptop GPU via ANGLE D3D11. Chrome 158.0.8127.108 ran at 1920 × 1080 and DPR 1 with Balanced graphics, the default compositor, normal animation, and the Windows Balanced power plan on AC power. Each build ran twice in alternating A–B–B–A order. The sample uses the same viewport, fixtures and scripted camera paths. Dice and token measurements pool three identical rolls per run. The late-game board has 22 hotels and the fully developed capital.

Each cell shows the average of two run summaries, before → after. The 1% low derives from the mean of the slowest 1% of the frame intervals in each run. The FPS measures scene submissions, while Chrome traces record compositor presentation separately. [Before first](evidence/perf-before-1.json) · [After first](evidence/perf-after-2.json) · [After second](evidence/perf-after-3.json) · [Before second](evidence/perf-before-4.json)

| Workload | Average FPS | 1% low FPS | P50 ms | P95 ms | P99 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Idle | 78.4 → 75.3 | 19.3 → 36.7 | 11.4 → 12.6 | 25.7 → 21.2 | 41.4 → 35.2 |
| Orbit | 92.7 → 75.6 | 25.2 → 19.0 | 8.6 → 11.8 | 25.6 → 32.9 | 34.1 → 47.1 |
| Zoom | 102.4 → 71.8 | 30.2 → 22.2 | 8.4 → 13.8 | 23.6 → 30.2 | 30.0 → 43.2 |
| Dice | 81.1 → 63.9 | 11.7 → 10.8 | 10.3 → 13.9 | 18.5 → 20.1 | 42.4 → 43.2 |
| Token movement | 86.6 → 67.6 | 41.5 → 41.6 | 9.7 → 13.9 | 18.4 → 26.5 | 31.7 → 32.7 |
| Purchase and coin transfer | 63.3 → 60.3 | 10.4 → 12.1 | 11.7 → 14.0 | 31.0 → 32.1 | 93.6 → 78.7 |
| Upgrade and notifications | 71.4 → 68.2 | 20.1 → 23.1 | 12.2 → 13.7 | 22.3 → 21.6 | 31.0 → 35.9 |
| Late game | 70.5 → 72.0 | 45.3 → 45.8 | 14.1 → 13.9 | 21.4 → 16.8 | 27.5 → 21.9 |

| Workload | Median render CPU ms | Median WebGL GPU ms | Draw calls | Submitted triangles |
| --- | ---: | ---: | ---: | ---: |
| Idle | 5.25 → 3.05 | 1.27 → 1.13 | 240 → 240 | 1,509,924 → 1,509,924 |
| Orbit | 4.15 → 3.50 | 1.15 → 1.01 | 236 → 235 | 1,435,342 → 1,430,972 |
| Zoom | 3.15 → 3.50 | 1.38 → 1.21 | 229 → 229 | 1,429,214 → 1,429,214 |
| Dice | 3.65 → 3.80 | 2.01 → 1.95 | 262 → 262 | 1,641,358 → 1,641,358 |
| Token movement | 3.35 → 3.75 | 1.97 → 1.92 | 266 → 266 | 1,641,446 → 1,641,446 |
| Purchase and coin transfer | 3.70 → 3.65 | 2.45 → 1.86 | 266 → 272 | 1,521,038 → 1,521,038 |
| Upgrade and notifications | 3.15 → 3.40 | 2.00 → 1.90 | 267 → 267 | 1,512,578 → 1,512,578 |
| Late game | 3.95 → 3.30 | 2.50 → 2.52 | 290 → 290 | 1,588,456 → 1,588,456 |

Orbit passes through different culling boundaries when the browser submits different samples along the same path. Active animation draws depend on the sampled phase and shadow invalidation. All presets retained their existing frustum bounds and shadow policies. Renderer CPU measures Three's render submission, and the asynchronously sampled GPU timer covers submitted WebGL work. The geometry totals describe submitted triangles, including shadow passes where active.

## Bottlenecks and limits

1. **Presentation and frame pacing on the discrete GPU.** The separate foreground trace measured 15.0 → 15.7 ms P95 wall time in DXGI Present and 0.32 → 0.36 ms GPU-process CPU time in the same span. The clear-only WebGL control varied from 66.8 to 85.6 FPS across the two runs. Chrome confirmation of frame presentation can account for a large share of the tail. These traces do not attribute the entire orbit or zoom result to the compositor. [Main trace](evidence/trace-before.json) · [V23 trace](evidence/trace-after.json)
2. **GPU throughput on integrated hardware.** One initial Radeon 610M sample at 1080p measured 74.5 ms median WebGL GPU time against 4.2 ms median CPU submission. This single run diagnoses an expensive render workload on that adapter. Idle used around 1.51 million triangles. The dense turn scenes also submit the cached board shadow updates when casters move. [Initial integrated GPU sample](evidence/profile-before.json)
3. **Uploads and initial construction.** The RTX diagnostic recorded 50 program links in each build. Synchronous link status took tens of milliseconds in total, while long main-thread startup tasks exceeded one second. Scene generation, decode, render submission, and the first-frame fence contribute to startup. The 22-lot transaction was the clearest removable bandwidth waste. Dynamically uploading only the changed matrices and keeping referenced buffers directly addressed that cost. [Before profile](evidence/profile-before-rtx.json) · [After profile](evidence/profile-after-rtx.json)

The renderer main thread recorded one minor collection in each four-second idle trace, lasting 1.37 ms on main and 1.71 ms on V23. The console and trace checks cover the tested workloads, with the soak responsible for longer-term memory behavior. [Main-thread trace summary](evidence/trace-main-thread.json)

The existing renderer uses shared and instanced scenery, quality-specific GLBs and atlases, a baked sky, static shadow caching, and bounded coin and particle effects. Existing picking separates world scenery from the 40 play spaces. Online presentation derives its effects from committed match state. The source changes target redundant rendering work in those systems.

The next lossless experiments are conservative spatial partitioning for oversized scenery batches, profiling on another Windows driver and a comparable desktop GPU, and moving deterministic scene generation off the main thread. Optional quality controls such as an explicitly selected render scale or an atmosphere quality tier need approval and their own visual comparison.

## Functional verification

- Frontend and backend TypeScript checks, both production builds, and 262 frontend and 71 backend tests passed with Node 24.21.0.
- The browser matched all 40 board picking targets, city bounds, island statues, environment assets, and fallback counts. Desktop mouse and mobile viewport touch both opened the same deed. The live water clocks advanced, froze with reduced motion or a hidden document, and resumed as expected. [Browser regression](evidence/board-regression.json)

## Reproduce

Build the baseline and candidate from their respective source trees with the checked-in dependency lockfile. The scripts use Chrome at the default Windows install path unless `CHROME_PATH` is set. Set `GPU_ADAPTER_LUID` for the test GPU when using a hybrid Windows laptop. `V23_HEADED=1` uses a foreground window for the primary benchmark. The soak and detailed WebGL profiling commands disable DirectComposition in their dedicated test browser.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd --prefix backend run lint
npm.cmd --prefix backend test
$specs = @(Get-ChildItem tests -File -Filter '*.test.*' | Select-Object -ExpandProperty FullName)
node --import tsx --test @specs
$baselineDist = 'C:/path/to/main-80167ea/dist'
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
```

For the Online run, set `DATABASE_URL` to a disposable loopback PostgreSQL database and apply the repository migrations. Build the backend with `npm.cmd --prefix backend run build`. Run `node scripts/v23-online.mjs $baselineDist before` and `node scripts/v23-online.mjs dist after`.
