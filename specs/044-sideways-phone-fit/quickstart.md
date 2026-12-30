# Quickstart: Every screen fits a phone held sideways

## Checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Web QA (Playwright, Chromium, touch, production build)

Sizes: 800 × 280, 740 × 280, 640 × 280, 667 × 331 (sideways), 360 × 640 and 390 × 664 (upright), English and Portuguese, the brake on each side. Start from empty storage for a first race with tips. Fields: [contracts/debug-api.md](./contracts/debug-api.md). Each scenario once (constitution VI).

1. **Scoreboard (US1 AS1, AS2)**: `?debug=1&seed=3`, Play, race a few seconds. `scoreboard.rect` inside the window and the safe area, clear of `view.carSweep`, `touch.brake`, `touch.pause`, `touch.nitro`. Screenshot.
2. **Tips (US1 AS3)**: first race at 640 × 280 in Portuguese; the controls tip, then the target tip: `tip` inside the window, below the horizon band, clear of the pause, the nitro and the board.
3. **Notices (US1 AS4)** at 640 × 280: `?debug=1&day=2&seed=9` no key (radar warning, photo at 15 130); `?debug=1&day=3&seed=9&nitro=0` with spec 031's brake script ("Radar: OK" about 26 314); `?debug=1&seed=55` no key ("You got away!" at 1 345); an achievement's notice (e.g. `?debug=1&seed=2&target=1`, `beforeSunset`). None overlaps `scoreboard.rect`; with the brake on the right the award notice is clear of `touch.pause`.
4. **Pause (US2 AS1–AS3)**: pause at 800 × 280, 740 × 280, 640 × 280 and 667 × 331; Resume as wide as the second row, Options | Give up, all ≥ 48 px, below the horizon line; Give up → the question's Back | Give up, none over the pause's Give up rect.
5. **Options (US2 AS4)**: Options from the pause at 800 × 280, 640 × 280 and 667 × 331, touch on; step the highlight through every button: `menu.logo` null, or ≥ 32 px and clear of the highlighted button's rect.
6. **Result (US3 AS1, AS2)**: `?debug=1&seed=9&day=6`, Play, `pause()`, `step(10800)` at 800 × 280, 740 × 280, 640 × 280 and 667 × 331: "New best!" and the achievement's line whole, the buttons in one row as wide as the panel, labels whole (`scrollWidth ≤ clientWidth`). The race of the day the same (fix the date with `page.clock.setFixedTime`).
7. **Achievements (US3 AS3)**: Portuguese, 360 × 640, 320 × 568, 640 × 280; scroll to the end; no row's text over the next row's.
8. **Turning (US4)**: a race at 390 × 664 → 800 × 280 → 390 × 664: `race.tick` advancing, `race.status` `running`, not paused; the board relaid on the next frame. Pause at 844 × 390, highlight Give up, → 800 × 280: two rows on the next frame, Give up highlighted, tick unchanged. A turn releases held fingers (specs 006, 040): do not expect a held brake to survive it.
9. **Unchanged (SC-004)**: smoke at 1280 × 720 (keyboard), 844 × 390 and 390 × 664: the title, the pause, the options and the result look as on `main`.
10. **Every other screen (FR-007, SC-001)**: at 800 × 280, 640 × 280 and 667 × 331, English and Portuguese, touch on: the first screen, the title, the car screen, the options opened from the title, the achievements list scrolled to the end and the give-up question: every text and button inside the window and the safe area (or scrollable wholly into view inside a list), none over another, every button at least 48 px high with its label whole (`scrollWidth ≤ clientWidth`).
