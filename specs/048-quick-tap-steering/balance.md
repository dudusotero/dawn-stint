# Balance: spec 048 SC-006

Spec 033's standard driver with the smart nitro, whole races from day 1 at the real targets, 12 roads (seeds 1 to 12), on `main` (c941592) and on this build, by `STEERING_BALANCE=1 STEERING_SEEDS=12 pnpm exec vitest run tests/balance/steering-balance.test.ts`. The driver gives core commands directly (no key ramp) and inverts the turn rule of the build it runs on (`turnRate` here, `main`'s `YAW_RATE_MAX × speed / TOP_SPEED` there).

## Summary (means per race day)

| Day | Races (main / build) | Overtakes made | Close passes | Crashes | Seconds off the road |
|---|---|---|---|---|---|
| 1 | 12 / 12 | 79.2 → 78.6 | 9.8 → 4.9 | 0.5 → 0.7 | 0.0 → 0.0 |
| 2 | 12 / 12 | 77.3 → 79.7 | 10.3 → 4.9 | 1.2 → 1.8 | 0.0 → 0.0 |
| 3 | 9 / 10 | 76.4 → 80.2 | 12.0 → 5.6 | 1.9 → 1.7 | 0.0 → 0.0 |
| 4 | 1 / 1 | 82.0 → 78.0 | 8.0 → 7.0 | 4.0 → 3.0 | 0.0 → 0.0 |

Days completed: 22 on `main`, 23 on the build (mean 1.83 → 1.92 per race). The build column was measured on the final build, with `NITRO_EASE_DECELERATION` (a nitro's end eased at 8.67 m/s² as on `main`).

Reading: for a driver that never misses a curve the days got only a little easier (one more day completed over 12 roads): it stays on the road on both builds, and with the quicker turn its lane changes take less time beside the vehicle it passes, so it makes about half the close passes. What spec 048 eases is a human's tap, a mistake on the shoulder (100 km/h floor instead of 70) and the way back from the barrier, which this driver never meets; no target changes (the next issue tunes them).

## main

| Road (seed) | Days completed | End |
|---|---|---|
| 1 | 1 | sunrise |
| 2 | 2 | sunrise |
| 3 | 2 | sunrise |
| 4 | 2 | sunrise |
| 5 | 2 | sunrise |
| 6 | 2 | sunrise |
| 7 | 2 | sunrise |
| 8 | 2 | sunrise |
| 9 | 2 | sunrise |
| 10 | 1 | sunrise |
| 11 | 1 | sunrise |
| 12 | 3 | sunrise |

| Road (seed) | Day | Overtakes made | Close passes | Crashes | Seconds off the road |
|---|---|---|---|---|---|
| 1 | 1 | 69 | 15 | 1 | 0.0 |
| 1 | 2 | 74 | 16 | 1 | 0.0 |
| 2 | 1 | 89 | 8 | 0 | 0.0 |
| 2 | 2 | 80 | 10 | 0 | 0.0 |
| 2 | 3 | 79 | 11 | 4 | 0.0 |
| 3 | 1 | 85 | 11 | 1 | 0.0 |
| 3 | 2 | 79 | 10 | 2 | 0.0 |
| 3 | 3 | 72 | 11 | 3 | 0.0 |
| 4 | 1 | 86 | 7 | 0 | 0.0 |
| 4 | 2 | 70 | 9 | 2 | 0.0 |
| 4 | 3 | 82 | 10 | 2 | 0.0 |
| 5 | 1 | 82 | 10 | 2 | 0.0 |
| 5 | 2 | 80 | 9 | 4 | 0.0 |
| 5 | 3 | 78 | 11 | 1 | 0.0 |
| 6 | 1 | 80 | 13 | 0 | 0.0 |
| 6 | 2 | 81 | 8 | 1 | 0.0 |
| 6 | 3 | 70 | 13 | 0 | 0.0 |
| 7 | 1 | 74 | 7 | 0 | 0.0 |
| 7 | 2 | 80 | 12 | 2 | 0.0 |
| 7 | 3 | 74 | 13 | 3 | 0.0 |
| 8 | 1 | 73 | 10 | 2 | 0.0 |
| 8 | 2 | 86 | 14 | 1 | 0.0 |
| 8 | 3 | 88 | 15 | 0 | 0.0 |
| 9 | 1 | 84 | 10 | 0 | 0.0 |
| 9 | 2 | 73 | 11 | 0 | 0.0 |
| 9 | 3 | 62 | 14 | 2 | 0.0 |
| 10 | 1 | 68 | 9 | 0 | 0.0 |
| 10 | 2 | 72 | 9 | 0 | 0.0 |
| 11 | 1 | 79 | 8 | 0 | 0.0 |
| 11 | 2 | 69 | 10 | 0 | 0.0 |
| 12 | 1 | 82 | 10 | 0 | 0.0 |
| 12 | 2 | 84 | 6 | 2 | 0.0 |
| 12 | 3 | 83 | 10 | 2 | 0.0 |
| 12 | 4 | 82 | 8 | 4 | 0.0 |

## Build

| Road (seed) | Days completed | End |
|---|---|---|
| 1 | 2 | sunrise |
| 2 | 2 | sunrise |
| 3 | 2 | sunrise |
| 4 | 2 | sunrise |
| 5 | 2 | sunrise |
| 6 | 2 | sunrise |
| 7 | 2 | sunrise |
| 8 | 3 | sunrise |
| 9 | 2 | sunrise |
| 10 | 1 | sunrise |
| 11 | 1 | sunrise |
| 12 | 2 | sunrise |

| Road (seed) | Day | Overtakes made | Close passes | Crashes | Seconds off the road |
|---|---|---|---|---|---|
| 1 | 1 | 70 | 7 | 0 | 0.0 |
| 1 | 2 | 86 | 5 | 3 | 0.0 |
| 1 | 3 | 92 | 8 | 1 | 0.0 |
| 2 | 1 | 80 | 4 | 0 | 0.0 |
| 2 | 2 | 83 | 3 | 2 | 0.0 |
| 2 | 3 | 67 | 6 | 2 | 0.0 |
| 3 | 1 | 76 | 4 | 1 | 0.0 |
| 3 | 2 | 90 | 6 | 1 | 0.0 |
| 3 | 3 | 78 | 6 | 3 | 0.0 |
| 4 | 1 | 82 | 5 | 0 | 0.0 |
| 4 | 2 | 85 | 4 | 2 | 0.0 |
| 4 | 3 | 87 | 5 | 1 | 0.0 |
| 5 | 1 | 85 | 8 | 1 | 0.0 |
| 5 | 2 | 75 | 8 | 3 | 0.0 |
| 5 | 3 | 92 | 7 | 0 | 0.0 |
| 6 | 1 | 79 | 4 | 1 | 0.0 |
| 6 | 2 | 79 | 2 | 0 | 0.0 |
| 6 | 3 | 70 | 3 | 4 | 0.0 |
| 7 | 1 | 73 | 3 | 1 | 0.0 |
| 7 | 2 | 81 | 5 | 2 | 0.0 |
| 7 | 3 | 88 | 5 | 2 | 0.0 |
| 8 | 1 | 86 | 6 | 3 | 0.0 |
| 8 | 2 | 79 | 6 | 3 | 0.0 |
| 8 | 3 | 92 | 5 | 0 | 0.0 |
| 8 | 4 | 78 | 7 | 3 | 0.0 |
| 9 | 1 | 82 | 6 | 0 | 0.0 |
| 9 | 2 | 75 | 4 | 2 | 0.0 |
| 9 | 3 | 58 | 6 | 3 | 0.0 |
| 10 | 1 | 71 | 1 | 0 | 0.0 |
| 10 | 2 | 70 | 6 | 1 | 0.0 |
| 11 | 1 | 76 | 5 | 0 | 0.0 |
| 11 | 2 | 71 | 4 | 2 | 0.0 |
| 12 | 1 | 83 | 6 | 1 | 0.0 |
| 12 | 2 | 82 | 6 | 1 | 0.0 |
| 12 | 3 | 78 | 5 | 1 | 0.0 |
