# Handover: spec 025 build (remove before the PR)

State: every task of tasks.md (T001 to T018) is done; `pnpm lint`, `pnpm typecheck`, `pnpm test` (94 files, 1 441 tests, about 28 s) and `pnpm build` are green on this commit. Nothing is failing. The PR is not opened: Risk high, it gets a self-review first.

Concurrent-change rule: the two-stage check (research R1): first against every other vehicle at its own place, then against every other candidate of the same 30 s window that passed the first check, at both of that one's places (gap check against its visit, group check on the superset of footprints).

Measurements (build's own code): seeds 1 to 20, days 1 to 6, every 6 ticks, vehicles within 400 m of the top-speed point: 0 overlaps, 0 vehicles within 0.3 m across and 8 m along of a changing one, 0 groups entering three lanes, smallest gap 8.02 m; changes per seed on days 1 to 6: 0, 10.30, 20.35, 28.40, 37.30, 36.65. Seeds 1 to 100: 0, 10.27, 21.12, 29.25, 37.26, 36.30 (SC-002's ranges hold; day 3 is 0.9 under its upper bound 22).

Diff outside tests, specs and Markdown: about 990 lines added, 53 deleted (one slice).

QA seeds (rules-level; ticks assume a car at top speed from the day's start, `?debug=1&seed=<n>&day=<d>`, `pause()`, Play, step): day 5 seed 5, vehicle 16777679 signals right at tick 43 633 (433 ticks in); day 5 seed 3, vehicle 16777715 signals left from tick 43 800 and is lit 27 m ahead at tick 43 924 when stepped in 5s from the start with the car steered back toward the middle (checked in Chromium by day, at `tod=0.8`, at 390 × 844, and with Reduce effects: lamps and glow on the corners of the signalling side, `renderer.lights` 3, draw calls 156 day / 149 night / 130 reduced at night, no console error); day 2 seed 6, vehicle 155 signals at tick 11 324 (524 in); fog: day 5 seed 6, fog 117 to 135 s (ticks 50 220 to 51 300), vehicle 686 signals at tick 50 896, 27 m ahead of a top-speed car. `race.traffic.upcoming` lists the next signals with `signalAt`.

Unverified: whether the second glow `Points` adds a shader program compared with `main` (same material setup, so it should share the program; `renderer.programs` not compared), the online two-page check (SC-006), the fog screenshot, and touch input (only viewport size was used).

Left for the next step: self-review, then open the PR (title like "feat(traffic): cars and vans signal and change lanes (#110, slice 1/1)"), with Web QA per quickstart.md. Delete this file before opening the PR.
