# V17.2 Royal Board Foundation

![The shared basin and cliff terraces below the Royal Dungeon corner](evidence/after-left-front.jpg)

Two aqueducts feed a shared basin on each side. A smaller cascade sits beside a planted terrace and curved stair. The runoff crosses the stone coping before it falls into the lower basins. All of the water, ripples, and foam share one procedural texture.

Deep lavender strata give the island a clear silhouette beneath the limestone. The corner supports taper down the cliff face and carry gilt reliefs and turquoise finials. Flowering beds, shaped evergreens, trailing vines, and lanterns sit on the ledges around the water.

## Matched views

| View | V17.1 | V17.2 |
| --- | --- | --- |
| Left front | [Before](evidence/before-left-front.jpg) | [After](evidence/after-left-front.jpg) |
| Right front | [Before](evidence/before-right-front.jpg) | [After](evidence/after-right-front.jpg) |
| Front | [Before](evidence/before-front.jpg) | [After](evidence/after-front.jpg) |
| Lower angle | [Before](evidence/before-lower.jpg) | [After](evidence/after-lower.jpg) |
| Shared basin close-up | [Before](evidence/before-basin.jpg) | [After](evidence/after-basin.jpg) |
| Default gameplay | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |

The baseline is `7b0857d`, the V17.1 merge. The comparison uses the same production scene, lighting, and graphics-audit poses. The detail views hide the HUD for capture.

## Verification

Geometry checks sample the deck beneath the basin rims and planted beds, verify clearance around the player islands, and check the original chain dock anchors. The browser comparison exercises all 40 tile picks and opens Oakwood Village in both builds. [Camera poses, tile picks, and frame measurements](evidence/verification.json)

The production build, 153 TypeScript tests, and three archipelago checks passed. The full Solo browser regression completed a restart and four scene mounts. Two authenticated Online clients synchronized turn order, a trade, and committed movement in a Standard match.

### Frame timing

Four paired 5.6-second samples used the default camera and the same 90° orbit with four-seat Solo, Balanced graphics, and 1440 × 900 at DPR 1. The renderer was headless Chrome 158 on a Radeon 610M through ANGLE D3D11. Values are medians across the rounds.

| View | FPS before → after | p95 frame time before → after | Median GPU time before → after | Draw calls before → after |
| --- | ---: | ---: | ---: | ---: |
| Default camera | 13.07 → 13.33 | 99.8 → 97.6 ms | 58.6 → 59.2 ms | 254 → 254 |
| Orbit | 12.34 → 11.28 | 204.0 → 200.9 ms | 65.8 → 68.1 ms | 272 → 272 |

Median orbit FPS fell 8.6% on this device. Whole-scene idle triangles rose from 1,074,319 to 1,099,031, with the foundation masonry and gilt trim each merged into one mesh. The foliage uses the existing instanced board geometry kit.

## Reproduce

Build `7b0857d` and the branch separately. Serve each build over loopback on ports 4330 and 4331, or set `V16_FOUNDATION_BEFORE` and `V16_FOUNDATION_AFTER` to the corresponding URLs. Run `node scripts/v16-foundation-evidence.mjs --royal-basin`. Add `--captures-only` for screenshots or `--frames-only` for timing. Set `CHROME_PATH` when Chrome is outside the default Windows location.
