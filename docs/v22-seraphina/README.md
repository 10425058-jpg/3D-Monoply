# V22 royal notifications

The ivory panel puts Seraphina and her nameplate at the upper-left inside the event. The sapphire ribbon identifies the deck or event, and a gold rule separates the narration from the printed instructions and transaction details. Major notices stay centered. Compact receipts use the existing upper-right position on desktop.

## In-game comparisons

The before images come from `main` at `fd92bda`. Each desktop pair uses the same Solo fixture at 1440 × 900.

| Gameplay event | Before | V22 |
| --- | --- | --- |
| Positive Chance card | [Treasury Dividend](screenshots/before/positive-card.jpg) | [Treasury Dividend](screenshots/after/positive-card.jpg) |
| Negative Community Chest card | [Court Healer’s Fee](screenshots/before/negative-card.jpg) | [Court Healer’s Fee](screenshots/after/negative-card.jpg) |
| Property purchase | [Crystal Lake](screenshots/before/purchase.jpg) | [Crystal Lake](screenshots/after/purchase.jpg) |
| Rent paid | [$270 rent](screenshots/before/rent.jpg) | [$270 rent](screenshots/after/rent.jpg) |
| Arthur’s Jail card | [Royal Summons](screenshots/before/jail.jpg) | [Royal Summons](screenshots/after/jail.jpg) |

- [Royal Summons at 390 × 844](screenshots/after/jail-mobile.jpg)
- [Card reveal with the original Confirm action](screenshots/after/card-confirmation.jpg)
- [Online opponent’s movement card](screenshots/after/online-opponent-ch_2.jpg)
- [Card with Seraphina disabled](screenshots/after/solo-assistant-off.jpg)

## Verification

- Chrome Solo verified the five comparisons, including the exact Jail instructions, a shocked reaction to expensive rent, and the compact receipt position.
- Chrome Online verified a live trade, positive, negative, and neutral card draws from both seats, and the reactions in final standings. Solo checks also verified reduced motion and the assistant-disabled card.
- Frontend and backend TypeScript checks, the production build, and 286 regression tests passed, including the board, graphics, and environment suites.
- A local software WebGL comparison sampled 175 animation frames per build across the five desktop events. The median frame interval was 364.3 ms in both builds. The 90th percentile was 394.7 ms on `main` and 394.8 ms in V22. These timings compare the two builds on the capture machine.

The comparison uses `V21_CASE=royal-captures` with `npm run test:seraphina-browser` against the loopback production bundle. Set `V22_BASELINE=true` and point `V21_TEST_URL` to the baseline build for the before captures.
