# V19 browser performance

The comparison uses V18 `main` at `12b39f0` and the final V19 production build with the original Sakura trees. Chrome 158 used ANGLE Direct3D 11 on an AMD Radeon 610M. Both sides use a 1440 × 900 viewport, the same graphics quality and render resolution, and the same seeded Solo opening or scripted orbit. Motion is enabled. Each quality has two measurements per side in before/after/after/before order with fresh browser contexts and 5.2-second samples. The Low pairs were rerun after tuning that tier's foliage and small garden geometry. Balanced and High use the same asset bytes in both benchmark sessions. [Raw measurements](evidence/performance.json)

## Rendering

Values are shown as V18 → V19. Draw calls and triangles are whole-frame medians averaged across the two runs. FPS and frame-time statistics are calculated per run, then averaged. The 1% low uses the mean of the slowest 1% of frame intervals in each run.

| Quality and view | Average FPS | 1% low FPS | P95 frame time (ms) | Draw calls | Triangles per frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low opening | 133.2 → 129.5 | 96.5 → 96.2 | 8.85 → 9.00 | 261 → 219 | 1,215,050 → 1,220,790 |
| Low orbit | 155.4 → 147.4 | 61.1 → 51.4 | 7.80 → 8.50 | 288 → 236 | 1,281,489 → 1,295,980 |
| Balanced opening | 48.2 → 47.5 | 37.9 → 40.9 | 23.35 → 22.80 | 262 → 220 | 1,339,543 → 1,403,540 |
| Balanced orbit | 52.5 → 51.3 | 16.5 → 16.0 | 54.60 → 48.45 | 289.5 → 238 | 1,439,240 → 1,540,681 |
| High opening | 42.1 → 42.4 | 32.7 → 35.4 | 26.35 → 25.00 | 265 → 223 | 1,569,132 → 1,596,786 |
| High orbit | 44.9 → 44.6 | 14.3 → 14.2 | 64.60 → 63.10 | 300 → 245 | 1,694,662 → 1,750,751 |

V19 submitted about 16–18% fewer draw calls in these views. Balanced and High opening FPS stayed within 1.4% of V18. The Low orbit still averaged 5.1% slower, and its 1% low fell by 9.7 FPS. The local rerun measured a 0.70 ms rise in Low orbit P95. The full-scene triangle increase reflects the more detailed islands, landscaping and original Sakura instances.

## Loading and memory

Environment transfer is the sum of encoded GLB response bodies under `models/environment` in a fresh context. Ready time is navigation to the first submitted frame with the game and scenery ready. Geometry attribute and RGBA texture figures are renderer allocation estimates for the whole scene. Heap is the Chrome JavaScript heap measured after the opening sample. MB is decimal.

| Quality | Environment GLBs (MB) | Scene ready (s) | JS heap (MB) | Geometry attributes (MB) | Texture estimate (MB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 5.95 → 4.08 | 2.86 → 1.66 | 29.07 → 28.85 | 26.08 → 27.88 | 27.90 → 26.59 |
| Balanced | 9.36 → 6.69 | 2.57 → 1.84 | 35.17 → 29.41 | 31.84 → 34.51 | 35.07 → 36.12 |
| High | 13.39 → 7.98 | 2.85 → 1.97 | 39.03 → 46.79 | 41.50 → 42.63 | 46.87 → 47.92 |

Environment GLB payloads fell by 28–40% and the opening scene reached readiness sooner at each quality. Balanced allocated about 2.7 MB more geometry and 5.8 MB less JavaScript heap. High allocated about 7.8 MB more JavaScript heap in these runs.
