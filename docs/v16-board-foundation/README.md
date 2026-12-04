# V16.1B Royal Board Foundation

![The new foundation from the Royal Dungeon corner](evidence/after-corner.jpg)

Ivory arches rest on a continuous terrace and a closed, layered stone core. Eight aqueduct mouths feed catch basins, which overflow below the board. Trailing vines grow from the rail planters and garden terraces. The four player-island chains still meet the board at their original anchors, now backed by carved corbels.

## Matched views

| Angle | V16 | V16.1B |
| --- | --- | --- |
| Default gameplay | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |
| Front | [Before](evidence/before-front.jpg) | [After](evidence/after-front.jpg) |
| Right | [Before](evidence/before-right.jpg) | [After](evidence/after-right.jpg) |
| Back | [Before](evidence/before-back.jpg) | [After](evidence/after-back.jpg) |
| Left | [Before](evidence/before-left.jpg) | [After](evidence/after-left.jpg) |
| Corner | [Before](evidence/before-corner.jpg) | [After](evidence/after-corner.jpg) |
| Below the board lip | [Before](evidence/before-under-apron.jpg) | [After](evidence/after-under-apron.jpg) |
| Water channel and catch basin | [Before](evidence/before-spillway.jpg) | [After](evidence/after-spillway.jpg) |

The detail views use the existing graphics-audit camera and hide the HUD for the capture. The production fog, clouds, player islands, lighting, and camera controls are present in both builds. The baseline is the V16 merge at `fa6fa61`.

## Implementation

- The previous underside rendered twice. The board supplied its own faceted shelf, while the scenery still loaded the legacy `crown-foundation` GLB. That model contained the long spikes, banners, and vines that intersected the V16 frame. The new foundation replaces both meshes in the live scene.
- The replacement uses capped, indexed stone courses, terraced retaining walls, arched masonry, and curved channels. The four corner supports slope inward to meet the stone core. The structural masses and metallic trim are merged by material, and repetitive ornaments share the board’s existing instanced batches.
- A single 64 × 128 texture serves all eight pairs of falls and the basin ripples. The animated surface uses texture scrolling and respects reduced motion. The design uses original procedural geometry and the project's existing materials.

## Verification

The geometry checks verify that the stone core is a closed outward-wound surface, the chain backing contacts all four anchor positions, the water ends in the basins and starts again at their rims, and none of the three graphics presets requests the retired foundation. The browser comparison checks that the same 40 projected tile points resolve to the same tile IDs and opens the Oakwood Village deed with a real click. [Capture poses, tile hits, network checks, and raw frame data](evidence/verification.json)

The production build passed 152 TypeScript tests and 21 environment and archipelago checks. The Solo browser suite passed opening, dice, purchases, rent, development, cards, jail, auctions, debt, bankruptcy, AI turns, restart, and four scene mounts. Two authenticated Online clients running a Standard match synchronized turn order, a trade, and token movement through a local NestJS and PostgreSQL instance.

### Frame timing

Three comparisons used four-seat Solo, Balanced graphics, 1440 × 900 at DPR 1, and headless Chrome 158 on Radeon 610M via ANGLE D3D11. Each set alternated the build order and measured the default camera and a matched 90° orbit. Rows report the median of the rounds in that set.

| Set | View | V16 FPS | V16.1B FPS | V16 p95 frame | V16.1B p95 frame |
| --- | --- | ---: | ---: | ---: | ---: |
| Initial, 4 × 5.2 s | Idle | 12.91 | 12.51 | 99.6 ms | 102.7 ms |
| Initial, 4 × 5.2 s | Orbit | 11.30 | 10.17 | 248.8 ms | 238.7 ms |
| Repeat, 4 × 6.8 s | Idle | 11.92 | 9.25 | 110.7 ms | 171.7 ms |
| Repeat, 4 × 6.8 s | Orbit | 9.38 | 6.62 | 267.9 ms | 399.9 ms |
| GPU timers, 3 × 5.6 s | Idle | 12.10 | 12.21 | 106.9 ms | 109.2 ms |
| GPU timers, 3 × 5.6 s | Orbit | 10.86 | 10.54 | 243.9 ms | 298.9 ms |

The timer set recorded median GPU times of 63.0 → 62.0 ms at idle and 69.8 → 69.5 ms during orbit. Median draw calls fell from 260 to 255 at idle and from 278 to 273 during orbit. Idle triangles rose from 993,161 to 1,021,375 across the entire scene. The V16 baseline itself ranged from 3.4 to 17.6 FPS at idle. Some V16.1B runs had lower orbit FPS and worse tail frame times, so orbit pacing remains inconclusive on this host. [Repeat measurements](evidence/verification-repeat.json) · [CPU and GPU timers](evidence/verification-timers.json)

## Reproduce

Build the `fa6fa61` and V16.1B sources separately and serve their static builds on loopback. Set `V16_FOUNDATION_BEFORE` and `V16_FOUNDATION_AFTER` if the build ports differ from 4330 and 4331. Run `node scripts/v16-foundation-evidence.mjs`. Set `CHROME_PATH` if Chrome is installed outside the default Windows location.

The `--captures-only` flag skips frame collection and `--frames-only` skips capture and click checks. Set `V16_FOUNDATION_ROUNDS` and `V16_FOUNDATION_FRAME_MS` to reproduce a given sample length. The two-client Online regression uses `npm run test:v15-browser` with a local same-origin NestJS server and disposable PostgreSQL.
