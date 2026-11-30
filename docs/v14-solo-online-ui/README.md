# V14 Solo and Online HUD

Solo and Online use the same Royal Fantasy header, player roster, action dock, deed inspector, Stats and Rules dialogs, gameplay notices, and standings list. The Online header follows the signed-in player’s cash while the roster highlights the player whose turn is being presented. Match options groups forfeiting and the server-authorized host actions.

`SoloHud.tsx` and `SoloPropertyCard.tsx` adapt the existing Zustand store. Online renders the committed match presenter and sends commands through `OnlineController`. An enabled command must match the current snapshot, the viewer’s `allowedActions`, and the scene and connection state. An uncertain request retains its original action ID and payload for retry.

The Online Rules dialog documents `mini-v1`, and its deed inspector displays the rents supported by that ruleset. Stats gives players access to committed card instructions and transaction history after live notices expire.

## Matched gameplay captures

Both production builds were captured with four occupied seats, the default camera, and Balanced graphics. The baseline is V13 at `923a4a5`, which has the same source tree as the V13 merge on `main`. Mobile captures use Chrome touch emulation.

| View | V13 before | V14 after |
| --- | --- | --- |
| Solo desktop | [1440 × 900](evidence/before-solo-desktop.jpg) | [1440 × 900](evidence/after-solo-desktop.jpg) |
| Online desktop | [1440 × 900](evidence/before-online-desktop.jpg) | [1440 × 900](evidence/after-online-desktop.jpg) |
| Solo mobile | [390 × 844](evidence/before-solo-mobile.jpg) | [390 × 844](evidence/after-solo-mobile.jpg) |
| Online mobile | [390 × 844](evidence/before-online-mobile.jpg) | [390 × 844](evidence/after-online-mobile.jpg) |

## Verification

| Check | Result |
| --- | --- |
| Frontend TypeScript and production build | Passed |
| Solo and Online regressions | 82 Solo and 30 Online tests passed |
| Menu and animation regressions | 6 menu and 24 animation tests passed |
| Backend engine and session regressions | 59 tests passed |
| Solo board and V12 browser regressions | Passed 18 board scenarios, four renderer mounts, and six V12 gameplay checks covering cards, rent, mobile and reduced motion, AI, and restart. [Board results](evidence/solo-board-browser.json) · [V12 results](evidence/solo-v12-browser.json) |
| Focused Solo rules browser regression | Eight scenarios passed, including debt trade, landmark upgrades, the six-player roster, and nearest-utility outcomes. [Run results](evidence/solo-rules-browser.json) |
| Solo renderer resilience | Pixel-identical board crops after context recovery at Low, Balanced and High. Dice motion and rent settlement under a blocked optional 3D font also passed. The capture waits for V13 to reveal the scene, and the font fixture uses a fifth player to reach the 3D text effect. [Run results](evidence/solo-resilience-browser.json) |
| Two authenticated Chrome clients | 11 scenarios passed, including V13 asset gating, dice, purchases, turn handoff, socket pause and resume, forfeit, and standings after reload. [Run results](evidence/two-player-browser.json) |
| Three and four authenticated Chrome clients | Passed mobile roster, local cash, synchronized Chance and Community Chest, rent, Jail card use, duplicate blocking, same-request bail retry, and host removal of a disconnected player. Three remounts kept renderer allocation counts consistent. [Run results](evidence/multi-player-browser.json) |
| Online Rules and deed browser regression | Passed the Mini-v1 Rules dialog, restored utility card instructions in Stats, shared deed preview, and a live property purchase with one receipt and a quiet reload. [Run results](evidence/utility-browser.json) |

The first four-client attempt hit a Chrome protocol timeout while warming the fourth scene. The successful rerun used two desktop and two mobile-size contexts. The four-player checks used real game snapshots and server actions against disposable PostgreSQL. The mobile checks ran in emulated Chrome viewports.

## Frame timing

The runs used Chrome 158 on Windows with an AMD Radeon 610M through ANGLE D3D11. Both builds ran in Balanced quality at DPR 1 with four occupied seats and matching camera poses. The benchmark alternated build order and measured one foreground canvas at a time after loading and warmup. Desktop used 1440 × 900 and touch emulation used 390 × 844.

| View and mode | Median paired FPS change | Median paired p50 frame time change | Median paired p95 frame time change |
| --- | ---: | ---: | ---: |
| Desktop Solo | +2.3% | +3.6% | −22.7% |
| Desktop Online | +7.5% | −1.1% | −16.1% |
| Emulated mobile Solo | +8.3% | −11.4% | −9.0% |
| Emulated mobile Online | +0.1% | −3.5% | −0.2% |

The table uses five desktop pairs and two mobile pairs per mode. The desktop runs had variable frame pacing with isolated spikes in both builds. Each pair recorded the same median rendering workload for its view. Desktop submitted 235 draw calls and 894,989 triangles. Emulated mobile submitted 215 draw calls and 776,970 triangles. The samples showed no consistent FPS drop. [Initial captures and timings](evidence/hud-evidence.json) · [Longer desktop repeat](evidence/desktop-frame-times-repeat.json) · [Mobile timing](evidence/mobile-frame-times.json)

## Reproduction

The Online browser suites use a local NestJS backend, Socket.IO and migrated disposable PostgreSQL. The live two-client suite exercises the normal room and gameplay flows. The deterministic card and Jail scenarios seed only the disposable test matches.

- Run `npm run lint`, `npm run build`, `npm run test:solo` and `npm run test:online`.
- Point `V5_TEST_URL` and `V12_TEST_URL` at the candidate build. Run `npm run test:board-browser` and `node scripts/v12-browser.mjs`.
- Point `ONLINE_TEST_URL` at the local production server and run `npm run test:online-browser` and `npm run test:rules-online-browser`. The card fixture also requires the server’s disposable `DATABASE_URL`.
- Run `npm run test:arcade-online-browser` with a migrated disposable `DATABASE_URL`. This suite starts its own backend and uses the frontend production build.
- Serve the baseline and candidate builds with separate disposable databases and run `node scripts/v14-hud-evidence.mjs`. Configure `V14_BASELINE_URL`, `V14_TEST_URL`, `V14_EVIDENCE_OUT` and `CHROME_PATH` as needed. Set `V14_ROUNDS`, `V14_WARMUP_MS` or `V14_SAMPLE_MS` to repeat the timing passes. Use `--mobile-only` for touch-view measurements.
