# Implementation Plan: Achievements, kept on the device

**Branch**: `dudusotero/86-achievements` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

A pure function in the core reads each race tick's states, before and after, and says which achievements that tick earned; another reads an online race's table. Both stand beside the race, as the race's sounds do: nothing of them is in `RaceState` and no rule reads them. What is earned goes at once to a small store with its own key, and from there to a queue of notices that one DOM element shows beside the road, on the result screen or on the standings. The title screen gets a fifth button that opens the list.

## Technical Context

TypeScript, Vitest and Playwright as before; no new dependency or asset. One new saved key, `dawn-stint.achievements`. `RaceState`, the relay and the online messages do not change. One slice, about 800 changed source lines outside tests and docs. Risk high (save data).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The race's rules | `src/core/achievements.ts`: `trackRace(state)` and `trackTick(tracking, before, after)`, called once per tick from `raceTick` in `main.ts`, which every driven race already calls for its sounds. The tracking is plain data: the day under way, the ticks of its two weather stretches, and whether a clean day, the snow and the fog can still be earned | FR-002. The same for one tick or 600 a frame, since it sees ticks and no time. The title's drive, a watched race and `?race=1` never call `raceTick`. Rejected: fields in `RaceState` (sent online, and a rule could read them) |
| D2. Days completed | A sunrise that completes a day earns `day1`, `days5` and `days10` for **that many days completed or more** (first review note) | A race started with `?day=10` completes 10 at its one sunrise and earns the three, as SC-004 expects. In a race from day 1 it is the same as "exactly" |
| D3. The target met on the sunrise | The target is met on a tick when `day.met` turns true, **or when the day's number goes up while the state before was not met yet** (second review note) | `stepRace` has already started the next day in the state after *D* = 10 800, so `day.met` never shows there |
| D4. The weather's ticks | From spec 018's constants: snow from start − half a ramp to end + half a ramp, fog from start − a ramp to end, both ends left out | If the owner tunes a ramp, the rule follows. Tested against `snowCover` and the fog as drawn |
| D5. A reload in an online race | `trackRace(state)` of a state in the middle of a day gives up the clean day, and each stretch whose first tick has passed | FR-002. A state exactly at a sunrise loses nothing |
| D6. The online two | `onlineEarned(entries, n)` in `src/net/standings.ts`, from the table alone, with `raceOutcome` for the winner; a released seat earns nothing. `main.ts` asks it whenever the room changes or this page's race ends, and only once this page no longer races | A proxy's end can be taken back while this page still drives (spec 014), so the table counts only when its own race is over here too |
| D7. The store | `src/save/achievements-store.ts`: a JSON array of identifiers. `earn(ids)` reads the key again, joins what is there with what it has in memory, writes, and returns the new ones. Reading and writing share one `try`, so after a failed read nothing is written over | FR-003. Another tab's are never dropped, and an achievement another tab has just earned is not announced twice. Unknown identifiers are kept in the file and not shown: a later version may have written them |
| D8. From the best result | `earnedByDays(days)`, the same numbers as D2: at load in silence, and whenever a new best is saved, with a notice | FR-003, FR-004. SC-003's third race earns `day1` and `days5` this way, at its end |
| D9. The notices | `src/ui/award.ts`, pure: a queue and the place and time of the one showing. `stepAwards(state, now, place)` starts it, drops it after 4 s and starts it again, whole, when its place changes or goes away | FR-004. `place` is `race`, `watch`, `result`, `standings` or none; a tip, the out notice, a pause and a hidden page give none. Timed by the menu's clock, so the debug pause does not stop it |
| D10. The notice's place in a race | `awardLayout`, pure: 40 px high, as wide as its text. Landscape: 8 px under the horizon, 12 px from the safe area's right edge. Portrait: 6 px under the scoreboard, centred under it and moved sideways only as far as the brake, the pause and the messages buttons ask; with no room there, between the car's sweep and the scoreboard. Worked out again on every frame while one shows, from its measured width | Measured before the plan on the production build, see below |
| D11. On the result and the standings | The trophy line's element shows the notice. It keeps its height once used, so the panel does not jump as notices come and go | FR-006. `PANEL_LINES` and `STANDINGS_LINES` already hold room for it |
| D12. The title screen | Landscape: one column while the logo keeps 48 px, else two columns that end left of the car, which makes three rows at 844 × 390. Portrait: Options and the language share the last row, so four rows as today | FR-007. Three of the rows in portrait, and half of the last one in landscape, still have room to pair for #85 |
| D13. The list | A screen `achievements` in the screen machine, with Back as its one button, and one scrolling element, `src/ui/achievements-dom.ts`, placed by `achievementsLayout` in `src/ui/achievements-layout.ts`. Its rows share the height there is, from 42 to 64 px, and end 16 px above Back, which is always highlighted and so leans 15 px over its place. A CSS grid that fills column by column | FR-007. The browser scrolls by finger and wheel; the arrow keys scroll it from `main.ts`, since Back is the only button |
| D14. The marks | Earned: today's cup, filled, in amber. Missing: the same cup as an empty outline, in grey | FR-006, FR-007: shape as well as colour, one mark |
| D15. Double taps | Spec 017's 400 ms guard also covers the list and the title screen that follows it | Back lies where the title has its last row, and the title's buttons appear under Back |
| D16. The old trophy line | `trophy` goes from the texts, the result and standings panels and the snapshot; `hasTrophy` stays for the title's mark | FR-006 |

**Tried before the plan.** On the production build of `main`, the horizon line, the car's sweep and the scoreboard leave these places for a notice 40 px high: at 1280 × 720 from y 134 to 174 (bound 200), at 844 × 390 from 76 to 116 (bound 140), at 390 × 844 from 724 to 764, with 270 px clear of the brake on either side, where the longest name needs about 170.

**Slicing.** One slice, as the estimate is well under 1,500 lines.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Asked for by the owner (#86); one button and one screen, justified in the spec's Assumptions; no setting or dependency | PASS |
| II | The names and the mark are the game's own; no asset | PASS |
| III | The rules are pure, in `src/core/` and `src/net/standings.ts`, unit tested; nothing in the race reads them; the debug view reports them | PASS |
| IV, V | Issue #86, spec merged in #94, amendment merged by the owner in #96 (1.1.0); the design edits are those the spec names; CI, Web QA (label `ui`) and the Code Reviewer before merge | PASS |
| VI | Tests of SC-001, SC-002 and the layouts only; nothing from Later | PASS |
| VII | Keyboard, mouse and touch, both orientations; fixed work per frame, and the queue holds eleven at most | PASS |
| VIII | The notice lies below the horizon line | PASS |
| Technical Constraints | Saved data now names achievements; only identifiers are kept and nothing is sent; every text is in both languages | PASS |

Checked again after the design: no violation, no complexity to justify.

## Files

New: `src/core/achievements.ts`, `src/save/achievements-store.ts`, `src/ui/award.ts`, `src/ui/award-dom.ts`, `src/ui/award-line.ts`, `src/ui/achievements-layout.ts`, `src/ui/achievements-dom.ts`, with tests in `tests/core/`, `tests/save/` and `tests/ui/`. Changed: `src/main.ts`, `src/net/standings.ts`, `src/ui/screens.ts`, `menu-layout.ts`, `menu-dom.ts`, `text.ts`, `format.ts`, `trophy.ts`, `result-dom.ts`, `standings-dom.ts`, `src/debug/api.ts`, `src/style.css`, their tests, `docs/game-design.md`, `README.md`, `CLAUDE.md` and a note at each replaced line of specs 011 and 014. The debug fields are in [contracts/debug-api.md](./contracts/debug-api.md). Research, data model and quickstart are left out: the decisions are above, what is saved is one array of identifiers, and SC-003 to SC-006 are the validation guide.
