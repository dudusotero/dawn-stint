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
