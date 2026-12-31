# Implementation Plan: The end of a race says why

**Branch**: `050-race-end-reason-impl` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/050-race-end-reason/spec.md` (issue #211, merged as 464ebf1), the Code Reviewer's notes on PR #223 (review 6570792295, Verdict PASS on f867f15, four inline notes and two in the body), spec 049's build (merged as 722834a), and one extra task from the Coordinator for the same branch: spec 049's tip box, count and goal 8 px below the top of the safe area wherever they fit (research R14).

## Summary

Presentation only; no file under `src/core/` changes. During the player's own pursuit the fine notice's place beside the scoreboard shows "Police! Don't crash: {s}", {s} the whole seconds left, in a box sized once for "15", fading in over 200 ms (at once with Reduce effects), turning into "You got away!" in the same box on the `end` tick; a fine's written notice or "Radar: OK" during the pursuit takes a second place clear of it, or waits where there is none (`ui/fine-layout.ts`, `ui/fine-dom.ts`). Spec 049's nitro and quick messages tips are not due during a pursuit (`ui/tips.ts`). A new pure module `ui/end-reason.ts` gives the ended race's reason (`pursuit`, `officer`, `target` with {n} and {d}) and its tip (`pursuit`, `trap`, `crashes`, `nitro`, `close` or none), with the last day's crash count kept beside the race in `main.ts`. The result panel gains the reason and the tip: stacked in the panel where they fit (the buttons in one row at 844 × 390), else in a column beside the rows on the 280-to-331 px high screens, where the tip may be left out (`ui/menu-layout.ts`, `ui/result-dom.ts`). "New best!" needs a best before the race. Online, the out notice carries the reason and the tip and stays 8 s with a tip; spec 047's last-player line waits for the arrest scene, keeps clear of the out notice and takes a box of its own text's measured size (`ui/online-layout.ts`, `ui/watch-dom.ts`, `ui/online-lines-dom.ts`).

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: none added.

**Storage**: unchanged. `dawn-stint.best` keeps its format; the first result is still saved, only the "New best!" flag changes (FR-005).

**Testing**: Vitest for the pure modules and layouts (SC-001 to SC-004), one test per acceptance scenario; Web QA on the production build (SC-005, SC-006, [quickstart.md](./quickstart.md)).

**Target Platform**: current desktop and mobile browsers.

**Project Type**: static web game with its minimal relay (the relay is not touched).

**Performance Goals**: per tick, one comparison for the crash count beside the race; per frame, the pursuit notice's place found with the fine notice's present search (a few dozen rectangle tests), its second place only while one shows; nothing created per frame (the notice elements are made once).

**Constraints**: no rule, `RaceState`, status, away state, protocol or saved format changes; every string in both languages; the horizon line never covered (the notices stay under it); no new asset or sound.

**Scale/Scope**: about 900 changed lines outside tests, docs and generated files (estimate: `main.ts` 200, `end-reason.ts` 110, `fine-layout.ts` and `fine-dom.ts` 130, `menu-layout.ts` 70, `result-dom.ts` 60, `online-layout.ts` 60, `online-lines-dom.ts` 40, `watch-dom.ts` and `format.ts` 40, `tips.ts` 20, `start-layout.ts` 10, `text.ts` 30, `debug/api.ts` 70, `style.css` 60), about 700 in `tests/`. **One slice.**

## The reviewer's notes, settled

| Note (review 6570792295) | Settled by |
|---|---|
| The 8 s out notice and spec 047's last-player line show together on a busted page from the end of the scene; neither avoids the other | research R11: the line's avoid list gains the out notice's drawn rectangle (the line moves or, with no clear place, is not drawn until the notice goes) |
| The 8 s notice delays an online achievement notice and the touch Menu (the watching bar) for up to 8 s; Esc still works | research R10: accepted and stated, as the owner's 8 s implies; the race menu by Esc or P (spec 023) works throughout; the standings end the notice at once |
| FR-001 needs the pursuit notice clear of spec 049's tips at all eleven sizes, including 740 × 280 and 640 × 280, which spec 049's fixture lacks | research R5 and R13: the two sizes are measured on the build and added to `tests/ui/fixtures/online-lines-screens.json`; the notice avoids the tip's box (its check is the same box); where no second place is clear the fine notice waits (the reviewer's fallback), the pursuit notice never does |
| FR-004's "buttons beside the panel as spec 044's low result does" is a slip (spec 044 puts them in one row under the panel) | research R8: 844 × 390 takes spec 044's one-row buttons (the panel then fits the reason and the tip stacked); the 280-to-331 px screens keep the one row and put the reason and the tip in a column beside the rows |
| FR-002 also refines spec 049 FR-003 (a tip not yet done returns once control comes back after a crash, and a pursuit starts on a crash tick) | research R6: the pursuit rule is checked before the control rule, so a nitro or quick tip on screen goes on the hit tick even though that tick takes control away, and nothing brings it back before `end`; this refines spec 049 FR-003 and FR-004 |
| Spec 049's count and goal (ticks 0 to 209) are not in FR-001's avoid list | Later (not built): a police hit needs a crash before tick 210, and spec 049 keeps the start clear (spec 005 FR-002) |

## Constitution Check

*GATE: passed before Phase 0; re-checked after Phase 1.*

- I. Simplicity: no new screen, menu, dependency or setting; one notice in an existing place, two lines in existing panels. Pass.
- II. Original content: original texts in both languages; no third-party asset or sound. Pass.
- III. Deterministic core: no file in `src/core/` changes; the reason, the tip, the crash count and the notice's seconds are pure functions of race states and the drawn tick, outside the core, unit-tested; nothing depends on screen size or frame rate in the rules. Pass.
- IV. Spec-driven factory: spec merged (#223) with a PASS; `docs/game-design.md` FR-004 and FR-033 gain detail without changing a decision (the arrest scene of 3 to 5 s unchanged); the Coordinator's extra task (R14) is a placement detail of spec 049's tips that changes no decision. Pass.
- V. Proof of done: unit tests for SC-001 to SC-004, Web QA for SC-005 and SC-006; label `ui`. Pass.
- VI. Proportionate rigor: 8 FRs and 6 SCs; the count-and-goal overlap with a pursuit goes to Later; one test per acceptance scenario. Pass.
- VII. Desktop and touch: the notice, the panel and the out notice are laid out at the eleven sizes with touch buttons on either side; nothing per frame grows. Pass.
- VIII. Living horizon: every new text stays under the horizon line (the notice 8 px under it, the panel and the out notice as today); the result panel covers what it covered before. Pass.

Re-checked after design: no violation. Complexity Tracking is empty.

## Risk

No file under `src/core/`, the fixed-tick loop (`src/loop.ts`), the collisions or the overtake count, the saved formats, the relay or the protocol changes. `main.ts`'s `saveIfBest` keeps saving exactly as before; only the flag it sets for the "New best!" text changes. Presentation and layout only.

## Project Structure

### Documentation (this feature)

```text
specs/050-race-end-reason/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (Web QA guide)
├── contracts/
│   └── debug-api.md     # Phase 1 (snapshot additions)
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/ui/end-reason.ts        # new, pure: endReason, endTip, crash count, wrap estimate, longest texts
src/ui/fine-layout.ts       # policeNotices (main + second), pursuitSeconds, fineSpot (null when none)
src/ui/fine-dom.ts          # the main notice's fixed box and fade; a second element
src/ui/tips.ts              # FR-002: nitro and quick not due during a pursuit
src/ui/start-layout.ts      # R14: 8 px under the safe area's top where it fits
src/ui/menu-layout.ts       # result panel: reason and tip lines, `side` column
src/ui/result-dom.ts        # reason and tip elements, side box, left-out flag
src/ui/online-layout.ts     # noticeLayout with reason and tip, missing line by measured ems
src/ui/online-lines-dom.ts  # measured widths, scene wait handled by main
src/ui/watch-dom.ts         # out notice's reason and tip lines
src/ui/format.ts            # noticeTexts gains reason and tip
src/ui/text.ts              # the new strings, EN and PT
src/main.ts                 # wiring: crash count, notices, result, best flag, online notice, line
src/debug/api.ts            # snapshot types (contracts/debug-api.md)
src/style.css               # the notice's fade and tabular digits, the panel's reason and tip
tests/ui/end-reason.test.ts, tests/ui/pursuit-notice.test.ts, tests/ui/result-reason-layout.test.ts,
tests/ui/tips.test.ts (added cases), tests/ui/online-lines.test.ts (added cases),
tests/ui/best-flag.test.ts, tests/ui/start-layout.test.ts (R14), tests/core/end-addresses.test.ts
```

**Structure Decision**: the existing single project; every change is in `src/ui/`, `src/main.ts`, `src/debug/` and `src/style.css`.

## Complexity Tracking

Empty: no violation to justify.
