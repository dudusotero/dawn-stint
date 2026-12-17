# Implementation Plan: Online rooms, nicknames and ghosts

**Branch**: `feat/013-online-rooms-ghosts` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/013-online-rooms-ghosts/spec.md` (issue #12, part 12a), the owner's design round on #12 (relay as a Durable Object inside the Worker `dawn-stint`; 12a/12b split; "Play together" and room links) and the Code Reviewer's notes on PR #64 (a hidden car's full state, a closed tab's end, nickname counting and NFC, a replaced page, free-plan limits, a local relay, previews with a Durable Object).

## Summary

Private rooms of 2 to 8 by code or link, nicknames, the host's start with a 3 s countdown, every player racing their own copy of the same road with the others drawn as ghosts (or markers when out of the drawn stretch), no pause, and dropping and coming back:

- **Relay** (`worker/`): the Worker gets a script and a Durable Object `Room` per room code; the object keeps the room in memory and applies the pure room rules of `src/net/room.ts` (numbers, host, start, holds), forwards statuses and the away states, and refuses other origins, oversized, malformed and too-frequent messages (research R1, R2).
- **Pure online modules** (`src/net/`, unit-tested): nickname rule and word list, room rules, message parse and encode, ghost placement and blending, marker text and layout.
- **Session adapter** (`src/net/session.ts`): one WebSocket, seat key in `history.state`, reconnects (not after `replaced`), the room clock, statuses 10 a second, the away state on hide, stepping others' away cars and reporting their ends (research R5 to R8).
- **Loop**: a drive may be clocked: the loop steps it to a target tick from the room's clock instead of counting frames, so nothing pauses an online race and a page catches up when shown.
- **Screens**: title button "Play together", new screen `online` with a DOM overlay (nickname form, lobby, messages), a countdown over the race, the result screen's "Back to the room".
- **Drawing**: 7 ghost cars (unlit, translucent, a ground glow, no fog) created at load; nickname labels and markers as DOM elements created once.
- **CI preview**: `wrangler preview --name pr-<n>` instead of the version alias (research R3); `wrangler.jsonc` gets the script, the binding (top level and `previews`), `run_worker_first` and the `v1` SQLite migration.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target; the Worker is bundled by Wrangler (esbuild) from TypeScript.

**Primary Dependencies**: Three.js (existing); Cloudflare Workers runtime with Durable Objects (the platform the game already deploys to); no new package. Worker types are a small local declaration file (`worker/cloudflare.d.ts`), not `@cloudflare/workers-types`.

**Storage**: `Settings.nickname` added to `dawn-stint.settings`; the seat key lives in `history.state` only; the relay writes nothing.

**Testing**: Vitest on `src/net/*` pure modules, the race state's plain-data round trip and step equality (SC-001), the settings' nickname and the text table. Web QA plays SC-002 to SC-006 on the PR preview, or locally with `pnpm preview:online` ([quickstart.md](./quickstart.md)).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS; Cloudflare Workers (Free plan).

**Project Type**: static browser game with one Worker script for the relay.

**Performance Goals**: per frame, at most 7 ghosts placed and 7 labels and 7 markers written; nothing created after load; one status message per 100 ms; catching up a hidden page steps at most two race days (21 600 ticks, about 0.1 s on a desktop).

**Constraints**: the core is unchanged and stays deterministic; the relay holds no game rule; nothing new is collected or stored; no new external service.

**Scale/Scope**: one slice (risk high). New: `worker/index.ts`, `worker/room-object.ts`, `worker/cloudflare.d.ts`, `src/net/{nickname,room,protocol,ghost,markers,session}.ts`, `src/render/ghosts.ts`, `src/ui/online-dom.ts`, tests. Changed: `wrangler.jsonc`, `package.json` (script), `.github/workflows/ci.yml` (preview command), `tsconfig.json`, `eslint.config.js`, `src/loop.ts`, `src/main.ts`, `src/ui/{screens,menu-layout,menu-dom,settings,text}.ts`, `src/assets/palette.ts`, `src/render/{bend,stage}.ts`, `src/debug/{api,flags}.ts`, `src/input/keyboard.ts`, `src/style.css`, `CLAUDE.md`, `README.md`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | The only server-side part is the relay the constitution allows: it forwards race status (statuses and away states), nicknames and room data, holds no game rule and stores nothing (memory for the room's life only). No account, no new dependency; one menu button and one screen | PASS |
| II. Original content | 8 new palette colours and texts of our own; the ghost reuses the player car model already credited | PASS |
| III. Deterministic core | `src/core/` untouched; the room's tick comes from the adapter's clock; the others' away cars are stepped by the same `stepRace` with the neutral command; plain-data round-trip test (SC-001). Debug pause/step refused only during an online race; kept for every single-player race | PASS |
| IV. Spec-driven, gates | Issue #12 `factory`, spec merged in #64. Production unchanged until an owner-approved release (`deploy.yml` untouched; `wrangler deploy` will apply the migration then). CI previews keep `continue-on-error`; no secret read or set; nothing deployed from a machine | PASS |
| V. Proof of Done | Unit tests (SC-001) and one per acceptance scenario where pure; Web QA on the preview with two contexts; label `ui` | PASS |
| VI. Proportionate rigor | 8 FRs / 6 SCs as specified; spec's Later list not built | PASS |
| VII. Desktop and touch | The online screen uses native inputs and buttons (keyboard and touch); markers avoid the brake button; work per frame bounded (7 ghosts) | PASS |
| VIII. Living horizon | Countdown and ahead markers stay below the horizon line; ghosts never hide it | PASS |

Post-design re-check: PASS. No Complexity Tracking entry.

## Decisions the spec and the review left to the plan

- **A hidden page's full state** (review, FR-006): the page sends its `RaceState` once on hide (`away`); the relay forwards it and keeps the latest per player for the room's life; every page steps it with the neutral command on its own copy of the road (research R5).
- **A closed tab's end** (review): the first page whose stepped copy of an away car reaches a result reports `ended` for it, so Start comes back at that sunrise, not after the 360 s hold (research R6).
- **Nickname counting** (review): NFC, then 1 to 12 code points of letters, digits and single spaces; the same function on the page and in the relay (research R9).
- **A replaced page** (review, spec risk): close code 4001; such a page never reconnects (research R8).
- **Free-plan limits**: incoming messages at 20 to 1 → a full room racing costs 14 400 requests an hour, about 6.9 hours of 8-player racing a day within 100 000; about 28 room-hours of duration (research R2).
- **Local relay for Web QA**: `pnpm preview:online` (`vite build` then `wrangler dev` on port 8788, local emulator only) (research R4).
- **PR previews**: Worker Previews (`wrangler preview --name pr-<n>`) carry a Durable Object per preview according to Cloudflare's docs; version-alias previews do not. Unverified until this PR's CI runs (research R3).
- **The room's clock**: `start` with `in: 3000`, `elapsed` on (re)join, no clock sync (research R7).
- **Snapshot and protocol names**: [contracts/debug-api.md](./contracts/debug-api.md), [contracts/relay-protocol.md](./contracts/relay-protocol.md).

## Project Structure

### Documentation (this feature)

```text
specs/013-online-rooms-ghosts/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/relay-protocol.md
├── contracts/debug-api.md
└── tasks.md
```

### Source Code

```text
worker/index.ts             the Worker script: /relay/rooms/<CODE> → Room object; origin check
worker/room-object.ts       the Durable Object: sockets, timers, room rules from src/net/room.ts
worker/cloudflare.d.ts      the few Workers types used
src/net/nickname.ts         nickname rule, word list, shown name
src/net/room.ts             pure room rules (relay)
src/net/protocol.ts         messages: parse and encode, limits
src/net/ghost.ts            ghost placement, blending, staleness, gap
src/net/markers.ts          marker text and layout
src/net/session.ts          the page's WebSocket session (adapter)
src/render/ghosts.ts        7 ghost cars and their glow
src/ui/online-dom.ts        online screen overlay, countdown, labels, markers
src/loop.ts                 clocked drives
src/main.ts                 wiring
tests/net/*.test.ts, tests/core/online-determinism.test.ts
```

**Structure Decision**: the relay's rules live in `src/net/room.ts` so Vitest covers them without the Workers runtime; `worker/` only adapts sockets and timers.

## Complexity Tracking

None.
