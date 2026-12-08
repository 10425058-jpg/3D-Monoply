# V23 memory stability

The reference is main at `80167ea`. The candidate is the production renderer at `2744def`. The browser collected JavaScript garbage before each memory reading. JavaScript heap, DOM and listener counts, and Three.js resource counts describe different parts of the page. GPU-driver allocations are outside these metrics.

## Solo and menu

Chrome 158.0.8127.108 used Balanced at 1920 × 1080 and DPR 1. A fresh page entered Solo and returned to the menu eight times. DevTools counted detached `main.monopoly-app` trees once after the last exit. The route test ran without the graphics audit.

| Measurement after exiting Solo | Main | V23 |
| --- | ---: | ---: |
| Detached gameplay trees after eight exits | 8 | 1 |
| Menu DOM nodes, first → last exit | 802 → 5,478 | 802 → 802 |
| Menu JS listeners, first → last exit | 167 → 314 | 167 → 167 |
| Post-GC menu heap, first → last exit | 11.54 → 18.23 MB | 11.20 → 13.67 MB |
| Cumulative GLB requests, first → last exit | 21 → 21 | 21 → 21 |

The heap snapshot on main showed a cached Three.js sprite geometry retaining WebGL listeners, buffers, and retired canvases. V23 releases shared WebGL bindings after the last game renderer leaves. Decoded assets stay cached and the test observed zero additional GLB requests after the first scene. The final candidate kept a single detached gameplay tree. Its post-GC heap still increased during the eight exits, with 0.15 MB growth across the final two transitions. [Main route test](evidence/detached-before.json) · [V23 route test](evidence/detached-after.json)

## Solo, Online, and graphics quality

Two authenticated Chrome profiles played a match against a local PostgreSQL-backed server. The measured seat switched from Online to Solo and back three times. In Solo it changed from Balanced to Low to High and back to Balanced each cycle. Re-entry returned to the same Online match and retained the committed game state.

| Measurement at Online re-entry | Main, first → third | V23, first → third |
| --- | ---: | ---: |
| DOM nodes | 2,216 → 4,864 | 854 → 821 |
| JS listeners | 264 → 352 | 219 → 215 |
| Post-GC JS heap | 25.06 → 29.67 MB | 23.15 → 24.50 MB |
| Live Three.js geometries | 171 → 171 | 171 → 171 |
| Live Three.js textures | 33 → 33 | 33 → 33 |
| Live Three.js programs | 48 → 48 | 48 → 48 |

The scene no longer accumulated DOM nodes or listeners across Online returns in this run. The post-GC heap still grew by 1.35 MB from the first to the third return. Three's counters describe the active renderer. [Main Online](evidence/online-before.json) · [V23 Online](evidence/online-after.json)

## Repeated match starts

Each cycle starts a Solo match with the same seeded dice roll and token movement, then samples ten seconds of live frames and collects memory. Both builds ran at 1080p Balanced on the Radeon 610M via ANGLE D3D11, with DirectComposition disabled for the diagnostic browser. Shared laptop load varied, and the builds completed different numbers of cycles. Foreground RTX runs provide the frame-pacing comparison.

| Measurement | Main | V23 |
| --- | ---: | ---: |
| Duration | 1,813.7 s | 1,814.8 s |
| Sampled cycles | 65 | 26 |
| Post-GC heap, first → last sample | 18.86 → 21.51 MB | 18.79 → 20.65 MB |
| DOM nodes | 787 | 787 |
| JS listeners | 205 | 205 |
| Live Three.js geometries | 217–219 | 216–218 |
| Live Three.js textures | 36 | 36 |

Both runs kept DOM, listener, and texture counts flat. After the first sample at or after 10 minutes, the heap grew by 0.92 MB on main and 0.73 MB on V23. [Main restart soak](evidence/soak-before.json) · [V23 restart soak](evidence/soak-after.json)

The first V23 attempt sampled 19 cycles over 1,457.0 seconds before a restart timed out waiting for the game to reveal and enable Roll. Its last recorded heap was 20.45 MB, up from 18.81 MB. The repeat completed the full run. [Interrupted V23 restart soak](evidence/soak-after-interrupted.json)

## Continuous live matches

Each build played one 30-minute Solo match in a separate Chrome process at 1920 × 1080, DPR 1, and Balanced. Both used the same RTX 5060 Laptop GPU at the same time. The four seats cycled through seeded rolls, movement, purchases, and turn handoffs using the gameplay controls. The harness verified that the game ID stayed fixed and collected memory after each turn. These diagnostic windows shared GPU and CPU capacity. The foreground benchmarks measure frame pacing separately.

| Measurement | Main | V23 |
| --- | ---: | ---: |
| Duration | 1,801.8 s | 1,807.1 s |
| Completed turns | 243 | 244 |
| Post-GC heap, first → last sample | 19.40 → 21.97 MB | 19.44 → 21.98 MB |
| Post-GC heap, 20-minute → last sample | 21.89 → 21.97 MB | 21.90 → 21.98 MB |
| DOM node range | 734–809 | 734–809 |
| JS listener range | 199–204 | 199–204 |
| Live Three.js geometries after 20 minutes | 232 | 232 |
| Live Three.js textures | 36 | 36 |

Post-GC heap rose during warm-up and grew by about 0.08 MB on each build over the final 10 minutes. The live scene counts stayed in bounded ranges. The separate route tests still measured some post-GC heap growth across exits and one retained gameplay tree after eight V23 exits. [Main continuous match](evidence/session-before.json) · [V23 continuous match](evidence/session-after.json)
