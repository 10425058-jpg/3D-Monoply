# V16 Royal Fantasy Miniature City

![V16 board viewed from the Royal Gateway side](evidence/after-overview.jpg)

Every board space now has an original location name, an engraved insignia, and an authored 3D landmark. Ivory colonnades, gold inlay, sapphire banners, and eight flowing cascades support the floating board. Stone promenades connect the district miniatures to the existing royal capital and its four player islands.

## Board comparison

| View | V15 | V16 |
| --- | --- | --- |
| Default Solo camera | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |
| Matched overview angle | [Before](evidence/before-overview.jpg) | [After](evidence/after-overview.jpg) |
| Online Arcade | | [Default camera](evidence/after-online.jpg) |
| Development | | [Four board stages](evidence/property-development.jpg) · [Crown Palace panel](evidence/crown-palace-development.jpg) |

The overview and detail views use the production scene with the HUD hidden and the camera positioned through the graphics audit. The gameplay views use the normal HUD and camera.

## District and landmark gallery

| District | Visual identity |
| --- | --- |
| [Old Kingdom Outskirts](evidence/old-kingdom-outskirts.jpg) | A farm windmill, wheat rows, timber cottages, and village stores |
| [Lakeside Sky Gardens](evidence/lakeside-sky-gardens.jpg) | Crystal pools, lotus ponds, blue domes, and flowered arches |
| [Sakura District](evidence/sakura-district.jpg) | Cherry trees, a red bridge, a torii gate, and layered pagoda roofs |
| [Merchant and Festival District](evidence/merchant-and-festival.jpg) | Guild forge, festival fountain and pennants, and striped market canopies |
| [Crimson Noble District](evidence/crimson-noble-district.jpg) | Crenellated keeps, red pennants, and dragon heraldry |
| [Golden Civic District](evidence/golden-civic-district.jpg) | Academy lectern, domed theater, and columned forum |
| [Enchanted Garden District](evidence/enchanted-garden-district.jpg) | Layered trees, garden pavilions, and celestial crystal inlays |
| [Royal Palace District](evidence/royal-palace-district.jpg) | Ivory terraces, sapphire roofs, gilded spires, and palace fountains |

| Spaces | Captures |
| --- | --- |
| Corners | [Royal Gateway](evidence/royal-gateway.jpg) · [Royal Dungeon](evidence/royal-dungeon.jpg) · [Carriage Plaza](evidence/carriage-plaza.jpg) · [Royal Sentence](evidence/royal-sentence.jpg) |
| Railroads | [Grand Gate Terminal](evidence/grand-gate-terminal.jpg) · [Skyship Harbor](evidence/skyship-harbor.jpg) · [Royal Carriage Station](evidence/royal-carriage-station.jpg) · [Arcane Transit](evidence/arcane-transit.jpg) |
| Utilities | [Crystal Energy Tower](evidence/crystal-energy-tower.jpg) · [Royal Fountainworks](evidence/royal-fountainworks.jpg) |
| Cards and tax | The [Old Kingdom](evidence/old-kingdom-outskirts.jpg) and [Lakeside](evidence/lakeside-sky-gardens.jpg) views also show Kingdom Treasury, Royal Tribute, and Wheel of Fate. |

## Implementation

- Solo, legacy Online, and Online parity use the canonical board and card catalogs in `backend/src/game/core/data`. Named card destinations resolve by space ID. Saved decks retain their card action fields and receive current copy on draw or restore. Older activity receipts receive the current location names when displayed.
- The shared deed inspector shows the full location and district or functional subtitle. The 3D inscriptions use shorter names in one 1024 × 1024 atlas. The keyboard-accessible board picker exposes all 40 full names and distinguishes repeated deck locations by space ID.
- Arcade developments grow from landscaped land into district-specific houses, apartments, and hotels. Owner colors stay visible on the tile edges and crown pennants. The development panel shows studio renders of those same models. Classic keeps its house counts and hotel silhouettes with district roof colors.
- The board follows the original tile transforms, token paths, property groups, prices, rents, mortgages, action IDs, and content versions. Royal Dungeon has a visiting pavilion and a gold lock beside the token of each detained player. The game places both visitors and detainees using the established token offsets.
- The frame, landmarks, insignia, and development previews are original geometry and artwork produced in this change. The central castle, player islands, and world assets come from the existing project.

## Verification

The [browser record](evidence/verification.json) includes the 40-space inspection in Solo and authenticated Online Arcade, plus the four rendered development levels. The baseline is the V15 merge at `e9b3655`.

The catalog regressions compare all 40 IDs, positions, groups, and economy fields against the existing gameplay fixture. They also verify the exact V16 names, all 40 landmark compositions, unchanged card destinations, and saved-card copy migration.

The backend unit and PostgreSQL integration suites cover dice synchronization, purchases, development, rent, auctions, trades, mortgages, Jail, card outcomes, railroad events, reconnects, and final standings.

The Solo board and rules browser suites exercised rendered dice, tile interaction, purchases, rent, Classic building counts, mortgages, both decks, debt, auctions, Jail, bankruptcy, and restart. A separate authenticated Online check verified a restored nearest-utility card, a property purchase, action replay, and reload. The unit runs passed 148 frontend TypeScript tests, 93 frontend JavaScript tests, and 71 backend tests.

Two authenticated Classic Online clients also completed the opening, trade, committed roll, and turn synchronization flow. The board atlas recovered after WebGL context loss at Low, Balanced, and High. Dice, token movement, and rent settlement passed with the optional 3D font blocked.

## Performance

The board batches repeated architecture by primitive and material. Cascades share one instanced mesh and a 32 × 64 scrolling texture, with static water under reduced motion. Development models share geometry and materials across districts and levels. Their geometry is built locally, and the panel loads four small WebP previews when opened.

The paired frame samples use production builds in Chrome at 1440 × 900, Balanced graphics, DPR 1, four Solo seats, and the default camera. The browser ran on an AMD Radeon 610M via ANGLE D3D11. Hosted web fonts used their local fallbacks during the captures. The timings are a spot check for this system. [Raw measurements](evidence/verification.json)

| Metric | V15 | V16 |
| --- | ---: | ---: |
| Median FPS across three runs | 12.5 | 11.7 |
| Median p50 frame time | 78.2 ms | 81.5 ms |
| Median p95 frame time | 109.2 ms | 116.5 ms |
| Draw calls per idle frame | 235 | 260 |
| Triangles per idle frame | 894,989 | 993,161 |

The median paired FPS change was −9.5%. The idle figures include the full scene, with the surrounding islands, city, skies, and four tokens. The 32 development previews add 180 KiB to the static assets.

The four-stage development gallery used 16 batched model draws and 4,004 triangles at all three quality presets. The browser verified each development level, its tile orientation, and the owner color read back from the pennant instance.

## Reproduce

Run `npm run lint`, `npm run build`, and `npm run test:solo`. Build the backend and run `npm test` in `backend`. Use the repository’s `test:v15-integration` command with its disposable PostgreSQL database.

Serve the V15 and V16 production builds on loopback and set `V16_BASELINE_URL` and `V16_TEST_URL`. Run `node --import tsx scripts/v16-board-evidence.mjs`. Set `CHROME_PATH` if Chrome is installed elsewhere. The Online portion creates an isolated test match against the V16 server. The `--solo-only` flag runs the capture and timing pass without the Online check.

Run the same script with `--stage-previews` against the V16 build to regenerate the 32 development images. Rebuild the frontend after regeneration.
