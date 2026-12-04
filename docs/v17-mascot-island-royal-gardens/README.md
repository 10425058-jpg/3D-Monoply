# Royal mascot islands

Each island has a planted lower promenade, a sapphire stair runner, a draped mascot plinth and curved retaining walls over layered lavender stone. Open channels feed two-stage waterfalls. The layered courts and compact buildings adapt the proportions of the supplied concepts to the four established gameplay sites.

| Island | Details carried over from the concept |
| --- | --- |
| Royal Arrival Court | A crowned ceremonial gate with blue drapes, paired domes, lanterns and a planted stair approach. |
| Qilin Sanctuary | A pavilion with swept sapphire eaves, a stone footbridge and lotus pools fed by stepped spillways. |
| Celestial Shrine | Open colonnades, a winged crest and a suspended armillary beside the raised Pegasus court. |
| Guardian Citadel | A turreted gate, crenellated walls, heraldic relief and a telescope above the larger spring basin. |

## Matched captures

Before images use the production build at `274a427`. Each pair uses the same camera and balanced quality at 1440 × 900. The portraits and oblique view use the scene audit camera. The gameplay capture includes the normal HUD.

| View | Before | After |
| --- | --- | --- |
| Royal Carriage | [Before](evidence/before-carriage.jpg) | [After](evidence/after-carriage.jpg) |
| Qilin | [Before](evidence/before-qilin.jpg) | [After](evidence/after-qilin.jpg) |
| Pegasus | [Before](evidence/before-pegasus.jpg) | [After](evidence/after-pegasus.jpg) |
| Griffin | [Before](evidence/before-griffin.jpg) | [After](evidence/after-griffin.jpg) |
| Gameplay with HUD | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |
| Oblique board view | [Before](evidence/before-board-orbit.jpg) | [After](evidence/after-board-orbit.jpg) |

![The four rebuilt mascot islands around the board](evidence/after-board-orbit.jpg)

## Verification

- TypeScript checks, production build and 153 tests passed.
- The matched browser test clicked Oakwood Village in both builds and compared all 40 tile targets, the four mascots, island anchors, nameplates, balances, coin counts and chain bounds. The largest change in an island's horizontal extent was under 0.05 world units. [Capture audit](evidence/verification.json)
- Low-angle inspection covered the four foundations, including the arcade joins, spillway ledges and planted terraces.
- The Solo browser suite passed through gameplay, restart and four scene remounts. The two-seat Standard Online check passed opening, trade, committed movement and synchronization against the local backend.

### Frame pacing

Headless Chrome on an AMD Radeon 610M at 1440 × 900, DPR 1 and balanced quality. Each figure is the median of three 5.2-second samples for that view and build. [Raw measurements](evidence/frame-pacing.json)

| View | Before FPS | After FPS | Before p95 frame | After p95 frame | Draw calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gameplay overview | 43.7 | 42.4 | 25.7 ms | 27.6 ms | 259 → 262 |
| Camera orbit | 34.0 | 33.9 | 77.4 ms | 72.8 ms | 279 → 281 |

With production builds served on ports 4330 and 4331, run `node scripts/v17-mascot-islands-evidence.mjs --royal-gardens --captures-only` and `node scripts/v17-mascot-islands-evidence.mjs --royal-gardens --frames-only` to reproduce the evidence.
