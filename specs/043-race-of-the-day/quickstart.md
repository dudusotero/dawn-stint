# Quickstart: validating the race of the day (spec 043)

## Prerequisites

`pnpm install`, then `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm preview` (http://localhost:4173). Playwright (Chromium) with `page.clock.setFixedTime(new Date('2026-12-30T12:00:00'))` before the page loads; the frames and `performance.now()` keep real time. Start from empty storage.

## Unit tests (SC-001 to SC-004)

- `tests/core/daily.test.ts`: the seed of one date from four time zones (dates built with `TZ`-independent integers) and both languages; neighbouring dates 2026 to 2030 all differ; two races of one date stepped with the same keys for 10 800 ticks deep-equal at every tick; `nextDaily` transitions; `dailyEarned` at and one short of each condition.
- `tests/save/ghost-track.test.ts`: weaving, braking, crashing and busted drives recorded, encoded, decoded: within 0.10 m along and across at every tick to the end; ten days (108 000 ticks) under 200 000 characters.
- `tests/save/daily-store.test.ts`: strict parse (bad JSON, missing field, wrong types, unequal arrays, unknown car), another date, throwing storage.
- `tests/net/ghost.test.ts`: `clearShare` (from the patch) and `endFade`.
- `tests/ui/menu-layout.test.ts`, `tests/ui/screens.test.ts` (from the patch, plus the result rows), `tests/ui/format.test.ts` (the two share texts character for character, "1 overtake", "Jan 5" / "05/01"), `tests/core/achievements*.test.ts` (29).

## Web QA (SC-005, SC-006), each once

Sizes: 1280 × 720 keyboard; by touch 390 × 664, 393 × 659, 360 × 640, 412 × 732, 390 × 844 and 844 × 390 (owner's QA sizes, 2026-12-30), plus the issue's 360 × 560 and 740 × 360 for the title and result layout.

1. `/?debug=1`, Race of the day (right under Play), `pause()`, `step(600)`: note `snapshot().seed`, `race.traffic.vehicles` and `core.car`; again at 1 200. Let the race end (or give up). Race again: same seed, same vehicles at 600 and 1 200; `daily.ghost.place` within 0.10 m of the first try's car at 600 and 1 200.
2. Second try unpaused for 10 s, driven differently from the first (for example braking from tick 600), so that the ghost comes apart: at tick 0 `daily.ghost.share === 0` and nothing drawn over the car; the ghost whole once apart, labelled "Best" / "Melhor"; its distance never decreasing frame to frame; screenshots. Over the last 30 ticks before `daily.ghost.end` its `fade` falls to 0; after `end` no ghost and no marker.
3. With the ghost more than 116 m ahead: the marker "Best +{gap} m".
4. Pause (390 × 664): the ghost's place unchanged for 3 s, drives on after the resume. Rotate to 664 × 390: ghost, label or marker on screen at the new places on the next frame.
5. Result: "Best of the day" / "Recorde do dia" row, the mark when beaten, Race again full width, Share | Menu; Share with `navigator.share` removed by an init script → clipboard holds the text and the link, label "Copied" / "Copiado" for about 2 s.
6. `setFixedTime` at 31 December: another seed, another road, no ghost.
7. Fresh context `/?daily=1&debug=1`: the title with no first screen, `menu.highlight === 'daily'`; one tap starts the race with `daily.today.seed`.
8. No console error throughout; both languages.
