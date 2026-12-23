# Implementation Plan: Arrest scene, the police car always stops behind

**Branch**: `dudusotero/030-arrest-stops-behind` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only. The arrest scene (`src/render/arrest.ts`) gets a plan fixed at scene tick 0, `planArrest`: when the pursuer is wholly behind the car at the bust and spec 028's scene, run on copies, ends with it 6 to 8 m behind, the plan is spec 028's scene tick for tick (`stop` 120, `length` 180); otherwise the car rolls on past the police car with a closed-form speed (falling evenly from its speed at the bust plus a triangular bump `rise`), at the earliest stop from 120 to 240 whose scene, run on copies, ends 6 to 8 m behind. While the pursuer is not yet wholly behind the car it stops and holds its offset, or moves aside away from the car's shoulder when in its path; then it closes on 7 m behind as today, also after the car's stop. The caption's fade, the siren's and drive sounds' silence and the scene's end follow `stop` (FR-004); the loop's online catch-up and the snapshot read `length`. No rule, save data, network message or the fixed-tick loop changes.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency.

**Storage**: unchanged.

**Testing**: Vitest: `tests/render/arrest.test.ts` (User Story 1 scenarios 1 to 4, the table's rows, SC-001's sweep cut to the brake-to-bust script, SC-002, SC-003's fades for stops 120, 171 and 230), `tests/ui/arrest-flow.test.ts` (scenario 5 and SC-003: a longer scene in the loop, the skip at 30 and at `stop`, online on the room clock), `tests/audio/siren.test.ts` (updated call); the shared drivers in `tests/render/arrest-helpers.ts`. Web QA for SC-004.

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game; the relay is untouched.

**Performance Goals**: the plan is made once per bust: at most about 240 scene runs of at most 300 ticks each on copies (measured: under a few milliseconds in the usual case, where the first or second candidate passes); nothing per frame grows, nothing is created per frame.

**Constraints**: `src/core/` unchanged; spec 028's scenes (the pursuer already behind) unchanged tick for tick; FR-002's per-tick limits for both cars.

**Scale/Scope**: about 250 changed lines outside tests and docs; one slice, `Risk: normal`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Planned at the bust | `planArrest(car, pursuer)` in `startArrest` returns `{ today, stop, length, rise }`, spread into `ArrestState` | Spec Assumptions "Planned at the bust": the fades and the end are known from tick 0, so the online catch-up and a page shown again know the end (research R1) |
| D2. Keeping spec 028's scene | Today's plan when the pursuer's footprint is wholly behind (`car − pursuer ≥ 4.2 m`) and spec 028's scene run on copies with no narrow-screen easing ends as FR-001 sets; that scene's code path (`today` true) is the old one unchanged | FR-003 tick for tick; checking the end by running the scene rather than a geometric guess is exact (research R2) |
| D3. The rolling car | Speed `v₀(1 − k/stop) + rise · min(k, stop − k)` until `stop`, 0 after; `rise` from the distance to stop 7 m ahead of the pursuer's hardest stop (`brakeRoll`, 0.5 m/s per tick); candidates `stop` = 120 to 240, first with `rise` ≤ 0.1 m/s per tick (6 m/s²), then up to the car's own acceleration (0.148 m/s per tick), each kept only within FR-002's steps (rise ≤ 0.148, fall ≤ 0.34 m/s per tick) and only if its scene run on copies ends as FR-001 sets | FR-002, Clarification 2; a triangular bump covers twice the distance per unit of acceleration of a sine bump (research R3) |
| D4. The rolling car's offset | Toward spec 028's smoothstep, eased over `stop`, at most 0.2 m per tick, held while the next footprint would overlap the pursuer's | FR-002, Clarification 3: never the other shoulder |
| D5. The pursuer while not behind | Wanted speed 0; offset held, or aside to `car offset − side × 2.4 m` when its footprint overlaps the car's across and that is away from the car's shoulder; `movePursuer`'s limits and guard as today | FR-002 |
| D6. The pursuer once behind | Spec 028's close on 7 m with braking room from what the car still rolls (`rollAfter`, the closed form summed); for a rolling scene this goes on after `stop` (spec 028's scene holds it at 0 from 120, unchanged) | FR-001: the end at the last tick; review note on the pursuer still easing after `stop` |
| D7. Marks follow the stop | `captionOpacity(k, stop)`, `sceneSirenShare(k, stop)` (0 by `stop − 30`), `sceneDriveShare(k, stop)` (0 by `stop`); `raceMix` and the race audio take a `SceneTick { k, stop }`; the result opens when the scene is `over` at `length` (unchanged flow in `arrest-flow.ts`); the loop's online catch-up is clamped to `length` instead of 180 | FR-004, Clarification 1 |
| D8. Debug | `police.scene.stop` and `police.scene.length`; [contracts/debug-api.md](./contracts/debug-api.md) | FR-005 |
| D9. Docs | `docs/game-design.md` section 8's "Police pursuit" row: an arrest scene of 3 to 5 s; `CLAUDE.md`'s arrest lines; spec.md's "Changes to earlier specs" ride-along ("by the scene's last tick", review note) | FR-005 |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new screen, dependency or service | Pass |
| II. Original content | No asset or text added | Pass |
| III. Deterministic core | `src/core/` untouched; the scene stays presentation beside the race, reading the race and never writing it; the race state at every scene tick equals the busting tick's (tested) | Pass |
| IV. Spec-driven | Issue #135, spec 030 merged; design document row updated in this PR as FR-005 asks | Pass |
| V. Proof of Done | Unit tests per acceptance scenario and SC-001's sweep; Web QA for SC-004 (label `ui`) | Pass |
| VI. Proportionate rigor | SC-001's sweep cut to the brake-to-bust script in the suite (spec Notes for the plan, review note); the whole sweep measured once (research R4) | Pass |
| VII. Desktop and touch | Skip by key or tap unchanged; Web QA at 1280 × 720 and 390 × 844 | Pass |
| VIII. Living horizon | The caption's place unchanged, under the horizon line | Pass |

Post-design re-check: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/030-arrest-stops-behind/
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
src/render/arrest.ts       # planArrest, the rolling car, the waiting pursuer, stop-relative caption
src/render/pursuer.ts      # CLEAR exported
src/audio/race-mix.ts      # SceneTick, stop-relative siren and drive shares
src/audio/race-audio.ts    # scene(SceneTick | null)
src/audio/audio.ts         # raceScene(SceneTick | null)
src/loop.ts                # online catch-up to `length`
src/main.ts                # caption and sounds given `stop`; snapshot `stop`, `length`
src/debug/api.ts           # the snapshot's types
tests/render/arrest-helpers.ts, tests/render/arrest.test.ts, tests/ui/arrest-flow.test.ts, tests/audio/siren.test.ts
```

**Structure Decision**: the existing single web project; the change stays in the arrest scene's modules and their consumers.

## Complexity Tracking

None.
