# Quickstart: Close passes in a row (spec 052)

## Prerequisites

`pnpm install`, then `pnpm build` and `pnpm preview` (http://localhost:4173). Online checks use `pnpm preview:online` (http://127.0.0.1:8788) with two pages. Start from empty storage for the achievement.

## Unit checks

```text
pnpm test -- close-chain achievements-needle close-sound close-total close-word-layout menu-layout protocol ghost
pnpm typecheck && pnpm lint
```

- SC-001: `tests/core/close-chain.test.ts`.
- SC-002: `tests/audio/close-sound.test.ts` (loudness against the collect cue, the guard at 700 offsets per step and engine, the 9-tick collect delay, the siren, volume, mute, watching).
- SC-003: `tests/core/achievements-needle.test.ts`, `tests/ui/menu-layout.test.ts` (31 entries at 1280 × 720 in a third column, from 1070 px of room, the list up to 1180 px wide: 11 rows of 48 px, names 16 px, conditions 14 px).
- SC-004: `tests/ui/close-word-layout.test.ts` at the nine sizes (fixture `tests/ui/fixtures/close-word-screens.json` with 800 × 280 and 667 × 331 added).
- SC-006: `CLOSE_BALANCE=1 pnpm test -- close-balance` prints the chain table for the build PR.

## In the browser (SC-005)

Quick addresses, pinned by `tests/core/close-chain.test.ts` (no key held after Play): `?debug=1&seed=2`, a chain of 2 at tick 1615 (links 1534, 1615); `?debug=1&seed=104`, a chain of 3 at 2145 (links 1892, 2118, 2145) and "3 in a row" from 2386; `?debug=1&day=2&seed=11`, a chain of 3 at 13 105 (links 13 010, 13 056, 13 105); `?debug=1&day=3&seed=547`, a chain of 3 at 23 898 (links 23 672, 23 833, 23 898). No seed of 1 to 1 000 makes a chain of 4 with no key on days 1 to 3.

1. Open an address with a chain of 3, press Play, drive the key script in real time (not only `step()`).
2. Read `snapshot().closeWord` (`chain` 2 then 3, `px` 22 then 24) and `audio.race.closeSound.last.step` (0, 2, 4).
3. Wait 4 s with no close pass: `closeTotal.shown` with "3 in a row" at 16 px for 60 ticks.
4. Pause during the word: `closeWord.ticksLeft` stays the same until Resume.
5. Options → Reduce effects on: `closeWord.px` stays 20, the sound still plays.
6. Repeat at 1280 × 720 (keyboard), 390 × 664 and 360 × 640 (touch); by day, `&tod=0.8` (night) and in a fog stretch.
7. Online: two pages in one room; hide page A mid-chain (override `document.visibilityState` and fire `visibilitychange`), show it again within 1 s, make a close pass within 240 ticks: `race.close.chain.length` goes on; page B hears and shows nothing for A's ghost.
