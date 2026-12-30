# Quickstart: Four places along the road

Build with `pnpm build`, serve with `pnpm preview`, drive with Playwright (Chromium) at 1280 × 720 with the keyboard and at 390 × 664, 844 × 390 and 390 × 844 by touch. Field names: [contracts/debug-api.md](./contracts/debug-api.md).

## Unit tests

`pnpm test` runs `tests/core/places.test.ts` (SC-001), `tests/core/places-race.test.ts` (SC-002), `tests/core/place-scenery.test.ts` (SC-003), `tests/assets/palette.test.ts` and `tests/render/place-models.test.ts` (FR-006), `tests/render/place-look.test.ts` (FR-004's heights and crossfade, the ground's blend, the foam, slice 1's drawn places) and, in slice 2, `tests/core/achievements-places.test.ts` (SC-004).

## Each place on its own (SC-005)

`?debug=1&race=1&seed=1&place=<coast|desert|city>&tod=<0.3|0.58|0.8>`: the place is drawn everywhere, `race.place` is the seed's (`country` at the start). Check `landscape.overlaps` 0, `places.outlines.*.top` within the limits (coast and desert ≤ 0.05, the city's towers ≤ 0.0575 and antennas ≤ 0.069), `places.starsBehind` true, `places.shore.onScreen` true on the coast at 390 × 664, `renderer.lights` 3. With `?place=city&tod=0.8`: `places.windowsLit` > 0 and `places.lampPools.nearest` > 5.25 (slice 2). The beach in the snow and the city in the fog: pick a seed whose stretch is reached with `step(race.weather.next.ticksUntil)` (seed 7's snow at 20 s, fog at 153 s) with `&place=`. Reduce effects through Options: `places.foamMoving` false, the lighthouse steady.

## A change in real time (SC-005, US1 scenario 2)

`?debug=1&seed=<n>`, Play, `pause()`, `step(race.place.ticksToChange − 120)`, `resume()` with no key at top speed: take a screenshot every 0.5 s for 10 s; `race.place.share` rises by at most 0.01 a tick and `race.place.now` turns on the tick the share reaches 0.5. The quick addresses of a first change into each place (slice 1: the coast, and the rules' desert and city reported by `race.place`; slice 2: drawn) are found by the build and pinned in `tests/core/places.test.ts`, then listed here and in the agent guide.

Pinned (slice 1): seed 1's first change into the coast starts at 1 949 m, into the desert at 3 837 m and into the city at 5 606 m; seed 2's at 1 736, 3 385 and 5 646 m; seed 3's into the desert at 1 644 m, the city at 3 690 m and the coast at 5 605 m. A car with no key does not reach them on day 1, so the quickest live change is from `?day=2` (the car at 7 200 m at top speed): `?debug=1&race=1&day=2&seed=4` is on the coast with a change to the city (drawn as the countryside in slice 1) from 7 445 m, about 370 ticks in; `?debug=1&race=1&day=2&seed=6` starts in the middle of a change from the coast to the countryside.

## City lights (slice 2)

A city entered at night happens on about three seeds in eight on day 1 at the pace (the spec review's model), so it is not promised on every seed: the build finds one day-1 seed with no key (and one from `?day=<n>` if quicker) and pins it in `tests/core/achievements-places.test.ts`.

## Budget (SC-006)

`?debug=1&race=1&seed=1`, `pause()` at tick 600, 1280 × 720, each `?place=` at `tod` 0.3 and 0.8: `renderer.drawCalls` at most `main`'s (in [budget.md](./budget.md)) + 12, `renderer.lights` 3, night at most 1.25 × day, Reduce effects on no more than off. In one race from the start, `renderer.programs` stays the same from the first frame through the first change into each place.

## Online (SC-006, US4)

`pnpm preview:online`, two pages in one room: both report the same `race.place` at the same road distance.
