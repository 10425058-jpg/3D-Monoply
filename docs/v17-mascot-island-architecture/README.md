# V17.2B mascot island architecture

![Royal Arrival Court with sapphire stairs, raised pavilions and a carved arcade supporting the lower promenade](evidence/after-carriage.jpg)

The rebuilt islands use three connected levels. A lower promenade wraps the floating foundation, a paved court carries the mascot monument and treasury, and a raised gallery supports the island's upper architecture. Staircases connect the levels, and the mascot mounts retain their original height. The stonework uses stepped mouldings, recessed arches, gold filigree and planted retaining edges.

## Concept comparison

| Island | Cues from the supplied concept | Adaptation at gameplay scale | Matched views |
| --- | --- | --- | --- |
| Royal Arrival Court | Ceremonial gateway, paired blue domes, carpeted stairs | A draped, crowned gate and two fluted pavilions frame the carriage. Gilt edges carry the sapphire runner up from the lower promenade. | [Before](evidence/before-carriage.jpg) · [Rebuilt](evidence/after-carriage.jpg) |
| Sacred Sanctuary | Tiered pavilion, flowering garden, lotus water and a curved bridge | A two-tier sapphire pavilion opens onto the gallery. Cloud ornaments and flowering trees frame the existing north-seat sculpture, and the arched bridge crosses a visible lotus pool. | [Before](evidence/before-qilin.jpg) · [Rebuilt](evidence/after-qilin.jpg) |
| Celestial Shrine | Winged open-air colonnades and celestial ornament | Three graduated portals and two open belvederes sit on a raised winged terrace. A suspended armillary and feather reliefs frame the Pegasus. | [Before](evidence/before-pegasus.jpg) · [Rebuilt](evidence/after-pegasus.jpg) |
| Royal Guardian Citadel | Fortified gateway, royal banners, heraldic shields and a lookout tower | A roofed guard tower and a crenellated observatory bracket the gate. Griffin reliefs and a carved stair apron carry the fortress motif down to the arcade. | [Before](evidence/before-griffin.jpg) · [Rebuilt](evidence/after-griffin.jpg) |

The concepts informed the structure and ornament. The production art uses the existing models, seat colors, coin pockets and five-link chain anchors inside the current shoreline envelope.

| Full-board view | Before | Rebuilt |
| --- | --- | --- |
| Default gameplay and HUD | [Before](evidence/before-gameplay.jpg) | [Rebuilt](evidence/after-gameplay.jpg) |
| Oblique gameplay orbit | [Before](evidence/before-board-orbit.jpg) | [Rebuilt](evidence/after-board-orbit.jpg) |

## Verification

The browser comparison matches the statue placement and scale, player colors, balance and treasury data, chain bounds and all 40 tile targets. It opens Oakwood Village in both builds. Island widths and depths are within 0.081 world units of the baseline, and the geometry regression samples the elevation levels and clearance across the existing treasury pockets. [Browser audit](evidence/verification.json)

Repeated fluted columns, carved balusters, leaves and flowers use four shared instanced meshes. The arcades, monuments and major architectural surfaces use the existing island material batches. The eight spillways use a single draw with the current cascade texture atlas and stop their animation in reduced-motion mode.

Four production Solo mounts and teardowns ran with identical renderer allocations and an empty browser error log. The instance-buffer test also exercises disposal with React Three Fiber's instance method masked.

## Frame pacing

The table shows medians across three alternating 5.2-second samples per build on Radeon 610M, headless Chrome, Balanced quality and 1440 × 900. [Raw samples](evidence/frame-pacing.json)

| View | FPS before → rebuilt | 95th-percentile frame time before → rebuilt | Draw calls before → rebuilt |
| --- | --- | --- | --- |
| Overview | 48.9 → 45.0 | 24.0 → 24.4 ms | 255 → 259 |
| Orbit | 37.6 → 35.6 | 71.0 → 67.5 ms | 275 → 279 |

## Reproduce

Build main at `04efc5f` and the rebuild branch separately. Serve the builds on loopback ports 4330 and 4331 or set `V17_ISLANDS_BEFORE` and `V17_ISLANDS_AFTER`. Run `node scripts/v17-mascot-islands-evidence.mjs --architecture`. Add `--captures-only` for stills or `--frames-only` for timings. Set `CHROME_PATH` if Chrome is installed outside its default Windows location.
