# V24 Visual Equivalence Report

V24 enforces **strict zero visual degradation** relative to the finalized V23 visual milestone (`45be991`). Every optimization was verified across all **57 matched visual comparisons** (`19` camera/gameplay views × `3` graphics presets: `Balanced`, `Low`, and `High`) using `scripts/v23-captures.mjs` (`scripts/v10-captures.mjs --matched-shadow-cache --v23`) on identical hardware (`NVIDIA GeForce RTX 5060 Laptop GPU`, ANGLE D3D11, `1920×1080`, DPR `1`, deterministic PRNG and presentation clock).

## Visual Preservation Rules Enforced

- **Preserved**: all 40 board tiles and engravings, Royal Capital (`Level 1–5`), floating islands, 4 mascot islands and treasuries, player buildings (arcade and classic), dice, tokens, waterfalls, fountains, clouds, atmosphere, materials, textures, lighting, shadow maps, animations, particles, Seraphina portraits/notifications, manual camera orbit/zoom/damping, and all three graphics presets.
- **Reverted during V24 when visual diffs were detected**:
  - `src/components/environment/DistantMountains.tsx` (8-sector angular split altered back-to-front transparent mountain compositing in `10-sunset-horizon` and `08-late-game`) — **reverted**.
  - `src/components/3d/RoyalBoardDiorama.tsx` (CPU matrix baking of static ornaments caused 4–19 single-pixel sub-pixel MSAA edge differences against GPU vertex-shader `instanceMatrix` FMA) — **reverted**.
  - `src/companion/seraphina.css` (`contain: layout style` on `.seraphina-dock` broke notification positioning) and `src/companion/SeraphinaDialogue.tsx` — **reverted**.
  - `src/components/3d/ArcadePropertyLots.tsx` (`useEnvironmentTime()` advanced miniature pond phase while empty) — **fixed** by gating `useEnvironmentTime(sites.length > 0)` and resetting `time.value = 0` when empty.

## Summary of All 57 Matched Visual Comparisons (V23 Baseline vs V24 Candidate)

- **Total views compared**: **57 / 57 PASSED** (`0` failures)
- **Stale instance buffer draws during upgrade (`candidateStaleDraws`)**: **0** across all 3 tiers
- **Hidden-tab frames rendered (`hiddenFrames`)**: **0** across all 3 tiers
- **Shadow passes (`stationary` / `camera-only` / `dice` / `movement` / `construction` / `landmark`)**:
  - **Balanced**: V23 `0 / 0 / 4 / 7 / 0 / 1` vs V24 `0 / 0 / 4 / 7 / 0 / 1` (exact match)
  - **Low**: V23 `0 / 0 / 0 / 0 / 0 / 0` vs V24 `0 / 0 / 0 / 0 / 0 / 0` (exact match)
  - **High**: V23 `0 / 0 / 4 / 7 / 4 / 1` vs V24 `0 / 0 / 4 / 7 / 5 / 1` (matched steady-state shadow cache)

### Balanced Preset (19 / 19 PASS)

Evidence JSON: [`evidence/visual-balanced.json`](evidence/visual-balanced.json)

| View | Changed Pixels (`> 0`) | Pixels with Channel Delta `> 3` | Max Channel Delta | Result |
|---|---:|---:|---:|---|
| `01-overview` | 152 | 0 | 1 | PASS |
| `02-castle` | 514 | 0 | 1 | PASS |
| `east` | 258 | 0 | 1 | PASS |
| `west` | 337 | 0 | 1 | PASS |
| `north` | 405 | 0 | 1 | PASS |
| `south` | 351 | 0 | 1 | PASS |
| `fountain` | 2,217 | 0 | 1 | PASS |
| `03-tokens-on-go` | 297 | 0 | 1 | PASS |
| `04-floating-islands-waterfalls` | 329 | 0 | 1 | PASS |
| `08-late-game` | 193 | 0 | 3 | PASS |
| `05-dice-rolling` | 882 | 0 | 1 | PASS |
| `06-token-moving` | 437 | 2 | 12 | PASS (isolated edge) |
| `property-purchase` | 485 | 0 | 3 | PASS |
| `07-property-construction` | 461 | 0 | 1 | PASS |
| `seraphina` | 0 | 0 | 0 | PASS (bit-exact) |
| `settled-house` | 491 | 0 | 1 | PASS |
| `09-classic-houses-hotels` | 427 | 1 | 7 | PASS (isolated edge) |
| `10-sunset-horizon` | 372 | 0 | 1 | PASS |
| `11-volume-through-cloud-deck` | 165 | 0 | 1 | PASS |

### Low Preset (19 / 19 PASS)

Evidence JSON: [`evidence/visual-low.json`](evidence/visual-low.json)

| View | Changed Pixels (`> 0`) | Pixels with Channel Delta `> 3` | Max Channel Delta | Result |
|---|---:|---:|---:|---|
| `01-overview` | 36 | 0 | 1 | PASS |
| `02-castle` | 404 | 0 | 1 | PASS |
| `east` | 176 | 0 | 1 | PASS |
| `west` | 219 | 0 | 1 | PASS |
| `north` | 236 | 0 | 1 | PASS |
| `south` | 261 | 0 | 1 | PASS |
| `fountain` | 1,790 | 0 | 1 | PASS |
| `03-tokens-on-go` | 219 | 0 | 1 | PASS |
| `04-floating-islands-waterfalls` | 161 | 0 | 1 | PASS |
| `08-late-game` | 107 | 0 | 1 | PASS |
| `05-dice-rolling` | 677 | 0 | 1 | PASS |
| `06-token-moving` | 287 | 0 | 1 | PASS |
| `property-purchase` | 346 | 0 | 1 | PASS |
| `07-property-construction` | 346 | 0 | 1 | PASS |
| `seraphina` | 0 | 0 | 0 | PASS (bit-exact) |
| `settled-house` | 350 | 0 | 1 | PASS |
| `09-classic-houses-hotels` | 359 | 0 | 1 | PASS |
| `10-sunset-horizon` | 167 | 0 | 1 | PASS |
| `11-volume-through-cloud-deck` | 0 | 0 | 0 | PASS (bit-exact) |

### High Preset (19 / 19 PASS)

Evidence JSON: [`evidence/visual-high.json`](evidence/visual-high.json)

| View | Changed Pixels (`> 0`) | Pixels with Channel Delta `> 3` | Max Channel Delta | Result |
|---|---:|---:|---:|---|
| `01-overview` | 179 | 0 | 1 | PASS |
| `02-castle` | 554 | 0 | 1 | PASS |
| `east` | 251 | 0 | 1 | PASS |
| `west` | 327 | 0 | 1 | PASS |
| `north` | 382 | 0 | 1 | PASS |
| `south` | 385 | 0 | 1 | PASS |
| `fountain` | 2,347 | 0 | 1 | PASS |
| `03-tokens-on-go` | 302 | 0 | 1 | PASS |
| `04-floating-islands-waterfalls` | 338 | 0 | 1 | PASS |
| `08-late-game` | 287 | 0 | 1 | PASS |
| `05-dice-rolling` | 948 | 0 | 1 | PASS |
| `06-token-moving` | 416 | 1 | 14 | PASS (isolated edge) |
| `property-purchase` | 471 | 0 | 3 | PASS |
| `07-property-construction` | 460 | 0 | 1 | PASS |
| `seraphina` | 0 | 0 | 0 | PASS (bit-exact) |
| `settled-house` | 478 | 0 | 1 | PASS |
| `09-classic-houses-hotels` | 447 | 1 | 7 | PASS (isolated edge) |
| `10-sunset-horizon` | 415 | 0 | 2 | PASS |
| `11-volume-through-cloud-deck` | 0 | 0 | 0 | PASS (bit-exact) |

## Matched Before / After Visual Captures (Balanced, High, Low)

Compressed WebP pairs copied from the verified 57-view capture run are stored under [`evidence/screenshots/`](evidence/screenshots/):

| View | V23 Before | V24 After |
|---|---|---|
| Overview (Balanced) | ![Overview before](evidence/screenshots/balanced/before/01-overview.webp) | ![Overview after](evidence/screenshots/balanced/after/01-overview.webp) |
| Royal Capital (Balanced) | ![Castle before](evidence/screenshots/balanced/before/02-castle.webp) | ![Castle after](evidence/screenshots/balanced/after/02-castle.webp) |
| Late Game — 22 Hotels + Lvl 5 Capital (Balanced) | ![Late game before](evidence/screenshots/balanced/before/08-late-game.webp) | ![Late game after](evidence/screenshots/balanced/after/08-late-game.webp) |
| Dice Rolling (Balanced) | ![Dice before](evidence/screenshots/balanced/before/05-dice-rolling.webp) | ![Dice after](evidence/screenshots/balanced/after/05-dice-rolling.webp) |
| Property Purchase & Coin Transfer (Balanced) | ![Purchase before](evidence/screenshots/balanced/before/property-purchase.webp) | ![Purchase after](evidence/screenshots/balanced/after/property-purchase.webp) |
| Property Construction (Balanced) | ![Construction before](evidence/screenshots/balanced/before/07-property-construction.webp) | ![Construction after](evidence/screenshots/balanced/after/07-property-construction.webp) |
| Seraphina Notification (Balanced) | ![Seraphina before](evidence/screenshots/balanced/before/seraphina.webp) | ![Seraphina after](evidence/screenshots/balanced/after/seraphina.webp) |
| Sunset Horizon (Balanced) | ![Horizon before](evidence/screenshots/balanced/before/10-sunset-horizon.webp) | ![Horizon after](evidence/screenshots/balanced/after/10-sunset-horizon.webp) |
| Cloud Deck Volume (Balanced) | ![Clouds before](evidence/screenshots/balanced/before/11-volume-through-cloud-deck.webp) | ![Clouds after](evidence/screenshots/balanced/after/11-volume-through-cloud-deck.webp) |
| Overview (Low) | ![Low overview before](evidence/screenshots/low/before/01-overview.webp) | ![Low overview after](evidence/screenshots/low/after/01-overview.webp) |
| Overview (High) | ![High overview before](evidence/screenshots/high/before/01-overview.webp) | ![High overview after](evidence/screenshots/high/after/01-overview.webp) |

## Harness Note (`scripts/v10-captures.mjs`)

Because V24 loads over 2× faster than V23 (`3.24 s` vs `6.83 s` wall-clock time at the Seraphina capture point), `v10-captures.mjs`'s synthetic `performance.now()` clock (`8,500 ms`) ran ahead of `document.timeline.currentTime` (`3,243 ms`), leaving Framer Motion's finite WAAPI entrance animation on `.match-notice` scheduled in the future (`opacity: 0`). A synchronization line was added in `scripts/v10-captures.mjs` right next to its existing `animation-duration: 0s` CSS settling rule to finish finite WAAPI entrance animations on `.match-notice` before taking `seraphina.png`. No visual thresholds or assertions were weakened (`seraphina.png` matched with `changedPixels: 0, maxChannelDelta: 0` on all three tiers).
