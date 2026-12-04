# V17.1 Royal Board Foundation

![The V17.1 foundation from the left-front corner](evidence/after-left-front.jpg)

Two curved terraces carry the upper arcade into a deeper, striated island. The lower arcade carries the terrace above it, and raked corner buttresses tie both ledges into the stone. Brass inlays pick out the profiles, stair rails, and carved compass at the keel.

Each aqueduct feeds an upper basin and then a staggered lower basin. The water leaves through open spillways with thin stone sills and attached guide rails. Foam, ripples, and all three waterfall levels share one animated texture. Planted banks, flowering shrubs, and trailing vines follow the terrace edges.

## Matched screenshots

| View | V16.1B on `main` | V17.1 |
| --- | --- | --- |
| Front | [Before](evidence/before-front.jpg) | [After](evidence/after-front.jpg) |
| Left front | [Before](evidence/before-left-front.jpg) | [After](evidence/after-left-front.jpg) |
| Right front | [Before](evidence/before-right-front.jpg) | [After](evidence/after-right-front.jpg) |
| Lower angle | [Before](evidence/before-lower.jpg) | [After](evidence/after-lower.jpg) |
| Keel | [Before](evidence/before-keel.jpg) | [After](evidence/after-keel.jpg) |
| Cascade close-up | [Before](evidence/before-cascade.jpg) | [After](evidence/after-cascade.jpg) |
| Default gameplay | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |

The baseline is `bccb50c`. The close-ups use matching graphics-audit camera poses and hide the HUD for capture. Both builds use the production scene and lighting. The new foundation uses original procedural meshes and the existing board geometry kit.

## Verification

The geometry tests check the closed bedrock surface, the four original chain docks, terrace support beneath each garden, and water contact at both basin levels. The live comparison checks all 40 tile picks and opens the Oakwood Village deed in each build. [Camera poses, tile picks, and raw frame timings](evidence/verification.json)

The production build, 153 TypeScript tests, and 24 environment and archipelago checks passed. The full Solo browser regression passed through four scene mounts and a game restart. Two authenticated Online clients synchronized the opening order, a trade, and committed token movement in a Standard match.

### Frame timing

Four paired rounds alternated the two production builds and sampled 5.6 seconds each at the default camera and during a matched 90° orbit. Both used four-seat Solo, Balanced graphics, 1440 × 900 at DPR 1, and headless Chrome 158 on a Radeon 610M through ANGLE D3D11. The table reports medians across the four rounds.

| View | FPS before → after | p95 frame time before → after | Median GPU time before → after | Draw calls before → after |
| --- | ---: | ---: | ---: | ---: |
| Default camera | 10.25 → 10.00 | 115.6 → 117.7 ms | 69.3 → 78.8 ms | 255 → 254 |
| Orbit | 9.76 → 9.64 | 279.5 → 270.7 ms | 73.9 → 76.6 ms | 273 → 272 |

Idle triangles rose from 1,021,375 to 1,074,319 across the whole scene. The terraces and their trims are batched by material, so the additional geometry uses fewer draw calls. This headless comparison measures relative frame timing on one device.

## Reproduce

Build `bccb50c` and the branch separately. Serve the baseline on port 4330 and the candidate on 4331, or set `V16_FOUNDATION_BEFORE` and `V16_FOUNDATION_AFTER` to their loopback URLs. Run `node scripts/v16-foundation-evidence.mjs --terraces`. Add `--captures-only` for the gallery alone or `--frames-only` for timings alone. Set `CHROME_PATH` if Chrome is outside the default Windows location.
