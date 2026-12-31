# Implementation Plan: A first race that teaches itself

**Branch**: `049-plan` (build: `dudusotero/049-first-race-teaches`) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/049-first-race-teaches/spec.md` (issue #210, merged as e83e6c8), the Code Reviewer's notes on PR #221 (review 6570619513, Verdict PASS on 9af9609), and the owner-side correction on issue #210 of 2026-12-31 (comment 8245156892, with the issue's text updated above it), which changes four points of the merged spec; an amendment PR for the spec follows. Where the spec and that comment differ, this plan and `tasks.md` follow the comment (see "Spec statements this plan overrides").

## Summary

Every race that starts at tick 0 with a target starts rolling: the core creates the car at 30 m/s (150 km/h shown) and caps it at that speed on the road on the steps to ticks 1 to 180 (the count), drops nitro presses then and keeps an online race's idle count at 0, all derived from the tick and the day with no new state (`src/core/count.ts`, `car.ts`, `race.ts`, `idle.ts`). The day targets become one table, 40, 60, 80, 100, 120, 135, 150, then 150 (`days.ts`). On screen, "3", "2", "1", "Go!" and the day's goal show over the sky or beside the road and the goal shrinks into the scoreboard (`ui/count.ts`, `ui/count-dom.ts`, `ui/start-layout.ts`), timed by the drawn race tick; Play's press starts the race ticking under the crossfade and camera move. Spec 007's two timed tips are replaced by four tips that wait (steer, brake, nitro after 5 overtakes, and online the quick messages for at most 8 s), a pure per-page state stepped beside the race and drawn with keycaps or the touch controls' look (`ui/tips.ts`, `ui/tips-dom.ts`). The online start loses its wall-clock countdown: the relay starts the race at the press and the protocol goes to 49 (`net/room.ts`, `net/protocol.ts`, `net/session.ts`, `worker/room-object.ts`). The race of the day's record goes to format 2, dropping a format 1 record once.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: none added (Three.js, Vite, Vitest, Playwright dev only, as before).

**Storage**: `dawn-stint.daily` written as format 2 with the same fields (a format 1 record reads as none, once). Nothing else saved changes; the tips' done set lives in the page only.

**Testing**: Vitest for the rules, the room, the tips, the layout and the store (SC-001 to SC-003, SC-005); a by-hand balance test (SC-004); Web QA with real pages over `pnpm preview` and `pnpm preview:online` (SC-006, [quickstart.md](./quickstart.md)).

**Target Platform**: current desktop and mobile browsers; the relay in the same Cloudflare Worker as today.

**Project Type**: static web game with its minimal relay.

**Performance Goals**: per tick, one comparison for the count and, while tips are due, one scan of the vehicles within 80 m ahead for the brake tip (already listed by `trafficBetween` for the count); per frame, the count's and the tips' layout search only while they show and on resize (spec 047's `clearSpot` grid, a few thousand rectangle tests), nothing created per frame.

**Constraints**: deterministic core (constitution III); the traffic and spec 011's day-one fingerprints bit-identical; no new field in `RaceState`, the status or the away state; the title drive and `?day` starts unchanged; every string in both languages; the horizon line never covered (constitution VIII); no new asset or sound.

**Scale/Scope**: about 1 435 changed lines outside tests, docs and generated files (estimate below), about 1 000 in `tests/`. **One slice.**

## The open points from the spec review, settled

| Point (review 6570619513) | Settled by |
|---|---|
| The relay's earliest `stopped` for a seat with a status (`room.ts:390-391`) must skip the count too | research R5: both branches move: `countEnd + 1 800` with no status, `max(last.tick, countEnd) + 1 800 − last.idle` with one (`countEnd` 180, or the start tick of a host `?day` room); verified in the code: the second branch is `last.tick + IDLE_OUT_TICKS − last.idle` |
| Pausing, `step()` and offline sounds while the race ticks under Play's handover (`raceMayTick` false for 1.25 s) | research R7: the race ticks from Play's press; Esc, P, the pause button and a hidden page pause from the press and a pause ends the handover at once (camera at the race's frame); `step()` works during the handover; offline sounds start at race tick 0, from the press, like online ones |
| No fallback place for the count and the goal at 800 × 280 | research R9: sky first, then beside the road, then smaller down to the class minimum, then the steer tip waits; 800 × 280 checked first from the fixture (no room in its 49 px sky; a box about 260 × 76 px left of the road above the board and a column right of the road); SC-005's test over the nine sizes stops the build with an escalation if a size has no place, rather than covering the road |
| SC-004's thin margins (median 6.70 s, 6 by tick 1 080, 42 days not 43) | research R16: no tuning (every number is the owner's and the traffic must stay bit-identical); the keep driver's lane rule is pinned in the balance test; the PR reports the measured figures and which roads each counts, states 42 (or whatever it measures) honestly, and escalates instead of tuning if a threshold is missed |

The reviewer's other notes: SC-003's and US2-2's `stopped` at 1 980 names seed 1 (R4); the brake tip and the steer tip's check: the check keeps the screen, so the brake tip waits for it (R11); `tipSideLeft` and `tipSideRight` are removed with the old tips (R12); `day-one-unchanged`'s seed 3 tick and `places-race`'s day 3 target move (R17).

## Two choices to state in the build PR text (for the owner)

1. **The race of the day's format 1 record is dropped once** (research R14): a record saved by the previous version on the release date reads as none, so that date's next try is its first (0 improvements) and is saved as format 2. The alternative, keeping format 1, would leave one day's ghost starting parked and trailing the car all race. Saved best results and achievements are not converted.
2. **"Cue" means the look only** (research R15): the count enters and goes in the online countdown's present look; there is no countdown sound today, so none is added.

## Spec statements this plan overrides (from the owner-side comment of 2026-12-31)

| Spec statement | This plan |
|---|---|
| FR-004 Nitro: "from the first tick after "Go!" (tick 180 on) with the steer tip done and a nitro kept with none under way"; text "Nitro" with the keycap Space, or "Tap for nitro" | Due once the steer tip is done, the race's overtakes (spec 005's count) reach 5 and a nitro is kept with none under way; text "Nitro on a clear road" / "Nitro com a pista livre" with the keycap Space / Espaço, or with the Nitro button's look on touch (R11) |
| US1 scenario 5 ("When "Go!" has come and a nitro is kept"), US1's story ("At "Go!" … A keycap Space … asks for the nitro"), SC-003 ("nitro from tick 180 with steering done"), Assumptions ("the nitro tip waits for "Go!"") | Nitro after the 5th overtake, as above |
| FR-004 Brake: "from the first tick with no other tip on screen"; US1 scenario 6 ("Given no other tip on screen"); SC-003 ("brake on the first 2 s closing with no other tip"); Assumptions ("It comes only when no other tip shows") | The brake tip comes first: it takes the place of a nitro or quick messages tip (or its check), which steps back and returns after the brake tip's check; only the steer tip and its check keep the screen from it (R11) |
| FR-004 Quick and US2 scenario 3: "until the player sends a quick message"; FR-003 "stays until it is done" for this tip | The quick messages tip also goes after 480 ticks (8 s) on screen, message or not, and never comes back in that page load (R11) |
| FR-003 "text at least 18 px and keycaps or drawings at least 28 px high"; FR-008 "the number at least 40 px and the goal at least 24 px" | Per size class: computer (1280 × 720) number ≥ 120 px, goal ≥ 48 px, tips ≥ 24 px; upright phones number ≥ 52 px, goal ≥ 28 px, tips ≥ 18 px; sideways phones number ≥ 40 px, goal ≥ 24 px, tips ≥ 18 px; keycaps and drawings ≥ 28 px (R10) |

## Save data and the relay (risk: high)

- **Saved data, checked against the constitution** (Technical Constraints: "best result, achievements, the best try of the race of the day with its ghost until the next day's race, language, settings, nickname … in the browser's local storage"): the race of the day's record keeps its fields and only its format number changes (1 → 2); the tips' done set is never saved; nothing new is saved and nothing leaves the browser. **No constitution change is needed.**
- **The relay's code changes**: yes. `src/net/room.ts` (start straight to `race`, `COUNTDOWN_MS` and the `countdown` phase removed, `earliestStop`'s two branches), `src/net/protocol.ts` (`PROTOCOL_VERSION` 49, `start` without `in`, the room view's phases, `MIN_ELAPSED_MS` 0) and `worker/room-object.ts` (the `start` message, the 1 s timer's countdown condition), see [contracts/relay-protocol.md](./contracts/relay-protocol.md). The relay still holds no game rule and stores nothing (constitution I).
- **No Cloudflare change and no deploy by agents**: no Durable Object, binding, migration, secret, route, setting or workflow changes. The relay ships with the game in the one Worker that `deploy.yml` deploys when the owner publishes a release (constitution IV's production gate). The build PR's preview carries the new relay for the owner's phone test; agents use only the local emulator (`pnpm preview:online`). **Owner step at release time**: the release notes say the relay changes, that rooms under way at the publish may end, and that tabs opened before it must be reloaded to play online (the protocol version refuses them).

## Constitution Check

*GATE: passed before Phase 0; re-checked after Phase 1.*

- I. Simplicity: no new screen, menu or dependency; the tips need no dismissal and stop nothing; the relay loses a phase and a timer (it still forwards statuses and keeps the table, no game rule). Pass.
- II. Original content: original texts and the game's own CSS drawings of its controls; no third-party asset or sound. Pass.
- III. Deterministic core: the count is a pure function of the tick and the day (integers and the existing arithmetic), the targets one table in `days.ts`, the idle count's hold one argument; the traffic plan untouched (fingerprints kept); the tips' rules are pure functions of race states and commands outside the core, unit-tested; nothing depends on screen size or frame rate. Pass.
- IV. Spec-driven factory: spec merged (#221); the owner-side correction is recorded on the issue and its amendment PR follows; this plan follows it and lists every overridden statement. `docs/game-design.md` changes in the build PR because the owner's issue changes FR-036 (in spirit kept), FR-085, User Stories 1, 4 and 10 and sections 8 and 9. The relay ships only through the owner-approved release. Pass.
- V. Proof of done: unit tests for SC-001 to SC-003 and SC-005, the by-hand balance table for SC-004, Web QA for SC-006; label `ui`. Pass.
- VI. Proportionate rigor: 8 FRs and 6 SCs; Later keeps the old tab, the narrow screens and a reload mid-count; Web QA runs each scenario once. Pass.
- VII. Desktop and touch: every tip has a keyboard and a touch form drawn on the player's side; the count's layout covers portrait and landscape at nine sizes; nothing is created per frame. Pass.
- VIII. Living horizon: the count, the goal and the tips stand above the horizon line (clear of it and of the discs) or below it beside the road, never on the line; the sky keeps the passing day. Pass.

Re-checked after design: no violation. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/049-first-race-teaches/
├── spec.md               # merged; an amendment PR follows (owner-side correction)
├── plan.md               # this file
├── research.md           # R1 to R17
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── debug-api.md
│   └── relay-protocol.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/count.ts               # new: COUNT_TICKS, ROLL_SPEED, inCount
src/core/car.ts                 # stepCar's roadCap argument
src/core/race.ts                # rolling car at creation, the cap, nitro presses dropped, idle hold, firstDay's shift
src/core/days.ts                # the target table, DAY_ONE_TARGET 40, TARGET_STEP removed
src/core/idle.ts                # stepIdle's counting argument
src/net/room.ts                 # start at the press, no countdown phase, earliestStop
src/net/protocol.ts             # PROTOCOL_VERSION 49, start without in, phases, MIN_ELAPSED_MS
src/net/session.ts              # race clock from the start's receipt, countdown() removed
worker/room-object.ts           # start message, timer condition
src/save/daily-store.ts         # format 2
src/ui/count.ts                 # new: countLook, goalLook, goal text
src/ui/count-dom.ts             # new: the number and the goal, the shrink into the board
src/ui/start-layout.ts          # new: size classes, the count's, goal's and tip's places (clearSpot)
src/ui/tips.ts                  # rewritten: TipsState, stepTips, tipOnScreen, texts
src/ui/tips-dom.ts              # rewritten: keycaps, control drawings, the check
src/ui/handover.ts              # raceMayTick removed
src/ui/pause.ts                 # mayTick removed
src/ui/online-layout.ts         # clearSpot exported for start-layout (or moved to a shared file)
src/ui/online-dom.ts            # the countdown element removed
src/ui/text.ts                  # goal, Go!, tip texts; old tip strings removed
src/style.css                   # count, goal, tip, keycap and drawing styles; .online-countdown removed
src/main.ts                     # handover without hold, pause ends handover, tips stepped in raceTick, count drawn, award waits for the count not the tip, online start
src/debug/api.ts                # count and tips blocks, removed fields (contracts/debug-api.md)
tests/core/count.test.ts        # new (SC-001)
tests/core/{days,idle,race,car}.test.ts and every re-pinned day-1 address
tests/net/{room,protocol,session}.test.ts
tests/ui/tips.test.ts           # rewritten (SC-003)
tests/ui/start-layout.test.ts   # new (SC-005)
tests/ui/{count,handover,pause,award,text}.test.ts
tests/save/daily-store.test.ts
tests/balance/start-balance.test.ts  # new, by hand (SC-004)
```

**Structure Decision**: the existing single project: the rule in `src/core/`, the room's checks in `src/net/` (shared with `worker/`), presentation in `src/ui/`, wiring in `src/main.ts`.

## Estimate of changed lines (outside tests, docs and generated files)

| Area | Lines |
|---|---|
| `src/core/count.ts` (new), `car.ts`, `race.ts`, `days.ts`, `idle.ts` | 90 |
| `src/net/room.ts`, `protocol.ts`, `session.ts`, `worker/room-object.ts` | 80 |
| `src/save/daily-store.ts` | 5 |
| `src/ui/count.ts`, `count-dom.ts` (new) | 190 |
| `src/ui/start-layout.ts` (new), `online-layout.ts` | 230 |
| `src/ui/tips.ts` (rewritten) | 200 |
| `src/ui/tips-dom.ts` (rewritten) | 170 |
| `src/ui/handover.ts`, `pause.ts`, `online-dom.ts` | 30 |
| `src/ui/text.ts` | 50 |
| `src/style.css` | 110 |
| `src/main.ts` | 180 |
| `src/debug/api.ts` | 100 |
| **Total** | **about 1 435** |

Under the ~1 500 threshold: **one slice** (slice 1/1), label `ui`, **risk high** (saved data format, the relay and the protocol, and the start of every race). A split would put the core's rolling start and targets (about 175 lines with the relay) apart from the presentation, but the count's rule without its drawing would ship a race that starts rolling with no "3, 2, 1" and an online race with no count at all, which no player should get; the estimate is close to the threshold but under it, so the feature stays one slice.

## Docs in the build PR

`docs/game-design.md` (FR-036 in spirit, FR-085, User Story 1 scenario 1, User Story 4 scenarios 3 and 7, User Story 10's text and scenario 5, sections 8 and 9: the rolling count and the target table); the superseded lines of specs 002, 003, 007, 013, 014, 016, 019, 021, 033, 041, 043 and 047 named in the spec's "Changes to earlier specs", each with a note that spec 049 replaces them; `README.md` (the start, the tips, the "75 − 22" example); the agent guide `CLAUDE.md` (the core's car at the start, `days.ts`'s rule, the tips, the handover and `step()`, the online start and countdown, the protocol version, the debug section's new blocks and every re-measured day-1 address).
