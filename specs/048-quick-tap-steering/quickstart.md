# Quickstart: checking spec 048

## Unit

```sh
pnpm exec vitest run tests/core/quick-steering.test.ts tests/core/car.test.ts tests/core/snow-handling.test.ts tests/input
pnpm test
```

`tests/core/quick-steering.test.ts` holds one test per acceptance scenario and the SC-001 to SC-004 rows (straight road built in the test).

## Balance (by hand, SC-006)

```sh
STEERING_BALANCE=1 pnpm exec vitest run tests/balance/steering-balance.test.ts
```

It writes `steering-balance.md` in the working directory; run it on `main` (copy the file there) and on this branch, and post both tables in the PR.

## Web QA (production build)

`pnpm build && pnpm preview`, then:

- 1280 × 720, keyboard, `?debug=1&seed=1`: Play, `pause()`, hold ArrowRight and `step(1)` four times: `race.input.steer` 6, 9, 12, 15. Release after a full turn: `race.car.angleToRoadDeg` falls 0.75 a tick to 0; `race.weather.handling` reads `turn`, 45, `sliding` true until it is 0.
- In real time (no `step`): tap the arrows at top speed and watch the car on release frame by frame (no snap); drive off a curve onto the shoulder and read 167, 133, 100 km/h.
- Snow: `?debug=1&seed=7`, `step(race.weather.next.ticksUntil)`: `turnDegPerSecond` follows min(45, 16 ÷ cover).
- Night: `&tod=0.8`.
- Touch at 390 × 664 and 360 × 640 (and the other upright and sideways sizes of the agent guide), brake on each side: the joystick's `race.input.steer` equals its proportional value on the tick.
- Online: two pages over `pnpm preview:online`; the other car's ghost moves without jumps.
- Smoothness on release where nothing in `src/render/` changed: the title drive, the arrest scene, the pursuer, the ghosts and the camera, also on a nitro.
- The race of the day's ghost track size (`daily.saved.chars`) after a whole try.
- The barrier: from top speed against it, the speedometer reaches 40 km/h in about 4.8 s (3.7 s on `main`).
- Phone portrait by touch at 390 × 664, 393 × 659, 360 × 640, 412 × 732 and 390 × 844, sideways at 800 × 280, 740 × 280, 640 × 280 and 667 × 331, plus the 1280 × 720 keyboard run; brake on each side, in snow and at night.
