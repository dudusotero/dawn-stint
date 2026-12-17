# Quickstart: Varied scenery and finished models

`pnpm build && pnpm preview`, Playwright Chromium, `?race=1&debug=1&seed=<n>`, `__dawn.pause()` and `step(n)`; contract in [contracts/debug-api.md](./contracts/debug-api.md).

1. SC-002: at 1280 × 720, 390 × 844 and 844 × 390, step 60 ticks at a time for 60 s (holding a key toward the road centre when off it, plus 300 ticks held against each barrier): `landscape.overlaps === 0`, `landscape.maxRise <= landscape.horizonShare / 2`, every object in its band; all six kinds on both sides over the run. Same seed at two sizes: same `objects` after the same steps. Title screen (no `race=1`): `landscape.drawn > 0` and `maxRise <= horizonShare / 2`. Screenshots.
2. SC-003: after 300 ticks with no key, wheels × 2π × radius within 2% of speed, lean 0; hold right 10 ticks: lean ≈ 2.0 (left, positive); 30 ticks: 0.2, ≤ 3; 60 ticks: 0. Drawn vehicles: speed match, lean = min(3, 0.4 × |a|) toward the outside. Brake to 0: wheels 0. Hold left until the shoulder: `dust.active`, 1 ≤ puffs ≤ 48; back on road 60 ticks: puffs 0. `step(race.weather.next.ticksUntil)` into the snow (seed 7): `trail.car` false until the white is at the car, then true, longest ≤ 20.
3. SC-004: `tod` 0.05, 0.3, 0.58, 0.8: `landscape.shadows.visibility === sky.shadows.visibility`, 0 at 0.8. Screenshots incl. snow and fog.
4. SC-005: Reduce effects on through `dawn-stint.settings`: same race state, objects, wheels, lean; dust/trail none, `effects.landscapeShadows` false, draw calls ≤ off.
5. SC-006: seed 1, `tod=0.3`, tick 600: draw calls ≤ 84, geometries ≤ 80, textures ≤ 16, programs ≤ 24, lights 3; `tod=0.8` ≤ 1.25×; 3-minute run at 390 × 844 from `tod=0.5`: counts never above those at 5 s, `drawn ≤ capacity ≤ 160`, no console errors.
