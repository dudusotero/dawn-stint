# Implementation Plan: Speed trap polish: a real sign, an officer with a radar gun, and a flash

**Branch**: `dudusotero/031-speed-trap-polish` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

One rule and a set of presentation changes around spec 026's speed traps. The rule (FR-006): every trap has an officer, a 0.8 × 0.8 m footprint 4.0 m before the trap's place and 7.0 m right of the centre line; `stepRace` tests the stepped car against it before the tick's contact, and an overlap outside the 60 ticks of protection ends the race busted on that tick, recording `police.officerHit`. The core also records the speedometer's reading of a fine (`lastFine.shown`) and of every trap pass (`lastPass`), from which the page shows "{speed} km/h: +{added}" or "Radar: OK". Presentation: a code-built speed limit sign with two DOM labels ("120", "Radar"), a code-built officer who leaps clear ahead of a touch, one flash sprite at the radar gun, the scoreboard's "Radar 120" warning with a mark, the owner's camera sound rendered at 44.1 kHz in place of the fine's two notes, and the arrest scene's pursuer taken from the trap car after an officer bust. Tests' seeds and every address are found by a search over the new core and pinned by tests (research R10), never copied from the spec.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset.

**Storage**: unchanged (the best result is saved at the bust as today).

**Testing**: Vitest. Core: `tests/core/officer.test.ts` (new: SC-005's cases, US2 scenarios 1 to 4), `tests/core/traps.test.ts` (`lastPass`, `lastFine.shown`), the fixtures research R10 lists moved to new seeds. Render and UI: `tests/render/officer.test.ts` (the leap sweep, FR-007), `tests/render/arrest.test.ts` (officer bust scene, the existing day-2 sweep), `tests/ui/radar.test.ts`, `tests/ui/fine-layout.test.ts`, `tests/audio/camera.test.ts`, `tests/net/` (US2-5), `tests/net/protocol.test.ts` (the away parse). Web QA for SC-001, SC-003's screen share and SC-006.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game; the relay is untouched.

**Performance Goals**: nothing created per frame: one officer mesh, one sign mesh and one flash sprite made at load and reused for every trap; the officer test is at most one trap's footprint per tick; the camera sound rendered once per page (0.7 s at 44.1 kHz).

**Constraints**: `src/core/` stays deterministic and pure; spec 011's day-one fingerprints unchanged (there is no trap on day 1); the scene keeps 3 lights; the status message and the relay unchanged.

**Scale/Scope**: about 1 250 changed lines outside tests and docs (estimate in the table below); one slice, `Risk: high`, label `ui`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The officer in the rules | `police.ts`: `OFFICER_BEFORE` 4.0, `OFFICER_OFFSET` −7.0, `OFFICER_SIZE` 0.8, `officerOf(trap)`, `officersBetween`, `touchesOfficer(car, officer)` with the contacts' `EPSILON` | FR-003, FR-006; a plain footprint test, never a `Vehicle`, never solid (research R1) |
| D2. Where the test sits | In `stepRace` after `stepCar`, before `resolveContact`, on `stepped`, guarded by `!isProtected(state.crash, tick)`; a hit returns the busted state with `car: stepped`, `officerHit` set, crash, count, day and fines untouched | FR-006 order (before the tick's crash, fine and sunrise) and the review's note: the car before the push is the one tested (research R1) |
| D3. The speed read and the pass | `Fine.shown`; `PoliceState.lastPass { tick, roadDay, shown }` set by `fineTraps` for every trap passed | FR-004, FR-005; the notices follow the race state alone (research R3) |
| D4. The away parse | `protocol.ts` accepts `officerHit`, `lastPass` and `lastFine.shown` exactly | FR-008: the status and the relay gain nothing (research R4) |
| D5. The leap | `render/officer.ts` pure, stepped by the loop on every loop tick of the player's own race and of its arrest scene: the leap starts when the car carried on for 12 ticks would touch the footprint widened by 0.3 m; 20 ticks to beyond the barrier's outer face + 0.6 m; never for a ghost or a watched race | FR-007 and the review's note: the leap starts before the touch (research R5) |
| D6. The arrest after an officer bust | `loop.ts` `stepPolice`: `officerHit` set and no pursuit under way → the scene's pursuer is `startPursuer` of the trap's `trapVehicle` (kind `trap`); the parked car hidden as for spec 028's trap pursuer; `planArrest` unchanged | FR-007; reuses spec 028/030 (research R2). The day-2 sweep in `arrest.test.ts` now includes officer busts and must pass |
| D7. The sign | Code-built mesh (post, 1.6 m face with a red ring, plate), top at 2.35 m; `TRAP_SIGN.height` 2.35 keeps its room in the landscape; `trap-sign-dom.ts` draws "120" and "Radar" as two labels of at least 12 px over the face and plate, opacity `1 − 0.5 × fog`, contrast ≥ 4.5 : 1 (dark text on the white face) | FR-001; the review's horizon measures (research R6) |
| D8. The officer as drawn | One merged geometry with palette vertex colours, the bent Lambert material, the vest's light floor (spec 008's emissive term), fog as the traffic; about 1.8 m tall | FR-003, no asset (research R6) |
| D9. The flash | One additive sprite at the radar gun made at load, 12 race ticks from `lastFine.tick` (`flashAt`), its screen square from the pure `flashRect` (at most 15 %, clear of the scoreboard and the horizon line, tested), hidden by Reduce effects; no light | FR-004 (research R6) |
| D10. The warning | `ui/radar.ts` pure; a row in the scoreboard with an SVG mark and "Radar 120", palette `radarOver`/`radarWithin`, measured by the scoreboard's layout so it never covers the sweep or the touch buttons | FR-002 (research R7) |
| D11. The notices | `policeNotice` chooses among `fine`, `ok` and `getaway`, newest first; `fine-dom.ts` takes the text and a small muted style for `ok` | FR-004, FR-005 |
| D12. The camera sound | `audio/camera.ts` renders sample B at 44.1 kHz with the core's seeded RNG; `race-audio.ts` uses it for `sound.fine`; `synth.ts`'s two notes removed | FR-004 (research R8) |
| D13. Seeds and addresses | A seed search helper over the new core (`tests/core/trap-seeds.ts`); each address used by a test, the quickstart, CLAUDE.md or the release note pinned by a replay test | Review notes: the spec's addresses do not hold (research R10) |
| D14. Docs | `docs/game-design.md` lines FR-006 lists; CLAUDE.md's police and debug notes (officer, sign, flash, camera sound, new addresses); spec 031's quickstart filled in | FR-006 |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new screen, dependency, asset or service | Pass |
| II. Original content | The sign, the officer and the flash built in code from the game's palette; the camera sound is the owner's own recipe | Pass |
| III. Deterministic core | The officer is a closed form of the seed and the road day; the test reads only the player's own stepped car and crash state; plain fields added to `PoliceState`; no traffic change; the leap, the flash and the warning are presentation beside the race and read by no rule | Pass |
| IV. Spec-driven | Issue #136, spec 031 merged (#140); `docs/game-design.md` updated in this PR as FR-006 asks (a decision the owner approved in the issue) | Pass |
| V. Proof of Done | One test per acceptance scenario and the core's unit tests; Web QA (label `ui`) at both sizes | Pass |
| VI. Proportionate rigor | No sweep beyond the leap's (FR-007's "never overlapping" is a geometric claim) and the existing arrest sweep; Web QA each scenario once | Pass |
| VII. Desktop and touch | The warning and notices placed by the scoreboard's and the fine's layouts, clear of the touch buttons; checked at 1280 × 720 and 390 × 844 | Pass |
| VIII. Living horizon | The sign below the horizon line from 15 to 30 m (FR-001), the flash never on the horizon line, no new interface over it | Pass |

Post-design re-check: unchanged, Pass.

## Size estimate (changed lines outside tests, docs and generated files)

| Area | Files | Lines |
|---|---|---|
| Core | `police.ts`, `race.ts`, `scenery.ts` | ~130 |
| Online parse | `net/protocol.ts` | ~20 |
| Render | `officer.ts`, `officer-mesh.ts`, `trap-sign-mesh.ts`, flash in `police-look.ts`/`vehicles.ts`, `stage.ts`, `landscape.ts`, `loop.ts` | ~550 |
| UI | `radar.ts`, `scoreboard-layout.ts`, `scoreboard-dom.ts`, `fine-layout.ts`, `fine-dom.ts`, `trap-sign-dom.ts`, `text.ts`, `palette.ts` | ~300 |
| Audio | `camera.ts`, `race-audio.ts`, `synth.ts` | ~90 |
| Wiring and debug | `main.ts`, `debug/api.ts` | ~180 |
| **Total** | | **~1 270** |

One slice: under the 1 500-line bound, and the rule, the notices and the drawing share the same new fields.

## Project Structure

### Documentation (this feature)

```text
specs/031-speed-trap-polish/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/police.ts          # officer, touchesOfficer, lastPass, Fine.shown, officerHit
src/core/race.ts            # the officer test before the contact
src/core/scenery.ts         # TRAP_SIGN height 2.35
src/net/protocol.ts         # away parse of the new police fields
src/render/officer.ts       # pure: pose and leap (new)
src/render/officer-mesh.ts  # the officer built once (new)
src/render/trap-sign-mesh.ts # the sign built once (new)
src/render/police-look.ts   # flashAt
src/render/vehicles.ts      # officer, flash sprite, trap car hidden as pursuer
src/render/landscape.ts     # the trap sign drawn by its own mesh
src/render/stage.ts         # pose fields, snapshot views
src/loop.ts                 # officer stepped; arrest pursuer after an officer bust
src/ui/radar.ts             # pure: the warning (new)
src/ui/scoreboard-layout.ts, src/ui/scoreboard-dom.ts
src/ui/fine-layout.ts, src/ui/fine-dom.ts
src/ui/trap-sign-dom.ts     # two labels
src/ui/text.ts, src/assets/palette.ts
src/audio/camera.ts         # the camera sound (new)
src/audio/race-audio.ts, src/audio/synth.ts
src/main.ts, src/debug/api.ts
tests/core/officer.test.ts, tests/core/trap-seeds.ts (new)
tests/render/officer.test.ts, tests/ui/radar.test.ts, tests/audio/camera.test.ts (new)
docs/game-design.md, CLAUDE.md
```

**Structure Decision**: the existing single project; new pure modules beside their neighbours.

## Complexity Tracking

None.
