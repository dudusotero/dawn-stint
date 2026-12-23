# Quickstart: Nitro

Build with `pnpm build`, serve with `pnpm preview`, play with Playwright at 1280 × 720 (keyboard) and 390 × 844 / 844 × 390 (touch). Addresses are re-pinned on the built core by `tests/core/nitro.test.ts` and `tests/core/achievements-nitro.test.ts`; use the ones those tests name.

1. Canister (US1-1): `?debug=1&seed=<pinned>`, Play, `pause()`, read `race.canisters[0]`, step to it holding the keys that bring the car to its lane; `race.nitro.count` goes 1 → 2 and the canister's `taken` is true and it is no longer drawn.
2. Boost (US1-2, US1-3): with a nitro kept at 200 km/h, press Space and step tick by tick: `scoreboard.speed` reaches 280 within 61 ticks, holds until press + 180, back at 200 within 115 more; a brake press or a crash ends it on its tick.
3. Shoulder (US1-4): steer onto the shoulder, press Space: `count` falls and the speed stays at the shoulder's limit.
4. Touch (US1-5): at 390 × 844 and 844 × 390 with the brake on each side, `touch.nitro` sits directly above `touch.brake` and overlaps no other control nor `scoreboard.rect`.
5. Achievements (US2): the pinned addresses for Say cheese, Turbo getaway, Full send and Pure engine; `achievements.notice` shows each on the frame after its tick.
6. Online (US3, SC-006): `pnpm preview:online`, host `?debug=1&target=12`, guest `?debug=1&room=<CODE>`; both list the same `race.canisters`; one takes one, the other still lists it untaken; the standings match at the end.
7. Look (slice 2): flames, `nitro.widen` up to 1.10, speed lines at the sides, the horizon at 17.5 % of the height; softer with Reduce effects.
