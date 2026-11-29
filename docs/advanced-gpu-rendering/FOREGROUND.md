# Foreground frame-pacing follow-up

This follow-up compares `main` at `c09f35450bc71bbe3df5cc6d89f4a2cfc2a98cc8` with the sky and cloud changes in `277019662eec23592b6cabcc1d4b27f92bbdc053`. Both production builds include the same opt-in audit callback payload. It reads the camera position from the submitted frame for the latency probe. Ordinary play keeps the PR #103 camera, scene assets, effects, and artwork.

## Benchmark design

Chrome 158.0.8127.38 ran in a normal foreground window at 1440 × 900, drawing-buffer DPR 1, Balanced graphics, and normal motion. Windows build 26300 reported a Console session, the Balanced power plan, and the active 2560 × 1600 panel at 165 Hz. The RTX 5060 used driver `32.0.16.1074`, and the Radeon 610M used `32.0.21030.34003`. Both used hardware ANGLE D3D11, verified by Chrome's GPU process and the game’s WebGL renderer.

Each adapter used one browser process and tab for four alternating pairs. Each build received the same warm-up, game fixture, and starting pose. Idle, continuous orbit, zoom, and the populated Arcade fixture used eight-second windows on the RTX and sixteen-second windows on the Radeon. The harness logs focus and visibility transitions. A pure rAF page and a WebGL canvas that only clears run before and after the game comparisons. The paired benchmark disables WebGL timer queries and Chrome tracing.

An independent `requestAnimationFrame` callback observes the browser cadence. The game audit timestamps completion of the Three.js world render call. A separate native DevTools mouse probe records the browser event timestamp, the document capture listener timestamp, and the first frame submitted with the requested change in yaw or radius. The latency numbers end at scene submission. Chrome trace diagnostics cover the later compositor stages and run in separate windows. [Chrome tracing protocol](https://chromedevtools.github.io/devtools-protocol/tot/Tracing/) · [Chromium frame pipeline](https://chromium.googlesource.com/chromium/src.git/+/refs/heads/main/docs/life_of_a_frame.md)

## Why a fast render still produces a slow frame

The earlier 2.81–2.85 ms GPU elapsed time covered the 3D commands inside the WebGL render. Chrome still needs to service the command buffer, composite, present through DXGI, and receive swap acknowledgement before it can sustain new scene frames. The 165 Hz panel supplied vsync ticks every 6.07 ms even during slow windows. A pure rAF page ran at about 165 callbacks per second on both adapters. The clear-only WebGL page reproduced the pauses without any game geometry, shader complexity, or camera input. [Earlier GPU timing](README.md#render-work-and-gpu-timing) · [Chromium display scheduler](https://chromium.googlesource.com/chromium/src/+/0620c921150c73ea4e1f37124ad08f4b5d319101/components/viz/service/display/display_scheduler.cc)

On the RTX, the traced clear-only page ran at 22.43 FPS. `DXGISwapChainImageBacking::Present` occupied the GPU process thread for 47.61 ms at p50 and 69.96 ms at p95. Main's traced orbit was 21.33 FPS and the candidate's was 20.75 FPS. Both had about 4.1 ms of CPU render submission, one scene submission per browser callback, and zero 50 ms JavaScript long tasks. Median Present thread CPU time was about 0.26 ms on both builds, compared with 44.77 and 46.29 ms of wall time. Chrome recorded `Swap throttled` with one pending swap and a limit of one. Vsync continued while the compositor waited for acknowledgement, reducing the rate of callbacks sent to the game. [Chromium’s DXGI presentation implementation](https://chromium.googlesource.com/chromium/src/+/814d5c705d4770dc78a3bc9595cfa0fcb800b4d3/gpu/command_buffer/service/shared_image/dxgi_swap_chain_image_backing.cc)

On the Radeon, the clear-only canvas ran at 13.80 FPS with a 78.03 ms median Present span. In the game, waits also appeared earlier in `CommandBufferStub::OnAsyncFlush`. Its p95 was 298.68 ms on main and 296.34 ms on the candidate during traced orbit. The longest baseline flush was 879.85 ms wall time and 1.65 ms of GPU-process thread CPU time. A separate renderer timer continued at roughly 13 ms p95 during those gaps. In the later Radeon trace, the clear-only control reached roughly 165 FPS, the game idled at 49.95 → 36.60 FPS, and median Present time was 18.20 → 25.51 ms. The exact driver or Windows compositor dependency beneath these waits remains unresolved. [Microsoft DXGI presentation](https://learn.microsoft.com/windows/win32/api/dxgi1_2/nf-dxgi1_2-idxgiswapchain1-present1)

The earlier near-165 FPS windows reached the measured refresh cadence. The earlier 34–39 FPS windows and these slower traced sessions are consistent with missed frame opportunities. A cadence change also occurred inside the first Radeon candidate orbit window with the same focused tab and renderer. It went from 2–4 submissions per second in the first five seconds to 30–40 near the end, then held roughly 36 FPS during zoom and late game. The earlier sessions lacked compositor traces, so the exact trigger for the original mode switch remains unverified. [Radeon window samples](evidence/followup/radeon/pacing.json)

The RTX also reproduced both cadences with normal Chrome presentation. A later repeat using main for both sides measured 164.43–164.70 FPS in eight orbit windows. In a separate trace from that fast cadence, main's idle rate was 164.69 FPS and its median DXGI Present span was 0.13 ms. In the slow trace of the same build, idle was 20.96 FPS and Present took 44.67 ms at p50. The candidate also reached 164.81 FPS in the later trace with a 0.13 ms median Present span. Vsync stayed near 6.07 ms in both regimes. This identifies the costly stage and shows why mixing sessions can produce a misleading application comparison. The same-build repeat landed in the fast regime, leaving slow-regime variance to the individual paired windows. [Same-build repeat](evidence/followup/rtx-main-repeat.json) · [Chrome trace summaries](evidence/followup/chrome-diagnostics.json)

Disabling DirectComposition in an isolated RTX Chrome process restored refresh-rate cadence on both builds. Hardware ANGLE D3D11 and GPU compositing stayed enabled. The trace no longer contained `DXGISwapChainImageBacking::Present`, and the game still used the same viewport and draw-buffer size. This intervention reproduces the fast cadence by changing the presentation path. It leaves the cause of the old untraced session switch open. [Chromium’s DirectComposition switch](https://chromium.googlesource.com/chromium/src/+/84220e9fa02fbaf5a298c1ce7d01b63517c66cdf/ui/gl/gl_switches.cc) · [Chrome trace summaries](evidence/followup/chrome-diagnostics.json)

| Traced RTX workload | Default presentation FPS | DirectComposition bypass FPS | SwapBuffers p50 default → bypass (ms) |
|---|---:|---:|---:|
| Clear-only canvas | 22.43 | 164.86 | 48.06 → 0.30 |
| Main orbit | 21.33 | 164.75 | 45.63 → 0.62 |
| Candidate orbit | 20.75 | 164.68 | 47.57 → 0.48 |

The four-pair timing tables use normal presentation. The application ships its existing renderer configuration.

## Paired foreground measurements

Each row pools consecutive scene submission intervals within windows on one adapter. The average FPS weights by measured interval time. The 1% low is the reciprocal of the mean of the slowest 1% of intervals. Per-round results remain in the raw capture so the direction of individual comparisons can be checked.

| RTX 5060 workload | Intervals | Average FPS | p50 (ms) | p95 (ms) | p99 (ms) | 1% low FPS |
|---|---:|---:|---:|---:|---:|---:|
| Idle | 677 → 683 | 21.28 → 21.56 | 49.30 → 49.60 | 72.76 → 72.40 | 80.17 → 79.82 | 11.32 → 12.02 |
| Orbit | 704 → 683 | 22.13 → 21.47 | 48.95 → 49.80 | 73.28 → 72.06 | 79.56 → 77.65 | 12.18 → 12.22 |
| Zoom | 679 → 664 | 21.33 → 20.85 | 50.10 → 50.15 | 72.13 → 72.60 | 80.34 → 77.40 | 11.93 → 12.60 |
| Populated Arcade board | 671 → 665 | 21.05 → 20.90 | 50.50 → 49.70 | 72.60 → 71.86 | 79.38 → 77.01 | 12.06 → 12.25 |

RTX orbit averaged 0.11, 0.92, 0.58, and 1.03 fewer FPS in the four pairs. Its pooled p95 and p99 improved slightly, and its 1% low was nearly flat. Idle improved in two pairs and zoom in one. The rAF and submission rates agreed to two decimals throughout these workloads. No 50 ms JavaScript long tasks were recorded in the RTX comparison. [RTX raw frames, inputs, and conditions](evidence/followup/rtx/pacing.json)

| Radeon 610M workload | Intervals | Average FPS | p50 (ms) | p95 (ms) | p99 (ms) | 1% low FPS |
|---|---:|---:|---:|---:|---:|---:|
| Idle | 1,574 → 1,840 | 24.85 → 28.83 | 26.30 → 26.80 | 71.03 → 29.41 | 301.23 → 325.36 | 2.98 → 2.77 |
| Orbit | 1,877 → 1,984 | 29.58 → 31.10 | 25.70 → 26.70 | 55.96 → 77.18 | 359.20 → 156.63 | 2.24 → 2.92 |
| Zoom | 1,872 → 2,313 | 29.54 → 36.20 | 26.20 → 27.40 | 29.40 → 30.50 | 328.95 → 32.50 | 2.12 → 29.51 |
| Populated Arcade board | 1,940 → 2,414 | 30.56 → 37.76 | 25.00 → 26.40 | 28.21 → 28.60 | 322.12 → 30.19 | 2.85 → 31.90 |

The full Radeon pool includes the first-pair cadence change. Main reached the faster range in later rounds. In rounds 2–4 both builds reached the faster range during orbit and zoom, and the candidate averaged fewer FPS in all three pairs for each gesture. Those same-mode windows give the following comparison. The complete-pool uplift is therefore insufficient evidence of a rendering gain. [Radeon raw frames, inputs, and conditions](evidence/followup/radeon/pacing.json)

| Radeon, rounds 2–4 | Average FPS | p95 (ms) | p99 (ms) | 1% low FPS |
|---|---:|---:|---:|---:|
| Orbit | 38.26 → 36.72 | 53.50 → 60.84 | 75.37 → 81.00 | 12.59 → 12.14 |
| Zoom | 37.96 → 36.24 | 28.90 → 30.40 | 29.80 → 32.36 | 33.01 → 29.41 |

## Input-to-submission latency

The RTX comparison delivered all 32 samples of each gesture per build. Most of the delay elapsed before the page handler, especially for wheel events. The handler-to-submit median stayed between 4.55 and 4.85 ms. These are Chrome mouse dispatch measurements and end at WebGL submission.

| RTX 5060 input | Event-to-submit p50 (ms) | Event-to-submit p95 (ms) | Event-to-submit p99 (ms) | Event-to-handler p50 (ms) | Handler-to-submit p50 (ms) |
|---|---:|---:|---:|---:|---:|---:|
| Orbit drag | 46.05 → 43.30 | 67.41 → 63.94 | 94.11 → 74.02 | 40.90 → 38.60 | 4.65 → 4.70 |
| Wheel zoom | 149.50 → 146.75 | 176.10 → 171.95 | 186.25 → 179.72 | 145.20 → 142.25 | 4.55 → 4.85 |

The Radeon delivered all 24 samples of each gesture per build. Its full-pool tail includes the slow startup cadence on main. At comparable cadence in rounds 2–4, orbit event-to-submit p95 was 77.89 → 76.65 ms and wheel p95 was 119.66 → 118.93 ms.

| Radeon 610M input | Event-to-submit p50 (ms) | Event-to-submit p95 (ms) | Event-to-submit p99 (ms) | Event-to-handler p50 (ms) | Handler-to-submit p50 (ms) |
|---|---:|---:|---:|---:|---:|
| Orbit drag | 29.45 → 27.20 | 513.61 → 76.24 | 778.37 → 77.27 | 26.25 → 25.15 | 3.90 → 2.55 |
| Wheel zoom | 97.20 → 83.65 | 1,250.37 → 121.02 | 1,251.71 → 122.27 | 94.45 → 81.10 | 2.60 → 2.15 |

Chrome's DevTools wheel dispatch waits for an up-to-date compositor state before routing the event. This can add pre-handler delay to the wheel samples. The handler-to-submit interval starts after that wait. Physical mouse-to-display latency remains outside this benchmark. [Chromium DevTools input handler](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/content/browser/devtools/protocol/input_handler.cc)

The short 165 FPS RTX trace delivered all four wheel samples per build in 16.4–17.9 ms, compared with roughly 147–150 ms at p50 in the slower paired session. The traced sample is small and shows how strongly the dispatch delay depends on the active compositor cadence. [Trace and input samples](evidence/followup/chrome-diagnostics.json)

## Branch status and verification

The branch retains the measured fixed-pose sky and cloud-card work reductions. Whole-game FPS improvement remains unverified. The controlled comparisons show a small, repeated orbit throughput decline, and the Radeon orbit tail is worse in comparable windows. The presentation traces establish a larger browser bottleneck and leave the cause of the smaller paired differences open.

Both production builds passed TypeScript and Vite. All 93 targeted graphics, camera, animation, and gameplay tests passed. The eleven new Balanced screenshot pairs passed with every pixel within three channel levels, and shadow-map counts matched for each probe. All three CSS chunks matched byte for byte. Earlier Low and High captures and the PR #103 camera and V12 browser checks remain in the original evidence. [Balanced visual recheck](evidence/followup/balanced-visual-recheck.json) · [Earlier visual and browser verification](README.md#visual-comparison)

## Reproduce

Build the base revision and branch with the same `GraphicsAudit.tsx` timing change. Serve the resulting production directories on loopback ports 4370 and 4371. The harness defaults to the same viewport and scene fixtures used for the comparison.

```powershell
$env:PACING_EXPECT_RENDERER = 'RTX 5060'
$env:GPU_ADAPTER_LUID = '0,67479'
$env:PACING_WINDOW_MS = '8000'
$env:PACING_OUTPUT = '.cloud-gpu-phase2-evidence.local/pacing/recheck-rtx'
node scripts/foreground-frame-pacing.mjs
```

Use the local adapter ID if the machine requires explicit routing. For the Radeon run on this machine, remove `GPU_ADAPTER_LUID`, set `PACING_EXPECT_RENDERER` to `610M`, and use `PACING_WINDOW_MS=16000` and `PACING_INPUT_SAMPLES=6`. `PACING_OUTPUT` selects the evidence directory. `--trace` captures local Chrome trace streams and adds a renderer heartbeat. `--trace --disable-direct-composition` runs the presentation-path diagnostic. The trace flags are outside the paired timing benchmark.
