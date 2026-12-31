# Implementation Plan: Online, whoever went furthest wins

**Branch**: `047-plan` (build: `dudusotero/047-online-furthest-wins`) | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/047-online-furthest-wins/spec.md` (issue #208, merged as 1054e47), the two Code Reviewer passes on PR #215, and the owner's decision of 2026-12-30 that a page dropped while shown goes out "Stopped driving" with its mark (recorded in the spec's Clarifications; the spec's FR-001, FR-004 and Assumptions are amended in this branch, which the build PR carries).

## Summary

Each online car gets, in the rules, an idle count and a mark (`src/core/idle.ts`, `RaceState.idle`, present only when `createRace(seed, { idle: true })` built an online race): the count runs on every tick with no steering, brake or nitro command, or any of those controls held (a new `held` flag on the input command that never enters the state); the mark follows the car's day and distance while the car is driven (a command in the last 600 ticks, and one since the start) and stays put otherwise; at 1 800 idle ticks the race ends with the new reason `stopped`. Every end now carries its mark, and the order of an online race is the marks (day, distance, lower number), players who left last; the last one racing wins on the first tick their mark passes the best mark of the players out, and loses if their race ends first (`raceOutcome`, `endFor`, `lastRacing` removed). The statuses carry the idle count, the driven state, the mark and the race's total overtakes, so watching pages can show "{nickname} needs {km} to win" or "{nickname} stopped driving: {s}" and the room can end a lost seat with its mark. The relay holds a seat lost while shown 30 s (40 s while away), then ends it "stopped driving" with its last status's mark; Leave race ends it "Left". The player's page warns "Still there? {n}" from 20 s idle; the rows read "{n} left"; the standings show days, distance, overtakes and the reason, laid out at nine sizes (buttons beside the panel on low landscape windows, two-line rows on upright phones); `onlineWin` becomes "Furthest of all". A `hello` version keeps tabs opened before the release out of the new rooms.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: none added.

**Storage**: unchanged (achievement ids unchanged; nothing new saved).

**Testing**: Vitest for the rules, the room, the protocol, the standings, the inputs, the texts and the layouts (SC-001 to SC-003); Web QA with real pages over `pnpm preview:online` (SC-004 to SC-006, `quickstart.md`).

**Target Platform**: current desktop and mobile browsers; the relay in the same Cloudflare Worker as today.

**Project Type**: static web game with its minimal relay.

**Performance Goals**: per tick, a few integer operations for the idle count; per frame, one pure function for the line and two layout searches only while they show; the endFor scan reads at most `KEPT_RECENT` (180) kept states per car per settle.

**Constraints**: the race alone, the race of the day, the title drive and `?race=1` keep `main`'s states byte for byte (`idle` absent, `held` dropped by `normalizeCommand`); deterministic core (constitution III); every string in both languages; the warning and the line below the horizon line (constitution VIII).

**Scale/Scope**: about 1 150 changed lines outside tests, docs and generated files (estimate below), about 900 in `tests/`. **One slice.**

## Does the relay change? Does anything need a deploy or a Cloudflare change?

- **The relay's code changes**: yes. It imports `src/net/protocol.ts` (statuses with 13 fields, ends with the mark's day and the kind `stopped`, the table, the away state's optional `idle`, the `hello` version) and `src/net/room.ts` (the 30 s and 40 s holds, a lost seat ended `stopped` with its last status's mark, `stopped` never taken back), and `worker/room-object.ts` gains about 10 lines (refuse a `hello` of another protocol version with the existing `no-room` error). The relay still holds no game rule and stores nothing (constitution I).
- **No Cloudflare change**: no new Durable Object, binding, migration, secret, route, setting or deploy trigger; `wrangler.jsonc` and the workflows are untouched.
- **No separate deploy step**: the relay ships with the game in the one Worker that `deploy.yml` deploys when the owner publishes a release, the existing production gate (constitution IV: "deploying or changing the online relay"). **Owner step at release time**: the release notes say that the online relay changes, that rooms under way at the publish may end, and that tabs opened before the publish must be reloaded to play online (research R11, R12). The PR preview carries the new relay for the owner's phone test; agents use only the local emulator (`pnpm preview:online`).

## The Code Reviewer's notes on PR #215, settled

| Note | Settled by |
|---|---|
| 1st 1 / 2nd B1: watchers need the last player's idle state | R3: the status carries `idle`, `driven`, `markDay`, `markDistance`; R7: `missingLine` reads them (or the away car's state) |
| 1st 2 / 2nd N10: a released seat has no overtakes or mark | R3, R5: the status carries the race's total overtakes and the mark; a release or a lost seat's end takes them; "Left" rows show them (FR-007 amended) |
| 1st 3: old and new pages after a publish | R11: `hello` gains `v` 47, the relay refuses other versions with `no-room`; release notes |
| 1st 4 / 2nd N9: seeds 121, 5 (and 40) bust the untouched car before 30 s | R13: seed 26 (A busted at 1 155 with 390 m by a pinned script, B still racing at 1 800), seed 3 for the hidden runs; spec Assumptions amended |
| 1st 5 / 2nd N4: 800 × 280 and the standings' fit | R9: three forms (below, beside, two-line), unit-tested at the nine sizes; R10: the warning and the line at the same nine sizes with an escalation if a size has no clear spot |
| 1st 6, 2nd N5, N6, N7, N8, N12: wording | spec amended in this branch: count 0 at the start, "same status tick", no jump while driving, overtakes and reason under the name, "In good company" keeps its condition, spec 021 `:113` and `:139` and spec 014 SC-004 in the docs list, README `:51`, the Web QA coverage reading, research-notes |
| 2nd B2: a page dropped while shown | the owner's decision: "Stopped driving" with its mark (R5, `LOST_SEAT_END`, one constant to switch) |
| 2nd N1: `lastRacing` | R6: removed; the order by marks decides; FR-003 amended |
| 2nd N2: the end's mark day and the fourth kind | R4 |
| 2nd N3: `held` and absent keys | R1, R2 |
| 2nd N11: release changes only a racing seat | unchanged code, stated in FR-004 |

## Constitution Check

- I. Simplicity: one small core module, one small net module, one DOM file; no dependency; the relay still forwards statuses and keeps the table, no game rule (it ends a lost seat from data it already keeps, as `release` does today). Pass.
- II. Original content: original texts only; no asset. Pass.
- III. Deterministic core: the idle count and the mark are rules in `src/core/`, stepped from the per-tick command only (integers, no clock); every page carries a hidden car's count from its away state with no input, so all pages agree; race-alone states unchanged and pinned. Pass.
- IV. Spec-driven factory: spec merged (#215); the owner's dropped-page decision is recorded and folded into the spec in this branch (the build PR), not a separate spec PR, as the Coordinator asked; `docs/game-design.md` changes in the build PR because the owner's issue changes FR-087, FR-088 and User Story 10. The relay change ships only through the owner-approved release. Pass.
- V. Proof of done: unit tests for every SC-001 to SC-003 case; Web QA for SC-004 to SC-006; labels `ui`. Pass.
- VI. Proportionate rigor: 8 FRs, 6 SCs; edge cases outside normal play stay in Later (every page hidden at once, timing of two reports within a frame); Web QA runs each scenario once. Pass.
- VII. Desktop and touch: held keys and held fingers both count; the warning and the line clear every touch button; the nine sizes cover both orientations. Pass.
- VIII. Living horizon: the warning and the line stand below the horizon line; the standings are the result screen. Pass.

Re-checked after design: no violation. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/047-online-furthest-wins/
├── spec.md               # amended in this branch (owner's decision, review wording)
├── research-notes.md     # the study, two wording fixes
├── plan.md               # this file
├── research.md           # R1 to R13
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── relay-protocol.md
│   └── debug-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/idle.ts               # new: Mark, IdleState, the three numbers, stepIdle, isDriven, warningSeconds
src/core/race.ts               # RaceState.idle?, RaceOptions.idle, InputCommand.held, the post-pass
src/core/days.ts               # RaceResult.reason 'stopped'
src/input/keyboard.ts          # held
src/input/touch.ts             # held, mergeCommands
src/net/protocol.ts            # Status, e, table, isAwayState idle, hello v, PROTOCOL_VERSION
src/net/standings.ts           # EndKind, End.day, compareMarks, raceOutcome, endFor, winnerOf, onlineEarned, rowOrder; lastRacing removed
src/net/room.ts                # holds, LOST_SEAT_END, release with the mark, stopped final
src/net/ghost.ts               # awayRace with idle
src/net/session.ts             # hello v, carIdle(n)
src/net/closing.ts             # new: missingLine
worker/room-object.ts          # refuse another protocol version
src/ui/text.ts                 # new strings, onlineWin's name
src/ui/format.ts               # rows, notice, standings rows, the two lines' texts
src/ui/online-layout.ts        # standings forms, stillThereLayout, missingLineLayout, clearSpot
src/ui/standings-dom.ts        # overtakes and reason cells, two-line rows
src/ui/online-lines-dom.ts     # new: the warning and the line
src/style.css                  # standings cells and forms, the two lines
src/main.ts                    # idle: true online, the lines each frame, avoid lists, notice, snapshot wiring
src/debug/api.ts               # snapshot types (contracts/debug-api.md)
tests/core/idle.test.ts        # new
tests/net/closing.test.ts      # new
tests/net/{standings,protocol,room,ghost,session}.test.ts
tests/input/{keyboard,touch}.test.ts
tests/ui/{format,online-layout,text}.test.ts
```

**Structure Decision**: the existing single project; the rule in `src/core/`, the table and the relay's checks in `src/net/` (shared with `worker/`), presentation in `src/ui/`, wiring in `src/main.ts`.

## Estimate of changed lines (outside tests, docs and generated files)

| Area | Lines |
|---|---|
| `src/core/idle.ts` (new), `race.ts`, `days.ts` | 130 |
| `src/input/keyboard.ts`, `touch.ts` | 25 |
| `src/net/protocol.ts` | 90 |
| `src/net/standings.ts` | 120 |
| `src/net/room.ts`, `worker/room-object.ts` | 50 |
| `src/net/ghost.ts`, `session.ts`, `closing.ts` (new) | 105 |
| `src/ui/text.ts`, `format.ts` | 130 |
| `src/ui/online-layout.ts` | 160 |
| `src/ui/standings-dom.ts`, `online-lines-dom.ts` (new), `style.css` | 180 |
| `src/main.ts`, `src/debug/api.ts` | 160 |
| **Total** | **about 1 150** |

Under the ~1 500 threshold: **one slice** (slice 1/1), label `ui`, risk high (the online end rule and the relay).

## Docs in the build PR

`docs/game-design.md` (User Story 10's heading and text, scenarios 11, 13, 14, the edge cases at `:223` and `:228`, FR-087, FR-088, section 9's online decisions; the achievement's name is not in it); the superseded lines of specs 013, 014 (with SC-004), 021 (`:79`, `:88`, `:113`, `:114`, `:116`, `:139`) and 026 (`spec.md:22`, `:94`, `research.md:76`, the line that never marks a busted player as winner) with a note that spec 047 replaces them; `README.md` `:21`, `:51`, `:61`, `:63`; the agents' guide `CLAUDE.md` (there is no `AGENTS.md`): the core's race state, the input paragraph, the `src/net/` paragraph (the 360 s hold, the end kinds, `Kept`'s "so the last one racing wins", `raceOutcome`, `lastRacing`, the status and `e` shapes) and the debug section (spec 047's contract and seeds).
