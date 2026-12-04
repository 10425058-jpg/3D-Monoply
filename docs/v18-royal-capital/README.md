# V18 Royal Capital

The original keep anchors two sapphire-roofed palace wings with open arcades and domed rotundas. A broad stair descends into a three-tier fountain court with a marble compass, gilded herons and formal flower beds. Two bridges carry paths from the palace terraces through the sakura gardens to six townhouse, café and artisan façades along the market streets.

Narrow rills connect the fountain court to both garden ponds. The drainage channels run under pedestrian crossings and terminate at stone grilles aligned with the existing foundation aqueducts below the tile ring.

## Matched production captures

The before build uses `9e8db7d`. Each pair uses the same camera, balanced quality and a 1440 × 900 viewport.

| Full board before V18 | Full board after V18 |
| --- | --- |
| [![Full board before V18](evidence/before-board.jpg)](evidence/before-board.jpg) | [![Full board after V18](evidence/after-board.jpg)](evidence/after-board.jpg) |

| View | Before | After |
| --- | --- | --- |
| Gameplay with HUD | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |
| All 40 space faces | [Before](evidence/before-tile-overview.jpg) | [After](evidence/after-tile-overview.jpg) |
| Capital and entrance axis | [Before](evidence/before-capital.jpg) | [After](evidence/after-capital.jpg) |
| Palace, wings and rotundas | [Before](evidence/before-palace.jpg) | [After](evidence/after-palace.jpg) |
| Imperial Courtyard | [Before](evidence/before-courtyard.jpg) | [After](evidence/after-courtyard.jpg) |
| West Sakura Garden | [Before](evidence/before-west-garden.jpg) | [After](evidence/after-west-garden.jpg) |
| East Sakura Garden | [Before](evidence/before-east-garden.jpg) | [After](evidence/after-east-garden.jpg) |
| Garden pavilion | [Before](evidence/before-garden-pavilion.jpg) | [After](evidence/after-garden-pavilion.jpg) |
| West merchant row | [Before](evidence/before-merchant-row.jpg) | [After](evidence/after-merchant-row.jpg) |
| East artisan row | [Before](evidence/before-artisan-row.jpg) | [After](evidence/after-artisan-row.jpg) |

## Art checkpoints

| Phase | In-game captures |
| --- | --- |
| A · Plot and route layout | [Capital blockout](evidence/phase-a-capital.jpg) |
| B · Palace wings | [Capital](evidence/phase-b-capital.jpg), [Palace](evidence/phase-b-palace.jpg) |
| C · Courtyard and gardens | [Capital](evidence/phase-c-capital.jpg), [Courtyard](evidence/phase-c-courtyard.jpg), [West garden](evidence/phase-c-west-garden.jpg) |
| D · Market streets and waterways | [Capital](evidence/phase-d-capital.jpg), [West market](evidence/phase-d-merchant-row.jpg) |
| E · Materials and asset budgets | [Finished capital](evidence/after-capital.jpg), [Palace finish](evidence/after-palace.jpg) |

## Verification

The desktop browser audit matched all 40 space names, physical tile hits and four mascot placements to the baseline. All 40 tile centers stayed visible at all five landmark levels in each quality preset. Desktop and 390 px mobile taps opened the Oakwood Village deed. Pond and canal motion paused with the system's reduced-motion setting. [Browser audit](evidence/verification.json)

The production frontend and backend builds passed locally on Node 24.21.0. The 295 automated checks cover Solo and Online state, board rules, menu loading, animations, rendering, Blender assets, session cleanup and the multiplayer engine.

The existing Solo browser suite passed 18 gameplay scenarios, eight focused rules scenarios, four scene mounts and WebGL context recovery in all three presets. The suite also exercised dice and token motion and continued through a blocked optional font request.

All 11 scenarios in the existing Online browser suite passed against the local production backend and an isolated PostgreSQL 16 database. The two clients exercised synchronization, authoritative dice and movement, balance and ownership updates, reconnection, room access and match completion.

## Performance

Each preset fits its existing geometry budget. The city keeps its 15.3 × 15.3 world-unit footprint and the original height of the keep. The model sizes below are the individual on-disk GLBs loaded for each quality preset.

| Quality | Before triangles | V18 triangles | Budget | Before / V18 size | V18 level-five city meshes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 28,866 | 37,858 | 38,000 | 2.00 / 2.55 MB | 35 |
| Balanced | 49,694 | 60,408 | 68,000 | 3.52 / 4.04 MB | 37 |
| High | 68,138 | 94,308 | 100,000 | 4.78 / 6.49 MB | 40 |

### Frame pacing

The paired Chrome 158 runs used an AMD Radeon 610M through ANGLE/D3D11 at 1440 × 900, DPR 1 and balanced quality. Each row shows medians across three 5.2-second samples per view and build with normal motion enabled. [Initial timings](evidence/frame-pacing.json) · [Repeat timings](evidence/repeat/frame-pacing.json)

| Run | View | Before / V18 FPS | Before / V18 p95 frame time | Before / V18 p50 GPU time | Before / V18 draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| Initial | Gameplay overview | 36.5 / 28.4 | 47.5 / 73.7 ms | 22.6 / 24.0 ms | 262 / 261 |
| Initial | 90° orbit | 21.0 / 18.9 | 125.3 / 148.2 ms | 26.1 / 43.7 ms | 280 / 281 |
| Repeat | Gameplay overview | 39.4 / 37.4 | 30.4 / 30.4 ms | 20.1 / 23.3 ms | 262 / 261 |
| Repeat | 90° orbit | 32.7 / 31.7 | 76.3 / 79.6 ms | 28.2 / 28.6 ms | 282 / 281 |

The overview submits 10,970 more triangles across the scene, an increase of 0.83%. V18 recorded lower median FPS in both runs. The repeat held the same overview p95 frame time and showed a smaller orbit gap. The six V18 overview samples ranged from 21.4 to 58.1 FPS on this machine.

## Authoring

The capital uses the repository's original Blender modules, sakura models and shared material atlas. The palace façades, streets, ponds and ornaments are editable in the Blender generator. Each quality preset batches static masonry by material and landmark level. The sakura, flags and lantern halos use the existing instance batches. Pond and canal surfaces share one opaque material and use the fountain's animation clock.

```powershell
blender --background --factory-startup --python-exit-code 1 --python tools/blender/generate_central_city.py
npm.cmd run build
node --test tests/central-city.test.mjs
```

With production builds served on ports 4338 and 4339, run `node scripts/v18-royal-capital-evidence.mjs captures` and `node scripts/v18-royal-capital-evidence.mjs benchmark`. The browser script accepts `V18_BEFORE`, `V18_AFTER`, `V18_OUTPUT` and `CHROME_PATH`.
