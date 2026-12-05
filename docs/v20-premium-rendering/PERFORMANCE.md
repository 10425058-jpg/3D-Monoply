# V20 rendering benchmark

The comparison uses production V19 at `a14fee8` and the V20 production build. Both run at 1440 × 900 in headless Chrome 158.0.8127.108 on Windows with an AMD Ryzen 9 8945HX, 15.3 GiB system RAM and the Radeon 610M over ANGLE D3D11. Each quality uses its existing render resolution. Motion is enabled, and each run starts a fresh browser context with the same Solo seed. Runs alternate V19, V20, V20, V19 within each tier.

The idle, scripted orbit and two late-game windows each last 3.8 seconds. Each run includes three identical rolls and token moves, followed by a 1.6-second property construction window. The late-game fixtures include 22 developed Arcade properties with a level-five capital and a Classic board with 32 houses and three hotels. The app's renderer audit measures frame intervals, renderer CPU time and WebGL GPU elapsed time where the timer extension is available.

Each cell shows the mean of two run summaries for V19 → V20. The 1% low is the reciprocal of the mean slowest 1% of frame intervals in each run. P95 and P99 measure frame intervals in milliseconds. The renderer CPU and GPU columns are medians before the two-run average. Draw counts and triangles include a shadow update when the frame submits one. [Per-run measurements and machine settings](evidence/performance.json)

## Frame timing

| Quality | Workload | Average FPS | 1% low FPS | P95 (ms) | P99 (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| Low | Idle | 107.8 → 109.2 | 59.0 → 85.1 | 10.8 → 10.0 | 23.1 → 11.4 |
| Low | Orbit | 149.1 → 144.7 | 52.8 → 51.3 | 9.6 → 9.4 | 15.6 → 16.8 |
| Low | Dice | 96.9 → 89.6 | 19.5 → 17.4 | 13.4 → 22.2 | 21.2 → 56.3 |
| Low | Token movement | 113.1 → 96.4 | 65.6 → 33.9 | 10.4 → 19.3 | 11.9 → 28.3 |
| Low | Construction | 96.1 → 93.9 | 15.5 → 16.5 | 21.8 → 18.6 | 61.8 → 52.6 |
| Low | Arcade late game | 112.7 → 104.4 | 64.0 → 64.9 | 10.2 → 11.3 | 11.8 → 14.4 |
| Low | Classic late game | 115.1 → 108.7 | 82.7 → 77.1 | 9.8 → 10.3 | 10.8 → 11.7 |
| Balanced | Idle | 50.9 → 46.8 | 40.8 → 41.1 | 21.1 → 23.1 | 24.0 → 24.3 |
| Balanced | Orbit | 66.8 → 60.8 | 21.2 → 18.1 | 36.3 → 44.7 | 46.5 → 52.7 |
| Balanced | Dice | 40.6 → 38.2 | 6.1 → 6.2 | 59.6 → 65.9 | 194.4 → 164.6 |
| Balanced | Token movement | 51.5 → 45.1 | 16.4 → 24.3 | 57.5 → 27.1 | 60.6 → 38.6 |
| Balanced | Construction | 48.0 → 42.9 | 10.2 → 7.4 | 42.9 → 54.5 | 97.8 → 135.7 |
| Balanced | Arcade late game | 49.8 → 45.3 | 28.5 → 27.0 | 22.5 → 24.5 | 27.9 → 32.9 |
| Balanced | Classic late game | 51.1 → 45.8 | 29.8 → 33.1 | 21.9 → 24.0 | 28.9 → 26.0 |
| High | Idle | 43.1 → 36.7 | 38.1 → 24.4 | 24.3 → 42.3 | 26.0 → 55.8 |
| High | Orbit | 53.5 → 51.9 | 16.1 → 16.3 | 53.6 → 54.8 | 58.3 → 60.3 |
| High | Dice | 35.9 → 31.4 | 7.7 → 4.8 | 73.4 → 94.3 | 137.5 → 209.6 |
| High | Token movement | 41.5 → 39.5 | 13.2 → 25.7 | 71.1 → 29.5 | 74.8 → 41.3 |
| High | Construction | 38.8 → 35.7 | 6.9 → 5.3 | 60.8 → 55.9 | 147.1 → 190.2 |
| High | Arcade late game | 42.3 → 40.1 | 25.0 → 19.7 | 25.9 → 27.2 | 32.6 → 44.7 |
| High | Classic late game | 42.8 → 40.9 | 27.1 → 19.1 | 25.7 → 28.8 | 28.8 → 51.1 |

## Rendering work

| Quality | Workload | Render CPU (ms) | GPU (ms) | Draw calls | Triangles |
| --- | --- | ---: | ---: | ---: | ---: |
| Low | Idle | 2.00 → 1.00 | 8.33 → 8.41 | 234.0 → 236.0 | 1,279,347 → 1,276,697 |
| Low | Orbit | 1.05 → 1.00 | 6.04 → 6.28 | 232.0 → 234.0 | 1,247,598 → 1,245,238 |
| Low | Dice | 1.20 → 1.15 | 8.22 → 8.58 | 243.0 → 245.0 | 1,288,003 → 1,285,353 |
| Low | Token movement | 1.10 → 1.10 | 8.06 → 9.33 | 243.0 → 245.0 | 1,287,923 → 1,285,273 |
| Low | Construction | 1.45 → 1.25 | 8.35 → 8.86 | 266.0 → 269.0 | 1,290,511 → 1,287,863 |
| Low | Arcade late game | 1.10 → 1.40 | 8.13 → 8.76 | 281.0 → 284.0 | 1,329,537 → 1,326,931 |
| Low | Classic late game | 1.05 → 1.10 | 7.99 → 8.51 | 313.0 → 315.0 | 1,265,911 → 1,263,259 |
| Balanced | Idle | 1.75 → 1.75 | 18.01 → 19.60 | 235.0 → 237.0 | 1,498,337 → 1,492,445 |
| Balanced | Orbit | 1.50 → 1.55 | 13.48 → 14.86 | 235.0 → 237.0 | 1,461,072 → 1,455,180 |
| Balanced | Dice | 2.35 → 2.75 | 18.22 → 20.22 | 260.0 → 262.0 | 1,629,915 → 1,624,023 |
| Balanced | Token movement | 1.85 → 2.35 | 18.34 → 20.93 | 261.0 → 263.0 | 1,629,851 → 1,623,967 |
| Balanced | Construction | 2.15 → 2.35 | 18.83 → 20.45 | 272.5 → 280.0 | 1,510,086 → 1,504,721 |
| Balanced | Arcade late game | 1.90 → 2.40 | 18.49 → 20.27 | 284.0 → 287.0 | 1,551,135 → 1,545,287 |
| Balanced | Classic late game | 2.00 → 2.30 | 17.99 → 19.92 | 316.0 → 318.0 | 1,487,509 → 1,481,615 |
| High | Idle | 1.80 → 1.95 | 21.50 → 22.42 | 242.0 → 244.0 | 1,707,613 → 1,701,721 |
| High | Orbit | 1.50 → 1.60 | 17.05 → 17.59 | 242.0 → 244.0 | 1,662,792 → 1,657,452 |
| High | Dice | 2.05 → 2.45 | 22.91 → 23.52 | 269.0 → 271.0 | 1,954,685 → 1,948,793 |
| High | Token movement | 2.15 → 2.25 | 22.93 → 24.57 | 270.0 → 272.0 | 1,954,621 → 1,948,737 |
| High | Construction | 1.95 → 2.40 | 23.62 → 24.14 | 298.5 → 303.0 | 1,957,711 → 1,951,959 |
| High | Arcade late game | 1.75 → 2.00 | 22.20 → 23.01 | 291.0 → 294.0 | 1,766,139 → 1,760,291 |
| High | Classic late game | 2.05 → 1.95 | 21.81 → 22.16 | 323.0 → 325.0 | 1,702,513 → 1,696,619 |

## Loading and memory

Ready time covers navigation until the audit observes the started scene with the city and island assets loaded and one more submitted frame. Shader link counts and link-status time come from WebGL calls during startup. Long tasks count main-thread events of at least 50 ms in the same interval. Heap usage comes from Chrome after the idle window. Geometry and texture values estimate application allocations using scene buffers and image dimensions. WebGL driver memory and whole-browser RAM were outside the available telemetry. MB is decimal.

| Quality | Drawing buffer | Ready (s) | Shader links | Link-status time (ms) | Long tasks | JS heap (MB) | Geometry and instance buffers (MB) | Texture estimate (MB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 1296 × 810 | 2.55 → 1.79 | 38 → 46 | 6.6 → 6.2 | 2.5 → 2.0 | 27.22 → 37.43 | 28.56 → 28.46 | 26.59 → 26.35 |
| Balanced | 1440 × 900 | 2.48 → 2.16 | 40 → 50 | 10.7 → 8.9 | 2.5 → 2.0 | 37.62 → 42.37 | 35.21 → 34.87 | 36.12 → 35.87 |
| High | 1440 × 900 | 1.80 → 1.85 | 41 → 51 | 5.1 → 6.5 | 2.0 → 2.0 | 33.63 → 33.90 | 43.32 → 42.98 | 47.92 → 47.67 |

## Performance investigation

The initial materials checkpoint measured 25.9 FPS idle and 31.2 FPS in orbit. The integration pass shortened the reflection shader, reused the masonry atlas for roughness variation, and reduced the work in the miniature water shaders. In the paired Balanced integration run, idle measured 41.7 → 40.3 FPS and orbit measured 50.3 → 52.5 FPS. [First paired comparison](evidence/performance-first-integration.json)

Low token movement exposed the largest repeatable shortfall. The first paired run measured 100.2 → 80.5 FPS. A simpler water shader and direct-light material finish for the Low capital and token models narrowed the gap to 113.1 → 96.4 FPS, with median GPU time of 8.06 → 9.33 ms. A subsequent trial applied simpler finishes to board trim and roofs, with token movement measuring 113.5 → 95.4 FPS. The branch retains the board finishes shown in the comparison gallery. [Low board-material trial](evidence/performance-low-material-trial.json)

On the retained build, Balanced idle and orbit FPS fell 8.2% and 8.9% in the final pair averages. Median Balanced idle GPU time rose from 18.01 to 19.60 ms. The High candidate idle runs averaged 31.8 and 41.7 FPS with nearly identical median GPU times, while the High orbit average fell 3.0%. The first Phase A check also encountered a slow frame cadence on V19. A fresh capture session recovered to 40.1 FPS idle on the same V19 bundle. [First Phase A run](evidence/phase-a-first-run.json) · [Chrome frame pacing investigation from the project](../advanced-gpu-rendering/FOREGROUND.md)

The performance target remains open. The paired results show higher GPU cost in some scenes and wide run-to-run variation in presentation. The browser regression passed on the retained build.
