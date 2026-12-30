# Quickstart: Close passes charge the nitro

## Checks

```sh
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Quick addresses (no key held, Play, then wait or `pause()` and `step(n)`)

The ticks are pinned by `tests/core/close-passes.test.ts`; see [balance.md](./balance.md) for the measured table.

- `?debug=1&seed=15` — a truck passed close on the right at tick 1914.
- `?debug=1&seed=48` — a truck passed close on the left at tick 1037.
- `?debug=1&seed=21` — a van passed close on the left at tick 462 (the quickest to see).
- `?debug=1&seed=21&close=4` — the same pass is the fifth: the marks empty into a tank with the collect cue.
- `?debug=1&seed=21&close=4&nitro=2` — both tanks full: "FULL" stays, nothing is added, the word still shows.
- `?debug=1&day=2&seed=9` — a van passed close on the right at tick 11 713.
- `?debug=1&day=2&seed=31` — a van in a lane change passed close on the left at tick 13 506.
- `?debug=1&day=2&seed=5` — a car passed close on the right at tick 12 612 (0.46 m, just under the limit).
- `?race=1` gives the same races with no menu and no sound: `pause()`, then `step(462)` on seed 21 lands on the pass tick.
- Add `&tod=0.8` for the night.

## What to see

- `snapshot().race.close.last` on the pass tick; `closeWord.shown` for 42 ticks; `scoreboard.marks.lit` up by one with `pop` set for 12 ticks; `audio.race.wind.swell` 0.5 falling to 0 over 18 ticks.
- Contract: [contracts/debug-api.md](./contracts/debug-api.md).
