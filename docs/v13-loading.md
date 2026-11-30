# V13 loading verification

## Startup

The main menu warms the selected city's core GLBs and cloud atlas through the existing Three.js caches. Solo and authorized Online entry add the royal tokens for the current seats. Solo also requests any Arcade property models already on the board. The menu can open settings or navigate while the background work runs.

Progress follows asset decoding, scene mounting, and the first display render. That covered render initializes its textures and compiles its shader variants. V13 waits for the GPU fence before starting the 500 ms fade. Reduced motion reveals the board immediately. Game controls and Solo AI become active at reveal. Online continues receiving authoritative snapshots throughout startup.

After an asset failure, Retry clears the failed cache entries. Use fallback scenery opens the board with the existing emergency meshes. A 60-second timeout offers Retry and an exit while any in-flight asset request can still complete.

## Measurements

Single samples from the production build on Node 22.23.5, headless Chrome on Windows, and AMD Radeon 610M through ANGLE D3D11. Desktop used a 1440 × 900 viewport. Mobile used a 390 × 844 emulated touch viewport. Timings start at navigation or the entry action and run through the completed WebGL frame and the end of the reveal. Requests count scene GLBs and cloud textures. Chrome JS heap is sampled at reveal.

| Scenario | First complete frame | Revealed | Scene requests | JS heap | WebGL geometries / textures |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold Solo, Low | 3,671 ms | 4,210 ms | 23 | 20.9 MiB | 229 / 36 |
| Solo after menu preloading, Low | 1,310 ms | 1,847 ms | 4 | 20.2 MiB | 229 / 36 |
| Warm Solo re-entry, Low | 565 ms | 1,089 ms | 0 | 29.0 MiB | 229 / 36 |
| Solo restart, Low | 90 ms | 610 ms | 0 | 27.6 MiB | 229 / 36 |
| Solo with an owned Arcade house, Low | 450 ms | 968 ms | 1 | 31.3 MiB | 240 / 37 |
| Throttled Solo, Balanced, 8 Mbps and 150 ms latency | 24,777 ms | 25,323 ms | 23 | 17.9 MiB | 230 / 37 |
| Mobile emulation, High, reduced motion | 16,262 ms | 16,271 ms | 25 | 26.5 MiB | 231 / 39 |
| Failed city GLB followed by successful retry, Low | 1,959 ms | 2,495 ms | 24 | 29.5 MiB | 229 / 36 |
| Failed city GLB with legacy fallback, Low | 4,349 ms | 4,903 ms | 23 | 65.8 MiB | 1,432 / 35 |
| Held city GLB recovered after the 60-second timeout, Low | 64,376 ms | 64,915 ms | 23 | 15.3 MiB | 229 / 36 |
| Authorized Online entry with a held city GLB, Low | 4,286 ms | 4,805 ms | 21 | 22.2 MiB | 211 / 34 |

The menu completed 19 shared requests before the preloaded entry. The remaining four were the active Solo tokens. Restart kept the same Canvas. The throttled and mobile runs requested only the selected preset's resources and the distant models it renders. Each normal entry opened with the authored city, four statues and active royal tokens, the selected cloud atlas, and zero environment fallback meshes. The owned Arcade house used its GLB at reveal. The browser also held the GPU fence through an AI turn and verified that the AI rolled after release.

The two-player Chrome suite passed all 11 scenarios on NestJS with a disposable PostgreSQL 16 database. It held the host's match snapshot and city GLB separately, verified that the match dock and commands stayed unavailable during loading, and checked synchronized dice, movement, purchases, reconnect and final standings after reveal. The responsive main-menu runs passed at four desktop and mobile sizes. Eight focused Solo rules scenarios and the full gameplay regression passed. Board resilience recovered WebGL contexts at all three presets and verified rendered dice and token motion.

## Reproduction

Run `npm run build`, serve the production bundle with `npm run preview`, then run `npm run test:loading-browser`. Set `V13_TIMEOUT_TEST=1` to exercise the full timeout and recovery. The suite saves timings, per-URL request logs, scene allocation estimates, and screenshots to `.online-test/v13/`. Set `CHROME_PATH` when Chrome uses a different installation path.

The Node 22 verification passed `test:menu`, `test:solo`, `test:online`, `test:animations`, `test:clouds`, and `test:environment-assets`.

Two assertions also failed on an isolated `origin/main` checkout. The V6 ownership-rail test reported four entries where it expected two. The board resilience font check saw no request it could block. Its rent fixture routes money effects to the player islands and bypasses the optional 3D text renderer.

## Artwork

The loading screen uses the existing Miniature City wordmark. The new background is a 279,686-byte WebP at `src/assets/loading-kingdom.webp`, generated for this feature with built-in ImageGen using the supplied visual reference as composition guidance. Loading text, tips, and ornaments are rendered by the application.

### ImageGen prompt

```text
Create a finished, text-free widescreen 16:9 background illustration for the loading screen of an original Miniature City royal-fantasy property board game. Use the supplied composition described here: centered near-symmetrical wide shot, viewed slightly from above, of a large floating stone city island shaped like a diamond in perspective. A perimeter of elegant pale square paving lots with a few colored bands wraps around a genuinely intricate golden-trimmed royal castle with cobalt roofs and white limestone, village shops, clipped gardens and an aqua fountain. Two ivory dice sit right at the front of the main island. Smaller islands at both sides hold ivory and gold fantasy sculptures, a griffin and a pegasus in the near foreground and a regal carriage and unicorn farther back. Subtle gold chains link a few of the islands. Clouds roll around the floating cliffs, waterfalls and tiny distant islands. Frame upper left and lower edges with pink Sakura blossoms, drifting petals, lavender mist at the lower quarter, and a gentle late-afternoon sun upper right. Aim for a lavish hand-crafted stylized 3D fantasy diorama, deeply layered and sharply detailed on the central subjects, vivid purples and blue in the sky with balanced soft gold warmth. Leave clear periwinkle sky in the middle of the top 18% for a real HTML crest. Keep the castle and fountain inside the central 36% so it works as a portrait crop. The lower 24% may become mist and darker lavender clouds for an HTML progress overlay. Artwork fills canvas edge to edge. No brand marks, letters, symbols resembling text, watermarks, typography, UI, decorative frame, or interface painted into the image.
```
