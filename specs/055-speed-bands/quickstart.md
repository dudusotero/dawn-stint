# Quickstart: spec 055 validation

Build and serve: `pnpm build`, `pnpm preview` (http://localhost:4173). Unit tests: `pnpm test tests/render/speed-bands.test.ts tests/render/bend.test.ts tests/render/speed-bands-scenarios.test.ts`.

| Check | Address (from the title screen with Play) | Expect |
|---|---|---|
| Four places at midday | `?debug=1&seed=104&place=desert&tod=0.25`, then `country`, `coast`, `city` | bands on ground, shoulders, rails; `bands.on` true; `bands.shift` grows with the distance and wraps at 48 |
| Brightest hour | the same with `tod=0.32` | ground steps < 0.1 (SC-002) |
| Night and headlights | `?debug=1&seed=104&tod=0.72` | bands inside the beam, dark outside |
| Snow coming and going | `?debug=1&seed=7`, 20 s to 43 s (`step(race.weather.next.ticksUntil)`) | `bands.snowShare` 1 → 0.25 → 1; rails unchanged |
| Officer and beam | `?debug=1&day=2&seed=162`, no key, ticks 16 400 to 16 520 | officer, trap car and beam distinct on light and dark slabs |
| Busted (arrest scene) | `?debug=1&seed=55`, busted at 999 | bands slow and stop with the car |
| Menu and first screen | open the page | bands move behind the menu; still on the first screen |
| Reduce effects | Options → Reduce effects | plain colours on the next frame; `bands.on` false; `renderer.programs` unchanged |
| Counts | same paused tick on `main` and the build | draw calls, textures, geometries equal; programs ≤ `main` + 1 |
| Frame time | 390 × 664, CPU throttling 6, `--use-angle=d3d11`, 20 s from Play | median within 5 % or 0.5 ms of `main`; mean and p90 reported |
