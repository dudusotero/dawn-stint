# Implementation Plan: Online elimination, watching, standings and rematch

**Branch**: `feat/014-online-elimination-rematch` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: `specs/014-online-elimination-rematch/spec.md` (issue #12, part 12b), what part 12a left on `main` (4eaa99c, `specs/013-online-rooms-ghosts/`), and the review notes on PR #65 and PR #66.

## Summary

The relay keeps one small table per race: who is in it and how each player's race ended. Pages report ends, the relay sends the whole table to everyone, and one pure function turns it into the winner and the order. Everything else follows from that table:

- **Ends** (`src/net/standings.ts`, new, pure): `raceOutcome` (the winner and the order), `endFor` (what to report for a car, at the deciding tick), `ownMove` (what a page does when the table disagrees with its car).
- **Relay** (`src/net/room.ts`, `src/net/protocol.ts`, `worker/room-object.ts`): the table, the message `e` in place of `ended`, the released seats' ends, bounds on every number, `elapsed` on every room message. No game rule, no storage.
- **Standings and rematch**: the `result` screen of an online race shows the standings panel, with Rematch for the host and Menu. Rematch sends spec 013's `start`.
- **Watching**: the loop draws a race state made from the followed player's status at the room's tick; the own car is hidden and nothing is created.
- **Scoreboard of every player**: a panel of up to 8 rows at the left edge under the horizon.

Two slices, each playable on its own ([tasks.md](./tasks.md)): 1, elimination, winner, standings and rematch; 2, watching and the scoreboard of every player.

## Technical Context

**Language/Version**: TypeScript (strict), as in the repository; the Worker is bundled by Wrangler.

**Primary Dependencies**: none new. Three.js, the Cloudflare Workers runtime and the Durable Object `Room` of 12a, with no new binding or migration.

**Storage**: nothing new on the device; the relay holds the table in memory for the room's life.

**Testing**: Vitest on the pure modules and on the session with 12a's fake socket; Web QA on the PR preview or with `pnpm preview:online` ([quickstart.md](./quickstart.md)).

**Target Platform**: as spec 013.

**Project Type**: static browser game with one Worker script for the relay.

**Performance Goals**: per frame at most 8 rows compared and written only when changed; watching costs no more than racing (no rule is stepped except the away cars).

**Constraints**: the core is unchanged; every end known on all pages within 1 s of its sunrise; messages at most 100 bytes; free-plan budget of 013 research R2 (research R11).

**Scale/Scope**: about 1,900 changed lines outside tests and docs, in two slices (below). Risk high.

## Constitution Check

*GATE: passed before research and again after the design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | The relay stores and forwards ends and checks bounds; targets, sunrises' results and the winner are decided by pages. No dependency, service, account or stored data. One new message, one removed | PASS |
| II. Original content | Own texts and layout; the followed player uses the ghost's look; no asset | PASS |
| III. Deterministic core | `src/core/` untouched; ends come from race ticks by `stepRace`; the winner rule is pure and unit-tested; the debug snapshot reports every new state | PASS |
| IV. Spec-driven, gates | Issue #12, spec merged in #65; no deploy, secret or migration; production waits for the owner's release | PASS |
| V. Proof of Done | Unit tests per rule and per acceptance scenario; Web QA per slice; label `ui` | PASS |
| VI. Proportionate rigor | The spec's Later list is not built; the rarest disagreement is settled by the simplest rule (closed is final) | PASS |
| VII. Desktop and touch | Rematch, Menu, previous and next are at least 48 px and have keys; layouts tested at the three sizes; the unbounded steps of an ended clocked drive are removed (research R12) | PASS |
| VIII. Living horizon | Rows, notice and watch bar stay below the horizon line; while watching the sky follows the room's tick without a jump | PASS |

## Decisions

| Point | Decision | Research |
|---|---|---|
| Sunrise gap of 12a | The player's own page wins over another page's report while two or more are racing: its `back` clears the report, its own end replaces it. From the moment fewer than two are racing the table is final, and the player's page accepts it | R3 |
| Clock offset | Ends are computed at race ticks, so the standings do not depend on it. `startAt` is corrected by the minimum of the `elapsed` samples on every room message | R5 |
| State at the deciding tick | Each page keeps the last 3 sunrise states of its own car and of each away car | R4 |
| Winner who dropped while visible | Everyone waits for their report or the release of the seat (at most 360 s) | R6 |
| Identical standings | The relay's table is the only source; pages replace, never merge; `welcome` carries it | R1 |
| New messages | `e` is bounded field by field; statuses get the bounds they lacked in 12a | R11 |
| The winner rule (FR-005) | `raceOutcome` in `src/net/standings.ts`, as the spec is written: a closed page's car can win | data-model.md |
| A page hidden at the start | It sends `away` at once, or the race could never end | R7 |
| Rematch | Spec 013's `start`; Start and Rematch count connected players | R10 |
| Last elimination: notice or standings | The standings, within 1 s | R13 |

**If the owner decides that a closed page cannot win**: the change is in `raceOutcome` (choose another first row among ends with `own: true`, and name the only connected player as `last` while closed pages' cars still race). In the second case `won` would come while the relay still counts the race as open, so `reportEnd`'s guard on `won` would change with it. Two functions and their tests.

## Size

Changed lines outside tests, docs and generated files. 12a's files hold about a quarter of comments, which is counted here.

| Phase of tasks.md | Lines |
|---|---|
| 2. Foundation: table, protocol, relay, session | 560 |
| 3. US3: winner and standings, with US1's elimination | 430 |
| 4. US4: rematch | 70 |
| 5. Slice 1 polish (snapshot) | 80 |
| **Slice 1** | **1,140** |
| 6. US1: notice and watching | 470 |
| 7. US2: the scoreboard of every player | 220 |
| 8. Slice 2 polish (snapshot) | 90 |
| **Slice 2** | **780** |
| **Total** | **1,920** |

Clearly above 1,500, so two slices. In slice 1 an eliminated player waits on spec 007's result panel with Menu only and the existing line `waitRacing` ("Waiting for the race under way to end"), and the standings replace it when the race ends; slice 2 replaces that wait with the notice and the watching view.

## Open risks

- **A two-player race and the sunrise gap** (research R3): a phone that was hidden, lost its connection, came back, met the target and reached the sunrise before it reconnected is out, because the other player has already won. The room cannot tell it from a closed page.
- **The 1 s on slow links** is arithmetic (0.83 s at 150 ms each way), not measured on real networks.
- **`src/main.ts`** is 1,412 lines and grows by about 300. New DOM and layout code goes to its own files; splitting the file is not part of this feature.
- **Every racing page hidden at once with its connection alive**: nobody steps the cars, so the race waits until one is shown or the seats are released; as in spec 013, nothing is built for it.
- **Version skew**: a page opened before a release that brings this relay sends `ended`, which the new relay drops. Rooms last minutes; nothing is built for it.

## Where things are

On `main` at 4eaa99c, so that no survey is needed; line numbers move as the slices are built.

| File | Places |
|---|---|
| `src/net/room.ts` | `join` 86, `leave` 130, `expire` 135, `canStart` 153, `start` 160, `advance` 181, `setAway` 192, `endRace` 199, `elapsedOf` 204 |
| `src/net/protocol.ts` | `isCar` 135 (holds the reach bound to extract), `statusFrom` 226, `limitOf` 248, `parseClient` 255, `roomFrom` 302, `parseServer` 322 |
| `src/net/session.ts` | `tellAgain` 219, `welcome` 233, `room` 266, `start` 276, `placeOf` 363, `frame` 431, `setHidden` 479, `ended` 492 |
| `src/net/ghost.ts` | `awayRace` 95, `stepAwayCar` 129 |
| `worker/room-object.ts` | `view` 72, `set` 109, `onHello` 165, `onSeated` 213 |
| `src/main.ts` | `updateRaceSound` 441, `showResult` 477, `checkRaceEnd` 496, `act` 530, session hooks 676, `leaveOnline` 729, `startOnlineRace` 750, `onlineDrive` 784, `startOffered` 810, `renderOnline` 821, `markerAvoid` 893, `updateOnline` 912, `onlineSnapshot` 997, `visibilitychange` 1058 |
| `src/loop.ts` | `poseBetween` 102, the clocked branch 214 |
| `src/ui/` | `screens.ts` 116 and 168, `menu-layout.ts` 151 to 190, `menu-dom.ts` 288: the online result's buttons |
| `tests/net/session.test.ts` | a fake socket and the `page()` helper, to reuse |

## Project Structure

### Documentation (this feature)

```text
specs/014-online-elimination-rematch/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/relay-protocol.md, contracts/debug-api.md
```

### Source Code

```text
src/net/standings.ts        NEW  ends, the winner and the order, what to report, kept states (pure)
src/net/room.ts             the race table, released seats, reportEnd, comeBack, join by an entry's key
src/net/protocol.ts         e, the table, elapsed, id, raced, bounds on statuses
src/net/ghost.ts            stepAwayCar keeps the sunrise states
src/net/session.ts          settle(), the new hooks, the clock's correction, reconnect when shown
worker/room-object.ts       wiring of the above
src/ui/standings-dom.ts     NEW  the standings panel
src/ui/online-layout.ts     NEW  standings; slice 2: rows, watch bar, notice (pure)
src/ui/screens.ts, menu-layout.ts, menu-dom.ts   button rematch in place of room
src/net/watch.ts            NEW, slice 2  whom to follow, keys, the watched race state (pure)
src/ui/watch-dom.ts         NEW, slice 2  rows, notice, label and buttons
src/loop.ts, src/render/stage.ts, src/audio/{race-mix,race-audio,audio}.ts   slice 2: Drive.at, setCarShown, ambience only
src/main.ts, src/ui/text.ts, src/ui/format.ts, src/style.css, src/debug/api.ts   both slices
```

**Structure Decision**: the relay and the pages share the table's types and the parse; only pages import the rules that read it. Screens get their own DOM files, created once at load.

## Complexity Tracking

None.
