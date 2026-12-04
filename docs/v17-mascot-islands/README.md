# V17.2 mascot islands

![Carriage Court with its arrival stair, blue pavilions and gilded stone terraces](evidence/after-carriage.jpg)

The four satellites carry the capital's ivory, gold and sapphire palette into distinct silhouettes. Stepped collars, arcades and connected slate forms support the terraces. Carved scuppers feed the basins beneath the rims, and planted beds and vines follow the stone edges.

| Scene | Design | Before | After |
| --- | --- | --- | --- |
| Carriage | Ceremonial court with a crowned gateway, twin pavilions and an arrival stair | [Before](evidence/before-carriage.jpg) | [After](evidence/after-carriage.jpg) |
| Qilin | Crescent garden with a moon gate, flowering trees and a lily pool crossed by a bridge | [Before](evidence/before-qilin.jpg) | [After](evidence/after-qilin.jpg) |
| Pegasus | Winged terraces with open sky shrines, stair inlays and paired falls | [Before](evidence/before-pegasus.jpg) | [After](evidence/after-pegasus.jpg) |
| Griffin | Shield-shaped lookout with battlements, a telescope and a heraldic apron | [Before](evidence/before-griffin.jpg) | [After](evidence/after-griffin.jpg) |
| Gameplay overview | Default camera and full HUD | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |

The Qilin garden frames the existing north-seat `RoyalUnicorn` sculpture. The matched desktop captures retain all four sculptures, their seat and scale, owner colours, balances, mint positions and five-link chains. The comparison also checks all 40 tile targets and opens the Oakwood Village deed in both builds. [Browser audit](evidence/verification.json)

## Rendering

Static geometry still uses the four existing material batches on each island. The five spillways share a single transparent draw and the same procedural atlas format as the capital's aqueduct. Reduced-motion settings pause the water animation.

Measured on Radeon 610M in headless Chrome at 1440 × 900 on Balanced. Each table entry is the median of three 5.2-second samples per build. [Raw timing samples](evidence/frame-pacing.json)

| View | FPS before → after | 95th-percentile frame time before → after | Draw calls before → after |
| --- | --- | --- | --- |
| Gameplay overview | 61.6 → 59.3 | 29.1 → 29.1 ms | 254 → 255 |
| Gameplay orbit | 47.5 → 45.9 | 43.8 → 43.9 ms | 274 → 275 |

## Reproduce the comparison

Build main at `e6980e4` and this branch separately. Serve the builds on loopback ports 4330 and 4331, or set `V17_ISLANDS_BEFORE` and `V17_ISLANDS_AFTER` to their URLs. Run `node scripts/v17-mascot-islands-evidence.mjs`. Use `--captures-only` for stills or `--frames-only` for timing. Set `CHROME_PATH` if Chrome is installed outside its default Windows location.
