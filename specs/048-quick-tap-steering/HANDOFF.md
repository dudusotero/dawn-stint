# Handoff: spec 048 build (quick-tap steering and a softer shoulder)

Branch `dudusotero/209-quick-tap-steering`, from `origin/main` c941592. The pull request is not opened (the Coordinator opens it or asks for it).

## Done

- `/speckit-plan`, `/speckit-tasks` and `/speckit-analyze` ran: plan.md, research.md (R1 to R8), data-model.md, contracts/debug-api.md, quickstart.md and tasks.md. Analyze found one HIGH (no determinism test for SC-005) and one MEDIUM (FR-007 smoothness only covered by Web QA); both are fixed by T021 (a determinism test in `tests/core/quick-steering.test.ts`) and T020's Web QA hand-off. A re-run found nothing CRITICAL or HIGH. The Constitution Check passes.
- Code: `src/core/car.ts` (`YAW_RATE_MAX` 45°/s, `LOW_SPEED_STEER`, `RELEASE_RATE`, `SHOULDER_SPEED_SHARE` 0.5, `OFFROAD_SECONDS`, `speedSteerShare`, `turnRate`, `releaseRate`, and `NITRO_EASE_DECELERATION`), `src/input/keyboard.ts` (`STEER_FIRST` 6, `STEER_STEP` 3), `src/core/autopilot.ts` (divides by `turnRate`), `src/main.ts` and `src/debug/api.ts` (the handling snapshot reports the release as a turn on every road).
- **Build finding, a decision recorded in the plan (Complexity Tracking, R4):** on `main` a nitro's end eased the car from 280 km/h back to 200 km/h at the shared off-road rate. At 6.67 m/s² that would take 143 ticks, past spec 033 SC-002's 115. The road's ease therefore keeps 8.67 m/s² as `NITRO_EASE_DECELERATION`; the shoulder and the barrier use the new 6.67 m/s².
- Tests:
  - New: `tests/core/quick-steering.test.ts`, one test per acceptance scenario plus the SC-001 to SC-005 rows, on a straight road built in the test.
  - Rewritten to spec 048: `car.test.ts` (the release turn moves the car under 0.5 m, then it keeps its offset; the shoulder floor is 50%), `snow-handling.test.ts` (the dry release takes 11 ticks; release ticks per cover are 11/11/15/30; the fingerprint is re-recorded), `road-days.test.ts` (22.5°/s and 45°/s) and `keyboard.test.ts` (the ramp is 6, 9, 12, 15).
  - Re-pinned on purpose, never loosened: every seeded tick and address in the achievements, close-passes, carry-over, idle, nitro, officer, contact, day-one, night and online determinism, siren, race-mix, race-sounds, pursuit, pursuer, arrest, arrest-flow, traps, radar-stretch, radar-look, race-start-day, ghost-track, lively, standings and ghost tests. `fixtures/places-race-main.json` is re-recorded.
  - The test drivers (`nitro-helpers` `steerTo`, `trap-seeds` `keepOffset`, `places-race`) divide by `turnRate`.
- Balance (SC-006): `tests/balance/steering-balance.test.ts`; tables in `balance.md`, 12 roads on `main` and on the build. **Note:** the build's table was measured before `NITRO_EASE_DECELERATION` was added. Re-run it: `STEERING_BALANCE=1 STEERING_SEEDS=12 pnpm exec vitest run tests/balance/steering-balance.test.ts` (writes `steering-balance.md`; do not commit that file), then update the build column and summary in `balance.md`.
- Docs:
  - `docs/game-design.md`: FR-002, US6 scenario 5 (line 143), a steering row, and the shoulder at 50%.
  - `CLAUDE.md`: the car's rules and every debug address re-pinned (police, traps, radar, close passes, carry-over, R13, seed 3's crash at 1739).
  - README: nothing to change (it names no numbers).

## State

- `pnpm lint`: passes. `pnpm typecheck`: passes.
- `pnpm test`: every file that failed before passes on its own after the re-pinning. A full run on the final tree was still running at handoff; run `pnpm test` once more first (it takes about 15 minutes here).
- `pnpm build`: not run yet.

## Tasks left in tasks.md

All tasks T001 to T021 are done except:
- the boxes are not ticked yet;
- T017: re-run the build's balance (see the note above);
- T020: the final `pnpm test` and `pnpm build`, then push.

## Next step

1. `pnpm test` and `pnpm build`; fix anything left.
2. Re-run the balance on the build and update `balance.md`.
3. Tick tasks.md, commit, push.
4. Report worker_done (risk tier high), including the release notes below.

## Release notes (for the report)

Steering answers a quick tap at once and the car turns faster (45° a second at top speed, never under 60% of that while moving), then straightens smoothly over a fraction of a second instead of snapping back. The shoulder now slows the car to 100 km/h instead of 70 km/h. Because the barrier shares the shoulder's slowing rate, the barrier also slows the car more gently: from top speed down to its 40 km/h floor takes about 4.8 s instead of 3.7 s. A nitro's end is unchanged.

## For QA

- Render-side smoothness on release: the title drive, the arrest scene, ghosts and camera, also on nitro.
- The race of the day's ghost track size (`daily.saved.chars`).
- The SC-006 balance numbers.
- Phone portrait at 390×664, 393×659, 360×640, 412×732 and 390×844, plus the spec's 1280×720 keyboard run.
- Touch with the brake on each side, on snow and at night.
- One online race with two pages.
