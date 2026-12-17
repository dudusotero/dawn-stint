# Quickstart: checking the living horizon

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

Open `http://localhost:4173/?race=1&debug=1&seed=1&tod=0.8` for the night at once, and read `__dawn.snapshot().day` and `.sky` in the console; the fields are in [contracts/debug-api.md](./contracts/debug-api.md). `__dawn.setTimeOfDay(0.6)` jumps to the sunset.

Most numbers of SC-002 to SC-004 are first proven by unit tests on the pure `skyAt`, `backdropLayout` and `lightGeometry` (tasks.md); Web QA confirms that the build draws and reports them.

## Web QA scenarios (Playwright, Chromium, production build)

Each scenario is played once (constitution VI). `sky` is the last frame drawn: after a press or a camera move, wait one animation frame before comparing it with `camera` or `day` (contract). 1280 × 720 with the keyboard unless a scenario says otherwise; 390 × 844 with `hasTouch: true` and `isMobile: true` (touch driving comes in slice 6, so the race there is only watched). Every load: no console error and no uncaught exception (warnings are allowed).

1. **SC-002 and SC-003 (a whole day, stepped)**: `?race=1&debug=1&seed=1`, call `pause()` as soon as `window.__dawn` exists (before the car is ready, so the race is at tick 0); wait for `ready`. Take a snapshot, then `step(60)` and a snapshot, 181 times (ticks 0 to 10 860). Check on the samples: SC-002's list (phases at ticks 1080, 5400, 7020 and 10 800; sun elevation within 1° of 0 at tick 0 with `centre.x < 0.5`; sun up from 60 to 6960 with `centre.x` rising, highest within 120 ticks of tick 3510; moon up from 7080 to 10 740 with `centre.x` rising; stars 0 to 90 s, ≥ 0.9 at 148.5 s, lower at 179 s; horizon red > blue at 9 s and 112 s, blue > red at 54 s; top darker at 148.5 s than at 54 s; horizon brighter at 179 s than at 148.5 s; mountains' r + g + b below the horizon colour's at every sample) and SC-003's bounds between consecutive samples (0.1 per colour channel and 0..1 value, 3° per elevation, 0.02 per on-screen coordinate while above the horizon, 10° for `shadows.directionDeg` while `visibility ≥ 0.2`). Screenshots at 9 s, 54 s, 112 s, 148.5 s and 179 s.
2. **SC-004 (light and shadows)**: on the same samples: `shadows.visibility === 1` whenever the sun is at 5° or more, 0 at night; while visible, `|directionDeg| < 90` (down the screen), `directionDeg > 0` while `sun.centre.x < 0.45`, `< 0` while `> 0.55`; `length ≥ 3` whenever visible with elevation ≤ 15°, `≤ 1.5` at the sun's highest sample; `light.key.color.r > b` while the elevation is in (0°, 15°], `|r − b| ≤ 0.15` at the highest; `light.level` 1 (within 0.01) at the highest, every night value below every daylight value, never below 0.25. Screenshots at 3 s and 114 s show long shadows (the car's shadow not cut inside the viewport; its tip is far off screen while the sun is that low).
3. **SC-005 (the jump and the owner's look)**: at 1280 × 720 and 390 × 844, open `?race=1&debug=1&seed=1&tod=<f>` for f = 0.03, 0.3, 0.6, 0.8 and 0.97, `pause()` at once: `day.share` equals `round(f × 10 800) / 10 800` at `race.tick === 0`; `view.horizonShare` in [0.15, 0.20]; with the sun's (at 0.8 the moon's) elevation positive, its disc inside the viewport (`centre.y − radius ≥ 0`, `centre.x ± radiusX` within [0, 1]); a screenshot of each. Then `?debug=1&seed=1&tod=0.6` at 390 × 844: press, wait for `scene === 'title'`, screenshot. Then `?race=1&seed=1&tod=0.8` (no `debug`): `window.__dawn` is undefined, and the screenshot shows a low sun left of the middle at the horizon. Then `?race=1&debug=1&seed=1`: `pause()`, wait for `ready`, `step(300)`, `setTimeOfDay(0.8)`: the next snapshot has `day.phase === 'night'`, `sky.moon.elevationDeg > 0`, and `race.tick`, `race.car.distance` and `race.car.offset` as before the call. `setTimeOfDay(1)`, `setTimeOfDay(-0.1)` and `setTimeOfDay('0.5')` change nothing. Attach the 12 screenshots to the PR for the owner; the `tod=0.03` ones and the no-`debug` one show the sunrise sun moved from the right of the middle (v0.1.0) to the left (research R4): a decided change, not a regression.
4. **SC-006 (title screen and memory)**: at 390 × 844, `?debug=1&seed=1`: on the first screen `day.share === 0`; press, and 40 s after the press `day.share ≥ 0.2` with `camera.horizonShare` in [0.25, 0.40] and the sun's disc inside the viewport; press Play: once `transition.phase === 'none'`, at `race.tick` 0 or 1, `day.phase === 'sunrise'` and `day.share < 0.001`. Then at 1280 × 720, `?race=1&debug=1&seed=1` left running for 3 minutes, sampling every 10 s: `renderer.geometries` and `renderer.textures` at the end no higher than the highest of the first 10 s. Frame times are information only.
5. **Edge cases (once each)**: pause for 10 s and resume: `day.share` continues from where it stopped. Resize 1280 × 720 → 390 × 844 → 844 × 390 at `tod=0.3` and `tod=0.8`: within 1 s the disc is inside the viewport and `day.share` is unchanged (paused).

Headless Chromium draws with its software renderer; frame rates are information only (spec Later).

## Owner's check

`pnpm build && pnpm preview -- --host`, then on a phone: `/?debug=1&tod=0.6` shows the title screen at sunset at once; play a whole race day without `debug`: sunrise on the left, a blue noon, an orange and purple dusk on the right, stars and the moon, the pre-dawn glow, and the sun again. The colours and strengths in data-model.md are starting values to tune by eye.
