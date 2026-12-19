# Implementation Plan: Choose your car: three cars, each with its own engine

**Branch**: `dudusotero/85-choose-car` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

A car is an identifier that names a model and an engine in the asset manifest. It is one more field of the saved settings and one more value of the message that joins a room. The stage draws the model, the race's sounds play the engine, and nothing in `src/core/` knows it. A small screen over the title's drive steps through the three cars, each step saved at once and heard from rest to top speed.

## Technical Context

TypeScript, Three.js, Vitest and Playwright as before; no new dependency, no new file of a model or a sound. One more field in the saved settings (`car`), one more key in the relay's `hello` and in each player of its room list. One slice, about 1,000 changed source lines outside tests and docs. Risk high (the room's messages and the saved data).

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. A car | `src/assets/cars.ts`: `CAR_IDS` (`earlyRiser`, `heavyweight`, `violetHour`), `CARS` (each one's `car.*` and `engine.*` key of the manifest), `carOr(value)`, which gives the first car for anything else, and `steppedCar`. It imports only types, since the relay reads it too | FR-001, FR-006, FR-007. One place decides what an unknown car is, for the saved data, the relay and the page |
| D2. The manifest | `car.player` becomes `car.earlyRiser`, `car.heavyweight` and `car.violetHour`, with the spec's scales. `ENGINES` maps `engine.four`, `engine.eight` and `engine.six` to blocks of `engine-drive.ts`. `sound.engine` stays the one voice of the race and keeps spec 020's meaning for a file: it plays for every car | FR-006. A file for each engine is for the day there is one |
| D3. The main paint (first review note) | Car 1 `#fa6b41`, car 2 `rose`, car 3 `#6a3fc4`. For a vehicle of the traffic, every paint that is at least 5% of what is seen of it from straight above, nearest surface first | The largest flat surface of a model can lie hidden inside it. A test reads the models and their textures and rasterises them from above |
| D4. The traffic's orange (the owner's decision in issue #85) | The kit's orange is drawn **wine red, `#7e1022`**, on the traffic's `sedan` **and on `delivery-flat`**, whose cab has the same orange. Car 1 now meets the difference of 30 like the others | The decision asks that today's car be the only orange one, and the truck's cab would have stayed. The wine red is 47, 38 and 85 from the three cars, 51 from the asphalt, 87 and 71 from the snow and the slush, and 56 from the nearest other traffic paint, where the old orange was 38 from the taxi. It is not a swatch: the palette is full at 32, and the models' own colours never were in it (spec 010 FR-001) |
| D5. Repainting | `src/render/repaint.ts`. In the kit's texture each paint is one cell of 32 × 128 px, a vertical gradient. A copy of the texture gets that cell filled row by row with the new colour, each row as much lighter or darker, in linear light, as the kit's row is against the row most of the paint uses. The manifest says which cell, and the colour | The kit's file stays as it is, and the light and dark surfaces stay so. One more texture per colour. `rose` itself is the tone of the pickup's body and its lighter surfaces are lighter (first review note). Rejected: tinting the material, which would tint the glass, the tyres and the lamps |
| D6. Loading models | `src/render/car-models.ts` loads each car at most once, on demand: at load only the chosen one, the other two when the car screen opens, and the cars a room's list names. The player's car and the ghosts are clones that share its geometry. A model that fails is tried again the next time it is asked for | FR-008 |
| D7. A model that arrives late (review note) | The car before stays on the road until the new one arrives, and then it is swapped, **also in a race under way**; the same for a ghost. "Creates nothing while it runs" holds from the moment the models a race needs are there | The edge case of the car screen, applied everywhere. The race's engine is the right one from the start. Rejected: keeping the wrong car for the race |
| D8. Which car a page draws in a room (review note) | The one the room's list gives it, also for its engine; outside a room, the saved one | FR-004. One function, `applyCar()` in `main.ts`, run at load, at each step and whenever the room changes. After a reload the seat's car wins over one chosen in another tab |
| D9. The relay | `hello` is accepted with its four keys or with those and `car`; any other key still refuses it. The seat keeps the car, also when its player comes back with another; the list of players carries it. A list without it, from an old relay, gives the first car | FR-007, SC-001. Tried on the local relay, see below |
| D10. Preparing an engine (review note) | `renderEngine` becomes a generator that gives way after each of its 8 loops, run by `src/audio/engines.ts` as many per task as fit in 25 ms: with one loop per task, each loop of 3 to 12 ms waited for one or two whole frames of a slow picture; the last engine asked for goes first. Prepared at most once per page, **when the car screen shows its car or a race is about to need it** (Play, the start of an online race), never before. FR-008 says so now | FR-003's 0.5 s and FR-008's 100 ms. Rejected: a worker, a second bundle for the same work |
| D11. The race's engine | `src/audio/engine-voice.ts` takes the engine's loops out of `race-audio.ts`, so that the race and the preview play them with the same code. The race's other sounds start at once; the engine joins when it is ready, in practice before Play's handover ends | FR-006 |
| D12. The preview | `src/audio/engine-preview.ts`: the rules' acceleration from rest, stepped at 60 ticks a second of the audio clock through `stepEngine`; 4.5 s, then 0.5 s of fade. A step cuts the engine before. A node between the music and the output goes down to a quarter and back | FR-003. A hidden page ends it at once, and nothing starts it again |
| D13. Reading the engine's own level (review note) | `audio.preview` in the snapshot has the engine's key and its level after the volume and the mute; SC-003 reads that and no longer the output's | The title's music alone keeps the output above 0 |
| D14. The car screen | Screen `car` with `previousCar`, `nextCar` and `back`; Next is highlighted first. The arrows press Previous and Next without moving the highlight. The name is a plate between the two, 20 to 28 px, in a live region. No logo. It sits where the title's column ends; the camera does not move | FR-002 |
| D15. The title's rows (from PR #100) | Play and Car share the first row everywhere: 5 rows at 1280 × 720, 4 at 390 × 844, 3 at 844 × 390, as today | Spec 021 FR-007 |
| D16. Double taps (from PR #100) | Spec 017's guard of 400 ms now covers every screen reached from the title screen and the title screen after it: Options and Car as well as Achievements | A double tap on Options at 390 × 844 pressed Back |
| D17. Shader programs | `sports-car.glb`'s material is drawn two-sided like the kit's, so it compiles no program of its own | SC-006 |

**Tried before the plan.**

- *The engines*: the whole of `renderEngine` takes 34 to 60 ms in a warm page and 112 to 159 ms in a fresh one (the spec's review). An eighth of it at a time is far from the 100 ms, and the sum from the 0.5 s.
- *The colours*: the pickup in `rose` and the sedan in wine red, drawn beside the other cars under the game's light, keep their light and dark sides and read as different cars.
- *The relay*: on `wrangler dev`, a `hello` with a car, with none and with an unknown one was answered, the room's list gave each page the right car or the first one, a page that came back with another car kept its seat's, and a `hello` with any other extra key was still dropped.

**Right after the release**, a room that still runs the old relay code refuses the new `hello`, so a new page cannot join it until that room ends. Nothing is built around it; the release notes say it.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | Asked for by the owner (#85); one button and one screen, justified in the spec's Assumptions; no dependency. The relay forwards the car choice, named since 1.2.0, and stores nothing | PASS |
| II | Names of the game's own; only models already in the repository, reached by manifest keys; `CREDITS.md` says what is repainted | PASS |
| III | Nothing in `src/core/` changes or reads the car; a test compares the races; the debug view reports the car, the engine and the ghosts' cars | PASS |
| IV, V | Issue #85, spec merged in #98, amendment in #99; the design edits are those the spec names; CI, Web QA (label `ui`) and the Code Reviewer before merge | PASS |
| VI | Tests of the spec's criteria that a unit test can hold; nothing from Later | PASS |
| VII | Keyboard, mouse and touch, both orientations; no more draw calls; a car's preparation is spread out | PASS |
| VIII | The title's camera and horizon stay as they are | PASS |
| Technical Constraints | The car is a setting, so the list of saved data stands; one of three values is sent, nothing personal; every text is in both languages | PASS |

Checked again after the design: no violation, no complexity to justify.

## Files

New: `src/assets/cars.ts`, `src/render/car-models.ts`, `src/render/repaint.ts`, `src/audio/engines.ts`, `src/audio/engine-voice.ts`, `src/audio/engine-preview.ts`, with tests in `tests/assets/`, `tests/render/` and `tests/audio/`. Changed: `src/assets/manifest.ts`, `src/audio/` (`audio.ts`, `race-audio.ts`, `engine-drive.ts`, `engine-sound.ts`), `src/render/` (`car.ts`, `ghosts.ts`, `stage.ts`, `vehicles.ts`), `src/net/` (`protocol.ts`, `room.ts`, `session.ts`), `worker/room-object.ts`, `src/ui/` (`screens.ts`, `menu-layout.ts`, `menu-dom.ts`, `settings.ts`, `text.ts`), `src/style.css`, `src/debug/api.ts`, `src/main.ts`, their tests, `docs/game-design.md` (FR-008, FR-034 and sections 7, 9 and 11), `README.md`, `CLAUDE.md`, `CREDITS.md` and a note at each replaced line of specs 003, 010, 013 and 020. The debug fields are in [contracts/debug-api.md](./contracts/debug-api.md). Research, data model and quickstart are left out: the decisions are above, the data is one identifier, and SC-003 to SC-006 are the validation guide.
