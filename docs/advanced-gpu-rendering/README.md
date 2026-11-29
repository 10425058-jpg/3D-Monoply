# Advanced GPU rendering

The baseline is `c09f35450bc71bbe3df5cc6d89f4a2cfc2a98cc8`, the latest `main` at the start of this work. It includes V10–V12, the PR #102 atmosphere, and the PR #103 camera. The changes to normal rendering are confined to the sky and cloud-card renderer.

The follow-up holds one foreground Chrome process per adapter, adds Chrome compositor traces, and repeats the paired timing on the RTX 5060 and Radeon 610M. [Foreground frame-pacing results](FOREGROUND.md)

## Baseline validation

Chrome 158 reported hardware WebGL on both adapters on an AMD Ryzen 9 8945HX system. All runs below used Balanced graphics at 1440 × 900 and drawing-buffer DPR 1. The headed test tab was visible and focused. The primary runs disabled the legacy audit timer.

| Adapter and session | Idle FPS | Orbit FPS | Zoom FPS | Orbit CPU render median |
|---|---:|---:|---:|---:|
| Radeon 610M, D3D11 foreground | 1.51 | 1.61 | 2.15 | 3.4 ms |
| Radeon 610M, D3D11 headless | 2.61 | 1.81 | 2.00 | 3.5 ms |
| Radeon 610M, OpenGL headless | 1.67 | 1.96 | 2.02 | 2.5 ms |
| Radeon 610M, D3D11 headless with legacy queries | 1.94 | 1.08 | 1.82 | 2.9 ms |
| RTX 5060, D3D11 foreground | 24.15 | 18.09 | 18.47 | 2.2 ms |

The Radeon reproduced the large frame gaps from the camera report. The exact FPS and GPU elapsed times varied with the session. Two valid foreground D3D11 queries across the complete Radeon scene took 148 and 198 ms. Individual atmospheric draws measured fractions of a millisecond in separate windows. The legacy disjoint reads took under 1 ms in the current Radeon windows. The earlier Direct3D CPU trace accumulated seconds in those reads. The frame gaps persisted with the timer disabled, and the precise source of the Radeon stalls remains unresolved. [Radeon backend runs](evidence/backend-validation-before-balanced.json) · [Radeon layer samples](evidence/layer-profile-before-balanced.json) · [RTX baseline](evidence/backend-validation-before-rtx-balanced.json) · [PR #103 camera report](../camera-motion/README.md)

For the paired comparison, Chrome was pinned to the RTX 5060 through its local DXGI adapter ID. The GPU process and the WebGL renderer string verified the selected hardware. This was a per-session launch option. [Chromium's ANGLE adapter selection](https://github.com/chromium/chromium/blob/main/ui/gl/gl_display.cc)

## Rendering changes

- The sky and solar disc draw at clear depth after opaque geometry. Depth rejection can skip the sky sample where an opaque surface already covers it. Transparent terrain, clouds, and water still composite over the sky in their existing order.
- The cloud-card batch uses the existing instance-visibility helper with conservative bounds for the camera-facing corners and full drift. Visible cards keep their original stable depth sort. Changed instance slots upload as a bounded range, and the buffer retains reusable slots as cards move out of view.

The renderer reuses the existing sky bake, cloud atlas, and precomputed 3D cloud density and lighting field. A shader trial moved atlas addressing and haze to flat vertex values. It changed the rendered cloud appearance in the D3D11 overview and waterfall captures. The trial was reverted, retaining the original cloud-card shader.

The fixed-pose layer probe wraps sample draws with elapsed-time queries. It reads available results asynchronously and checks disjoint status after the window. Frame pacing and input measurements run with the timer disabled. [Khronos timer query specification](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/)

## Measurement method

The production previews run sequentially in fresh foreground Chrome contexts at Balanced, 1440 × 900, and DPR 1. The frame-pacing comparison alternates build order across three pairs. Idle, orbit, zoom, and late-game windows last about eight seconds each. Each run warms the dice and token effects, then measures six dice rolls and token movements, three upgrades, Arcade and Classic stress fixtures, and settings transitions.

Average FPS comes from consecutive render submission intervals. The 1% low uses the average duration of the slowest 1% of those intervals. Estimated missed slots use the 60 Hz budget. Native input latency ends at the first render submission with the requested change in yaw or distance. CPU time covers renderer submission, and the query-enabled passes sample GPU time independently. The resource figures include renderer object counts, WebGL allocations and uploads, and CPU-side estimates of uploaded geometry and texture data.

## Foreground frame pacing

Each cell gives the median of three runs per build in before → after order. The 60 Hz column counts estimated missed frame slots over each workload window. The benchmark records submission times. Display presentation was outside these measurements.

| Workload | Average FPS | 1% low FPS | p50 (ms) | p95 (ms) | p99 (ms) | Missed 60 Hz slots |
|---|---:|---:|---:|---:|---:|---:|
| Idle | 35.75 → 34.28 | 9.79 → 9.29 | 18.70 → 22.20 | 70.80 → 70.20 | 95.30 → 99.80 | 240 → 248 |
| Continuous orbit | 37.29 → 34.74 | 9.08 → 10.19 | 19.60 → 19.80 | 69.90 → 70.60 | 98.70 → 92.50 | 226 → 245 |
| Zoom | 35.80 → 34.61 | 9.40 → 9.54 | 19.50 → 20.20 | 73.80 → 68.00 | 101.60 → 92.70 | 245 → 234 |
| Dice rolling | 35.48 → 37.49 | 9.93 → 8.84 | 18.90 → 16.70 | 69.80 → 68.70 | 82.90 → 96.60 | 110 → 106 |
| Token movement | 36.77 → 38.17 | 10.83 → 8.81 | 18.50 → 19.00 | 69.80 → 66.80 | 83.90 → 102.10 | 170 → 172 |
| Construction | 33.63 → 31.31 | 6.05 → 5.93 | 20.70 → 21.20 | 75.60 → 74.60 | 100.00 → 120.20 | 107 → 124 |
| Arcade late game | 35.11 → 33.88 | 9.46 → 9.25 | 19.70 → 20.90 | 74.60 → 68.90 | 95.90 → 95.30 | 244 → 252 |
| Classic late game | 35.74 → 36.85 | 9.64 → 9.32 | 19.00 → 18.90 | 68.00 → 73.30 | 101.50 → 100.00 | 242 → 235 |
| Popup and settings | 37.27 → 35.40 | 12.69 → 9.09 | 18.80 → 21.90 | 66.70 → 70.30 | 73.40 → 103.20 | 71 → 73 |

Orbit average FPS was 164.69 → 33.78, 37.29 → 39.44, and 34.28 → 34.74 in the three pairs. Zoom was 164.69 → 34.61, 35.80 → 36.31, and 34.26 → 34.31. The candidate ran first in round 2. The first baseline sustained about 165 FPS even while idle. The third candidate switched to a faster cadence partway through its later workloads. Foreground session cadence varied more than the measured cost of either rendering change. The paired results show mixed pacing and leave stable 30–60 FPS unverified. [Individual runs, frame samples, and conditions](evidence/foreground/benchmark-balanced.json)

## Render work and GPU timing

CPU, draw, and triangle counts come from the three timer-free pairs. GPU elapsed time comes from a separate four-second pair with sparse asynchronous queries. Sample counts vary with session cadence, so the GPU values are diagnostic estimates.

| Workload | CPU p50 (ms) | GPU p50 (ms) | GPU samples | Draw calls | Submitted triangles |
|---|---:|---:|---:|---:|---:|---:|
| Idle | 2.20 → 3.10 | 2.198 → 0.868 | 165 → 144 | 262 → 262 | 969,786 → 969,754 |
| Continuous orbit | 2.40 → 2.90 | 0.759 → 0.856 | 165 → 130 | 255 → 255 | 955,537 → 943,965 |
| Zoom | 2.20 → 2.80 | 0.731 → 0.710 | 163 → 82 | 260 → 260 | 967,318 → 967,286 |
| Dice rolling | 2.50 → 2.60 | 2.296 → 1.547 | 172 → 39 | 293 → 293 | 1,096,902 → 1,096,870 |
| Token movement | 2.60 → 2.50 | 2.361 → 3.193 | 235 → 60 | 294 → 294 | 1,096,846 → 1,096,806 |
| Construction | 2.90 → 2.80 | 2.386 → 2.903 | 157 → 31 | 292 → 292 | 983,946 → 983,914 |
| Arcade late game | 2.30 → 2.70 | 2.345 → 0.695 | 165 → 30 | 281 → 281 | 1,064,153 → 1,064,121 |
| Classic late game | 4.70 → 4.00 | 2.788 → 2.893 | 165 → 35 | 434 → 434 | 938,602 → 938,570 |
| Popup and settings | 2.60 → 2.60 | 2.273 → 0.719 | 95 → 23 | 281 → 281 | 1,064,153 → 1,064,121 |

Orbit and other moving views traverse different intermediate poses as submission cadence changes. Fixed-pose counters isolate the batch difference. The board probe reduced cloud submission from 32 to 15 cards and total submitted triangles from 952,680 to 952,646 while keeping 257 draw calls. At the through-deck pose 6 cards remained in the frustum. The depth-tested sky draw took 0.019 ms versus 0.181 ms on the RTX. The complete fixed-pose render was 2.810 ms before and 2.847 ms after. [GPU workload samples](evidence/gpu-workloads/benchmark-balanced.json) · [Fixed-pose baseline](evidence/paired-layers/layer-profile-before-rtx-balanced.json) · [Fixed-pose candidate](evidence/paired-layers/layer-profile-after-rtx-balanced.json)

| Layer or pass at matched pose | Before GPU p50 (ms) | After GPU p50 (ms) |
|---|---:|---:|
| Complete render | 2.8100 | 2.8468 |
| Sky | 0.1807 | 0.0189 |
| Sun patch, horizon | 0.0002 | 0.0002 |
| Volumetric deck, close | 0.0780 | 0.0300 |
| Cloud cards | 0.0083 | 0.0084 |
| Mountain layers | 0.0206 | 0.0190 |
| Distant islets | 0.0028 | 0.0004 |
| Waterfall sheets, close | 0.0110 | 0.0092 |
| Waterfall spray, close | 0.0017 | 0.0017 |
| Sakura leaf draws | 0.1076 | 0.1103 |
| Sparkles | 0.0000 | 0.0000 |

Layer queries were collected in separate windows. The deck and islet shaders are unchanged, so their timing deltas cannot be attributed to shader work in this branch. The sparkles readout was at the timer floor. Fog is integrated into several layer shaders and shares their timings. The stationary and camera-only workloads submitted zero shadow passes on both builds. Existing shadow invalidation supplied the depth updates during gameplay in the matched captures.

## Uploads, shader compilation, and retained resources

The orbit windows uploaded 2.94 → 1.06 MB, 1.68 → 1.17 MB, and 1.54 → 1.07 MB across the three pairs. The second and third pairs also reduced bytes per frame by 35% and 31%, respectively. The first baseline submitted nearly five times as many orbit frames as its candidate and used fewer bytes per frame. Neither build created buffers or textures during the orbit windows. The Classic fixture settled at 428 geometries, 39 textures, and 68 resident shader programs after the first repeat on both builds, then stayed at those counts. Estimated resident texture RGBA data was 34.8 MB and geometry attributes were 23.2 MB. These are renderer-side estimates. Driver VRAM was outside the counters.

Both builds linked 88 programs over each full replay. Warm dice, movement, and camera windows triggered zero links. The construction samples still linked three to five programs and were the only timer-free benchmark workload with long tasks. Across the three runs, construction recorded a median of four → three long tasks and 424 → 347 ms of their combined duration. The remaining long frames during camera motion tended to occur outside JavaScript long tasks. The in-browser probes leave the source of those waits unresolved. [Per-window uploads, allocations, long tasks, and links](evidence/foreground/benchmark-balanced.json)

## Native input latency

This separate test dispatched pointer and wheel events through Chrome and measured from event time to submitting a changed camera pose. The opt-in probe reads scene metadata after render submission to detect that change. The table pools 30 samples per gesture per build from the two initial and four repeat foreground pairs. Every sample received a response within the deadline. [Initial native-input runs](evidence/input/comparison-balanced.json) · [Repeat native-input runs](evidence/input-repeat/comparison-balanced.json)

| Input | Event to submit p50 (ms) | Event to submit p95 (ms) | Handler to submit p50 (ms) | Handler to submit p95 (ms) |
|---|---:|---:|---:|---:|
| Orbit drag | 10.50 → 14.50 | 58.37 → 51.16 | 2.65 → 3.15 | 6.35 → 7.26 |
| Wheel zoom | 64.45 → 78.25 | 114.24 → 120.52 | 2.90 → 2.85 | 4.27 → 5.31 |

Orbit p95 was higher in both initial pairs, then lower in three of four repeat pairs. Zoom timing also varied. The larger wheel delays accrued before the event reached the browser listener. Handler-to-submit medians remained near 3 ms on both builds. These measurements leave a responsiveness gain unverified.

## Visual comparison

The captures share the renderer, camera pose, scene fixture, draw-buffer size, and controlled animation clock. All 33 comparisons passed across Low, Balanced, and High. The comparison allowed at most eight pixels per capture with a difference above three channel levels. The worst capture had five such pixels. The cloud-deck view was pixel-identical at all three presets. Shadow-map activity matched per preset in the idle, camera-only, dice, movement, upgrade, and landmark probes. [Low conditions and pixels](evidence/captures/low/conditions.json) · [Balanced conditions and pixels](evidence/captures/balanced/conditions.json) · [High conditions and pixels](evidence/captures/high/conditions.json)

| Preset | View | Before | After |
|---|---|---|---|
| Balanced | Board overview | [PNG](evidence/captures/balanced/before/01-overview.png) | [PNG](evidence/captures/balanced/after/01-overview.png) |
| Balanced | Islands and waterfalls | [PNG](evidence/captures/balanced/before/04-floating-islands-waterfalls.png) | [PNG](evidence/captures/balanced/after/04-floating-islands-waterfalls.png) |
| Balanced | Active construction | [PNG](evidence/captures/balanced/before/07-property-construction.png) | [PNG](evidence/captures/balanced/after/07-property-construction.png) |
| Balanced | Developed Arcade board | [PNG](evidence/captures/balanced/before/08-late-game.png) | [PNG](evidence/captures/balanced/after/08-late-game.png) |
| Balanced | Sunset horizon | [PNG](evidence/captures/balanced/before/10-sunset-horizon.png) | [PNG](evidence/captures/balanced/after/10-sunset-horizon.png) |
| Balanced | Through the volumetric deck | [PNG](evidence/captures/balanced/before/11-volume-through-cloud-deck.png) | [PNG](evidence/captures/balanced/after/11-volume-through-cloud-deck.png) |
| High | Board overview | [PNG](evidence/captures/high/before/01-overview.png) | [PNG](evidence/captures/high/after/01-overview.png) |
| Low | Islands and waterfalls | [PNG](evidence/captures/low/before/04-floating-islands-waterfalls.png) | [PNG](evidence/captures/low/after/04-floating-islands-waterfalls.png) |

## Regression checks

The TypeScript check and both production builds passed. All 93 targeted tests for atmospheric rendering, cloud projection and assets, graphics, waterfall rendering, animations, camera motion, and solo rules passed. The three production CSS chunks matched byte for byte.

Both builds passed the desktop and touch camera smoke checks in foreground Chrome, including preservation of the view through a roll, token movement, resize, and a hidden-tab cycle. The smoke test now allows settling by elapsed time because a fixed frame count timed out at higher refresh rates. The camera implementation from PR #103 is identical across both builds. The V12 browser replay also passed all six checks on the candidate, including card reveals, rent dialogs and audio, and mobile reduced motion. [V12 browser results](evidence/checks/v12-browser.json)

## Reproduce

Build `main` at the baseline revision and this branch separately with `npm run build`. Serve their outputs on loopback ports 4370 and 4371. Set `GPU_ADAPTER_LUID` to the local DXGI adapter ID if Chrome needs an explicit device choice. `CHROME_PATH` can select the local Chrome binary.

```powershell
$env:V10_BASELINE_URL = 'http://127.0.0.1:4370'
$env:V10_CANDIDATE_URL = 'http://127.0.0.1:4371'
$env:V10_HEADED = '1'
$env:V10_ANGLE = 'd3d11'
$env:V10_ROUNDS = '3'
$env:V10_GPU = 'off'
$env:V10_OUTPUT = '.cloud-gpu-phase2-evidence.local/recheck/foreground'
node scripts/v10-performance.mjs --extended --warm-dice
```

Use `V10_GPU=sparse` for an independent query-enabled run, with `V10_WINDOW_MS=4000` and a different `V10_OUTPUT`. For individual draws, set a fresh `GPU_OUTPUT` and run `node scripts/gpu-rendering-diagnostics.mjs --layers` with `GPU_VARIANTS=d3d11-headed` once per build, changing `GPU_URL` and `GPU_BUILD`. The matched capture command is `node scripts/v10-captures.mjs --matched-shadow-cache`. To replay native input, set a fresh `MOTION_OUTPUT` and run `node scripts/camera-motion-benchmark.mjs` with `MOTION_BASELINE_URL`, `MOTION_CANDIDATE_URL`, `MOTION_HEADED=1`, `MOTION_ANGLE=d3d11`, and `MOTION_ROUNDS=4`.
