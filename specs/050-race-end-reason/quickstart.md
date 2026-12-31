# Quickstart: The end of a race says why (Web QA)

Build with `pnpm build`, serve with `pnpm preview` (online: `pnpm preview:online`), drive with Playwright (Chromium launched with `--use-angle=d3d11`). Read the blocks of [contracts/debug-api.md](./contracts/debug-api.md), one animation frame after a `step()`.

## Addresses (re-pinned on the build, `tests/core/end-addresses.test.ts`)

Play from the title (call `pause()` first to sit at tick 0), then step. "No key" holds nothing; "park" holds the right arrow for the first 120 ticks (the car reaches the right barrier), then releases it and holds the down arrow to the sunrise (`step(120)`, then `step(10680)`), so the car stands on the shoulder with no crash.

| Ending or tip | Address | Script | What happens |
|---|---|---|---|
| Clean getaway | `?debug=1&seed=450` | no key | pursuit from tick 289, "You got away!" at 1189, the race on |
| Pursuit bust, pursuit tip | `?debug=1&seed=55` | no key | police hit at 288, busted at 999 |
| Officer hit, trap tip | `?debug=1&day=2&seed=5` | no key | busted by the officer at 12 999 |
| Missed target, crash tip | `?debug=1&seed=2` | no key | sunrise at 10 800, 38 missing on day 1, 17 crashes |
| Nitro tip | `?debug=1&seed=2` | park | sunrise at 10 800, 40 missing on day 1, no crash, the nitro kept |
| Close-pass tip | `?debug=1&seed=2&nitro=0` | park | sunrise at 10 800, no nitro, no close pass |

For the tips of spec 049 during a pursuit, start from empty storage on `?debug=1&seed=450`: the steer tip shows from tick 1, and the pursuit notice from 289.

## SC-005 (offline, each once; 1280 × 720 by keyboard, 390 × 664 and 360 × 640 by touch)

1. Clean getaway: open the getaway address, Play, no key; in real time read `pursuitNotice` from the hit tick: `kind` `pursuit`, `seconds` 15 counting down to 1, `rect` constant; on `end` `kind` `getaway`, same `rect`, for 180 ticks.
2. Pursuit bust: the bust address; the notice goes on the busting tick, the arrest scene plays unchanged (`police.scene`), then `result.heading` "Busted!", `result.reason.kind` `pursuit`, `result.tip.id` `pursuit`, with the texts of FR-003.
3. Officer hit: `result.reason.kind` `officer`, `result.tip.id` `trap`.
4. Missed target: `result.heading` "Race over", `result.reason.text` "{n} overtakes were missing on day {d}" with the race's `day.left` and `day.number`, and the tip that applies.
5. First race on empty storage: `result.newBest` false; a better second race: true; a worse one: false.
6. Spec 049 tips during a pursuit (empty storage, the first-race address): no `nitro` tip while `pursuitNotice.kind` is `pursuit`; a steer or brake tip during it and the notice do not overlap (rects).
7. Reduce effects on: `pursuitNotice.entering` never true; the result's reason and tip show with the panel.
8. Screens 800 × 280, 740 × 280, 640 × 280 and 667 × 331 by touch: `result.form` `side`, the reason shown, `tip.leftOut` allowed; 844 × 390: `form` `stacked`, the tip shown.

Screenshots and console output for each; 0 console errors.

## SC-006 (two pages over `pnpm preview:online`, 1280 × 720 by keyboard and 390 × 664 by touch)

One room; the pursued page shows `pursuitNotice`, the other page none. After the bust: `missingLine.waitsForScene` true during the scene on the busted page, then `online.notice` with `reason`, `tip`, `lengthMs` 8000 and `msLeft` counting down (or ended by the standings); `missingLine.lines` 1 at 390 × 664 where it has room, its `rect.width` the text's width plus 16 px of padding; the standings' reasons unchanged.
