# V15 Multiplayer Gameplay

V15 starts from V14 merge `6b4346c`. The existing `mini-v1` engine handles its persisted matches and legacy room requests. `classic-v2` and `arcade-v2` identify the new rulesets. Both use the same Classic and Arcade rules as Solo, with server-owned randomness for Online. The board catalog, card deck and economy calculations are shared code.

## Authority and storage

Solo binds the rules to its Zustand store. The Online server runs the same rules inside the existing match row lock and commits the checkpoint, public event log, and action receipt together. Session identity resolves to a fixed seat. A room selects rules and duration before starting. The Online client presents snapshots and requests validated commands, including the existing action ID, expected state version and content version.

The additive migration leaves existing matches on `mini-v1`. V2 checkpoints and scheduled transition times belong to the match row. The relational membership, balance and ownership projections continue to support the existing lifecycle and lobby queries. The checkpoint contains sensitive game information, including future card order and unrevealed vault contents, and is server-only.

[V15 REST and Socket.IO contract](./API.md)

## Opening and recovery

Ready room members keep their seats, colors, tokens, and islands. The Online board reveals through the V13 loading boundary before it sends `opening-ready`. The server waits up to 90 seconds for boards to load. It rolls for unready seats at that deadline and gives ready seats a 25-second manual roll window. Each tied group rerolls in place until resolved. A seat can roll once per round. The results stay visible for three seconds before the server starts the match. Solo uses the same ordering and rolls automatically for its AI rivals. The current Solo browser tab saves opening progress and the latest settled match state in session storage.

Quick runs for 5 minutes and Standard for 10 minutes. Unlimited uses the surviving-player victory condition without a turn cap. New setup defaults to Arcade Unlimited. V2 Online clocks continue during disconnects. A 45-second decision deadline handles inactivity by rolling, passing, or completing the existing decision. Unlimited stops advancing gameplay while every active seat is offline and resumes on reconnect. After 24 hours fully offline the existing abandonment lifecycle closes it. The host can remove an opponent who is past the disconnect grace period during an eligible phase. Legacy rooms retain their existing pause and reconnect behavior.

## Timed standings

Net worth is cash plus the printed value of owned deeds, the value recoverable by selling development, and the purchase cost of retained landmark levels. Subtract the existing unmortgage cost for encumbered deeds and the unpaid amount of mandatory obligations. Active players rank ahead of eliminated players. Net worth breaks rank first and cash breaks net worth ties. An exact tie shares the rank. Seat order produces a stable display order for tied rows.

At expiration the server blocks voluntary actions. Pending card and debt decisions, the current auction and any consent or raid choice receive up to 12 seconds to settle. The server then finishes committed card and cash obligations, sells eligible development before mortgaging when funds are short, and resolves bankruptcy if necessary. It closes auctions at their existing bids, rejects unaccepted offers, and skips unused raids. A single survivor wins immediately.

## Deploy and migrate

1. Back up PostgreSQL using the environment's current backup process.
2. Build the frontend with `npm ci` and `npm run build` from the repository root.
3. In `backend`, run `npm ci`, `npx prisma migrate deploy`, `npm run lint`, and `npm run build`. The V15 migration adds room configuration, the private checkpoint, and the indexed transition date. It widens the stored property development constraints for Classic.
4. Start the migrated backend with `npm run start:prod`. For a same-origin release, set `SERVE_FRONTEND=true` and point `FRONTEND_DIST_DIR` at the built client. Publish the V15 client after the backend has the new contract.
5. Check `/api/v1/health`, resume an existing Mini room, and open a new Classic or Arcade room. Run the lifecycle server as a single process, consistent with the existing in-memory socket presence registry.

Rolling back the frontend leaves V2 matches in the database. Keep the V15 backend available for those matches. Preserve the additive migration and checkpoints when rolling back frontend assets.

## Reproduce verification

Run `npm run lint`, `npm run build`, `npm run test:solo`, `npm run test:online`, and `npm run test:menu`. In `backend`, run `npm run lint`, `npm run build`, `npm test`, and the existing `npm run test:integration` against migrated PostgreSQL.

Set `V15_TEST_URL` to the running loopback NestJS service. From `backend`, run `npm run test:v15-integration` with `DATABASE_URL` pointing at a disposable `monopoly_v15` database. The economy suite seeds specific legal decisions and a near-term deadline, then uses authenticated HTTP actions and Socket.IO presence against real PostgreSQL. From the repository root, set `CHROME_PATH` and run `npm run test:v15-browser`. It creates rooms and rolls from independent authenticated Chrome profiles without editing their matches in the database.

For paired screenshots and performance, build the V14 merge and V15, serve each on a separate loopback origin and disposable database, and run `node scripts/v14-hud-evidence.mjs --v15`. Set `V15_BASELINE_URL`, `V15_TEST_URL`, and `V15_FRAME_OUT` for those origins and the evidence directory. The matched sample uses four players at GO, Balanced graphics, and the existing scene audit to measure the foreground 3D canvas. Mobile uses Chrome viewport emulation.

## Verification results

| Check | Result |
| --- | --- |
| Frontend and backend TypeScript and production builds | Passed |
| Solo gameplay regression | 82 passed |
| Online controller, permissions and presentation | 31 passed |
| Menu and scene loading boundaries | 6 passed |
| Backend rules and lifecycle units | 71 passed |
| PostgreSQL migrations | All three applied to separate disposable databases |
| Legacy REST, Socket.IO and lifecycle integrations | 14 passed |
| Legacy authenticated browser regression | 11 scenarios passed |
| V15 authenticated HTTP and Socket.IO | Passed on real PostgreSQL with two and four players |
| Authenticated Chrome | Standard Classic with two players, Quick Arcade with three, and Unlimited Arcade with four. Solo Quick also passed. |

The live browser run covered room configuration, readiness, repeated opening rolls, seat order, trade consent, balance agreement, committed token movement, and restoration after refresh. The three-seat mobile follow-up checked that the timer and settings controls fit together. The final four-seat run purchased a street and developed it through the shared HUD. [Browser matrix](./evidence/browser-matrix.json) · [Mobile follow-up](./evidence/mobile-browser.json) · [Four-player follow-up](./evidence/four-player-browser.json) · [Legacy browser](./evidence/legacy-browser.json)

The server integration exercised Classic houses through Hotel, Arcade Land through Hotel, mortgages, auctions, concurrent and stale actions, manual Chance and Community Chest, rent, landmark upgrades, Jail, heist and shutdown, reconnect, insolvency, exact timed ties and Unlimited past turn 100. It committed an outstanding rent at the 12-second settlement boundary. The expiry tests used a shortened deadline in the disposable database after the browser matrix verified 300- and 600-second match configuration.

### Follow-up checks

Backend CI checks both duration constraints and runs the authenticated V15 suites on a dedicated PostgreSQL database. The presentation suite resolves the shared timing module through the existing TypeScript loader. The board regression checks cover the four owner rails and verify that both the card and portrait use the player's identity color.

The follow-up passed both production builds and TypeScript checks, 202 frontend tests, 71 backend tests, 14 legacy integration tests, and the V15 integration suites. Prisma applied all three migrations to fresh PostgreSQL 16 databases, detected no schema drift, and reported no pending changes on redeploy.

Chrome 158 passed Standard Classic with two players, Quick Arcade with three, Unlimited Arcade with four, and Solo Quick session restore. All 11 Mini browser scenarios passed with hardware rendering and with SwiftShader. An accelerated Quick Match showed the 60-, 30-, and 10-second warnings and both final financial breakdowns after settling outstanding rent.

Two cold NestJS restarts preserved the opening dice, the original action receipt, the Standard deadline, and a pending trade. A Mini match created on the V14 schema kept its committed dice, positions, balances, and properties after the V15 migration.

## Before and after

| Scene | V14 | V15 |
| --- | --- | --- |
| Solo desktop | [Before](./evidence/before-solo-desktop.jpg) | [After](./evidence/after-solo-desktop.jpg) |
| Online desktop | [Before](./evidence/before-online-desktop.jpg) | [After](./evidence/after-online-desktop.jpg) |
| Solo mobile | [Before](./evidence/before-solo-mobile.jpg) | [After](./evidence/after-solo-mobile.jpg) |
| Online mobile | [Before](./evidence/before-online-mobile.jpg) | [After](./evidence/after-online-mobile.jpg) |

[Quick opening on mobile](./evidence/quick-mobile-opening.jpg) · [Quick countdown on mobile](./evidence/quick-mobile-hud.jpg) · [Unlimited turn order](./evidence/unlimited-turn-order.jpg) · [Online property development](./evidence/unlimited-development.jpg) · [Solo Quick HUD](./evidence/solo-quick-hud.jpg)

## Performance

The table reports medians across three paired runs per scene. Each run measured seven seconds after a warmup with one foreground canvas, four players at GO, and Balanced graphics. Tests ran on Windows with Chrome 158, an AMD Radeon 610M, and Node 24.21.0. Mobile was emulated at 390 × 844 with touch input. Desktop was 1440 × 900. Production uses the Node 22 version declared in the package engines.

| Scene | V14 FPS | V15 FPS | V14 p95 frame time | V15 p95 frame time | V14 → V15 end heap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Solo desktop | 25.3 | 25.5 | 60.8 ms | 58.3 ms | 76.3 → 75.6 MB |
| Online desktop | 19.6 | 21.8 | 81.1 ms | 63.4 ms | 72.7 → 75.2 MB |
| Solo mobile | 51.4 | 55.1 | 34.1 ms | 29.6 ms | 75.4 → 76.6 MB |
| Online mobile | 55.1 | 59.2 | 30.9 ms | 27.6 ms | 81.7 → 83.3 MB |

Desktop retained 235 draw calls and 894,989 triangles per frame. Mobile retained 215 draw calls and 776,970 triangles. Logo, roll button, utilities, and action-tray height matched. Individual samples varied, including one slower Online mobile run. The paired medians improved across all four scenes. Heap readings cover the short benchmark windows and hardware coverage is limited to this workstation.

[Desktop and initial mobile samples](./evidence/frame-times.json) · [Repeated mobile samples](./evidence/mobile-frame-times.json) · [Early exploratory run](./evidence/initial-frame-times.json)
