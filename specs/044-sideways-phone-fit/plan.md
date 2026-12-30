# Implementation Plan: Every screen fits a phone held sideways

**Branch**: `dudusotero/feat-044-sideways-phone-fit` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/044-sideways-phone-fit/spec.md` (issue #190), the owner's agent's ready patch for the low screens (`dawn-stint-190-telas-baixas-v0.32.0-2.patch`, the second version, 12 files, +374/−66, applies on `main` fd1b7e2), and the Code Reviewer's notes on the spec PR #196 (two rounds).

## Summary

A layout fix, presentation only, for windows as low as a phone held sideways under the browser's bar (about 800 × 280). The owner's agent already wrote it as a patch with tests: the scoreboard falls back to a bottom corner beside the car (`src/ui/scoreboard-layout.ts`), the pause and its question go to two rows (`pauseLayout` in `src/ui/menu-layout.ts`), the options drop the logo where it has less than 32 px (`menu-layout.ts`, `menu-dom.ts`), the result's buttons share one row under a taller panel (`menu-layout.ts`, a shared `sharedRow` helper also used by the title's last row), the first tip stands beside the touch buttons' column (`src/ui/tips.ts`, `touchColumn()` in `src/main.ts`), the landscape achievement notice moves beside the touch buttons where they reach its row (`awardLayout` in `src/ui/award.ts`) and the achievements' rows grow with a second line (`src/ui/achievements-dom.ts`, `src/style.css`). The build applies the patch first, as it is, then closes the gaps the spec and the reviews found beyond it: the result panel's 3 missing pixels at 280 px high, the logo against a highlighted button at 667 × 331 and 568 × 320, the tip against the scoreboard, the notices against the scoreboard in its new corner, one test per acceptance scenario at the spec's sizes, and the docs. No rule, no text, no dependency, nothing in `src/core/`.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, asset, sound or string.

**Storage**: none changed.

**Testing**: Vitest on the pure layouts: `tests/ui/scoreboard-layout.test.ts`, `tests/ui/menu-layout.test.ts`, `tests/ui/tips.test.ts`, `tests/ui/award.test.ts` (the patch's tests, extended to the spec's sizes), plus one new `describe` for the notices against the board in its new corner (in `tests/ui/fine-layout.test.ts` or `tests/ui/photo-layout.test.ts`, whichever exists). Web QA by touch on the production build for the DOM-only points (the achievements' rows, the real font widths, the turn of the phone).

**Target Platform**: current desktop and mobile browsers (constitution).

**Project Type**: static web game (the relay is untouched).

**Performance Goals**: layouts run on resize and when their inputs change, as today; `touchColumn()` is three rects' min/max. No per-frame allocation added.

**Constraints**: presentation only (constitution III): no file under `src/core/` changes; the horizon stays on the race screen (VIII); buttons at least 48 px high (VII, design line 445); English and Portuguese labels whole; every layout at 1280 × 720, 844 × 390, 740 × 360, 390 × 664, 360 × 640 and 320 × 568 unchanged (SC-004), the achievements' two-line rows excepted.

**Scale/Scope**: the patch is +374/−66 lines, about 270 of them in `src/` and the rest in `tests/`; the remaining work adds about 60 lines in `src/` and 200 in `tests/`, about 30 in docs. One slice (well under the owner's ~1 500-line threshold).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Base | T001 applies the patch with `git apply --index` on the feature branch (from `main` fd1b7e2) before anything else, and runs the four checks. Where the spec and the patch disagree, the patch wins; research R2 lists each point and the spec text it changes. | The owner's instruction for this issue. Rejected: re-deriving the layouts from the spec. |
| D2. Scoreboard | The patch's rule: today's places first; when none is clear at or below the sweep's top even at the minimums, the first place clear of the safe area's edges, the sweep and the brake, at the smallest step, which on a landscape window is the bottom corner away from the touch buttons' column (bottom left first with touch off). The pause and nitro buttons sit above the brake on its side, so the opposite corner clears them too; T003 and T004 assert it. | FR-001, SC-002. The patch already does it; only the spec's sizes (740 × 280, 640 × 280, 667 × 331) and the column are untested. |
| D3. Notices vs the board | The award notice against the pause button with the brake on the right (the reviewer's note: 48 × 35 px at 640 × 280, 48 × 11 px at 667 × 331) is fixed by the patch's `awardLayout`: on a landscape window it moves beside the touch buttons in `avoid` where they reach its row, else keeps today's place; its tests cover 800 × 280, 740 × 280, 667 × 331 and 640 × 280 with the brake on both sides. `awardLayout`, `fineLayout` and `photoLayout` already take the board's rect among what they avoid. T007 tests the notices against the board in its new corner at 640 × 280 (US1 AS4), the one thing the patch does not test; a failure is fixed in the layout that fails, not by moving the board. The radar warning is in the sky (spec 037) and never reaches the bottom corner; T007 checks it too. | FR-001, FR-007, US1 AS4, review note 2. |
| D4. Pause | The patch's two rows, on a landscape window only: Resume across the first row (as wide as the second row, 300 px today), Options and Give up halves of the second; the question's Back and Give up halves of the first, so the pause's Give up place stays empty. Keys and highlight order unchanged (the screen machine's item order is untouched). | FR-002, SC-006. Portrait never reaches it at any listed size (R2 P1). |
| D5. Options | The patch's rule (logo left out under 32 px of room), plus T009 and T010: the logo must also be clear of every button at its highlighted pose (`buttonPose`: 6 px lift, −3° tilt). Where it is not (the reviewer measured 161 px² at 667 × 331 and 239 px² at 568 × 320 on `main`), the logo's room is reduced by the highlight's rise (the lift plus half the widest button's width × sin 3°, a constant computed once in `menu-layout.ts`) before the 32 px test. | FR-003, review note 1. A logo over a highlighted button is the issue's own complaint. |
| D6. Result | The patch's row: on a landscape window whose two-row column leaves the panel less than its lines at the 16 px minimum text (FR-004's trigger read at `MIN_TEXT_PX`, so 844 × 390, 231 px for 231 px at 19 px, keeps two rows), the buttons share one row as wide as the panel, each as wide as its label asks at the largest font that fits all of them (up to the column's font), the spare shared equally. At 280 px high this leaves the panel 196 px for 199 px of content; T013 trims it by giving the low layout's panel `PANEL_PAD_PX − 2` (10 px) of vertical padding, returned by the layout (`panelPad`) and written by `result-dom.ts` over the CSS's fixed 12 px, so 10.9 × 16 + 20 = 194.4 ≤ 196, and drops the patch test's 4 px tolerance. The gap between the panel and the row stays 12 px, the highlighted button's rise; T012 checks the highlighted row against the panel's last text line (not its padding), the 2 px overlap the reviewer measured at 800 × 280 on `main` being padding. | FR-004, SC-003, review round 2. Rejected: equal thirds (spec Clarification Q1): 132 px each of a 420 px panel cannot hold "Correr de novo" (about 168 px) or "Compartilhar" (about 147 px) at 16 px; the patch's label-sized widths can. Rejected: trimming the 12 px gap, which the highlight's lift needs. |
| D7. Tip | The patch's rule (beside the column on the middle side when the column reaches the tip's first line, narrowed, wrapping at 18 px). T005 adds the scoreboard: at 640 × 280 the board is in the corner on the tip's side, so the tip's box (its height from its wrapped lines) must end above the board's top; if it does not, `tipLayout` takes the board's rect too and narrows to stay clear of it sideways (the board's corner is the far side from the column, so `to` becomes the board's left minus the edge when they share rows). | US1 AS3. The patch does not see the board. |
| D8. Achievements | The patch's CSS only (`max-content` rows, `min-height: var(--row-px)`), checked by Web QA at 360 × 640, 320 × 568 and 640 × 280 in Portuguese (the growth is the browser's line breaking, which no pure test can see). | FR-006, US3 AS3. |
| D9. Turning the phone | No code: the loop is clock-driven and `onScreenChange` (the resize handler) already lays everything out again; the reviewer measured FR-008 holding on `main`. Turning the phone releases the held joystick and brake (specs 006 and 040), which is expected and not a failure of FR-008: Web QA checks the tick, the status, the pause and the highlight, never a held finger. | FR-008, US4, review round 2. |
| D10. Debug API | No new field (contracts/debug-api.md): `scoreboard.rect`, `menu.buttons` (rects, highlight), `menu.logo` (null when not drawn, which the patch already reports from the element's `hidden`), `tip`, `touch` (`brake`, `pause`, `nitro`), `achievements.list.rows`, `fineNotice`, `photo`, `radarSign`, `achievements.notice`, `race.tick`, `race.status` and `race.playerPaused` cover every scenario. | Simplicity (I). |
| D11. Horizon line at 280 px | Not changed: at 800 × 280 the horizon line is at y 49; the compact radar warning stands in the sky by design (spec 037) and the touch pause button (spec 017, y 44 to 92) reaches 5 px above the line; the spec's assumption keeps every touch button in place and the horizon stays visible above both. Recorded here as the reviewer asked; not a product decision this issue needs. | Review note 5. |
| D12. Docs | `docs/game-design.md` line 13 and line 77 name the desert's flat-topped mountains (mesas) and the city's skyline beside the countryside and the coast (design FR-072); line 445 adds that every screen also fits a phone held sideways down to 280 px high (800 × 280, 640 × 280). `CLAUDE.md`: the Web QA line adds the sideways sizes (800 × 280, 740 × 280, 640 × 280, 667 × 331) and the architecture notes name the scoreboard's low corner, the two-row pause, the options without logo, the result's one row and the tip beside the column. | Spec delivery note; coordinator's task. |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
|---|---|
| I. Simplicity | Pass: no new screen, dependency, string or service; the patch's `sharedRow` removes a duplicate. |
| II. Original content | Pass: no content added. |
| III. Deterministic core | Pass: nothing in `src/core/`; layouts depend on the window, the safe area and the language only. |
| IV. Spec-driven | Pass: issue #190 → spec 044 (merged, reviewed PASS) → this plan; the design document gains detail (D12) without changing a decision. |
| V. Proof of done | Pass: CI checks, unit tests per scenario, Web QA by touch at the spec's sizes (label `ui`). |
| VI. Proportionate rigor | Pass: one test per acceptance scenario (12 scenarios: 9 unit-tested in pure layouts, 3 by Web QA), no extra cases; review notes folded in, no follow-up PRs. |
| VII. Desktop and touch | Pass: the point of the feature; buttons stay at least 48 px. |
| VIII. Living horizon | Pass: the race screen's horizon is untouched; the pause, options and result are menus over a held race, as today (D11 notes the existing touch pause button). |

Post-design re-check: unchanged, pass. No complexity to track.

## Project Structure

### Documentation (this feature)

```text
specs/044-sideways-phone-fit/
├── spec.md
├── plan.md              # this file
├── research.md          # R1–R6: the patch, its disagreements with the spec, the review notes
├── data-model.md        # the layouts' inputs and outputs (no state)
├── quickstart.md        # Web QA run guide at the spec's sizes
├── contracts/
│   └── debug-api.md     # no new field; what each scenario reads
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── main.ts                  # patch: touchColumn() for the tip
├── style.css                # patch: achievements row min-height
└── ui/
    ├── scoreboard-layout.ts # patch: the low corner
    ├── menu-layout.ts       # patch: two-row pause, options without logo, result row, sharedRow; T010/T013 trims
    ├── menu-dom.ts          # patch: logo hidden with the layout
    ├── tips.ts              # patch: beside the column; T006 the board (if T005 fails)
    ├── achievements-dom.ts  # patch: max-content rows
    ├── award.ts             # patch: beside the touch buttons in a low window
    └── fine-layout.ts / photo-layout.ts   # only if T007 fails
tests/ui/
├── scoreboard-layout.test.ts
├── menu-layout.test.ts
├── tips.test.ts
├── award.test.ts
└── (fine-layout or photo-layout test)
docs/game-design.md, CLAUDE.md
```

**Structure Decision**: the existing single project; every change is in `src/ui/` and `src/main.ts`, every test in `tests/ui/`.

## Complexity Tracking

None.
