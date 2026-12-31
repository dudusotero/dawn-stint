# Quickstart: The menu stays at dawn, and the sky closes before the snow (spec 053)

Prerequisites: `pnpm install`; `pnpm build` and `pnpm preview` (http://localhost:4173) for Web QA. Snapshot names: [contracts/debug-api.md](./contracts/debug-api.md).

## Unit tests

```sh
pnpm test -- tests/render/menu-sky.test.ts tests/render/closed-sky.test.ts tests/render/cloud-front.test.ts tests/render/weather-look.test.ts tests/ui/menu-layout.test.ts tests/ui/text.test.ts
pnpm test   # every core fixture and replay test must pass unchanged (SC-002)
```

## Addresses (day 1, from `spec 009`'s `dayStretches`)

| Seed | Snow stretch | Close (from → closed) | Opening (from → open) | Use |
|---|---|---|---|---|
| 7 | 20 → 43 s | 8 → 15 s (7 s, cut by the 8 s floor) | 48 → 60 s | near the sunrise |
| 1 | 48 → 65 s | 31 → 43 s | 70 → 82 s | the day's middle |
| 36 | 72 → 90 s | 55 → 67 s | 95 → 107 s | near the sunset (latest end) |

In ticks: multiply the seconds by 60. To watch a close in real time: `?debug=1&race=1&seed=1`, `__dawn.pause()`, `__dawn.step(31 * 60 - 180)`, `__dawn.resume()`; for the opening `step(70 * 60 - 180)`. Add `&place=coast`, `desert` or `city` for the four places (the rules' places are unchanged; the drawing is forced). Reduce effects: set `reduceEffects: true` in `dawn-stint.settings` before loading, or through Options. A car with no key may crash into traffic or meet the police; the sky follows the tick only, but a bust ends the race, so on `?race=1` the picture then stands still.

## Scenarios

1. **Menu at dawn** (SC-005 a): `?debug=1`, press Start, wait 6 s: `snapshot().day.menuSeconds` 5 to 7; at 13 s and 60 s it is exactly 12 and `snapshot().sky` is identical between reads; open Car, Achievements, Options, Play together and come back: still 12. Press Play: the crossfade ends in the race's sunrise (`day.seconds` near 0, `sky.closed` 0).
2. **Back to the menu at noon**: Play, `pause()`, `step(3600)`, `resume()`, open the pause, Give up, Menu: on the first frame after the result `day.menuSeconds` is 0 to 0.1 and `sky.sun.elevationDeg` is the sunrise's.
3. **Close and opening, middle of the day** (seed 1): from 31 s `sky.closed` rises evenly to 1 at 43 s, `sky.front.phase` `closing` then `closed`, `sky.front.firstTop > sky.front.ridgeTop` by 34 s, `sky.sun.covered` reaching 1 only after the far layer's outline passes the disc, `sky.sun.strength` 0.4 then; `race.weather.cover` leaves 0 at 43 s; from 70 s the opening, `phase` `opening`, the layers' `top` rising past 1 + 1.9, `closed` 0 at 82 s, `front.shown` false.
4. **Near the sunrise** (seed 7): the close starts at 8 s (never before) and is closed at 15 s; warm grey.
5. **Near the sunset** (seed 36): the opening from 95 s to 107 s, violet grey, the sunset light shows at the horizon under the lifting clouds; `snapshot().fog.amount` 0 until 109 s at the earliest.
6. **Reduce effects**: on seed 1 with Reduce effects on: `snow.flakes` 0 throughout, every layer's `offset` 0, `sky.front.drift` false, `sky.closed`, `sky.colors`, `sky.light` and `sky.shadows` equal to the run with it off at the same ticks.
7. **Car screen line**: open Car at 1280 × 720, 844 × 390, 800 × 280, 740 × 280, 640 × 280, 667 × 331, 390 × 664, 393 × 659, 360 × 640, 412 × 732 and 390 × 844, in English and Portuguese: `menu.note.px ≥ 12`, its rect inside the safe area, clear of the name, the arrows, Back and the car.
8. **Cost** (SC-006): headed Chromium with `--use-angle=d3d11` at 1280 × 720, seed 1, 20 s from 31 s and 20 s from 70 s on this build and on `main`: median frame rate within 10 %; `renderer.drawCalls` at most 3 above `main`'s while `front.shown`, equal otherwise; `renderer.programs`, geometries and textures never rise; `renderer.lights` 3.
