# Tasks: Online elimination, watching, standings and rematch

**Input**: Design documents from `specs/014-online-elimination-rematch/`: [plan.md](./plan.md) (its "Where things are" table replaces a survey of the code), [spec.md](./spec.md), [research.md](./research.md) (R1 to R15), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md).

**Tests**: requested by the spec (SC-001) and the constitution: unit tests of the pure rules and one test per acceptance scenario. Where a scenario lives in DOM or WebGL code its test is the quickstart step, played by Web QA.

**Two slices, two PRs** (both `ui`): slice 1 is T001 to T017, slice 2 is T018 to T031. Each ends with the game whole and playable. Read R15 before starting either one.

# Slice 1: elimination, the winner, the standings and the rematch (about 1,140 lines)

## Phase 1: Setup

None: no dependency, binding, migration or asset is added.

## Phase 2: Foundational

**Goal**: the relay's race table, one pure rule that reads it, and a session that reports and settles ends. The game compiles again only with Phase 3, because `ended()` and the `room` button go.

- [x] T001 The types and pure rules of `src/net/standings.ts` (R1, R2, R3, R4): `End` with data-model.md `End.kind`, data-model.md `End.tick`, data-model.md `End.distance`, data-model.md `End.overtakes` and data-model.md `End.own`; `Entry` with data-model.md `Entry.n`, data-model.md `Entry.nick` and data-model.md `Entry.end`; `Kept` with data-model.md `Kept.first`, data-model.md `Kept.sunrises` and data-model.md `Kept.latest`; `daysOf`, `dayOut`, `compareEnds`, `raceOutcome` (the only place of the winner and the order), `keep`, `stateAt`, `endFor`, `ownMove`, `rowOrder`. Tests in `tests/net/standings.test.ts`: one per row of the `ownMove` table; the last one racing wins at the deciding tick (US3-1) or misses the target on it and is out; everyone out at one sunrise (US3-2); the order by day, distance and number (US3-3); a released last player; days with `?day=6`; a race decided at tick 0; a car far past the tick uses the kept sunrise; a car carried with no input through `stepRace` gives the same end on two pages (US1-5)
- [x] T002 Messages in `src/net/protocol.ts` (contracts/relay-protocol.md, R11): `e` in place of `ended`; one check for an end (data-model.md `End.tick`, data-model.md `End.distance`, data-model.md `End.overtakes`) used for `e` and for the table; `isReachable(distance, tick)` extracted from `isCar`; bounds in `statusFrom`; `race` and `players[].raced` in the room, `elapsed` on `room`, `id` on `start` and `welcome.race`. Tests in `tests/net/protocol.test.ts`: each message both ways, each refusal of the contract, the longest `e` within 100 bytes, an `e` and a released end at tick 0 accepted
- [x] T003 The room's rules in `src/net/room.ts` (R3, R6, R8 to R11; needs T001 and T002): data-model.md `Seat.raced`, data-model.md `RoomRace.id`, data-model.md `RoomRace.entries`, data-model.md `RaceEntry.seat`, data-model.md `RaceEntry.last` and data-model.md `Room.races`; `startTickOf`, `roomTick`, `isOpen`, `noteStatus`, `reportEnd` (replaces `endRace`), `comeBack`, the release in `leave` and `expire`, `join` by an entry's key, `canStart` by connected seats, `advance` keeping the race, `elapsedOf` null in the lobby. Tests in `tests/net/room.test.ts`: one per rule of R3 (own over proxy while open, `back` clears a proxy's end while open, closed is final), each refusal of `reportEnd`, a seat released in the race and during the countdown, the winner's report after it, a player who leaves after their end keeping it (US4-3), a returning key with its number free and taken, Start with one connected and one held seat refused
- [x] T004 [P] `stepAwayCar` in `src/net/ghost.ts` takes and returns a `Kept` (data-model.md Session; needs T001), with its test in `tests/net/ghost.test.ts`: a car stepped over two sunrises in one call keeps both
- [x] T005 The relay in `worker/room-object.ts` (contracts/relay-protocol.md; R15 items 1 to 4; needs T003): the table, `raced`, `id` and `elapsed` in `view`, `set` and `onHello`; the racing players' last statuses after `welcome`; `noteStatus` on `s`; `e` through `reportEnd`; `back` through `comeBack`, forwarded only when it is accepted; `now` to `leave` and `expire`
- [x] T006 The session in `src/net/session.ts` (data-model.md Session; R3, R5, R7, R9; needs T001 to T004): the table and `id`, the own `Kept` and one per away ghost, `noteOwn`, `settle`, `startAt` by the smallest sample, the state cleared on a new race, the hooks `ended`, `finished`, `watching` and `dropped`, a reconnect at once when shown with a closed socket, ghosts of ended entries gone. Tests in `tests/net/session.test.ts` with the fake socket: the own end sent once and again after a lost connection; an away car's end sent by the page that steps it; `back` sent over a proxy's end while open and the table's end taken when closed; `finished` once, also on a `welcome` after the race; `away` after a `start` received while hidden, also in a second race; `startAt` only moving earlier; the same seed with a new `id` is a new race; `dropped` when the room's race has no entry for this page

**Checkpoint**: `pnpm test tests/net` passes.

## Phase 3: User Story 3 — The winner and the standings, with User Story 1's elimination (P1)

**Goal**: a missed target puts a player out on every page within 1 s, the last one racing wins, and everyone reads the same standings. **Independent test**: quickstart steps 1 to 3.

- [x] T007 [P] [US3] `standingsLayout` in `src/ui/online-layout.ts` (data-model.md Layouts, R14), with tests in `tests/ui/online-layout.test.ts`: 8 rows and 12-character names at 1280 × 720, 390 × 844 and 844 × 390, nothing outside or overlapping, buttons at least 48 px
- [x] T008 [US3] Strings in both languages in `src/ui/text.ts` (the texts of FR-006 and FR-007; `backToRoom` goes, `waitRacing` is used as it is) and the pure `standingsTexts` in `src/ui/format.ts` (needs T001): heading, rows with place, nickname, days, distance and the winner's mark, the best line, "New best!", the trophy line from the viewer's own end. Tests in `tests/ui/format.test.ts` (US3-3, US3-5) and `tests/ui/text.test.ts`
- [x] T009 [US3] Screens in `src/ui/screens.ts`, `src/ui/menu-layout.ts` and `src/ui/menu-dom.ts`: button and action `rematch` in place of `room`, present only while offered (a new input `{ kind: 'rematch', offered }`; the action changes no screen, the countdown does), `menu` always; `raceEnded` also opens `result` from `online` (a reload, R8); `menuLayout('result')` of an online race comes from `standingsLayout` (needs T007). Tests in `tests/ui/screens.test.ts` and `tests/ui/menu-layout.test.ts`
- [x] T010 [P] [US3] The standings panel, created once at load, in `src/ui/standings-dom.ts` and `src/style.css` (palette colours only), with its view for the snapshot; `src/ui/result-dom.ts` gains an optional `message` line for the waiting player
- [x] T011 [US1] Elimination in `src/main.ts` (R2, R7, R12, R15 items 5 and 6, data-model.md Best result; needs T006, T008 to T010): `noteOwn` from `startOnlineRace` and `onlineDrive`; one flag for the own race; `checkRaceEnd` left to single-player races; `ended` saves the best, gives the loop a still drive and, for any end but `'won'` (data-model.md Session), opens spec 007's result from the own end with `waitRacing` and Menu only; `setHidden(true, race)` when the race starts on a hidden page; the `visibilitychange` handler always tells the session; `watching` shows `waitRacing` in the lobby; `dropped` shows the lobby
- [x] T012 [US3] Standings in `src/main.ts` (R1, R8, R13; needs T011): `finished` opens the standings from the table on every page that raced, over the last picture or the title drive after a reload, with the title theme; redrawn on resize, rotation and a change of the room; Menu leaves the room (US4-3)

**Checkpoint**: quickstart steps 1 to 3 as seen on screen, without the rematch; the snapshot's fields come with T015.

## Phase 4: User Story 4 — Rematch in the same room (P2)

**Goal**: the host starts another race for everyone connected. **Independent test**: quickstart step 1's rematch and step 4.

- [x] T013 [US4] Rematch in `src/main.ts` (FR-007, R10): the action sends `start` with a new seed or the host's `?seed`, and the host's `target` and `day`; one function says whether Start and Rematch are offered, counting connected players; the message is `Waiting for the host` for the others and `Waiting for players · room {code}` for a host alone. Tests: the new race's entries are the connected seats, lobby waiters included and a held seat left out (US4-1), in `tests/net/room.test.ts`; the message and the offer (US4-2) as the pure `rematchView` in `src/net/standings.ts`, in `tests/net/standings.test.ts`
- [x] T014 [US4] The countdown over the standings in `src/main.ts` and `src/ui/screens.ts`: `start` closes the standings, stops the theme and clears `newBest`, and the new race runs from any screen of the room

## Phase 5: Slice 1 polish

- [x] T015 The snapshot's `online.race` and `online.standings` in `src/main.ts` and `src/debug/api.ts` (contracts/debug-api.md)
- [x] T016 [P] `CLAUDE.md`: the Architecture's `src/net/`, `worker/` and `src/ui/` entries (the race table, `raceOutcome`, the standings, Rematch; "Back to the room" goes) and the online line of "Debug and test mode" with this spec's contract
- [x] T017 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then quickstart steps 1 to 4 once with `pnpm preview:online`

---

**SLICE BOUNDARY**: slice 1 is merged here as its own PR. An eliminated player waits on the result panel, and everything else works. Slice 2 starts from `main`.

---

# Slice 2: the notice, watching and the scoreboard of every player (about 780 lines)

## Phase 6: User Story 1 — Out at sunrise, then watching (P1)

**Goal**: the notice for 4 s over the race that goes on, then the view follows a player of the viewer's choice. **Independent test**: quickstart step 6.

- [x] T018 [P] [US1] The pure `src/net/watch.ts` (data-model.md Watch): `followed`, `followNext`, `watchKey`, `watchRace`. Tests in `tests/net/watch.test.ts`: the leader first (US1-3), next and previous with wrapping and the change to the leader when the followed player is out (US1-4), the watched state's day, target and tick, also with `?day`
- [x] T019 [P] [US1] `Drive.at` in `src/loop.ts` (R12): the states of `whole − 1` and `whole`, not before the race's first tick, drawn as a race is, and no step. Test in `tests/loop.test.ts`
- [x] T020 [P] [US1] `setCarShown(on)` in `src/render/stage.ts` (R12): the own car, its lamps, glow, dust and tracks, with nothing created; every race start shows the car again
- [x] T021 [P] [US1] The ambience alone for a watched race (R15 item 7) in `src/audio/race-mix.ts`, `src/audio/race-audio.ts` and `src/audio/audio.ts`, with its test in `tests/audio/race-mix.test.ts`: every other level is 0
- [x] T022 [P] [US1] `placeOf` in `src/net/session.ts` for a fractional tick of an away car (R12), with its test in `tests/net/session.test.ts`
- [x] T023 [US1] `watchLayout` and `noticeLayout` in `src/ui/online-layout.ts` (R14), with tests in `tests/ui/online-layout.test.ts` at the three sizes: buttons of 48 px, nothing over the sweep, the scoreboard or each other; the strings of FR-002 and FR-003 in `src/ui/text.ts`
- [x] T024 [US1] The notice, the label and the three buttons, created once at load, in `src/ui/watch-dom.ts` and `src/style.css` (needs T023)
- [x] T025 [US1] Watching in `src/main.ts` (R12, R13, R15 items 5, 8 and 10; needs T018 to T024): `ended`, for any end but `'won'`, opens the watch drive and the notice in place of slice 1's waiting panel (its `message` line in `src/ui/result-dom.ts` goes); one `now` and one tick per frame for the drive and the ghosts; keys and buttons after the notice; no touch controls and no tip; the watch bar in `markerAvoid`; `watching` (a reload) opens the view without the notice; `finished` replaces view and notice by the standings
- [x] T026 [US1] Menu and Esc while watching leave the room: `leaveOnline` is also accepted from `race` in an online race, in `src/ui/screens.ts`, with its test in `tests/ui/screens.test.ts`, and wired in `src/main.ts`

**Checkpoint**: quickstart step 6.

## Phase 7: User Story 2 — Everyone on the scoreboard (P1)

**Goal**: a row per player while racing and watching. **Independent test**: quickstart step 5.

- [x] T027 [P] [US2] `rowsLayout` in `src/ui/online-layout.ts` (R14), with tests in `tests/ui/online-layout.test.ts`: 8 rows at the three sizes clear of the horizon, the sweep, the scoreboard and the brake (US2-3)
- [x] T028 [US2] `playerRows` in `src/ui/format.ts` from `rowOrder` (needs T027 only for the panel's width): place, name, overtakes left (a ghost's status, an away car's `Kept.latest`, the own race; the day's target before the first status) or "Out · day {n}", the own mark; the string in `src/ui/text.ts`. Tests in `tests/ui/format.test.ts` (US2-1, US2-2)
- [x] T029 [US2] The rows' panel in `src/ui/watch-dom.ts` and `src/style.css`, written only when a text changes, and its wiring in `src/main.ts`, with its box in `markerAvoid` (FR-004; needs T025, T028)

## Phase 8: Slice 2 polish

- [x] T030 The snapshot's `online.rows`, `online.watching` and `online.notice` in `src/main.ts` and `src/debug/api.ts` (contracts/debug-api.md); `CLAUDE.md` (`watch.ts`, `Drive.at`, the rows, the snapshot); `README.md`: how online play goes (elimination, watching with the arrow keys or the buttons, the standings, Rematch), the "Online, later" line, and step 12 moved from "Next: online" to "Done"
- [x] T031 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then quickstart steps 5 to 7 once with `pnpm preview:online`

## Dependencies

- T001 → T002 → T003 → T005; T001 → T004; T001 to T004 → T006. Then T007 to T010 → T011 → T012 → T013 → T014 → T015, and T017 last.
- US1's elimination is in Phase 3 because the standings cannot be played without it; its notice and watching are Phase 6. US4 needs US3. US2 and US1 of slice 2 share `src/ui/watch-dom.ts` and `src/main.ts`, so they are built in order.
- Parallel work: T007 and T010 beside T008 in Phase 3; T018 to T022 in Phase 6 (different files).

## Strategy

The MVP is slice 1 up to T012: an online race that ends with a winner. Every task of a phase is committed before the next phase starts; the PR of a slice carries its plan size and its quickstart steps.
