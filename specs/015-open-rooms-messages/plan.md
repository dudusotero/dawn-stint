# Implementation Plan: The list of open rooms and quick messages

**Branch**: `dudusotero/ds13-open-rooms` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: `specs/015-open-rooms-messages/spec.md` (issue #13), the code of specs 013 and 014 on `main` at 7da3483, the review notes on PR #71, and the owner's decision of 2026-12-18 on message 8.

## Summary

- **The list** lives in memory in one new Durable Object, `RoomList`. An open room tells it when it goes on or off the list or its number of players changes, and every 15 s in between; a room that stops telling drops off. Pages look at it over a WebSocket and get every change pushed.
- **The sign of life**: while a room is open, its relay object asks every page every 15 s and each page answers from its message handler. Nobody heard for 40 s takes the room off the list.
- **The switch** is a boolean of the room that only its host changes, in the lobby and on the standings.
- **Quick messages** are one number from 1 to 8, passed on to every page of the room with the sender's number and kept nowhere. Each page shows them in its own language on the lobby's line, the scoreboard's row, and the ghost's label or marker, for 4 s.

Two slices, each playable on its own ([tasks.md](./tasks.md)): 1, open rooms; 2, quick messages.

## Technical Context

**Language/Version**: TypeScript (strict), as in the repository; the Worker is bundled by Wrangler.

**Primary Dependencies**: none new. The Cloudflare Workers runtime with a second Durable Object class, `RoomList`, its binding `LIST` and the migration `v2`.

**Storage**: none. The list and the messages are in memory; nothing new is saved on the device.

**Testing**: Vitest on the pure modules, and on both sessions with a fake socket; Web QA on the PR preview or with `pnpm preview:online` ([quickstart.md](./quickstart.md)).

**Target Platform**: as spec 013.

**Project Type**: static browser game with one Worker script for the relay.

**Performance Goals**: a change on the list reaches a list on screen at once (the spec allows 5 s); a vanished room is off within about 45 s (the spec allows 60 s); a message shows within a round trip. Per frame at most 8 rows and 7 labels or markers written, only when changed.

**Constraints**: `src/core/` unchanged; the list in memory only; the free plan's daily limits (research R4); every new small message at most 100 bytes.

**Scale/Scope**: about 2,050 changed lines outside tests and docs, in two slices (below). Risk high.

## Constitution Check

*GATE: passed before research and again after the design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | Only what the constitution names for the relay: forwarding message numbers within a room and listing the rooms open to everyone. Code and count only, in memory, nothing logged or stored. No game rule in the relay, no dependency. The second object is justified below | PASS |
| II. Original content | Own texts; the speech bubble is drawn in code; no asset | PASS |
| III. Deterministic core | `src/core/` untouched; every rule of the list, the switch, the caps and the messages is a pure function with unit tests; the snapshot reports every new state | PASS |
| IV. Spec-driven, gates | Issue #13, spec merged in #71. The migration reaches production only with an owner-approved release; nothing is deployed from a machine, no secret touched, nothing can be charged (research R4) | PASS |
| V. Proof of Done | Unit tests per rule and per acceptance scenario; Web QA per slice on the preview; label `ui` | PASS |
| VI. Proportionate rigor | The spec's Later list is not built; a forgotten open room and the 15 s after a restart of the list are written down, not handled | PASS |
| VII. Desktop and touch | Everything by keyboard, mouse and touch, targets of 48 px, layouts tested at the three sizes with the brake on either side; a second finger works while the first steers (research R11) | PASS |
| VIII. Living horizon | Nothing of this feature is drawn above the horizon line during a race | PASS |

## Decisions

| Point | Decision | Research |
|---|---|---|
| The list's home | `RoomList`, one object named `list`, memory only, awake exactly while it has an entry | R1 |
| How rooms report | One request per change and one every 15 s; dropped after 40 s without one; refills by itself within 15 s of a restart | R1 |
| Migration | `v2` with `new_sqlite_classes: ["RoomList"]`; the binding at the top level and under `previews`; `ci.yml`, `deploy.yml` and `pnpm preview:online` unchanged | R3 |
| Sign of life | Asked by the relay, answered from the page's message handler, so a slowed hidden tab still answers; it decides only whether the room is listed, never a seat | R2 |
| Free plan | About 62 200 of 100 000 requests on a busy day, of which this feature about 4 600; duration about 11 100 of 13 000 GB-s, where an hour with an open room on the list now takes one object-hour more | R4 |
| The out notice in landscape (r4973061408) | It starts right of the widest possible rows (x 320 at 844 × 390), wherever the rows end at the moment | R10 |
| Messages held back while frozen (r4973061414) | Shown only if the page was awake when they arrived: a frame in the last second, and no gap of more than 1 s in the second before | R9 |
| Caps | Each kind has its own count: statuses 30, spec 013 and 014's other messages 30, the switch 5, signs of life 5, quick messages 5 a second per connection; and one quick message a second per player, also over a new connection | R7 |
| The sender's own message | Shown when the relay sends it back, so one that was dropped is shown to nobody | R8 |
| Message 8 | "Good luck!" / "Boa sorte!" (owner, 2026-12-18); no messages on the standings. Closed | spec, Clarifications |
| The eight texts | One table, `QUICK_TEXT` in `src/ui/text.ts`; changing a text is one line | data-model.md |

## Size

Changed lines outside tests, docs and generated files. Spec 014's slices were planned at 1,140 and 780 lines and came to 1,568 and 993 added, so these numbers already carry that difference.

| Area | Slice 1 | Slice 2 |
|---|---|---|
| Relay: `worker/`, `wrangler.jsonc` | 240 | 15 |
| Net: `src/net/` | 315 | 225 |
| Screens and layouts: `src/ui/` | 285 | 430 |
| Styles: `src/style.css` | 70 | 90 |
| Wiring and snapshot: `src/main.ts`, `src/debug/api.ts` | 135 | 245 |
| **Total** | **1,045** | **1,005** |

**Recommendation: two slices**, since about 2,050 is clearly above 1,500. The cut is between the spec's own halves. Slice 1 has all the new relay risk (the second object, the migration, the beat, the list) and almost no race screen; with it, anyone can open a room and find one. Slice 2 has all the race screen's layout and touch risk and adds one forwarded message to the relay. Neither leaves anything half done in between.

## Open risks

- **Duration is the tighter free limit** (research R4): one open room forgotten on a screen would use the day's allowance in about 14 hours, and online play would then fail until 00:00 UTC. Nothing is charged.
- **The 20:1 ratio** for WebSocket messages is documented for billing, not expressly for the Free plan's daily limit. Spec 013 rests on it already.
- **The first Preview with two classes** is seen only when slice 1's PR runs CI; agents never upload one. If it fails, `pnpm preview:online` is the fallback and the PR says so.
- **A real phone**, locked or in flight mode, and a desktop tab hidden for more than 5 minutes were not tried: the 60 s and the answer from a hidden tab rest on the documentation. Quickstart step 5 is the check by hand.
- **How long a dead connection stays open** in Cloudflare is not documented, so a room whose pages vanished without a close may keep its seats for a while, off the list but reachable by its code, as today.
- **`src/main.ts`** is 1,878 lines. New DOM and adapters go to files of their own; splitting the file is not part of this feature.

## Where things are

On `main` at 7da3483, so that no survey is needed; line numbers move as the slices are built.

| File | Places |
|---|---|
| `worker/room-object.ts` | `fetch` 59, `view` 78, `set` 121, `schedule` 133, `onMessage` 164, `onHello` 180, `onSeated` 235, `onClose` 293 |
| `worker/index.ts` | the whole file, 34 lines |
| `src/net/protocol.ts` | `ClientMessage`, `RoomView` and `ServerMessage` 58 to 115, `parseClient` 335, `roomFrom` 423, `parseServer` 453, `Rate` and `admit` 510 to 533 |
| `src/net/room.ts` | `Room`, `createRoom`, `canStart` |
| `src/net/session.ts` | `setRoom`, `onMessage`, `open`, `connect`, `leave` |
| `src/net/markers.ts` | `layoutMarkers` |
| `src/ui/online-dom.ts` | the form, the lobby, `setLabels`, `setMarkers`, `show` |
| `src/ui/online-layout.ts` | `standingsLayout`, `rowsLayout`, `noticeLayout`, `watchLayout` |
| `src/ui/screens.ts` | `buttonsOf`, `RESULT_REMATCH`, `offerRematch`, the `rematch` input and its `gone` test |
| `src/ui/menu-dom.ts`, `menu-layout.ts` | `setLabels`, `update` (the `rematch` flag), `menuLayout` for an online result |
| `src/ui/watch-dom.ts`, `format.ts` | `setRows`, `playerRows` |
| `src/main.ts` | `createSession` hooks, `openOnline`, `leaveOnline`, `renderStandings`, `renderOnline`, `markerAvoid`, `updateWatch`, `updateOnline`, `onlineSnapshot`, `createOnline`, the `keydown` listener for `watchInput`, `resize` |
| `tests/net/session.test.ts` | the fake socket and the `page()` helper, to reuse |

## Project Structure

### Documentation (this feature)

```text
specs/015-open-rooms-messages/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/relay-protocol.md, contracts/debug-api.md
```

### Source Code

```text
worker/list-object.ts       NEW, slice 1  the Durable Object RoomList
worker/room-object.ts       slice 1: the switch, the beat, telling the list; slice 2: passing m on
worker/index.ts, worker/cloudflare.d.ts, wrangler.jsonc   slice 1: /relay/list, the types, the binding and v2
src/net/open-rooms.ts       NEW, slice 1  the list's rules and its message (pure)
src/net/list-session.ts     NEW, slice 1  the page's connection to the list (adapter)
src/net/quick.ts            NEW, slice 2  keys, the second, what shows, awake (pure)
src/net/protocol.ts, session.ts   both slices
src/net/room.ts             slice 1: open
src/net/markers.ts          slice 2: tall markers
src/ui/quick-dom.ts         NEW, slice 2  onPress, the eight buttons, the race's button
src/ui/online-dom.ts        slice 1: the list, the switch, the room's state; slice 2: messages in the lobby, labels, markers
src/ui/online-layout.ts     slice 1: the standings' switch; slice 2: the notice, the button, the open messages, labels
src/ui/screens.ts, menu-layout.ts, menu-dom.ts   slice 1: the button open
src/ui/watch-dom.ts, format.ts   slice 2: the row's message
src/main.ts, src/ui/text.ts, src/style.css, src/debug/api.ts   both slices
```

**Structure Decision**: as in specs 013 and 014, rules are pure modules of `src/net/` shared by the relay and the pages; `worker/` only adapts sockets, timers and stubs.

## Complexity Tracking

| Addition | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| A second Durable Object class and its migration | A room's object knows no other room, and the list needs one place in memory that all of them can tell | A special name in the class `Room` avoids the migration but mixes two roles in one class; storage is not allowed |
