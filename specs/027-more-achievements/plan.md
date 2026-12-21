# Implementation Plan: Achievements for the police, lane changes and new vehicles

**Branch**: `027-more-achievements-build` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

Four more identifiers join spec 021's eleven, after them. Their rules go into the same per-tick function, `trackTick` in `src/core/achievements.ts`, which already reads every driven race tick's states, before and after, beside the race: its tracking record gets the traps counted, the roles overtaken today, the signalling overtakes and whether the race is still crash-free. A small pure function tells a vehicle's role (ambulance, fire truck, police) from its id and kind with the hash the drawing uses. The list, the store, the notices and the online path take the four without change beyond the texts and the count.

## Technical Context

TypeScript, Vitest and Playwright as before; no new dependency, asset or saved key. `RaceState`, the traffic, the police, the relay and the online messages do not change. One slice, about 200 changed source lines outside tests and docs. Risk high (save data, as spec 021).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The roles | `src/core/roles.ts`: `vehicleRole(vehicle)` gives `'ambulance'`, `'fireTruck'`, `'police'` or null. A van whose `carModelIndex(id, VAN_MODEL_COUNT)` is `AMBULANCE_VAN_INDEX` (1 of 3), a truck whose `carModelIndex(id, TRUCK_MODEL_COUNT)` is `FIRE_TRUCK_INDEX` (2 of 4), and `isPolice` | FR-003. `render/vehicle-fit.ts`'s `modelIndex` is `carModelIndex`, so rule and drawing agree on every id; the counts and places are tested against the manifest's lists, as spec 026 does for the police. Rejected: reading the manifest from the core (assets are not rules) |
| D2. Which vehicles were overtaken on a tick | Only when `after.overtakes.passes` rose: the ids whose side in `before.overtakes.sides` is `ahead` and in `after.overtakes.sides` is `behind`, which are exactly the passes `updateOvertakes` counted; their states come from `trafficBetween(after.traffic, after.tick, …)` within `COUNT_WINDOW` of the car | FR-001: spec 005's pass, on its tick, with the vehicle's kind and lane-change phase of that tick. No work on the ticks with no pass. Rejected: a list of passed ids in `OvertakeState` (changes the race state) |
| D3. `cleanGetaway` | `after.police.pursuit` with `end === after.tick` and `after.result === null` | Clarification 1: busts and a sunrise end set `result` on that tick; a met sunrise does not. Needs nothing remembered |
| D4. `byTheBook` | `trapsBetween(seed, before.car.distance, after.car.distance)` with `speedShown(after.car.speed) <= trap.limit` adds to `traps`; earned when it reaches 5. Only for a race with traffic and a day, and not on a bust tick, the same conditions as `fineTraps` in `stepRace` | Clarification 2: the fine's own place, tick and speed, so a fined trap never counts. A met day changes neither |
| D5. `emergencyConvoy` | `roles`: the roles overtaken today, in the order ambulance, fire truck, police. Earned on the tick it first holds all three. At a sunrise (`tick % DAY_TICKS === 0`) the tick's passes count first, then `roles` empties | Clarification 4: *D* 1 to 10 800, the sunrise tick in the day it ends |
| D6. `signalReader` | `signals` counts passes of a car or van whose `change.phase` is `signal`, `move`, `signalBack` or `moveBack`; `crashFree` turns false on a tick with `after.crash.last?.tick === tick`. Earned on the tick `signals` first reaches 25 while `crashFree` holds after that tick's crash check | Clarification 5; a contact while protected sets no `crash.last`, so it is no crash |
| D7. The tracking | Four more fields of `Tracking`: `traps`, `roles`, `signals`, `crashFree`. `trackRace(state)` gives 0, none, 0 and `state.crash.last === null`; the sunrise keeps the race's three and empties `roles` | FR-002. A page reloaded in the middle of an online race is under the spec's "Later": it gets whatever `trackRace` of its state gives, as above, with no test of its own |
| D8. Order of the notices | `earned` lists the eleven's, then `cleanGetaway`, `byTheBook`, `emergencyConvoy`, `signalReader` | FR-004 |
| D9. Texts | The four in `ACHIEVEMENT_TEXT`, both languages; the count reads "{n} of 15" / "{n} de 15" | FR-001, FR-004. The longest name, "Comboio de emergência", is one character longer than spec 021's longest; the notice is as wide as its text (spec 021 D10) |
| D10. The list | No change in `achievementsLayout`: it already shares the height among `ceil(15 / columns)` rows and scrolls below 42 px a row | FR-004. 1280 × 720 gives 8 rows in two columns; 390 × 844 gives 15 rows of 42 px in one column; 844 × 390 scrolls. Tested in the layout's test |
| D11. Debug view | `achievements.progress` while a driven race is on screen, else null; `race.traffic.vehicles[].role` | FR-006, [contracts/debug-api.md](./contracts/debug-api.md) |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Asked for by the owner (#121); no screen, setting or dependency | PASS |
| II | Names and texts are the game's own; no asset | PASS |
| III | Pure rules in `src/core/`, unit tested; nothing in the race reads them; the debug view reports the progress | PASS |
| IV, V | Issue #121, spec merged in #124; the design's "eleven" becomes "fifteen" as the spec's Assumptions say; CI, Web QA (label `ui`) and the Code Reviewer before merge | PASS |
| VI | One test per acceptance scenario and SC-001, SC-002; nothing from Later (the mid-race reload) | PASS |
| VII | No new control; the list is spec 021's, checked at both sizes | PASS |
| VIII | Nothing new on the race screen but spec 021's notice | PASS |
| Technical Constraints | Saved data is the same array of identifiers; every text in both languages | PASS |

Checked again after the design: no violation, no complexity to justify.

## Files

New: `src/core/roles.ts`, `tests/core/roles.test.ts`, `tests/core/achievements-more.test.ts`. Changed: `src/core/achievements.ts`, `src/ui/text.ts`, `src/main.ts` (the snapshot), `src/debug/api.ts`, `tests/core/achievements.test.ts` (fifteen), the layout test, `docs/game-design.md` (FR-037: fifteen), `README.md`, `CLAUDE.md`, and the spec's wording notes from the review of #124. The debug fields are in [contracts/debug-api.md](./contracts/debug-api.md). Research, data model and quickstart are left out: the decisions are above, nothing new is saved, and SC-003 to SC-005 are the validation guide.
