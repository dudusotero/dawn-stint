# Implementation Plan: The speed falls to zero in the arrest scene, and the first race's tips stay off the screen's sides

**Branch**: `dudusotero/dawn-249-arrest-tips` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only, one slice. (1) During the arrest scene the scoreboard is written from the frozen race state with one field replaced: the car's speed becomes the scene car's speed at its latest stepped scene tick (`boardRace` in the new pure `src/ui/arrest-board.ts`, called by `updateScoreboard` in `main.ts`). (2) A tip shown alone (no count, no goal) is kept at its rectangle and size while its place is clear and 8 px in from both sides of the safe area; otherwise it is placed afresh in passes that prefer a lasting place: 8 px from the sides, 8 px under the top and 40, then 20, then 10 px more clearance from the sun's and moon's discs, one-line shapes first, then wrapped shapes; then 8 px from the sides with spec 049's clearance and spec 050's top rule (R14); only then (and never above the car's sweep) against a side (`src/ui/start-layout.ts`). The build starts from the owner's assistant's tested commit (cherry-picked without conflict onto `main` at `0d34af2`), which this plan reviews, tests and documents.

No rule, race state, save data, network message, achievement or player-facing string changes; `src/core/` is untouched.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency.

**Storage**: unchanged.

**Testing**: Vitest. `tests/ui/arrest-board.test.ts` (SC-001, the scenes replayed with `tests/render/arrest-helpers.ts`), `tests/ui/start-layout-sides.test.ts` (SC-002: FR-005 to FR-008 at the nine sizes, both languages, the brake on each side, the discs over a day; AS-3, AS-4 and FR-007's sweep), `tests/ui/start-screens.ts` (the screen helpers shared with `tests/ui/start-layout.test.ts`, which keeps passing unchanged in substance). SC-003's runs by hand with a named driver (research R3); Web QA covers SC-004 and SC-005.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game; the relay is untouched.

**Performance Goals**: no allocation added per frame beyond one small object while the scene runs; the second `updateStart()` per frame compares its key and returns when nothing changed.

**Constraints**: `SIDE_GAP_PX` 8 and `CALM_DISC_PX` 40 are named constants; the count and goal branch of `layoutIn` is unchanged.

**Scale/Scope**: about 130 changed lines outside tests and docs. One slice, `Risk: normal`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The board's speed | `boardRace(race, scene, watching)`: with a scene and not watching, a copy of the race with `car.speed` = the scene car's speed; else the race as given. `updateScoreboard` passes `loop.arrest()` (the scene at its latest stepped tick, the `police.scene.car` of the snapshot). | FR-001 to FR-004. The scene starts in the same `tick()` call that steps the busting tick (`src/loop.ts`), so the first frame already reads 175 at seed 55. Rejected: writing the speed into the race state (constitution III, FR-003). |
| D2. Skip and `?race=1` | Nothing extra: `skipArrest` only sets `over` and keeps the scene's car, so the board keeps the last speed until the result covers it; with `?race=1` the scene's last picture keeps 0 km/h. | FR-004. |
| D3. Online | The busted page runs the scene on the room's clock and then watches; while watching `boardRace` returns the watched race. A hidden page's scene catches up with the room's clock when shown, so the board jumps to the caught-up speed; accepted (spec review note). An online busted winner (`won`) gets no scene today (`onOwnEnd` holds the picture), so its board keeps the race's speed under the standings; kept as today, out of scope (first review note c). | FR-004; the spec does not ask to add a scene. |
| D4. Same-frame notice (first review note a) | `main.ts` calls `updateStart()` a second time after `updateAward()`, so a notice placed on a frame moves the tip on that frame (AS-4). | The first call reads the previous frame's notice; the second is cheap (key-cached). Rejected: reordering the updates, which would move the notice's own wait on the count and goal (spec 049). |
| D5. The kept place | Kept when the tip's box of the same width and height is still among the boxes of the current sizes and shapes, its place is 8 px in from both sides, and `clearSpot` at that exact place still finds it clear (a size, never a whole rect, is passed). | FR-006. A place nearer a side is never kept (Clarification). |
| D6. The search passes | In order: sides 8 px, top 8 px, discs + 40 / 20 / 10 px, one-line shapes; the same three with wrapped shapes; sides 8 px with today's clearance and R14's top rule; against a side (gap 0) only when `area.upper` is undefined, so above the car's sweep the whole area is tried with the 8 px first. Each pass tries every size and shape from largest to smallest. | FR-005, FR-007 and the issue's hint. One-line before wrapped: with wrapped shapes in the calm passes everywhere, 412 × 732 gave 4 changes of place (over the cap of 3); with one-line only, 360 × 640 gave 11. |
| D7. The top 8 px (second review note 2) | Kept in the calm passes (the issue's hint "with the sides and the top 8 px in"); the fallback pass keeps R14's rule as today. | Simplest reading of the issue; the spec says "where it fits (R14)" for today's top. |
| D8. Counting changes (second review notes 3 and 4) | A change of place is a sample whose rectangle differs from the same tip's last shown sample, so a tip hidden by a notice or the pursuit and shown again elsewhere counts as a change (none was hidden in the runs). "The nitro tip on screen from tick 1 216" is read as shown by tick 1 216, sampled from 1 216 to 5 401. | SC-003. |
| D9. SC-003's driver (first review note b, second review note 1) | Named in research R3; both `main` and the build are run with it at 390 × 664 seed 7 and 412 × 732 seed 21, and the build at the five other sizes; every change of place names what took the place. | Commit `b31ea01` is not in the repository; the caps apply to the build with this driver. |
| D10. Sizes 740 × 280 and 640 × 280 (first review note d) | Not in the unit sweep, as spec 049's tests leave them out (the fixture's filter); the tip there follows the same passes. Listed under Later for a quick look. | Spec 049 FR-008's nine sizes are the spec's list. |
| D11. SC-004 by tick (first review note e) | The unit test compares the board with the scene car per scene tick; Web QA compares per sampled frame with `police.scene.car.speed` × 5 rounded. | A frame may step several ticks. |
| D12. Officer scenes that rise (second review note 5) | No work: the Clarifications say the board follows the drawn car, rising with it in a roll-past bump. | FR-001. |
| D13. Docs | `docs/game-design.md` (the arrest scene's row: the board's speed falls with the car; the tips: 8 px from the sides, stay put until a disc or a notice takes the place), `README.md` where it describes the tips and the busted scene, `CLAUDE.md` (the tips' place in `src/ui/`, the board in the arrest paragraph). | FR-008. |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No screen, string, dependency or service; one pure helper and a reordered search. | Pass |
| II. Original content | No asset. | Pass |
| III. Deterministic core | `src/core/` untouched; the board reads the drawn scene, never the rules; the race state, result, best, achievements and online messages unchanged. | Pass |
| IV. Spec-driven | Issue #249, spec 056 merged (#250); `docs/game-design.md` updated, no recorded decision changed. | Pass |
| V. Proof of Done | Unit tests per acceptance scenario; Web QA for SC-004 and SC-005 (label `ui`). | Pass |
| VI. Proportionate rigor | 8 FRs, 6 SCs, one slice. | Pass |
| VII. Desktop and touch | Same sizes, both inputs; the tip still clears the touch buttons. | Pass |
| VIII. Living horizon | The tip never covers the horizon or the discs; nothing drawn of the sky changes. | Pass |

Post-design re-check: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/056-arrest-speed-tips/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
├── checklists/
└── tasks.md
```

### Source Code (repository root)

```text
src/ui/arrest-board.ts     # pure: boardRace
src/ui/start-layout.ts     # tip alone: kept place 8 px in, lasting-place passes (SIDE_GAP_PX, CALM_DISC_PX)
src/main.ts                # updateScoreboard uses boardRace; second updateStart after updateAward
tests/ui/arrest-board.test.ts, tests/ui/start-layout-sides.test.ts, tests/ui/start-screens.ts, tests/ui/start-layout.test.ts
docs/game-design.md, README.md, CLAUDE.md
```

**Structure Decision**: the existing UI layer; no new folder.

## Complexity Tracking

None.
