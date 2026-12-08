# V23 visual comparison

The production reference is main at `80167ea`. The capture harness replayed the same camera poses, Solo fixtures, dice values, and animation clock on both builds. Chrome used a 1920 × 1080 viewport with browser DPR 1. The existing Low preset drew at 1728 × 972, while Balanced and High drew at 1920 × 1080.

The browser compared 19 pairs per preset from the lossless frame captures. In the 54 pairs outside the in-progress upgrade, a maximum of seven pixels per image differed by more than 3 on the 8-bit RGB scale. The Seraphina receipt matched in all three presets. The data includes camera, animation time, draw checks, and PNG hashes for every pair. [Low](evidence/visual-low.json) · [Balanced](evidence/visual-balanced.json) · [High](evidence/visual-high.json)

The upgrade exposed a defect already present on main. In two runs of the same stock Low build, 5,100 pixels differed around Crystal Lake at the same timestamp. During the final repeats, the stock renderer submitted draws with deleted instance buffers in all three presets. The candidate submitted zero such draws during the upgrade. The affected pixels were confined to the animated plot. Board state, construction scale, coin instances, and effects matched. Loading the completed house from an empty batch isolated the model and yielded zero pixels above the RGB threshold in each preset. [Stock repeat](evidence/visual-low-stock-repeat.json)

The downloadable WebP pairs below preserve the pixels and dimensions of the selected originals. Reproduce the full PNG set with the capture command in the benchmark report.

| Balanced view | Main | V23 |
| --- | --- | --- |
| Board and archipelago | [Before](evidence/screenshots/balanced/before/01-overview.webp) | [After](evidence/screenshots/balanced/after/01-overview.webp) |
| Royal Capital | [Before](evidence/screenshots/balanced/before/02-castle.webp) | [After](evidence/screenshots/balanced/after/02-castle.webp) |
| East mascot island | [Before](evidence/screenshots/balanced/before/east.webp) | [After](evidence/screenshots/balanced/after/east.webp) |
| North mascot island | [Before](evidence/screenshots/balanced/before/north.webp) | [After](evidence/screenshots/balanced/after/north.webp) |
| West mascot island | [Before](evidence/screenshots/balanced/before/west.webp) | [After](evidence/screenshots/balanced/after/west.webp) |
| South mascot island | [Before](evidence/screenshots/balanced/before/south.webp) | [After](evidence/screenshots/balanced/after/south.webp) |
| Floating islands and waterfalls | [Before](evidence/screenshots/balanced/before/04-floating-islands-waterfalls.webp) | [After](evidence/screenshots/balanced/after/04-floating-islands-waterfalls.webp) |
| Fountain, gardens, and water reflections | [Before](evidence/screenshots/balanced/before/fountain.webp) | [After](evidence/screenshots/balanced/after/fountain.webp) |
| Tokens at Royal Gateway | [Before](evidence/screenshots/balanced/before/03-tokens-on-go.webp) | [After](evidence/screenshots/balanced/after/03-tokens-on-go.webp) |
| Dice flight | [Before](evidence/screenshots/balanced/before/05-dice-rolling.webp) | [After](evidence/screenshots/balanced/after/05-dice-rolling.webp) |
| Token movement | [Before](evidence/screenshots/balanced/before/06-token-moving.webp) | [After](evidence/screenshots/balanced/after/06-token-moving.webp) |
| Property purchase and gameplay effects | [Before](evidence/screenshots/balanced/before/property-purchase.webp) | [After](evidence/screenshots/balanced/after/property-purchase.webp) |
| Upgrade with stock buffer defect | [Before](evidence/screenshots/balanced/before/07-property-construction.webp) | [After](evidence/screenshots/balanced/after/07-property-construction.webp) |
| Completed Crystal Lake house | [Before](evidence/screenshots/balanced/before/settled-house.webp) | [After](evidence/screenshots/balanced/after/settled-house.webp) |
| Developed Arcade board | [Before](evidence/screenshots/balanced/before/08-late-game.webp) | [After](evidence/screenshots/balanced/after/08-late-game.webp) |
| Classic houses and hotels | [Before](evidence/screenshots/balanced/before/09-classic-houses-hotels.webp) | [After](evidence/screenshots/balanced/after/09-classic-houses-hotels.webp) |
| Sunset horizon | [Before](evidence/screenshots/balanced/before/10-sunset-horizon.webp) | [After](evidence/screenshots/balanced/after/10-sunset-horizon.webp) |
| Volumetric cloud deck | [Before](evidence/screenshots/balanced/before/11-volume-through-cloud-deck.webp) | [After](evidence/screenshots/balanced/after/11-volume-through-cloud-deck.webp) |
| Seraphina purchase receipt | [Before](evidence/screenshots/balanced/before/seraphina.webp) | [After](evidence/screenshots/balanced/after/seraphina.webp) |

| Other presets | Main | V23 |
| --- | --- | --- |
| Low overview | [Before](evidence/screenshots/low/before/01-overview.webp) | [After](evidence/screenshots/low/after/01-overview.webp) |
| Low completed house | [Before](evidence/screenshots/low/before/settled-house.webp) | [After](evidence/screenshots/low/after/settled-house.webp) |
| High overview | [Before](evidence/screenshots/high/before/01-overview.webp) | [After](evidence/screenshots/high/after/01-overview.webp) |
| High completed house | [Before](evidence/screenshots/high/before/settled-house.webp) | [After](evidence/screenshots/high/after/settled-house.webp) |
