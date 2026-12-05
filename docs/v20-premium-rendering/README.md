# V20 Premium Rendering, Lighting & Water

The baseline is V19 on `main` at `a14fee8`. The brief was the only V20 attachment available. The captures use the production V19 scene as the visual reference and follow the brief’s ivory, sapphire, gold and turquoise art direction.

The board and mascot terraces share one water shader. Their existing geometry supplies the crest positions, basin edges and foam footprint. The background curtains use a convex sheet with two scales of animated flow, with a small mist draw at each outlet. The island pools and channels use the water swatch in their existing atlas. The capital fountain has thinner arcs, tier-to-tier streams, circular ripples and a small spray batch. The daylight direction also drives the water highlights. Water animation follows the live reduced-motion and visibility settings.

The directional light uses the cached board shadow map. Small contact decals ground tokens, developed properties, trees and the plaza. Scenic islands use baked vertex shading with a cooler sky fill and warm bounce under ledges. Gold and glazed surfaces pick up a broad procedural reflection, while roughness and pigment variation bring out the atlas detail. The renderer uses ACES tone mapping and sRGB output, with analytic water reflections evaluated in the water draws.

## Matched V19 and V20 views

All comparisons use Balanced at 1440 × 900, the same seeded Solo opening and the same camera poses. Reduced motion holds the scene still for comparison. The opening gameplay pair shows the live HUD. The other views hide the HUD with capture-only CSS.

| View | V19 | V20 |
| --- | --- | --- |
| Opening gameplay | [Before](evidence/phase-a-gameplay.jpg) | [After](evidence/phase-e-gameplay.jpg) |
| Board and islands | [Before](evidence/phase-a-world.jpg) | [After](evidence/phase-e-world.jpg) |
| Full archipelago | [Before](evidence/phase-a-archipelago.jpg) | [After](evidence/phase-e-archipelago.jpg) |
| Board spillway and basin | [Before](evidence/phase-a-waterfall.jpg) | [After](evidence/phase-e-waterfall.jpg) |
| Background aqueduct and falls | [Before](evidence/phase-a-aqueduct.jpg) | [After](evidence/phase-e-aqueduct.jpg) |
| Mascot island and statue | [Before](evidence/phase-a-mascot.jpg) | [After](evidence/phase-e-mascot.jpg) |
| Royal fountain | [Before](evidence/phase-a-fountain.jpg) | [After](evidence/phase-e-fountain.jpg) |
| Garden channels | [Before](evidence/phase-a-garden.jpg) | [After](evidence/phase-e-garden.jpg) |
| Gold ornaments | [Before](evidence/phase-a-gold.jpg) | [After](evidence/phase-e-gold.jpg) |
| Glazed roofs | [Before](evidence/phase-a-roofs.jpg) | [After](evidence/phase-e-roofs.jpg) |
| Capital architecture | [Before](evidence/phase-a-palace.jpg) | [After](evidence/phase-e-palace.jpg) |
| Westgate Palace | [Before](evidence/phase-a-westgate.jpg) | [After](evidence/phase-e-westgate.jpg) |

![V20 fountain and Royal Capital courtyard](evidence/phase-e-fountain.jpg)

## Phase evidence

| Phase | Production captures | Chrome checkpoint |
| --- | --- | --- |
| A · V19 baseline | [World](evidence/phase-a-world.jpg), [fountain](evidence/phase-a-fountain.jpg) | [Camera and frame statistics](evidence/phase-a.json) |
| B · Water | [Board falls](evidence/phase-b-waterfall.jpg), [aqueduct](evidence/phase-b-aqueduct.jpg), [fountain](evidence/phase-b-fountain.jpg) | [Camera and frame statistics](evidence/phase-b.json) |
| C · Daylight and shadows | [Capital](evidence/phase-c-palace.jpg), [Westgate](evidence/phase-c-westgate.jpg) | [Camera and frame statistics](evidence/phase-c.json) |
| D · Materials | [Capital](evidence/phase-d-palace.jpg), [garden](evidence/phase-d-garden.jpg), [Westgate](evidence/phase-d-westgate.jpg) | [Camera and frame statistics](evidence/phase-d.json) |
| E · Integration | [Gameplay](evidence/phase-e-gameplay.jpg), [world](evidence/phase-e-world.jpg) | [Camera and frame statistics](evidence/phase-e.json) |

## Verification

The paired benchmark covers Low, Balanced and High with normal motion. The browser regression checks the same 40 picking targets and asset placements, mouse and touch deed interaction, and live water clocks. [Performance report](PERFORMANCE.md) · [Browser regression](evidence/regression.json) · [Phone capture](evidence/phone.jpg)

TypeScript, the production build and all 251 frontend tests passed locally under Node 24.21.0. The repository’s CI uses Node 22. The live browser checks exercised the Solo session in Chrome, including development construction and the Arcade and Classic late-game fixtures.

Run the review script from the V20 checkout. Set `$baselineDist` to the directory from a production build of V19 at `a14fee8`. The script opens loopback preview servers and uses Chrome’s executable from `CHROME_PATH` when supplied.

```powershell
npm.cmd run lint
npm.cmd run build
$specs = @(Get-ChildItem tests -File -Filter '*.test.*' | Select-Object -ExpandProperty FullName)
node --import tsx --test @specs
$baselineDist = '.v20-baseline-dist.local'
node scripts/v20-rendering-review.mjs a $baselineDist
node scripts/v20-rendering-review.mjs e dist
node scripts/v20-rendering-review.mjs regression $baselineDist dist
node scripts/v20-rendering-review.mjs compare $baselineDist dist
```
