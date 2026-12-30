# Quickstart: Overtakes beyond the day's target carry over

```powershell
pnpm install
pnpm lint; pnpm typecheck; pnpm test; pnpm build
pnpm preview   # http://localhost:4173
```

Quick addresses (pinned by `tests/core/carryover.test.ts`; Play, then no key; `pause()` and `step(n)` to jump):

- Target met and the surplus growing: `?debug=1&seed=21&target=1` meets day 1's target at tick 462 (`scoreboard.label` "Target met", `text` "+0", `beside` ["for", "tomorrow"]); `race.day.surplus` grows from there, and the first vehicle overtaking the car on the met day takes one back at tick 1434.
- The sunrise count-down: `?debug=1&seed=37&target=1` meets at 2446, loses one at 3753 and reaches the sunrise (tick 10 800) with 4 carried: day 2's target 16 with 12 left, `scoreboard.countdown` from 16 to 12, `discount` "− 4" draining to nothing as the number runs down over 60 race ticks ("16 − 4", "15 − 3", "14 − 2", "13 − 1", "12"). Real targets ("75 − 22") need a driven day 1 (no key never meets 60).
- Reduce effects: the board stands still at "16 − 4" for the 60 ticks, then reads 12.
- The notice in the sky: 360 × 640, 390 × 664 or 393 × 659 by touch, `?debug=1&seed=21&target=1` earns `beforeSunset` at tick 462: `achievements.notice.where` is `sky`, above the horizon line and clear of the board; at 412 × 732 and 390 × 844 it is `under`.

SC-004: `CARRYOVER_BALANCE=1 pnpm exec vitest run tests/balance/carryover-balance.test.ts` writes `carryover-balance.md`.
