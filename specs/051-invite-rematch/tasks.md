---
description: "Tasks for Invite a friend in one tap, and anyone's rematch (spec 051)"
---

# Tasks: Invite a friend in one tap, and anyone's rematch

**Input**: `specs/051-invite-rematch/` (spec.md, plan.md, research.md, data-model.md, contracts/debug-api.md, quickstart.md)

**Tests**: the spec asks for them (SC-001 to SC-004 are unit tests, one per acceptance scenario; SC-005 and SC-006 are Web QA).

**Slices**: every task carries **[S1]** (slice 1: the invite, the join view, the funny nicknames, the link that never dies, the shown names; this branch) or **[S2]** (slice 2: anyone's rematch with its count and the joined line, "Best of three"; the next branch). Format: `- [ ] T### [P?] [Story] [Slice] Description (file)`.

## Phase 1: Setup

- [x] T001 [S1] Point Spec Kit at the feature (`SPECIFY_FEATURE_DIRECTORY=specs/051-invite-rematch`), confirm `pnpm install`, `pnpm test` green on the branch before changes.

## Phase 2: Foundational (blocks the user stories)

- [x] T002 [P] [S1] New strings in both languages: `invite`, `inviteLines` (two-line form), `inviteMessage`, `drawNickname`, `aloneAgain` (research R11) in `src/ui/text.ts`.
- [x] T003 [P] [S1] Pure `src/net/funny.ts`: the 24 funny nicknames exactly as FR-006 writes them and `drawFunny(language, shown, random)` (research R8).
- [x] T004 [P] [S1] Pure `src/net/names.ts`: `shownName(typed, present)` with folded comparison, smallest k ≥ 2 and the cut to at most 12 (data-model.md `Seat.name`, research R7).
- [x] T005 [S1] `PROTOCOL_VERSION` 49 → 50; `RoomPlayer.name` and `Entry.name` in the room view and the table, parsed with exact keys and validated as nicknames of at most 12 (research R12) in `src/net/protocol.ts` and `src/net/standings.ts`.
- [x] T006 [S1] `Seat.name` decided in `join` for new seats from the other present seats' names, kept on a returning seat; `start` copies it into the entries (data-model.md `Seat.name`) in `src/net/room.ts`; the relay's view sends it in `worker/room-object.ts`.
- [x] T007 [S1] `shownNickname` takes the shown name and also checks it for listed words (research R7) in `src/net/nickname.ts`.

## Phase 3: User Story 1 - Invite a friend right after a race (P1)

**Goal**: one press on a result or the standings sends the room's message; after a race alone it makes a private room and crossfades into its lobby; a page shown again or released is back in its room.

**Independent test**: quickstart.md Q1 to Q4, Q7, Q8.

### Tests

- [x] T008 [P] [US1] [S1] `tests/ui/invite.test.ts`: the message for code NUSM in both languages; `inviteOutcome` for sheet, `AbortError`, `NotAllowedError` with the clipboard ok or denied, no share sheet; the "Copied" and "Link copied" 2 000 ms windows.
- [x] T009 [P] [US1] [S1] `tests/net/rejoin.test.ts`: `nextTry` for every row of data-model.md's join attempt transitions.
- [x] T010 [P] [US1] [S1] `tests/net/relink.test.ts`: a fake relay over `room.ts` with the 15 s lobby hold: Bia drops in the lobby and Caio presses Join through the link at 20 s and at 5 min, Bia back later; Bia back first; both at once (`taken` → join); a page reloaded after its room ended; each ends with both in one room under the same code, the first to arrive host; a typed code still gets `no-room`; a create answered `no-room` stops (SC-003, slice 1).
- [x] T048 [P] [US1] [S1] `tests/net/session-renew.test.ts`: the session over a fake `WebSocket`: a page shown after 5 s hidden with a silent (dead) socket opens a new one and is seated at its welcome, with `connection()` `open` throughout when the old one was fine; a `no-room` to the renewed hello makes the room again; a create closed before its welcome is retried as a create (SC-003's last sentence, research R5 and R6).
- [x] T011 [P] [US1] [S1] `tests/ui/invite-layout.test.ts`: at the eleven sizes and both languages, the race alone's result, the race of the day's result (with spec 050's reason and longest tip) and the standings (host and guest, all three forms): 0 overlaps between buttons and the panel, every button ≥ 48 px high inside the safe area, every label ≥ 16 px or not below today's, the highlighted button ≥ 2 px clear of every rectangle above (SC-004, slice 1).
- [x] T012 [P] [US1] [S1] `tests/ui/screens.test.ts` (added cases): `invite` on the three result screens, never the first highlight; its press gives the `invite` action without changing the screen.

### Implementation

- [x] T013 [US1] [S1] Pure `src/ui/invite.ts`: `inviteText(language, code, link)`, the share outcome (`InviteShare` of data-model.md) and its windows (research R2).
- [x] T014 [US1] [S1] Pure `src/net/rejoin.ts`: `nextTry(attempt, error)` (data-model.md join attempt, research R5).
- [x] T015 [US1] [S1] Session: attempts with `create`, `remake`, `fresh`, `again`; a refusal goes through `nextTry`; a socket closed before any welcome retries the same hello; `taken` retries use the session's nickname; a `seated(nickname)` hook on each welcome; `renew()` with the quiet connection of research R6; `again()` and `check()` for the snapshot (`src/net/session.ts`).
- [x] T016 [US1] [S1] Screens: the `invite` button on `result` (`raceAgain, invite, menu`), the daily result (`raceAgain, invite, share, menu`) and the standings (`rematch?, menu, invite, open?`), its `invite` action opening no screen (`src/ui/screens.ts`).
- [x] T017 [US1] [S1] Layout of the result: three rows where they fit, one row of every button on the low screens, wider than the panel where the labels need it (research R10) in `src/ui/menu-layout.ts`.
- [x] T018 [US1] [S1] Layout of the standings: the invite row in `below` and `two-line`, the fourth button of the `beside` column with a two-line label (research R10) in `src/ui/online-layout.ts` and `src/ui/menu-dom.ts`.
- [x] T019 [US1] [S1] `main.ts`: `shareInvite` inside the press (from `feed`, as `shareDaily`), from the result, the daily result, the standings and the lobby's Share; "Copied" / "Not shared" in the standings button for 2 s; the lobby's line "Link copied" or "Not shared" for 2 s (research R2).
- [x] T020 [US1] [S1] `main.ts`: the invite from a race alone's result: code at the press, the nickname (saved, else funny, saved at the welcome), a private room made with `create` and `fresh`; the button reads "Connecting…"; "Cannot reach the room, trying again…" on the result while the socket fails; Race again, Share or Menu stops it; at the welcome the crossfade of research R3 into the lobby, with "Share the link" highlighted when the share failed or the code changed (data-model.md Invite room).
- [x] T021 [US1] [S1] `main.ts` and `src/ui/online-dom.ts`: the lobby's press guard after an invite (700 ms), the highlighted and focused Share, the 300 ms fade-in; the alone line "Nobody else is here yet…" in place of "Share the link: a room races with 2 to 8 players" for a page that made its room again and is alone.
- [x] T022 [US1] [S1] `main.ts`: a page shown again after ≥ 5 s hidden with no own race running calls `session.renew()`; a page that made its room again from the standings lands in the lobby (`dropped`).

## Phase 4: User Story 2 - Open the link and join with one press (P2)

**Goal**: `?room=CODE` opens on the join view; one press joins; a gone room is made again.

**Independent test**: quickstart.md Q5, Q6, Q7.1.

### Tests

- [x] T023 [P] [US2] [S1] `tests/net/funny.test.ts`: each of the 24 passes `isValidNickname` and not `isOffensive`; a draw never gives the shown one; the lists are exactly FR-006's.
- [x] T024 [P] [US2] [S1] `tests/ui/text.test.ts` (added cases): every slice-1 string of SC-001 in both languages, exactly.
- [x] T025 [P] [US2] [S1] `tests/ui/join-view.test.ts`: the join view's model (`openJoin`, `drawAgain`, `canJoin`): with no saved nickname a funny one (`source` `funny`), with one the saved (`saved`), Join is the control to focus, an invalid nickname disables Join; Join saves nothing before the welcome (SC-001's focus part, with the pure model in `src/ui/join-view.ts`).

### Implementation

- [x] T026 [US2] [S1] Pure `src/ui/join-view.ts`: the join view's model (code, nickname, source, valid, focus) (data-model.md Join view).
- [x] T027 [US2] [S1] `src/ui/online-dom.ts`: the `join` view (heading, field, draw button with a die icon and its accessible name, hint, Join focused at opening, Back, the 700 ms Join guard), its handlers `draw`, `joinLink`, `typed`; `src/style.css` for it.
- [x] T028 [US2] [S1] `main.ts`: a page loaded with `?room=CODE` and no seat key for it shows the join view (a seat key reconnects at once with `remake`); Join connects with `remake`; the nickname is saved at the welcome; `full` falls back to today's form with "This room is full", the nickname and code filled.

## Phase 5: User Story 4 - Two players with the same nickname (P4)

**Goal**: "Ana 2" everywhere, the same on every page.

**Independent test**: quickstart.md Q9.

- [x] T029 [P] [US4] [S1] `tests/net/names.test.ts`: 2, 3 and 8 Anas; "Ana 2" leaves and a new Ana is "Ana 2"; the first Ana leaves, "Ana 2" stays and a new Ana is "Ana"; "ANA" and "Aná"; "Pé de Chumbo" twice; a typed "Ana 2" beside "Ana 2" is "Ana 2 2"; through `room.ts`'s `join` and `leave` also a returning seat keeping its name (SC-002).
- [x] T030 [US4] [S1] Every place a name shows uses the shown name: the lobby, the ghosts' labels and markers, the rows, the watching label, the missing line, the out notice and the standings (`nameOf`, `standingsTexts`, `playerRows` in `src/main.ts` and `src/ui/format.ts`).

## Phase 6: User Story 3 - Anyone can ask for the rematch (P3) — slice 2

- [ ] T031 [P] [US3] [S2] Tests: Rematch offered to every player with 2 or more connected (`tests/net/rematch.test.ts`).
- [ ] T032 [P] [US3] [S2] Tests: a guest's press starts a 15 000 ms count shown 15 to 1; a second press does not restart it.
- [ ] T033 [P] [US3] [S2] Tests: everybody ready starts the race; the host's press starts it at once, also during a count.
- [ ] T034 [P] [US3] [S2] Tests: the count ending with the host away starts it with every connected player racing.
- [ ] T035 [P] [US3] [S2] Tests: the one who asked leaves (the next ready player's name, or no count); fewer than 2 connected removes it.
- [ ] T036 [P] [US3] [S2] Tests: a page of protocol 50 is refused by a slice-2 relay (51, research R12) when released apart.
- [ ] T037 [US3] [S2] Relay: the rematch request in `src/net/room.ts` and `worker/room-object.ts` (the relay's timer while a count runs), its view in `src/net/protocol.ts`.
- [ ] T038 [US3] [S2] Pages: Rematch for everybody, the ready mark, the count line on the standings and in the lobby, a guest's Rematch in the lobby, the joined line in place of "Waiting for the host" (`src/main.ts`, `src/ui/online-dom.ts`, `src/ui/standings-dom.ts`).
- [ ] T039 [US3] [S2] The marks' 200 ms entry and the count's fixed box (`src/style.css`).
- [ ] T040 [US3] [S2] Layout tests of the standings with the count line and of the lobby with the count line and a guest's Rematch (the reviewer's note 4).

## Phase 7: User Story 5 - Best of three (P5) — slice 2

- [ ] T041 [P] [US5] [S2] Tests: the third counted race earns it; Left and Stopped driving do not count; leaving the room starts again.
- [ ] T042 [US5] [S2] `bestOfThree` as the 30th achievement, the room race count in page memory (`src/core/achievements.ts` list, `src/main.ts`, `src/ui/text.ts`).

## Phase 8: Polish & cross-cutting

- [x] T043 [S1] Debug snapshot additions of contracts/debug-api.md's slice 1 in `src/debug/api.ts` and `src/main.ts`.
- [x] T044 [S1] `docs/game-design.md` FR-083, FR-084, User Story 10's paragraph and scenario 1 (scenario 15, the host's rematch, is slice 2's); the README; `CLAUDE.md` (protocol 50, the join view, the shown names, the room made again, the renewal).
- [x] T045 [S1] Spec wording fixes: FR-005's protocol sentence (research R12), FR-007's "at most 12" and the typed "Ana 2" result, FR-005's spec 047 R11 citation.
- [x] T046 [S1] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` green.
- [ ] T047 [S2] Docs for slice 2: FR-088, FR-037's "thirty", the README, `CLAUDE.md`'s start rule.

## Dependencies

- Phase 2 before every story. T005 → T006 → T030. T014 → T015 → T020, T022, T028. T013 → T019 → T020. T016 → T017, T018 → T020.
- US1 and US2 share the session (T015); US4 needs only Phase 2 and T030. Slice 2 (Phases 6 and 7, T047) starts after slice 1 merges.

## Parallel examples

- Phase 2: T002, T003, T004 together.
- US1 tests T008 to T012 together, then T013, T014 together.
- US2 tests T023 to T025 together with US4's T029.

## Implementation strategy

Slice 1 is the MVP: US1 (the invite) with the session's tries, then US2 (the join view), then US4 (the names); one PR with the `ui` label. Slice 2 follows in its own PR: US3 then US5.
