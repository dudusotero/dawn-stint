# Quickstart: The end of a race says why (Web QA)

Build with `pnpm build`, serve with `pnpm preview` (online: `pnpm preview:online`), drive with Playwright (Chromium launched with `--use-angle=d3d11`). Read the blocks of [contracts/debug-api.md](./contracts/debug-api.md), one animation frame after a `step()`.

## Addresses (re-pinned on the build, `tests/core/end-addresses.test.ts`)

ADDRESSES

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
