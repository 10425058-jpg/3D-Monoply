# V18.1 Property Development

Arcade has eight architectural families from Land through Hotel. Houses use a compact entry and garden. Apartments add residential floors, balconies and side wings. Hotels have larger entrance courts, towers and gilded domes. Classic keeps the four cottage counts and the single hotel, using a compact version of each district's architectural vocabulary.

| District | Owned architecture |
| --- | --- |
| Brown | Timber gables, masonry chimneys and orchard beds |
| Light Blue | Butterfly roofs, glazed lake verandas and reflecting basins |
| Pink | Swept sapphire eaves, blossom trees and glass winter gardens |
| Orange | Merchant loggias, warm sandstone and stepped roof towers |
| Red | Buttressed gatehouses, battlements and pointed stonework |
| Yellow | Civic porticos, gilded cornices and ribbed rotundas |
| Green | Terraced garden rooms, glazed orangeries and planted balconies |
| Dark Blue | Mansard-roofed wings, a grand portico and a domed royal pavilion |

## Galleries

| Collection | Views |
| --- | --- |
| Arcade before | [All eight districts, Land through Hotel](evidence/arcade-before-gallery.jpg) |
| Arcade after | [All eight districts, Land through Hotel](evidence/arcade-after-gallery.jpg) |
| Classic after | [One through four houses and Hotel in every district](evidence/classic-gallery.jpg) |

## In game

Before captures use `5113022` on `main`. Both builds use the same property fixtures, cameras, quality and 1440 × 900 viewport.

| Scene | Before | After |
| --- | --- | --- |
| Board overview | [Before](evidence/before-board.jpg) | [After](evidence/after-board.jpg) |
| Merchant House | [Before](evidence/before-house.jpg) | [After](evidence/after-house.jpg) |
| Civic Apartment | [Before](evidence/before-apartment.jpg) | [After](evidence/after-apartment.jpg) |
| Royal Hotel | [Before](evidence/before-hotel.jpg) | [After](evidence/after-hotel.jpg) |
| Property Evolution | [Before](evidence/before-property-evolution.jpg) | [After](evidence/after-property-evolution.jpg) |
| Classic four houses | [Before](evidence/before-classic-four-houses.jpg) | [After](evidence/after-classic-four-houses.jpg) |
| Classic Hotel | [Before](evidence/before-classic-hotel.jpg) | [After](evidence/after-classic-hotel.jpg) |

## Verification

The before and after browser captures agree on the four Arcade lot positions, owners, colors and levels, and on the Classic house counts and positions. Two authenticated Chrome clients rendered Arcade Land, House, Apartment and Hotel, and Classic one through four houses and Hotel after server-confirmed actions. [Online Arcade](evidence/online-arcade.jpg), [Online Classic](evidence/online-classic.jpg), [Online construction results](evidence/online-results.json)

The focused Solo run purchased Land, verified a submitted frame of the House construction animation, and upgraded through Hotel at the existing prices. The renderer verified all four stages and owner colors in Low, Balanced and High. The legacy V8 browser script timed out during its initial Chance hover check on both builds. [Solo construction results](evidence/solo-construction.json), [graphics preset results](evidence/property-graphics.json)

Frontend TypeScript and production build passed, along with the Solo, Online, graphics and model geometry suites. The backend built successfully, passed 71 automated tests and ran the PostgreSQL economy integration through Classic and Arcade hotels. The decorative model definitions, V18 capital, foundation, four mascot islands and gameplay sources match `main`.

## Rendering

Balanced quality at 1440 × 900, DPR 1, with reduced motion. Chrome used the AMD Radeon 610M through ANGLE D3D11. The figures are medians of three 4.7-second samples per build, with the build order alternated and the same four lots present in every run. [Paired timings](evidence/paired-performance.json)

| Full scene | Before | After |
| --- | ---: | ---: |
| Draw calls | 304 | 309 |
| Triangles | 1,370,876 | 1,374,636 |
| Median frame time | 21.5 ms | 21.9 ms |
| 95th-percentile frame time | 26.9 ms | 26.2 ms |
| Median render CPU time | 2.5 ms | 2.6 ms |
| Median GPU time | 19.8 ms | 20.4 ms |

The scene drew 0.27% more triangles. Individual run tails varied, with the after build's 95th percentile ranging from 24.5 to 55.2 ms. [Baseline capture metrics](evidence/before-measurements.json), [candidate capture metrics](evidence/after-measurements.json)

## Implementation

The assets are original procedural geometry authored in the project. The Arcade board batches by shape and material across all lots. Classic cottages and hotels use two meshes with shared geometry for masonry and owner accents. Property Evolution uses renders from the same model recipes and depth-tested masks for the deed owner's color. Board art uses the shared stone, gold and sapphire palette.

With production builds available on the baseline and feature loopback ports, run `node scripts/v18-property-development-evidence.mjs before` and `node scripts/v18-property-development-evidence.mjs after`. The `previews` command bakes the WebP files and creates all three galleries. The `benchmark` command alternates timing samples between the two builds. The `solo` command exercises construction and records the animation. The script accepts `DEVELOPMENT_URL`, `DEVELOPMENT_BASELINE_URL`, `DEVELOPMENT_OUTPUT` and `CHROME_PATH`.

`node --import tsx --test tests/property-development-models.test.ts` checks the rendered vertex bounds against the established lots, the Classic placements, the Arcade height progression and the full-board batch count. `node scripts/v18-property-development-online.mjs` exercises both rulesets in two authenticated Chrome clients against a migrated, disposable `monopoly_v15_*` database. Set `DATABASE_URL` and optionally `DEVELOPMENT_ONLINE_URL` for the loopback backend.
