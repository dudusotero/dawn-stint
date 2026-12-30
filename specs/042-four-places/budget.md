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
| none / `country` | off | 0.3 | 147 | 3 | 31 | 135 | 24 | 0.9873 | 0.9873 | 0.9873 |
| none / `country` | off | 0.8 | 141 | 3 | 30 | 135 | 24 | 0.08 | 0.7857 | 0.3466 |
| none / `country` | on | 0.3 | 128 | 3 | 30 | 135 | 24 | 0.9873 | 0.9873 | 0.9873 |
| none / `country` | on | 0.8 | 128 | 3 | 30 | 135 | 24 | 0.08 | 0.7857 | 0.3466 |
| `coast` | off | 0.3 | 149 | 3 | 31 | 135 | 24 | 0.9873 | 0.9873 | 0.9873 |
| `coast` | off | 0.8 | 143 | 3 | 30 | 135 | 24 | 0.08 | 0.7857 | 0.3466 |
| `coast` | on | 0.3 | 130 | 3 | 30 | 135 | 24 | 0.9873 | 0.9873 | 0.9873 |
| `coast` | on | 0.8 | 130 | 3 | 30 | 135 | 24 | 0.08 | 0.7857 | 0.3466 |

The two more programs (the ground's place blend and the shore) are compiled at load; the 14 more geometries are the coast's models, the shore's two ribbons and the coast outline, all made at load. A change measured live: `?debug=1&race=1&day=2&seed=4`, no key, stepped 30 ticks at a time through its change from the coast at 7 445 m: programs stay 31 on every step, no console error, and the draw calls are at most 10 above `main`'s at the same ticks (173 against 163 at tick 11 520, while both places' kinds stand), against the limit of 12.
