# Quickstart: The photo of the fine on upright phones (spec 038)

`pnpm build && pnpm preview`. Address: `?debug=1&day=2&seed=9`, no key, fined at tick 15 130 at 200 km/h, +3. After Play, `__dawn.pause()`, `__dawn.step(15025 − tick)` (about 70 m before the trap), then `__dawn.resume()` to see it in real time; read the snapshot one frame after the fine.

| Case | Size, input | Expected |
|---|---|---|
| US1 1 | 390 × 664, touch | `photo.where` `sky`, the rect's bottom at least 6 px above the horizon line, "200 km/h" and "+3"; `radarSign.shown` false from the fine; photo gone 120 ticks later |
| US1 2 | 360 × 640, touch | `photo.where` `sky`, at least 4 px clear of the sun (right of centre at 72 s): the print stands left of the centre |
| US1 3 | 1280 × 720, keyboard (and 844 × 390, 768 × 1024) | `photo.where` `below`, the same place as on `main` |
| US3 1 | `pnpm preview:online`, two pages at 390 × 664, host `?debug=1&day=2&seed=9` | the fined page shows the photo and the behind player's strip whole; their snapshot rects do not overlap |

US2 (no room anywhere) happens on no measured screen: its unit test covers it. Unit tests: `pnpm test` (`tests/ui/photo-sky.test.ts`).
