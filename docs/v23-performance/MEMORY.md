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

## Continuous gameplay

The soak uses one live Solo scene with repeated match starts and the same seeded dice roll and token movement. Each cycle includes ten seconds of live frames followed by a memory sample. Both builds ran at 1080p Balanced on the Radeon 610M via ANGLE D3D11, with DirectComposition disabled for the diagnostic browser. Shared laptop load varied, so the soak measures resource retention over time. Foreground RTX runs provide the frame-pacing comparison.

Main completed 65 sampled cycles in 1,813.7 seconds. Its post-GC heap rose from 18.86 to 21.51 MB. DOM nodes and JS listeners stayed at 787 and 205. The first V23 attempt sampled 19 cycles over 1,457.0 seconds before a later restart timed out waiting for the game to reveal and enable Roll. The last recorded heap was 20.45 MB, up from 18.81 MB. DOM and listener counts stayed at 787 and 205. [Main soak](evidence/soak-before.json) · [Interrupted V23 soak](evidence/soak-after-interrupted.json)
