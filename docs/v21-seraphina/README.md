# Seraphina

Seraphina appears beside a cream-and-gold dialogue panel when a match action calls for a reaction or guidance. Her sprite library follows the supplied concept sheet’s gold halo and crown, sapphire eyes and ribbons, white flower, ivory court cape, and feathered wings.

Open **Game Settings → Seraphina** to adjust the companion, motion, tutorials, or notice frequency. The three-step tour appears at the first opening for each ruleset and can be skipped. The expression gallery opens from Settings or at `#seraphina` and lets you compare and replay all 16 poses.

## In-game evidence

- Solo tutorial and property purchase. [Welcome](evidence/solo-welcome.jpg) · [Treasury tutorial](evidence/solo-tutorial-treasury.jpg) · [Purchase](evidence/solo-purchase.jpg)
- The same deck can make Seraphina delighted or disappointed. [Card reward](evidence/solo-card-reward.jpg) · [Card expense](evidence/solo-card-expense.jpg)
- Seraphina reacts to a cash shortfall alongside the existing payment controls. [Shortfall](evidence/solo-shortfall.jpg) · [Desktop settings](evidence/companion-settings.jpg) · [Phone settings](evidence/companion-settings-mobile.jpg)
- Two Online seats played against the local backend. [Phone tutorial](evidence/online-mobile-welcome.jpg) · [Trade](evidence/online-trade.jpg) · [Win](evidence/online-victory.jpg) · [Defeat](evidence/online-defeat.jpg)
- Compare the poses and view real browser animation frames. [Expression gallery](evidence/expression-gallery.jpg) · [Purchase applause](evidence/purchase-applause.png) · [Blink and wing flutter](evidence/blink-and-flutter.png)

## Runtime behavior

The same notice queue handles compact updates, standard dialogue, and the interactive tutorial. It replaces eligible live notices with Seraphina’s reaction, deduplicates activity IDs, cools down routine topics, and gives confirmed outcomes priority over tips. Final standings and decisions use the existing dialog when appropriate. Match Activity retains the detailed receipts and card instructions.

The library has 176 short English lines with interpolated confirmed names, amounts, locations, dice, and outcomes. Card reactions use the settled transfers, including recorded payments linked to movement, and Online activity is filtered to the viewer’s role in the event. The assistant runs locally using 19 RGBA WebP sprites and CSS animation. It honors both the animation preference and the system’s reduced-motion setting. [Art provenance and prompts](art-prompts.md) · [Asset register](asset-register.csv)

## Verification

The browser exercise runs against a disposable loopback backend with the production frontend served from `dist`. It logs in two independent browser contexts for the Online checks. Use `V21_CASE=solo`, `online`, `gallery`, or `settings` to run a subset, and set `V21_CAPTURE_MOTION=1` to export animation frames. Existing receipt-layout regression scripts run with the companion preference disabled so they continue to exercise that presentation.

The TypeScript check and both production builds passed. Across the Solo, Online, Seraphina, menu, animation, and backend unit suites, 222 tests passed.

Chrome verified the Solo tutorial, card outcomes, purchase, shortfall, and reduced-motion setting. A two-seat Online Arcade match verified a settled cash trade and distinct reactions from the winner and the forfeiting player. The phone dialogue cleared the turn cue, desktop and phone settings fit and persisted, and the gallery loaded and replayed the expression sprites.

```sh
npm run lint
npm run build
npm run test:solo
npm run test:online
npm run test:seraphina
npm run test:seraphina-browser
```
