# Handover: spec 039 build (close passes charge the nitro)

Branch `feat/039-close-pass-nitro`. The first worker stopped at the context budget. `pnpm lint`, `pnpm typecheck` and `pnpm test` (1797 passed) pass on this commit; `pnpm build` was not run yet.

## Done

- Plan docs: `plan.md` (decisions D1 to D17, review notes settled, Constitution Check), `research.md`, `data-model.md`, `contracts/debug-api.md`, `quickstart.md`, `tasks.md`. `/speckit-analyze` ran once: its HIGH finding (missing data-model citations in the tasks) and two MEDIUM ones were fixed in `tasks.md`; the re-check found no CRITICAL or HIGH.
- T002 `src/core/close-passes.ts`: `CLOSE_GAP`, `CLOSE_PER_NITRO`, `createClose`, `gapAcross`, `closeStep`, `chargeClose` (plan D2, D4).
- T003 `src/core/race.ts`: `RaceState.close`, `RaceOptions.closeMarks`, `closeStep` before `updateOvertakes` (it reads the sides before the tick), `chargeClose` after `passTraps` and before the sunrise check (plan D3).
- T004 `src/net/ghost.ts` `awayRace` keeps `close`.
- T005 `tests/core/close-passes.test.ts` (23 tests): 0.49 vs 0.51 m, the touch, the nitro speed, the stretch forgotten when the vehicle gets ahead again, being overtaken, lane change, charging with 0/1/2 kept, several on one tick, canister first, all six quick addresses from the spec (they reproduce exactly: d1 s15 1914 right truck, d1 s48 1037 left truck, d1 s21 462 left van, d2 s9 11 713 right van, d2 s31 13 506 left van in a lane change, d2 s5 12 612 right car), seed 21 with 4 marks adds a nitro at 462, a police car out of the race (seed 55) and the trap car (d2 s1) never count, crashes and a sunrise keep the marks (seed 3), determinism and a JSON round trip mid-race.
- T021, T022 `src/net/protocol.ts` `isCloseState` in `isAwayState` (exact keys, bounds, sorted ids); tests in `tests/net/protocol.test.ts` and `tests/net/ghost.test.ts`.
- Part of T019: `src/core/achievements.ts` has the three ids, `WEAVE_NEEDED`/`WEAVE_TICKS`/`NERVES_NEEDED`, `Tracking.weave`, `closeDay`, `steady` and the earning rules (plan D5); `src/ui/text.ts` has the names and conditions in both languages plus `closeAria` and `closeWord`; the two tests that pinned 20 achievements now pin 23. T018 (`tests/core/achievements-close.test.ts`) is NOT written yet, so the earning rules are untested.

## Left, in tasks.md order

- T006 swell test; T007 marks test; T007b look test; T008 word layout test.
- T009 to T017: the marks view and fill, format/aria, scoreboard DOM and CSS slot, `close-look.ts`, word layout and DOM, streak mesh and pose, the audio swell and events, `main.ts` wiring, `?close` flag and the snapshot.
- T018 the achievements test; T020 the snapshot's progress block.
- T023, T024 the owner's strip notes (plan D15, D16).
- T025 the balance test and `balance.md` (SC-004 table); T026 docs (game design FR-007 and FR-037, README, CLAUDE.md); T027 quickstart addresses (the ticks above are confirmed); T028 full checks, build, browser check, push.

## Decisions on the review notes and the owner's notes (see plan.md)

- Same-tick order: canister, radar, then close passes, each checking the room; charged after `passTraps` and before the sunrise check (D3).
- "Must not grow" reference: the board on `main` with two tanks and "FULL" / "CHEIO" in the same language; the marks share a one-cell grid slot with the label, so the board is exactly that wide (D6).
- Reduce effects' fifth mark: the spec's 12 lit ticks, then dark at once (D7).
- Both sides at 844 × 390 with touch: checked in the layout test on both sides and both brake sides; the joystick ring is not a touch button to avoid (D9).
- Swell peak: 0.5 stands; the test checks at least 1.5 dB and no clipping (D12).
- Owner note 1: `touchArea.pause` (the menu button) goes into the strips' avoid list while touch is on, with a layout test at the upright sizes for both strips (D15).
- Owner note 2: the photo and the written notice go only into the strips' list (`stripsAvoid()`), not into `markerAvoid()`/`quickPlace` (D16).

## Notes

- Python edits on Windows: open files with `newline=''` or the file gets CRLF (Prettier fixes it).
- Vitest hides `console.log` unless run with `--silent=false`.
