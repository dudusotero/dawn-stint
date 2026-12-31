# Research: spec 056

## R1. Where the board's speed comes from

- Decision: `updateScoreboard` (`src/main.ts`) is the only reader of the board's speed (`scoreboardTexts`); it is given `boardRace(loop.state(), loop.arrest(), watch !== null)`.
- Rationale: the race state stays frozen at the busting tick (spec 028 FR-005); the loop's arrest scene holds the drawn car at its latest stepped scene tick. The radar warning is off on an ended race or a scene, and the result, best, achievements, daily record and net read the race state, so nothing else changes.
- Alternatives considered: a speed override argument to `scoreboardTexts` (more call sites changed for the same effect).

## R2. The scene's speeds

- Decision: SC-001 is tested by replaying the scenes with `tests/render/arrest-helpers.ts`: seed 55, busted at 999, scene 175 → 0 km/h, at most 2 km/h a tick, 0 from `stop` 120 to 180, one 60 at scene tick 79; `day=2&seed=5`, busted at 12 999, 100 → 0 km/h.
- Rationale: the same numbers as the spec's measure and the second review's replay.

## R3. SC-003's driver and runs

- Decision: a Playwright script run in real time on the production build (`vite preview`), a fresh context (empty storage), Chromium with `--use-angle=d3d11`; touch turned on by a first tap at the phone sizes (keys at 1280 × 720). It steers with the arrow keys toward a target lane centre (±0.4 m dead band), changes lane when a slower vehicle is within 45 m ahead and an adjacent lane is free, brakes only when a slower vehicle is within 14 m ahead in its path, never presses the nitro. It samples `snapshot().tips.shown` about 240 times from tick 1 216 to 5 401 (the nitro tip shows by tick 860 to 914 in every run). A change of place is a sample whose rect differs from the same tip's last shown sample; its cause is the old rect within 4 px of the sun's or moon's disc or of a notice's rect. The script stays out of the repository (as the issue's), its rules are written here.
- Rationale: names the driver the spec review asked for; `main` (the code of `0d34af2`) and the build are run with it.
- Alternatives considered: `step()`-accelerated runs, rejected: the achievement notice then stays on screen and pushes the tip.

## R4. The order of the passes

- Decision: one-line shapes in the three calm passes before wrapped shapes (plan D6).
- Rationale: measured with R3's driver: wrapped shapes allowed in the calm passes gave 4 changes of place at 412 × 732 (cap 3); one-line only gave 11 at 360 × 640; the hybrid meets both caps (results in the PR).

## R5. The same-frame notice

- Decision: a second `updateStart()` after `updateAward()` in the frame (plan D4).
- Rationale: the first review's note (a); `updateStart` is key-cached, so an unchanged frame costs a comparison.
