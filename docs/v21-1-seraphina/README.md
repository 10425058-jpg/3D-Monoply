# V21.1 Seraphina notifications

Seraphina appears inside the gameplay panel. The panel keeps the illustration, deck name, player who drew the card, full instructions, receipts, and original controls. An opponent’s revealed card gains its confirmed result in the same panel when the action settles. Gameplay results take priority over tutorial tips, and hovering or focusing a notice pauses dismissal. Turning Seraphina off removes her portrait and line.

## In-game captures

| Scenario | Capture |
| --- | --- |
| Solo Chance draw with the original Confirm button | [Card confirmation](screenshots/solo-card-confirmation.jpg) |
| Victoria receives a Chance dividend | [Positive AI draw](screenshots/solo-ai-ch_6.jpg) |
| Victoria draws a Community Chest charge | [Negative AI draw](screenshots/solo-ai-cc_3.jpg) |
| Victoria moves to Dragon Fortress | [Neutral AI draw](screenshots/solo-ai-ch_2.jpg) |
| The same card with Seraphina disabled | [Standard notification](screenshots/solo-assistant-off.jpg) |
| Solo player receives rent from an AI rival | [Rent receipt](screenshots/solo-rent-received.jpg) |
| A rent payment appears inside the railroad decision | [Rent and railroad bonus](screenshots/solo-rent-payment.jpg) |
| A property upgrade records its cost and the new rent | [Upgrade receipt](screenshots/solo-upgrade.jpg) |
| Online opponent collects a dividend on a phone viewport | [Positive Online draw](screenshots/online-opponent-ch_6.jpg) |
| Online opponent pays a healer’s fee on a phone viewport | [Negative Online draw](screenshots/online-opponent-cc_3.jpg) |
| Online opponent moves to Dragon Fortress on a phone viewport | [Neutral Online draw](screenshots/online-opponent-ch_2.jpg) |
| Online trade shows both players and balances | [Mobile trade receipt](screenshots/online-trade.jpg) |
| Seraphina celebrates inside the winner’s final standings | [Victory](screenshots/online-victory.jpg) |

## Verification

- Solo browser checks draw a reward, an expense, and a neutral movement card for each of four seats. They also check the two sides of rent, a purchase, an upgrade, a direct Jail card, reduced motion, and a card with Seraphina disabled.
- Online browser checks use two authenticated players and the real draw, confirm, and trade commands. The test compares the opponent’s revealed and settled notification elements and checks the viewer’s reaction in final standings.
- The expression gallery loads all 16 poses and replays their motion.
- TypeScript, the production build, and 225 frontend and backend regression tests passed.

Run `npm run test:seraphina-browser` against a disposable, same-origin loopback game server. Set `V21_CASE=solo` or `V21_CASE=online` to run one mode. Use `solo-cards`, `solo-transactions`, or `solo-assistant` to run one group of Solo checks. Supply the server’s loopback `DATABASE_URL` for the scripted Online card draws. Set `V21_TEST_URL` if the server uses a port other than `5197`.
