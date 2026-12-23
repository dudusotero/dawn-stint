# Quickstart: Speed trap polish

Validation guide for the build and Web QA. Every address below was found by the seed search over the new core (`tests/core/trap-seeds.ts`, research R10) and is pinned by a replay test (`tests/core/officer.test.ts`, `tests/core/traps.test.ts`, `tests/render/arrest.test.ts`, `tests/core/achievements-more.test.ts`).

## Local checks

```powershell
pnpm install
pnpm lint; pnpm typecheck; pnpm test; pnpm build
pnpm preview   # http://localhost:4173
```

## Scenarios (contract: [contracts/debug-api.md](./contracts/debug-api.md))

Open `?debug=1&seed=<n>&day=2`, press Play, call `__dawn.pause()`, then `__dawn.step(n)` with keys held between steps, reading `__dawn.snapshot()`.

| # | Scenario | Address | Expect |
|---|---|---|---|
| 1 | The sign (US1-1, SC-001) | seed 9, no key, step until `race.police.nextTrap.ahead − 300` is 30 m and 15 m | `police.sign.belowHorizon`, `limit.px` and `plate.px` ≥ 12, `contrast` ≥ 4.5; again with `&tod=0.8` and in snow (seed 38, fined at 13 846 at 200 km/h in full snow) and fog (seed 28, fined at 19 951 in its fog holding the centre at −5.0 m from the sign) |
| 2 | Warning over (US1-2, SC-002) | seed 9, no key, from the sign to the trap | `scoreboard.radar.shown`, `state` `over`, `mark` `warning`, red |
| 3 | Warning within (US1-2) | seed 1, brake from the sign (released under 100 km/h, held again over 110) | `state` `within`, `mark` `check`, green |
| 4 | Fine with flash and sound (US1-3, SC-003) | seed 9, no key, fined at 15 130 at 200 km/h, `added` 3 | `police.flash.count` 1, `ticksLeft` ≤ 12, `screenShare` ≤ 0.15; `audio.race.events.fine` +1; `fineNotice.text` "200 km/h: +3"; with Reduce effects no flash |
| 5 | Radar: OK (US1-4, SC-004) | seed 1 with the brake script, pass at 17 382 at 102 km/h | `fineNotice.kind` `ok`, "Radar: OK", 120 ticks; `race.day.left` unchanged; no flash, no fine event |
| 6 | Officer bust (US2-1) | seed 5, no key, busted at 13 040 | `race.result.reason` `busted` on the touch tick, `race.police.officerHit` 2, `police.officer.pose` `leaping` then `clear`, `everOverlapped` false, `police.scene.pursuerId` `2²⁶ + 2`, the scene ending 6 to 8 m behind; "Busted!" |
| 7 | Any lane never touches (US2-2) | seed 9, no key (passes at offset −3.0) | `police.officer.pose` `standing`, race on |
| 8 | Touch within protection (US2-3) | rare in play; covered by `tests/core/officer.test.ts` (a constructed protection) | race on, officer `leaping`/`clear` |
| 9 | Trap car only (US2-4) | seed 1, no key, trap-car hit at 17 357 (busted at 17 576) | pursuit with `vehicleId` `2²⁶ + 2`, `officerHit` null |
| 10 | Online (US2-5) | `pnpm preview:online`, two pages, one room, the host's page steered onto the shoulder at the officer | that player's row "Busted · day 2", the other races on |
| 11 | Snow | seed 38 (fine at 13 846 at 200 km/h in full snow) or seed 24 (officer bust at 13 512 in snow 0.82) | the sign, the officer and the flash read in the snow |

Each at 1280 × 720 with the keyboard and 390 × 844 with touch, in English and Portuguese (SC-006).
