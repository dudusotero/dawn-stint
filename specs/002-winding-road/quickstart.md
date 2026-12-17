# Quickstart: checking the winding road

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

Open `http://localhost:4173/?debug=1&seed=1`, drive with the arrows (or A, D and S), and in the console read `__dawn.snapshot()`; `__dawn.pause()`, `__dawn.step(60)` and `__dawn.resume()` control the race. The fields are in [contracts/debug-api.md](./contracts/debug-api.md).

## Web QA scenarios (Playwright, Chromium, production build)

Since the start screen (spec 003), the page opens on the first screen; add `race=1` to every URL of this file (for example `?race=1&debug=1&seed=1`) to open on the race as these scenarios expect.

Each scenario is played once (constitution VI). Wait for `snapshot().ready === true`, then call `pause()` and drive with `step()`: hold keys with `page.keyboard.down`/`up` between steps (each stepped tick reads the keyboard as it is then). Unless a scenario says otherwise: 1280 × 720, keyboard profile, `?debug=1&seed=1`.

**Keep-on-road helper** (used where a scenario needs the car to stay on the road): every 6 ticks read `race.car.offset`, `race.car.angleToRoadDeg` and `race.car.speed`, predict `p = offset + sin(angleToRoadDeg) × speed × 0.5`, and hold right while `p > 0.8`, left while `p < −0.8`, nothing otherwise (the plan's prototype kept |offset| under 0.9 m over 30 s on 20 seeds with this rule).

1. **US1 scenario 1, SC-001 (start)**: step 360 ticks with no key; the speed rises every tick and first reaches ≥ 0.99 × `topSpeed` between tick 180 and tick 360, then stays at `topSpeed`.
2. **US1 scenarios 2 and 3, SC-001 (steer and brake)**: from scenario 1's state on the start straight (`road.at === 'straight'`), hold right for 60 ticks: `offset` falls, `view.carCentre.x` rises, `input.steer` reaches `steerMax` within 30 ticks; release and step 60: `offset` changes by < 0.05. Hold left for 60 ticks: the opposite. Hold brake and left for 60 ticks: `speed` lower on every tick, `offset` higher; release both and step: `speed` higher on every tick until `topSpeed`. Hold right, dispatch `window.dispatchEvent(new Event('blur'))`, step 1: `input` is `{ steer: 0, brake: false }`.
3. **US2 scenarios 1 and 6, SC-002 (curves and seeds)**: with the keep-on-road helper, step 1800 ticks (30 s); `race.road.curves` with `start < race.car.distance` has at least 3 entries with both sides. Load `?debug=1&seed=1` again: `race.road.curves` deep-equal to the first load; load `seed=2`: different.
4. **US2 scenarios 3 to 5, SC-003 (shoulder and barrier)**: with seed 1, drive with the helper to 3 s before the first curve to the left in `race.road.curves`, then release every key: the car reaches `surface === 'shoulder'` with `offset < 0` (the outer side of a left curve is the right). Read the shoulder's floor: as soon as `road.at === 'straight'`, tap toward the road (left) for a few ticks and release so the car runs parallel on the shoulder (`offset` between −7.0 and −5.3); while on the shoulder the per-tick drop never exceeds 0.02 × `topSpeed`, and `speed / topSpeed` settles at 0.35 ± 0.01 between 120 and 240 ticks after going onto the shoulder (above 35% the shoulder and the barrier slow the car alike, so a brief touch of the barrier before the straight does not change that time; if the barrier took the speed below 35%, check only that it settles back at 0.35 ± 0.01); steer back to the road: `speed` rises. Then release in the next curve until `surface === 'barrier'`: `|offset|` never exceeds `barrierContact`, `speed / topSpeed` settles at 0.20 ± 0.01; hold the key away from the barrier: `surface` leaves `barrier` within 60 ticks. Repeat the shoulder and barrier part once for a curve to the right (the left side of the road). If the road turns back before the car leaves it (an S-bend), use the next curve to that side.
5. **US3 scenario 1, SC-004 (camera)**: with the helper, step through the first curve to each side, sampling every 10 ticks: the checks of the contract's SC-004 line hold at every sample; holding right moves `view.carCentre.x` right and left moves it left.
6. **US3 scenario 2, SC-004 (resize)**: paused on a straight mid-drive, record `race` and `core`; set the viewport 1280 × 720 → 390 × 844 → 844 × 390 → 1280 × 720, waiting 1 s after each change and checking spec 001's SC-001 and SC-002 conditions (spec 001 quickstart scenario 1); a value set on `window` before the first change is still there (no reload); `race` and `core` deep-equal to the record. Then resume, drive 60 s with the helper (resume and hold keys in real time, or step), and check `renderer.geometries` and `renderer.textures` are no higher than the highest seen in the first 10 s.
7. **US2 scenario 2, SC-005 (road visible ahead)**: at 1280 × 720, 390 × 844 and 844 × 390 (one page per size, or resize while paused), step with the helper from 180 ticks before a curve's start to its end, for one curve to each side, sampling every 10 ticks: `view.visibleAhead.seconds ≥ 1.0`.
8. **SC-006 (determinism and real time)**: two page loads with `?debug=1&seed=7`, each paused at once and stepped 300 ticks with no key, 120 with right, 120 with brake and left, 300 with none: `race` deep-equal (with `paused` true in both). Then on one load `resume()`, wait 5 s of real time, read `race.tick` before and after: the difference is 300 ± 30. Record frame times seen (information only).
9. **Smoke**: every load has no console error and no uncaught exception; one screenshot at each size mid-curve shows the road bending with its lanes, edge lines, shoulders and barriers, the car on the road and the horizon band with sky, sun and mountains.

Headless Chromium draws with its software renderer; its frame rate is not a gate (spec Later). The catch-up cap (750 ms) is above the slowest frame gap measured there (research R5).

## Owner's check

`pnpm build && pnpm preview -- --host`, open the LAN address on a computer and drive with the keys: the car pulls away by itself, steers and brakes, the road winds both ways, letting go in a curve takes the car onto the shoulder and against the barrier. Touch controls arrive in slice 6.
