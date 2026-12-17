# Tasks: Online rooms, nicknames and ghosts

**Input**: Design documents from `specs/013-online-rooms-ghosts/` (plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md)

**Tests**: requested by the spec (SC-001) and the constitution (one test per acceptance scenario where the logic is pure).

## Phase 1: Setup

- [ ] T001 Add the Worker script, the `ROOMS` Durable Object binding (top level and `previews`), `run_worker_first: ["/relay/*"]` and the `v1` `new_sqlite_classes` migration in `wrangler.jsonc`; add `preview:online` to `package.json`; include `worker` in `tsconfig.json` and lint it in `eslint.config.js`
- [ ] T002 Switch CI's preview step to `wrangler preview --name "pr-$PR"` (still `continue-on-error`) in `.github/workflows/ci.yml` (research R3)
- [ ] T003 [P] Declare the Workers types used in `worker/cloudflare.d.ts`

## Phase 2: Foundational

- [ ] T004 [P] Nickname rule, word list and shown name (data-model.md `Seat.nickname`, `Settings.nickname`; research R9) in `src/net/nickname.ts`, tests in `tests/net/nickname.test.ts`
- [ ] T005 [P] Pure room rules (data-model.md `Room.code`, `Room.phase`, `Room.host`, `Seat.number`, `Seat.lostAt`, `Seat.racing`: `join`, `lose`, `leave`, `expire`, host, `canStart`, `start`, `advance`, `setAway`, `endRace`) in `src/net/room.ts`, tests in `tests/net/room.test.ts`
- [ ] T006 [P] Messages, limits and the origin check (contracts/relay-protocol.md) in `src/net/protocol.ts`, tests in `tests/net/protocol.test.ts`
- [ ] T007 [P] Determinism test: a race state as JSON and back, stepped 3 600 ticks with no input, equals the original; two races of one seed have the same traffic and weather, in `tests/core/online-determinism.test.ts`
- [ ] T008 The relay: Worker entry and Durable Object (sockets, 30 a second cap, timers for the countdown and the holds, forwarding) in `worker/index.ts` and `worker/room-object.ts`
- [ ] T009 Clocked drives: `Drive.clock?()` gives the room's fractional tick; the loop steps to it each frame, ignoring pause, in `src/loop.ts` (test in `tests/loop.test.ts`)
- [ ] T010 [P] `Settings.nickname` (data-model.md `Settings.nickname`) in `src/ui/settings.ts` with tests in `tests/ui/settings.test.ts`; `?room=` in `src/debug/flags.ts`
- [ ] T011 [P] Eight player colours `player1`..`player8` in `src/assets/palette.ts`; every new string in both languages in `src/ui/text.ts`

## Phase 3: User Story 1 — Play together: nickname, room, start (P1)

**Goal**: create or join a room by code or link, lobby, host start with a 3 s countdown on every page. **Independent test**: quickstart step 1.

- [ ] T012 [US1] Session adapter: socket, hello with the seat key in `history.state`, room updates, start, reconnect, replaced, counters, in `src/net/session.ts`
- [ ] T013 [US1] Screen machine: `online` screen, title button `together`, result button `room`, inputs `openOnline`, `leaveOnline`, `onlineRace`, `online` flag, in `src/ui/screens.ts`, `src/ui/menu-layout.ts`, `src/ui/menu-dom.ts` (tests in `tests/ui/screens.test.ts`, `tests/ui/menu-layout.test.ts`)
- [ ] T014 [US1] Online overlay: nickname form with hint, Create room, code and Join, lobby (code, link, Share, players with colour and host, Start, Leave), messages, countdown, in `src/ui/online-dom.ts` and `src/style.css`; keyboard keeps arrow keys in text fields in `src/input/keyboard.ts`
- [ ] T015 [US1] Wiring: Play together, room links, the countdown race at the host's seed and flags on a clocked drive, theme fade, race sounds from tick 0, in `src/main.ts`

## Phase 4: User Story 2 — Ghosts and markers (P1)

**Goal**: the others drawn as ghosts or markers. **Independent test**: quickstart step 2.

- [ ] T016 [P] [US2] Ghost placement, blending, staleness, gap (data-model.md `Ghost.status`, `Ghost.correction`, `Ghost.arrivedAt`) in `src/net/ghost.ts`, tests in `tests/net/ghost.test.ts`
- [ ] T017 [P] [US2] Marker text and layout (data-model.md Marker `markerText`, `layoutMarkers`) in `src/net/markers.ts`, tests in `tests/net/markers.test.ts`
- [ ] T018 [US2] Ghost cars: 7 clones, unlit translucent colour, ground glow, fog mode `none`, parked from load, in `src/render/ghosts.ts`, `src/render/bend.ts`, `src/render/stage.ts` (`setGhosts`, `ghostPoints`)
- [ ] T019 [US2] Statuses 10 a second, ghosts per frame, labels and markers in `src/net/session.ts`, `src/ui/online-dom.ts`, `src/main.ts`

## Phase 5: User Story 3 — No pause: hidden, dropped and back (P2)

**Goal**: an online race never stops. **Independent test**: quickstart step 3.

- [ ] T020 [US3] Away on hide (state sent, neutral input), back on show (catch-up, `back`), stepping others' away cars, reload to the own seat from the stored away state, in `src/net/session.ts` and `src/main.ts`
- [ ] T021 [US3] `pause()`/`step()` refused during an online race in `src/main.ts`; snapshot `online` block (contracts/debug-api.md) in `src/debug/api.ts` and `src/main.ts`

## Phase 6: User Story 4 — The end of a player's race (P3)

**Goal**: a room usable after a race. **Independent test**: quickstart step 4.

- [ ] T022 [US4] Own end reported (`ended`), away cars' ends reported, result screen "Back to the room", Menu leaves, new seed per room race, in `src/net/session.ts` and `src/main.ts`

## Phase 7: Polish

- [ ] T023 [P] Update `CLAUDE.md` (architecture, debug, deploy) and `README.md`
- [ ] T024 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; run `pnpm preview:online` once and open a room in two pages

## Dependencies

Setup → Foundational → US1 → US2 → US3 → US4 → Polish. US2 needs US1's session and race; US3 and US4 extend the session. [P] tasks touch different files.

## Implementation strategy

One slice (task spec): every phase on the same branch, in order; the MVP is US1 + US2.
