# V15 Online match contract

V15 extends `/api/v1` and the `/game` Socket.IO namespace. Authentication, invite handling, room membership, and transport envelopes follow the existing contract. [Original API contract](../API-CONTRACT.md)

## Room and match versions

| Room ruleset | Content version at start and on every action | Duration |
| --- | --- | --- |
| `mini-v1` | `central-castle@1` | Existing 80-turn rules |
| `classic-v2` | `central-castle@2` | `quick`, `standard`, or `unlimited` |
| `arcade-v2` | `central-castle@2` | `quick`, `standard`, or `unlimited` |

`POST /rooms` accepts `rulesetId` and `durationMode`. Omitted fields preserve legacy room creation. The room configuration is fixed at creation and returned in room snapshots and public room summaries. `POST /rooms/:roomId/start` requires the content version and ruleset selected by that room. All occupied seats must be ready and at least two seats must be occupied.

## Actions

`POST /matches/:matchId/actions/:action` requires `clientActionId` (UUID), `expectedStateVersion`, and `contentVersion`. The viewer's fresh `allowedActions` and `parity.deedActions` describe legal commands and deed targets. Values for cash, dice and positions are set by the server. Commands below accept only the listed extra fields.

| Actions | Extra fields |
| --- | --- |
| `opening-ready`, `opening-roll`, `roll-dice`, `end-turn` | None |
| `buy-property`, `decline-property`, `start-auction`, `build-house`, `upgrade-property`, `sell-building`, `mortgage-property`, `unmortgage-property` | `spaceId` |
| `bid-auction` | `increment` |
| `pass-auction`, `upgrade-landmark` | None |
| `propose-trade` | `targetPlayerId`, `offerCash`, `requestCash`, `offerProperties`, `requestProperties` |
| `accept-trade`, `reject-trade`, `draw-card`, `resolve-card`, `pay-debt`, `declare-bankruptcy` | None |
| `pay-jail-bail`, `start-heist`, `skip-raid` | None |
| `use-jail-card` | `cardId` |
| `open-vault` | `vaultIndex` from 0 to 2 |
| `shutdown-landmark`, `forfeit-player` | `targetPlayerId` |
| `forfeit`, `abandon` | None |

Trade offers transfer assets after the addressed player accepts. The shared Solo rules support proposing, accepting, and rejecting offers. The same flow is available in V2 Online.

An exact eligible retry returns the original receipt. A different request using the same action ID is rejected. A stale version returns `STATE_VERSION_CONFLICT`. The submitted action, actor, allowed fields, phase, assets, time, and expected version are evaluated under the match lock. Input validation rejects unknown fields.

## Public snapshots and events

V2 match snapshots add `durationMode` and `parity`. The latter contains the opening round, committed opening dice, final seat order, authoritative clock with `serverTime`, decision and settlement deadlines, current auction, pending card and debt, offered trade, raid type, landmarks, development tiers, rents, and per-deed allowed actions. Deadline and opening times are UTC epoch milliseconds. The finished snapshot includes persisted standings and the financial breakdown of each row. An exact time-limit tie sets `sharedResult` and leaves `winnerPlayerId` empty.

Each committed V2 action and automatic transition emits `game:parity` through the existing event envelope. Its payload carries committed dice, opening dice, ordered token positions, public activity and transaction logs for that version. Opening results and finished standings are recoverable from `GET /matches/:matchId`. Connected clients animate consecutive committed events. Refresh, catch-up and reconnect install the latest snapshot and load activity history quietly.

The server projects public state explicitly. Deck order, unrevealed cards and vault rewards remain in the private game checkpoint until gameplay commits their result.
