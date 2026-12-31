# Quickstart: spec 056

1. `pnpm install`, `pnpm test tests/ui/arrest-board.test.ts tests/ui/start-layout-sides.test.ts tests/ui/start-layout.test.ts`: all pass.
2. `pnpm build`, `pnpm preview`. Open `?debug=1&seed=55`, Play, no key: busted at tick 999; the board reads 175 on the first scene frame and falls to "0 km/h" by scene tick 120, staying at 0 until the result ([contracts/debug-api.md](./contracts/debug-api.md)). Same with `?debug=1&day=2&seed=5` (officer, 100 → 0).
3. Empty storage, 390 × 664 by touch, seed 7: the first race's nitro tip keeps at least 8 px from both sides of `touch.safeArea`, stays put while clear, and moves once when the sun or a notice reaches it (at most 6 changes of place to tick 5 401; at most 3 at 412 × 732 seed 21).
