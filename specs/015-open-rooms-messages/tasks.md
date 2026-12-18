# Tasks: The list of open rooms and quick messages

**Input**: Design documents from `specs/015-open-rooms-messages/`: [plan.md](./plan.md) (its "Where things are" table replaces a survey of the code), [spec.md](./spec.md), [research.md](./research.md) (R1 to R12), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md).

**Tests**: requested by the spec (SC-001) and the constitution: unit tests of the pure rules and one test per acceptance scenario. Where a scenario lives in DOM or Worker code its test is the quickstart step, played by Web QA.

**Two slices, two PRs** (both `ui`, risk high): slice 1 is T001 to T014, slice 2 is T015 to T028. Each ends with the game whole and playable.

# Slice 1: open rooms (about 1,050 lines)

## Phase 1: Setup

- [x] T001 The second Durable Object in `wrangler.jsonc` (R3): the binding `LIST` with class `RoomList` at the top level and under `previews`, and the migration `v2` after `v1`, which stays as it is; in `worker/cloudflare.d.ts` the types it needs (`acceptWebSocket`, `getWebSockets`, the `close` of a hibernated socket). `.github/workflows/` and `package.json` do not change

## Phase 2: Foundational

**Goal**: the room has a switch, the caps are apart, and the list's rules exist as pure functions.

- [x] T002 [P] The switch in `src/net/room.ts` (R6): data-model.md `Room.open` and `setOpen`. Tests in `tests/net/room.test.ts`: off in a new room (US1-1), changed by the host only, kept through a race, a rematch and a host who leaves (US1-4)
- [x] T003 The list's rules in `src/net/open-rooms.ts` (FR-002, R1, R2): data-model.md `OpenRoom.code`, data-model.md `OpenRoom.players` and data-model.md `ListEntry.seenAt`; `isListed`, `report`, `sweep`, `listed`, `isFull`, `encodeList`, `parseList`, `listView` and the constants. Tests in `tests/net/open-rooms.test.ts`: on the list when open in the lobby, off at the countdown and in the race, back when nobody races (US1-3), off with the switch, with no seat, and 40 s after the last sign of life; code and count only (US2-1); the latest first, a changed count keeping its place, 20 at most; 8 players full; a room not reported for 40 s gone; `SILENT_MS` and `BEAT_MS` together under 60 s; each refusal of the contract; what the list says before its first answer, empty (US2-3) and without a connection. Needs T002 for `Room.open`
- [x] T004 Messages and caps in `src/net/protocol.ts` (FR-008, contracts/relay-protocol.md, R7; needs T002): `o` and `p` in their exact text, `open` in the room, and a count per kind in `admit`: data-model.md `Rate.statuses`, data-model.md `Rate.others`, data-model.md `Rate.switches` and data-model.md `Rate.signs`. Tests in `tests/net/protocol.test.ts`: each message both ways, each refusal (spaces, another number, an extra element), and a burst of any kind leaving the others' messages through

**Checkpoint**: `pnpm test tests/net` passes.

## Phase 3: User Story 1 — Open the room to everyone (P1)

**Goal**: the host opens and closes the room, and the relay's list follows. **Independent test**: quickstart step 1 as far as the switch; the list itself comes with Phase 4, until then its socket can be read with any WebSocket client against `pnpm preview:online`.

- [x] T005 [US1] The list's object in `worker/list-object.ts` and its route in `worker/index.ts` (R1, contracts/relay-protocol.md; needs T001, T003): an upgrade is a viewer (`acceptWebSocket`, the list sent at once), anything else a report; the sweep's timer only while there are entries; the list sent to `getWebSockets()` only when its text changed; a viewer who sends anything is closed with 4000. `/relay/list` passes only a same-origin upgrade. No `await` before a report is applied
- [x] T006 [US1] The room's side in `worker/room-object.ts` (FR-002, US1-2, R1, R2; needs T003, T004): the constructor with `env` (no parameter properties: `erasableSyntaxOnly`), `o` through `setOpen`, `heardAt` from every admitted message of a seated page, the beat started and stopped in `schedule` (while the room is open and has a seat), and `tellList` called from `set`, from `onHello` (which does not go through `set`), at each beat and on `p`; one stub, forgotten with `told` when a call fails; `open` in `view`
- [x] T007 [US1] The session in `src/net/session.ts` (needs T004): `setOpen`, and `["p"]` answered at once from the message handler, with no timer. Tests in `tests/net/session.test.ts`: the answer is sent also while the page is hidden
- [ ] T008 [US1] The lobby in `src/ui/online-dom.ts` and `src/style.css`, its strings in `src/ui/text.ts` (data-model.md Texts) and its wiring in `src/main.ts` (FR-001; needs T007): the switch for the host (`role="switch"`, its state drawn and in `aria-checked`, 48 px), "Open room" or "Private room" for everyone
- [ ] T009 [US1] The switch on the standings (R6; needs T008): the button and action `open` in `src/ui/screens.ts`, offered as `rematch` is, also to a host alone; `standingsLayout` with the switch in `src/ui/online-layout.ts`, `src/ui/menu-layout.ts`; its label and state in `src/ui/menu-dom.ts`; wiring in `src/main.ts`. Tests in `tests/ui/screens.test.ts` (offered, gone, Rematch still first), `tests/ui/online-layout.test.ts` and `tests/ui/menu-layout.test.ts` (the three sizes, 48 px, nothing overlapping or outside, spec 014's layout without it)

**Checkpoint**: a room opened and closed in the lobby and on the standings, seen on the list's socket.

## Phase 4: User Story 2 — Find a room and join it (P1)

**Goal**: anyone finds an open room and lands in its lobby. **Independent test**: quickstart steps 1, 3 and 4.

- [x] T010 [P] [US2] The page's connection in `src/net/list-session.ts` (R5, data-model.md List session; needs T003), with its test in `tests/net/list-session.test.ts` on a fake socket: connecting, the rooms, failed at once on a close and on `offline`, tried again, nothing open after `close` or while hidden
- [ ] T011 [US2] The list in `src/ui/online-dom.ts`, `src/style.css` and `src/ui/text.ts` (FR-003, R5; needs T010): the "Open rooms" button in the form, disabled without a valid nickname; the view `rooms` with a button of at least 48 px per code, never reused for another, "Full" disabled, the list's one message, Create room and Back (to the form); it scrolls; the focus stays where it is when the rooms change
- [ ] T012 [US2] Its wiring in `src/main.ts` (FR-004, US2-2; needs T011): the list open only while on screen; a pick joins as Join does; a refused pick shows the existing text on the list (US2-4), and a room whose race has started opens its lobby with the existing text; Create room as in the form

## Phase 5: Slice 1 polish

- [ ] T013 The snapshot's `online.room.open`, `online.switch` and `online.list` in `src/main.ts` and `src/debug/api.ts` (contracts/debug-api.md); `CLAUDE.md` (the relay's second object, `open-rooms.ts`, `list-session.ts`, the beat, the caps, the snapshot; "Deploy": the `v2` migration); `README.md`: open rooms under "Playing online" and in "Online"
- [ ] T014 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then quickstart steps 1 to 4 once with `pnpm preview:online`; after CI, that the PR's Preview serves `/relay/list` (R3)

---

**SLICE BOUNDARY**: slice 1 is merged here as its own PR. Slice 2 starts from `main`.

---

# Slice 2: quick messages (about 1,000 lines)

## Phase 6: Foundational

**Goal**: a message goes from a key to every page of the room, at most one a second.

- [ ] T015 [P] The rules in `src/net/quick.ts` (R8, R9): data-model.md `Said.id`, data-model.md `Said.at`, data-model.md `Awake.lastFrame` and data-model.md `Awake.since`; `quickKey`, `mayPass`, `hear`, `saidNow`, `keepPresent`, `noteFrame`, `isAwake`. Tests in `tests/net/quick.test.ts`: the number row and the number pad, no repeat, no modifier, not while typing (US3-5); 4 s, and a newer message in its place (US3-2); a player gone forgotten; a second message within 1 s refused and one at 1 s passed (US3-2); messages dropped after a gap in the frames and for 1 s after it, and shown after that
- [ ] T016 [P] `m` in `src/net/protocol.ts` (R7, contracts/relay-protocol.md): both directions in exact text, and data-model.md `Rate.quick`. Tests in `tests/net/protocol.test.ts`: 0, 9, 1.5, "1", an extra element, spaces and more than 100 bytes refused; statuses and the other messages not using it up nor the other way round
- [ ] T017 Passing it on in `worker/room-object.ts` (FR-008, R7, R8; needs T015, T016): at most one a second per player number, also over a new connection (`mayPass` and the last time of each number, in memory); to every seated page, the sender too, in every phase, kept nowhere, without `set`
- [ ] T018 The session in `src/net/session.ts` (data-model.md Session; needs T015, T016): `say`, `quick`, `noteAwake`, `keepPresent` on every new room. Tests in `tests/net/session.test.ts`: one sent and shown only when it comes back, a second within 1 s not sent, none without a connection, a burst after a frozen page not shown
- [ ] T019 [P] `QUICK_TEXT` and `messages` in `src/ui/text.ts` (FR-005; message 8 is "Good luck!" / "Boa sorte!"). Tests in `tests/ui/text.test.ts`: eight in each language, at most 16 characters, none empty

**Checkpoint**: `pnpm test` passes.

## Phase 7: User Story 3 — Quick messages (P1)

**Goal**: players speak in the lobby, the race and while watching. **Independent test**: quickstart steps 6 to 10.

- [ ] T020 [P] [US3] The places in `src/ui/online-layout.ts` (R10, data-model.md Layouts): `MAX_ROWS_PX`, `noticeLayout` right of the widest rows in landscape, `quickButtonLayout`, `quickChoiceLayout`, `clampLabel`. Tests in `tests/ui/online-layout.test.ts` with R10's measured rects, at the three sizes, racing and watching, the brake on either side, 8 rows of the widest width: FR-006's and FR-007's places, and the notice clear of the rows (it fails today at 844 × 390)
- [ ] T021 [P] [US3] Tall markers in `src/net/markers.ts` (R10), with tests in a new `tests/net/markers.test.ts`: 7 markers with messages beside 8 rows at the three sizes, inside, below the horizon, not overlapping each other or what they avoid; one that finds no room keeps its place without its message
- [ ] T022 [US3] `src/ui/quick-dom.ts` and `src/style.css` (R11, R12; needs T019, T020): `onPress`, `createQuickChoice` (each message with its number, 48 px, may wrap), the race's button with its speech bubble and its panel over the rows, labels and markers; `pointerdown` stopped there; everything for the race created once at load
- [ ] T023 [US3] The row's message in `src/ui/watch-dom.ts` and `src/ui/format.ts` (R8, R10; needs T018): `playerRows` takes what each number says and puts it only on the row of a player who took part; the last cell of the row, so nothing else moves. Tests in `tests/ui/format.test.ts`: a racing player's and an eliminated one's (US3-3), not a newcomer's with a leaver's number
- [ ] T024 [US3] The lobby in `src/ui/online-dom.ts` (R12; needs T022): the message in place of the line's marks for its 4 s, the messages button and the eight messages under it; and the second line of labels and markers in `setLabels` and `setMarkers` (needs T021)
- [ ] T025 [US3] Wiring in `src/main.ts` (US3-1, US3-4, R8, R9, R11; needs T018 to T024): the keys in the window's `keydown` listener, sending only in the lobby and with an online race on top; `noteAwake` with `Date.now()` from the loop's `onFrame`; the messages of those who took part on rows, labels and markers, the own on the own row; the button only with touch on, it and the open messages placed again on a resize, a new race and the change to watching, and in `markerAvoid`; the choice closed by a pick, a key, the button, a new race and the standings
- [ ] T026 [US3] The snapshot's `online.said`, `online.quickButton` and `online.quickChoice` in `src/main.ts` and `src/debug/api.ts` (contracts/debug-api.md)

## Phase 8: Slice 2 polish

- [ ] T027 [P] `CLAUDE.md` (`quick.ts`, `quick-dom.ts`, the awake rule, the caps, the snapshot) and `README.md`: the quick messages with their keys and the button under "Playing online", and step 13 moved to "Done"
- [ ] T028 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then quickstart steps 6 to 11 once with `pnpm preview:online`

## Dependencies

- Slice 1: T001 and T002 first; T002 → T003 and T004; T001 and T003 → T005; T003 and T004 → T006; T004 → T007 → T008 → T009; T003 → T010 → T011 → T012 → T013 → T014. T005 and T006 are needed to see T012 work.
- Slice 2 (after slice 1 is on `main`): T015 and T016 → T017 and T018; T019 and T020 → T022 → T024 with T021; T018 → T023; all → T025 → T026 → T028.
- US2 needs US1: without an open room the list has nothing to show. US3 needs neither, but shares files with them, so it is built after.
- Parallel work: T001 beside T002; T010 beside T008; T015, T016 and T019 together; T020 beside T021.

## Strategy

The MVP is slice 1 up to T012: a room opened to everyone, found and joined. Every task of a phase is committed before the next phase starts; the PR of a slice carries its plan size and its quickstart steps.
