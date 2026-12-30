# Budget: `main` before spec 042 (T001)

Measured on `main` at `ba6023e` (`pnpm build`, `vite preview`), Playwright Chromium 1.65.2 headless, 1280 × 720, `?debug=1&race=1&seed=1&tod=<t>`, `pause()`, stepped to tick 600, read after 2.5 s of frames. Reduce effects set through the saved settings. No console error.

| Reduce effects | `tod` | draw calls | lights | programs | geometries | textures | `night.sceneLevel` | `road10` | `road20` |
|---|---|---|---|---|---|---|---|---|---|
| off | 0.3 | 147 | 3 | 29 | 121 | 24 | 0.9873 | 0.9873 | 0.9873 |
| off | 0.8 | 141 | 3 | 28 | 121 | 24 | 0.08 | 0.7857 | 0.3466 |
| on | 0.3 | 128 | 3 | 28 | 121 | 24 | 0.9873 | 0.9873 | 0.9873 |
| on | 0.8 | 128 | 3 | 28 | 121 | 24 | 0.08 | 0.7857 | 0.3466 |

Limits for the build at the same address (FR-008, SC-006): draw calls at most these plus 12 for every `?place=`, 3 lights, night at most 1.25 times day, Reduce effects on no more than off; spec 008's `sceneLevel`, `road10` and `road20` unchanged.

## Slice 1 build (countryside and coast)

Same address and method, with `&place=<p>` (no flag draws the seed's own places, the countryside at tick 600):

| `place` | Reduce effects | `tod` | draw calls | lights | programs | geometries | textures | `sceneLevel` | `road10` | `road20` |
|---|---|---|---|---|---|---|---|---|---|---|
| none / `country` | off | 0.3 | 147 | 3 | 31 | 133 | 24 | 0.9873 | 0.9873 | 0.9873 |
| none / `country` | off | 0.8 | 141 | 3 | 30 | 133 | 24 | 0.08 | 0.7857 | 0.3466 |
| none / `country` | on | 0.3 | 128 | 3 | 30 | 133 | 24 | 0.9873 | 0.9873 | 0.9873 |
| none / `country` | on | 0.8 | 128 | 3 | 30 | 133 | 24 | 0.08 | 0.7857 | 0.3466 |
| `coast` | off | 0.3 | 148 | 3 | 31 | 133 | 24 | 0.9873 | 0.9873 | 0.9873 |
| `coast` | off | 0.8 | 142 | 3 | 30 | 133 | 24 | 0.08 | 0.7857 | 0.3466 |
| `coast` | on | 0.3 | 129 | 3 | 30 | 133 | 24 | 0.9873 | 0.9873 | 0.9873 |
| `coast` | on | 0.8 | 129 | 3 | 30 | 133 | 24 | 0.08 | 0.7857 | 0.3466 |

The two more programs (the ground's place blend and the shore) are compiled at load; the 12 more geometries are the coast's models, the shore's two ribbons and the coast outline, all made at load. Changes measured live, `?debug=1&race=1&day=2&seed=<n>`, no key, stepped 30 ticks at a time: out of the coast on seeds 61 and 37, into it on seed 8, and over seed 90's, the worst of the count below. Programs stay 31 on every step, no console error, and the draw calls are at most 11 above `main`'s at the same ticks (seed 8 at tick 11 580 and seed 90 at tick 10 980, 155 against 144, while both places' kinds stand), against the limit of 12. Counted from the rules over the first 14 km of 120 roads, the most is 12, at two of some 42 000 distances (seed 90 at 7 310 m: all nine coast models, the two ribbons and the second outline, with no countryside model gone); `tests/render/place-budget.test.ts` keeps the limit on 60 roads and counts slice 2's places as they are drawn.

## Slice 2 build (desert, city, the places' night)

Same address and method (Playwright Chromium 1.65.2 headless, `?debug=1&race=1&seed=1&place=<p>&tod=<t>`, `pause()`, tick 600, read after 2.5 s); 1280 × 720 and 390 × 664 give the same counts. No console error.

| `place` | `tod` | draw calls | `main` + 12 | lights | programs | geometries | `sceneLevel` | `road10` | `road20` | windows' glow | lamp pools (nearest edge) | lighthouse |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `country` | 0.3 | 147 | 159 | 3 | 32 | 153 | 0.9873 | 0.9873 | 0.9873 | 0 | 0 | 0 |
| `country` | 0.58 | 148 | — | 3 | 32 | 153 | 0.204 | 0.4739 | 0.306 | 0.325 | 0 | 0 |
| `country` | 0.8 | 141 | 153 | 3 | 31 | 153 | 0.08 | 0.7857 | 0.3466 | 0.85 | 0 | 0 |
| `coast` | 0.3 | 148 | 159 | 3 | 32 | 153 | 0.9873 | 0.9873 | 0.9873 | 0 | 0 | 0 |
| `coast` | 0.58 | 149 | — | 3 | 32 | 153 | 0.204 | 0.4739 | 0.306 | 0.325 | 0 | 0.13 |
| `coast` | 0.8 | 142 | 153 | 3 | 31 | 153 | 0.08 | 0.7857 | 0.3466 | 0.85 | 0 | 0.35 |
| `desert` | 0.3 | 145 | 159 | 3 | 32 | 153 | 0.9873 | 0.9873 | 0.9873 | 0 | 0 | 0 |
| `desert` | 0.58 | 146 | — | 3 | 32 | 153 | 0.204 | 0.4739 | 0.306 | 0.325 | 0 | 0 |
| `desert` | 0.8 | 139 | 153 | 3 | 31 | 153 | 0.08 | 0.7857 | 0.3466 | 0.85 | 0 | 0 |
| `city` | 0.3 | 145 | 159 | 3 | 32 | 153 | 0.9873 | 0.9873 | 0.9873 | 0 | 0 | 0 |
| `city` | 0.58 | 147 | — | 3 | 32 | 153 | 0.204 | 0.4739 | 0.306 | 0.325 | 10 (7.4 m) | 0 |
| `city` | 0.8 | 140 | 153 | 3 | 31 | 153 | 0.08 | 0.7857 | 0.3466 | 0.85 | 10 (7.4 m) | 0 |

Spec 008's `sceneLevel`, `road10` and `road20` are `main`'s at every place. One more program than slice 1 (the lamp pools', compiled at load with one pool parked under the ground); the 20 more geometries are the desert's 8 and the city's 9 models, the lamp pools' disc and the desert's and the city's outlines, all made at load. The pavement is in the beach's mesh, the skyline's windows in the skyline's mesh and the lighthouse's lamp in the coast outline's mesh, so none of them costs a draw call of its own.

Live changes, `?debug=1&race=1&day=2&seed=<n>` at `tod` 0.3 and 0.8, stepped 30 ticks at a time over 1 080 ticks, against the same race with `&place=country` at the same ticks: desert to city (seed 1) +7 by day and +8 at night, city to coast (seed 8) +10 and +11, city to desert (seed 47) +8 and +9, coast to desert (seed 65) +9 and +9, coast to city (seed 61) +8 and +9; programs constant on every step (32 by day, 31 at night), no console error. Counted from the rules on 60 roads (`tests/render/place-budget.test.ts`, with the beach-and-pavement ribbon, the sea, the lamp pools at night and the second outline), the most is +12, seed 10 at 7 350 m.
