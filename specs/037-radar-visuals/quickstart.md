# Quickstart: The radar seen (spec 037)

`pnpm build && pnpm preview`, then open the addresses at 1280 × 720 (keyboard) and 390 × 844 (touch). "Brake script": hold the brake from the sign while above 110 km/h, release under 100 (spec 031's). Call `__dawn.pause()` after Play and `__dawn.step(n)` to reach a tick.

| Case | Address | Expected |
|---|---|---|
| Day, over | `?debug=1&day=2&seed=9`, no key | warning red "!" from the sign; beam red; fined at 15 130 (200 km/h, +10): `photo.shown` for 120 ticks, `audio.race.played.fine` + 1 |
| Day, clean | `?debug=1&day=3&seed=9&nitro=0`, brake script | warning turns green "✓" before the stretch, beam green; "Radar: OK" at 26 314 and +1 nitro; no photo |
| Night | `?debug=1&day=2&seed=9&tod=0.42`, no key | the same pass drawn at night (`night.share` 1): beam keeps its colour |
| Snow | `?debug=1&day=2&seed=17`, no key | over at 13 797, beam seen on white road |
| Fog | `?debug=1&day=3&seed=19`, no key | over at 30 594; beam seen at 30 to 40 m while lane lines are hidden |
| Reduce effects | day over address with Reduce effects on | `radarBeam.steady`, `police.flash.count` stays 0, `photo.moving` false on every frame |
| Busted by the officer | `?debug=1&day=2&seed=5`, no key | warning and beam go on the busting tick 13 040; no photo |
| 844 × 390 | day over address | `radarSign.form` `compact`, photo placed clear of the board |

Unit tests: `pnpm test` (radar-look, radar-beam-mesh, radar-sign-layout, photo-layout).
