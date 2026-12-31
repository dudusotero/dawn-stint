# Implementation Plan: Invite a friend in one tap, and anyone's rematch

**Branch**: `051-invite-rematch-s1` (slice 1) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/051-invite-rematch/spec.md` (issue #212, merged as 215db89 with PR #226), the Code Reviewer's plan notes on PR #226 (seven in the review body, eight inline), and `main` at 215db89 (spec 050 built, so the result's reason and tip panel is in place).

## Summary

Two slices. **Slice 1** (this branch): "Invite a friend" / "Chamar um amigo" on the race alone's result, the race of the day's result and the online standings; the ready-made message "Race me in Dawn Stint 🏁 Room {code}: {link}" sent through the share sheet inside the press, else the clipboard (R2); after a race alone one press makes a private room under the code picked at the press and crossfades the result into its lobby, the 3D picture included (R3); a room's link never dies: a page that held a seat, or pressed Join on a link, makes the room again under the same code when the relay answers `no-room` (R5), and a page shown again after 5 s hidden renews its connection quietly (R6); the link opens on a one-button join view with a funny nickname and a draw button, Join focused (R8, R9); the relay gives a repeated nickname a number ("Ana 2") for every page (R7); the protocol rises from 49 to 50. **Slice 2**: anyone's rematch with the relay's 15 s count, the count line and the joined line on the standings and in the lobby, and "Best of three"; the relay puts out a racing, connected player who has sent nothing for 35 s (`SILENT_HOLD_MS`, FR-009), so a phone that fell asleep holds nobody's race; the protocol rises to 51 if released apart (R12).

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: none added.

**Storage**: unchanged formats. The nickname in `dawn-stint.settings` is written at one more moment (a room's welcome after Join or an invite); nothing new is stored on the device or the relay.

**Testing**: Vitest for the pure modules (`names.ts`, `funny.ts`, `rejoin.ts`, `invite.ts`, `room.ts`, the layouts, the texts), a fake relay built on `room.ts` for SC-003's slice-1 scenarios, one test per acceptance scenario; Web QA on the production build over `pnpm preview:online` (SC-005, SC-006, [quickstart.md](./quickstart.md)).

**Target Platform**: current desktop and mobile browsers; Cloudflare Workers for the relay.

**Project Type**: static web game with its minimal relay.

**Performance Goals**: nothing per tick; per frame, the lobby's model as today plus one comparison for the "Link copied" line; one renewal per page shown after 5 s hidden.

**Constraints**: no file under `src/core/` changes; no rule, `RaceState`, status or away state changes; the relay stores nothing new (the shown name lives with the seat in memory); every string in both languages; the horizon line never covered (the result and standings panels cover what they covered before).

**Scale/Scope**: slice 1 about 1 100 changed lines outside tests, docs and generated files (estimate: `main.ts` 300, `online-dom.ts` 150, `session.ts` 120, `menu-layout.ts` 70, `online-layout.ts` 60, `names.ts` 50, `funny.ts` 40, `rejoin.ts` 50, `invite.ts` 40, `room.ts` 20, `protocol.ts` 30, `screens.ts` 20, `menu-dom.ts` 15, `text.ts` 30, `debug/api.ts` 80, `style.css` 60), about 900 in `tests/`. Slice 2 about 700.

## The reviewer's notes, settled

| Note | Settled by |
|---|---|
| 1. FR-002 vs FR-003 on a refused share (`NotAllowedError` after a slow room) | Plan, research R2: the share goes inside the press with the code picked there, so the room's speed never matters; any rejection but `AbortError` tries the clipboard ("Copied", "Link copied" in the lobby), and when that fails too the lobby opens with Share highlighted (`refused` after `NotAllowedError`, else `failed`); SC-005 covers it with `navigator.share` stubbed to reject with `NotAllowedError` and the clipboard denied (quickstart.md, scenario Q3) |
| 2. The crossfade must cover the 3D picture (result over a still race image, lobby over the title drive) | Plan, R3: the race's last picture is copied into the handover canvas and faded out over 300 ms over the title drive, while the result panel fades out and the lobby fades in |
| 3. Superseded requirements must be named | Plan, "Superseded requirements" below; the build PR of each slice updates the design document |
| 4. The lobby with the count line and a guest's Rematch is missing from the layout list | Slice 2 (T040 lays out and tests the lobby's count line and a guest's Rematch); the spec's FR-005 already places the count line in the lobby and SC-004 lists the lobby's count line |
| 5. Bump the protocol in each release whose messages change | Plan, R12: 49 → 50 in slice 1 (the shown names); 50 → 51 in slice 2 unless both ship in one release; the spec's FR-005 sentence is corrected in this branch (wording) |
| 6. FR-007 "so the whole is 12" → "at most 12"; the offensive check on the typed name | Spec wording corrected in this branch; R7 keeps the check on the typed nickname and adds the shown name, so a cut never shows a listed word |
| 7. A full room needs 9 clients | Plan, R13: protocol-level WebSocket clients hold the 8 seats in Web QA (quickstart.md, Q6) |
| Inline, FR-004: a join refused (full or gone) saved a drawn nickname | Spec (fixed in review, fa179fa): saved only at the welcome; R9 |
| Inline, FR-003 (1): keep creating until the first welcome; the `taken` retry uses `settings.nickname` | Plan, R5: the session retries the same hello until a welcome, and a `taken` retry uses the nickname the session was given |
| Inline, FR-003 (2): share inside the gesture; which errors are refused or failed | Plan, R2 |
| Inline, FR-003 (3): guards (Invite never the default highlight, the lobby after Invite, the join view's Join) | Plan, R4 |
| Inline, FR-007 (1): a cut name can make an offensive word | Plan, R7: the shown name is checked too |
| Inline, FR-007 (2): a typed "Ana 2" is decided by the rule | Spec wording (Later entry removed, the result "Ana 2 2" stated in FR-007); R7 |
| Inline, FR-007 (3): "at most 12" | Spec wording |
| Inline, FR-007 (4): a returning hello overwrites `nickname` | Plan, R7: `Seat.name` is decided once in `join` and a returning hello never changes it |
| Inline, FR-005 (1): a frozen phone whose socket looks open holds a count's race | Slice 2: Later in the spec (today's host Start has the same gap), added with slice 2's wording |
| Inline, FR-005 (2): the version refusal is spec 047 R11's | Spec wording (FR-005 cites spec 047 R11) |
| Inline, FR-005 (3): `waitRematch` stays only for the alone case | R14; slice 2 |
| Inline, FR-005 (4): split FR-005's tests by rule | Slice 2's tasks T031 to T036, one test per rule |
| Inline, FR-001 (1, 2): no room for another row at the low sizes; the beside column at 640 × 280 | Plan, R10: one row of all the buttons on the low result (wider than the panel where needed); a two-line invite label in the beside column; the count line goes in the column's waiting place (slice 2) |
| Inline, FR-001 (3): 568 × 320 beside form with 4 px labels, on `main` | Not one of the eleven sizes and not changed by this feature; left as it is |
| Inline, FR-002: the lobby's Share after a failed sheet | Plan, R2: the lobby's Share copies too, and shows "Not shared" in the line's place when neither works |
| Inline, User Story 1 scenario 2: a room made from the daily result races an ordinary room race | Plan, R14: `setUpOnlineRace` already sets the day's race off (spec 043 FR-002) |

## Superseded requirements

Slice 1 supersedes: spec 013 FR-001 (a room link with a saved nickname joined at once; now the join view, one press) and FR-002 (nicknames shown as typed; now the relay's shown name with its number); `docs/game-design.md` User Story 10 scenario 1 (the link opens the lobby straight away; equal nicknames told apart by colour only), the story's opening paragraph, FR-083 and FR-084, which the slice-1 PR updates. Slice 2 supersedes spec 014 User Story 4 scenario 2 ("Waiting for the host") and `docs/game-design.md` FR-088 and FR-037's count, which the slice-2 PR updates.

## Constitution Check

*GATE: passed before Phase 0; re-checked after Phase 1.*

- I. Simplicity: no new screen in the screen machine, no new dependency; one button on three screens and one view in the online overlay. The relay stays minimal: the shown name is a room rule on the nickname it already forwards, in memory for the seat's life; making a room again is the creation it already does under a code whose last seat left; it stores nothing. Pass.
- II. Original content: original texts and nicknames, an inline SVG die drawn in code; no third-party asset. Pass.
- III. Deterministic core: no file in `src/core/` changes; the new pure modules (`names.ts`, `funny.ts` with its random function passed in, `rejoin.ts`, `invite.ts`) live in `src/net/` and `src/ui/`, unit-tested; no rule reads them. Pass.
- IV. Spec-driven factory: spec merged with a PASS (#226); the design document's FR-083, FR-084, User Story 10's paragraph and scenario 1 gain the spec's decisions in the slice-1 PR, which the spec requires (FR-008); the wording fixes to the spec ride along (principle VI). Pass.
- V. Proof of done: unit tests for SC-001 to SC-004's slice-1 parts, Web QA for SC-005 and SC-006; label `ui`. Pass.
- VI. Proportionate rigor: 8 FRs and 6 SCs; edge cases outside normal play are in Later; one test per acceptance scenario. Pass.
- VII. Desktop and touch: the invite, the join view and the lobby work by keyboard (Enter presses the focused Join; Tab reaches the draw button) and by touch at the eleven sizes; buttons at least 48 px. Pass.
- VIII. Living horizon: the result, the standings and the lobby cover what they covered before; the crossfade lasts 300 ms between two menus and never touches a race. Pass.

Re-checked after design: no violation. Complexity Tracking is empty.

## Risk

High-risk area: online rooms and the relay. `room.ts`'s `join` gains the shown name (new seats only); the room view and the table carry one more key each, so the protocol rises and an older page is refused as spec 047 R11 decided. The session's refusal handling changes (R5) and gains a quiet renewal (R6); both are covered by the fake-relay tests of SC-003. No file under `src/core/`, the loop, the race's rules, the statuses, the away states or the saved formats change.

## Project Structure

### Documentation (this feature)

```text
specs/051-invite-rematch/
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

### Source Code (repository root), slice 1

```text
src/net/names.ts           # new, pure: shownName (fold, number, cut)
src/net/funny.ts           # new, pure: the two lists, drawFunny
src/net/rejoin.ts          # new, pure: nextTry after a refusal
src/net/room.ts            # Seat.name decided in join
src/net/protocol.ts        # PROTOCOL_VERSION 50; RoomPlayer.name, Entry.name parsed
src/net/nickname.ts        # shownNickname checks the shown name too
src/net/session.ts         # the tries of R5, the seated hook, renew (R6), the nickname kept
src/net/standings.ts       # Entry.name
worker/room-object.ts      # the view's name, entries' name
src/ui/invite.ts           # new, pure: the message, the share outcome
src/ui/screens.ts          # the invite button on the three result screens
src/ui/menu-layout.ts      # the result's three rows, the low row of all buttons
src/ui/online-layout.ts    # the standings' invite row and beside column
src/ui/menu-dom.ts         # the invite label (two lines in the beside column)
src/ui/online-dom.ts       # the join view, the lobby guard, the highlighted Share, fade-in
src/ui/format.ts           # standings and rows use the shown name
src/ui/text.ts             # the new strings, EN and PT
src/main.ts                # wiring: invite, crossfade, join view, remake, renew, names
src/debug/api.ts           # snapshot additions (contracts/debug-api.md)
src/style.css              # the join view, the draw button, the fades
tests/net/names.test.ts, tests/net/funny.test.ts, tests/net/rejoin.test.ts,
tests/net/relink.test.ts (fake relay), tests/net/room.test.ts (added cases),
tests/ui/invite.test.ts, tests/ui/invite-layout.test.ts, tests/ui/screens.test.ts (added cases),
tests/ui/text.test.ts (added cases), tests/net/protocol.test.ts (version 50)
```

**Structure Decision**: the existing single project; the relay's code in `worker/` uses the shared pure rules of `src/net/`.

## Complexity Tracking

Empty: no violation to justify.
