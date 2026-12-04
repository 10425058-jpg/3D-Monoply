# V19 Royal Floating Islands

The surrounding islands now form a royal archipelago of cut ivory masonry, gilded terraces, sapphire roofs, planted gardens and turquoise water. The silhouettes draw on the supplied concept images. The rebuilt island meshes and surface artwork are original MIT project assets.

The baseline is `main` at `12b39f0`. V19 keeps the 22 landmark sites and their world transforms, the existing quality-dependent 1–3 skyline sites, and the 15 distant islets. The three castle compositions give the foreground and skyline different profiles. Supporting sites share landmark geometry where it can be drawn as one instanced batch. The harbor uses the former garden site beneath the existing airship route.

## Matched gameplay and world captures

| View | V18 baseline | V19 |
| --- | --- | --- |
| Opening gameplay | [Before](evidence/before-gameplay.jpg) | [After](evidence/after-gameplay.jpg) |
| Low-angle view of the board and islands | [Before](evidence/before-world.jpg) | [After](evidence/after-world.jpg) |
| Full archipelago | [Before](evidence/before-archipelago.jpg) | [After](evidence/after-archipelago.jpg) |

![V19 Royal Floating Islands in the production game](evidence/after-world.jpg)

| Landmark | Composition | In-game close-up |
| --- | --- | --- |
| Westgate Palace | Five spires around a central keep, a guarded stair and a stream crossing | [Westgate](evidence/phase-e-westgate.jpg) |
| Eastcourt Palace | Asymmetric dome and high tower, a compass courtyard and garden rotunda | [Eastcourt](evidence/phase-e-eastcourt.jpg) |
| Crown Citadel | Elevated keep, open side gallery and a planted spillway courtyard | [Citadel](evidence/phase-e-citadel.jpg) |
| Royal Windmill Village | Terraced mill, a market awning, fenced crop rows and a bridge | [Windmill village](evidence/phase-e-windmill-village.jpg) |
| Millstream Hamlet | Smaller cottage cluster around a waterwheel and kitchen garden | [Millstream](evidence/phase-e-millstream-hamlet.jpg) |
| Sakura Sanctuary | Two-tier pavilion, lotus altar and a sweeping bridge under the cherry trees | [Sanctuary](evidence/phase-e-sakura-sanctuary.jpg) |
| Celestial Aqueduct | Five structural arches, an elevated race, two cascades and a garden basin | [Aqueduct](evidence/phase-e-aqueduct.jpg) |
| Royal Skyship Harbor | Terminal hall, navigation tower, roped moorings and a compass-marked landing | [Harbor](evidence/phase-e-harbor.jpg) |
| Celestial Observatory | Sapphire dome, armillary spheres, an open loggia and a telescope court | [Observatory](evidence/phase-e-observatory.jpg) |

Phase captures came from the production game in Chrome. The foundation review caught rock intersecting the retaining walls. The architecture review identified stairs buried by plinths and an unsupported observatory loggia. The landscape review identified basin rims across the watercourses. The final inspection moved the Eastcourt compass and plantings clear of the channels and framed the telescope with its cherry canopy.

| Phase | Capture |
| --- | --- |
| A, baseline | [World view](evidence/phase-a-world.jpg) · [Original Westgate site](evidence/phase-a-westgate.jpg) |
| B, foundations | [World view](evidence/phase-b-world.jpg) · [Westgate terraces](evidence/phase-b-westgate.jpg) |
| C, architectural compositions | [World view](evidence/phase-c-world.jpg) · [Windmill silhouette](evidence/phase-c-windmill-village.jpg) |
| D, landscape and water | [World view](evidence/phase-d-world.jpg) · [Aqueduct channels](evidence/phase-d-aqueduct.jpg) |
| E, final polish | [World view](evidence/phase-e-world.jpg) · [Sakura Sanctuary](evidence/phase-e-sakura-sanctuary.jpg) |

## Assets and loading

- Blender 5.2.3 authored 29 GLBs across high, balanced and low settings, plus two purpose-built distant palace meshes. Each uses one embedded surface atlas and up to four material primitives. Contact shading is baked into vertex colors.
- Cherry trees use the original `Sakura_Cherry_Blossom_Tree_Lite.glb` and the existing scenic renderer. Each island exports planting positions and scales, and all visible trees share one instanced batch with per-instance culling.
- The loader and preloader share the same URL list. Repeated placements use the existing per-instance frustum culling, static material batches and shadow-free background path. The existing local Meshopt decoder opens the packed buffers.
- Eight landmark families have shaped basins with coping openings aligned to their stone races. Authored anchors feed the existing animated curtain and mist shaders. The aqueduct adds an upper cascade at each of its three sites, taking the scene from 15 to 21 falls. The observatory has an enclosed lotus basin.
- The manifest binds the packaged GLBs, the uncompressed Blender exports, the decoded buffer views, source hashes, bounds and anchors. Source text is hashed with LF line endings for cross-platform repeatability. [Asset manifest](../../public/assets/models/environment/royal-islands-v19/royal-islands-v19-manifest.json) · [Geometry inspection](evidence/geometry.json)

From the repository root, with Blender on PATH and the existing npm dependencies installed, regenerate and inspect the raw exports before packing them.

```powershell
blender --background --factory-startup --python-exit-code 1 --python tools/blender/generate_royal_islands.py -- --out-dir .v19-raw-assets.local
$models = Get-ChildItem .v19-raw-assets.local -Filter '*.glb' | Select-Object -ExpandProperty FullName
python tools/blender/validate_assets.py --profile royal-islands-v19 --manifest .v19-raw-assets.local/royal-islands-v19-manifest.json --output docs/v19-royal-islands/evidence/geometry.json @models
node tools/blender/pack_royal_islands.mjs .v19-raw-assets.local public/assets/models/environment/royal-islands-v19
node --import tsx --test tests/royal-islands-v19.test.ts
npm.cmd run lint
npm.cmd run build
```

The generator also accepts `--phase foundation|architecture|landscape|final` and `--tiers high,balanced,low,distant`. Checkpoints B through D use `balanced,distant` exports under `assets/models/environment/royal-islands-v19` in their preview builds. Checkpoint E uses the packed production models.

## Browser verification and performance

The browser review compares the 40 tile pick targets, central city, mascot placement, board mesh inventory and airship pose against the V18 build. It opens the Oakwood Village deed with a mouse and touch input, then checks that waterfalls and the airship advance with normal motion and freeze with reduced motion. [Browser regression](evidence/regression.json) · [Phone capture](evidence/after-phone.jpg)

The production build, TypeScript check and all 250 frontend tests passed. The environment browser regression also checked visibility changes and verified that ordinary gameplay exposes no audit globals.

Use `node scripts/v19-island-review.mjs` with `captures`, `regression`, `benchmark` or `checkpoint a` through `checkpoint e`. The command expects local production servers on ports `4390` and `4391`. Override them with `V19_BEFORE` and `V19_AFTER`. `V19_OUTPUT` selects the evidence folder and `CHROME_PATH` selects the Chrome executable.

The benchmark uses the same 1440 × 900 viewport, quality, DPR, seeded Solo start, renderer and orbit trajectory for both sides. Each quality runs in before/after/after/before order with a fresh browser context. The 1% low is the reciprocal of the mean slowest 1% of frame intervals. The allocation figures cover application geometry, texture estimates and JavaScript heap. [Performance report](PERFORMANCE.md) · [Raw Chrome measurements](evidence/performance.json)
