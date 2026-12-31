# Quickstart: validating spec 049

Prerequisites: `pnpm install`; browsers once with `pnpm exec playwright install chromium webkit`. Contracts: [debug API](./contracts/debug-api.md), [relay protocol](./contracts/relay-protocol.md); rules in [data-model.md](./data-model.md).

## Unit tests (SC-001, SC-002, SC-003, SC-005)

```sh
pnpm test
```

- `tests/core/count.test.ts`: the speed on ticks 0 to 180 is 30 m/s, above 30 from tick 181 with no key, `speedShown` 200 at tick 247; braking during the count never exceeds 30 m/s before tick 181; a nitro press on ticks 1 to 180 keeps the count at 1; no contact on ticks 1 to 180 on seeds 1 to 100, with no key and with the brake held from tick 1; a `?day=2` start and the title drive unchanged.
- `tests/core/days.test.ts`: the targets 40, 60, 80, 100, 120, 135, 150, 150; with 1 carried: 59, 79, 99, 119, 134, 149, 149; `?target=1`: 1, 21, 41, 61, 81, 96, 111, 111.
- `tests/core/idle.test.ts`: the idle count 0 through tick 180; seed 1 with no command ends `stopped` at tick 1 980.
- `tests/net/room.test.ts`: `start` goes straight to `race`; `earliestStop` with no status (1 980) and with a status sent at tick 100 with idle 0 (1 980, not 1 900), and a host `?day=2` room (start tick + 1 800).
- `tests/ui/tips.test.ts`: per tip and form, alone and online, with and without a best: the tick each tip shows and goes; brake over nitro and quick, which come back; nitro after the 5th overtake; quick goes at 480 ticks; a done tip never comes back; a crash hides and control brings back; the end clears; a device with a best sees none.
- `tests/ui/start-layout.test.ts`: the nine sizes of `tests/ui/fixtures/online-lines-screens.json`, both languages, both brake sides: every number, goal, tip and check inside the safe area and clear of the road bands, the sweep, the board, the touch buttons, the notice, the horizon line and the discs, at its class minimum or larger.
- `tests/save/daily-store.test.ts`: a format 1 record reads as none; format 2 round-trips.

## Balance (SC-004, by hand)

```sh
START_BALANCE=1 pnpm exec vitest run tests/balance/start-balance.test.ts
```

Prints, on seeds 1 to 40 with the keep driver, the tick of 200 km/h shown, the first and third overtakes' medians and worst (with the number of roads counted), the overtakes by tick 1 080, and the standard driver's days on seeds 1 to 12 against `main`'s 23. Paste the table into the build PR.

## Web QA (SC-006)

```sh
pnpm build && pnpm preview          # http://localhost:4173
pnpm preview:online                 # http://127.0.0.1:8788 for the online race (local relay emulator)
```

With empty storage, real time (not only `step()`), at 1280 × 720 by keyboard and at 390 × 664 and 360 × 640 by touch (and a look at 800 × 280, 740 × 280 and 640 × 280):

1. `?debug=1&seed=1`, Play: the car rolls under the crossfade; `count.mark` goes 3, 2, 1, go; the goal "Day 1: overtake 40" shrinks into the board by tick 210; `race.car.speed` 30 until tick 180; the steer tip with keycaps (or the joystick) until a lane change, then its check; after the 5th overtake the nitro tip ("Nitro on a clear road") until a nitro; the brake tip when closing on a slower vehicle in the lane, over a nitro tip if one shows.
2. Esc during the camera move: the pause screen with the race camera; resume goes on.
3. Race again from the result: count and goal, no tip.
4. Race of the day twice (fix the date with `page.clock.setFixedTime`): the ghost and the car leave the line together during the count.
5. Online: a second page with empty storage opens the room's link; Start: both pages at tick 0 with the count, no wall-clock countdown; the quick messages tip after steer and nitro, gone after 8 s or a message.
6. Each screenshot: the horizon on screen, the road ahead, the scoreboard and the touch buttons uncovered; console output clean.
