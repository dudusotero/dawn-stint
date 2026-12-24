# Tasks: Nitro canister larger, floating, with a beam of light

**Input**: `specs/034-canister-visibility/` (spec, plan, research, data-model, contracts, quickstart)

**Tests**: one pure unit test file (SC-005's unit part and US2-1); every drawn scenario is Web QA's, once each (constitution VI).

## Phase 1: Setup

None: no dependency, no asset, no new folder.

## Phase 2: Foundational

- [x] T001 Create the pure look in `src/render/canister-look.ts`: every constant of plan D1 (including `BEAM_CORE_SHADE`), `canisterLook(tick, reduced)` giving data-model.md `CanisterLook.angle` and `CanisterLook.beamStrength` (plan D7), `beamVeil(distance, fogAmount)` (data-model.md "Beam veil") and the beam's vertex rows and columns with their alpha and shade (plan D5)
- [x] T002 Add `WeatherOptions.fogReach` to `applyBend` in `src/render/bend.ts`: its clear and hidden distances in the fog chunk's GLSL and in the cache key (`fog-<mode>-<clear>-<hidden>`), the default leaving today's key and GLSL unchanged (plan D6)

## Phase 3: User Story 1 - See a canister in time to steer for it (P1) MVP

**Goal**: the canister larger, floating and turning, with a beam that reads by day, at night, in snow and in fog, gone on the collect frame.

**Independent test**: quickstart steps 1 to 4.

- [x] T003 [US1] Rebuild the body in `src/render/canister-mesh.ts`: spec 033's parts with 6 radial segments and an off-axis valve, scaled by `CANISTER_SCALE` in one matrix; mesh at `FLOAT_HEIGHT`, `rotation.y` from `canisterLook` (plan D2); glow `GLOW_SIZE` 3.5 m at the body's middle (plan D3)
- [x] T004 [US1] Add the beam in `src/render/canister-mesh.ts`: one geometry from T001's rows and columns (vertex colours with alpha), one unlit `MeshBasicMaterial` (normal blending, transparent, no depth write, `applyBend` with `{ fog: 'fade', fogReach: { clear: BEAM_FOG_CLEAR, hidden: BEAM_FOG_HIDDEN } }`), one mesh per pool slot made at load and parked like the body, turned to the camera's heading each frame, opacity the look's `beamStrength`; `update` takes the drawn tick and `reduced`, and parks body, glow and beam together for the taken canister (plan D4, D5, D8)
- [x] T005 [US1] Pass the drawn tick, `reduced` and the camera heading to `canisters.update` in `src/render/stage.ts`, and add `canisterLooks()` (data-model.md "Per drawn canister": `id`, `scale`, `float`, `angle`, `beamStrength`, `beamVeil` from the car's centre and the fog amount, `bodyRect` and `beamRect` from `boxRect`) (plan D9)
- [x] T006 [US1] Expose `canisterLooks` in the snapshot in `src/debug/api.ts` and `src/main.ts`, beside `drawnCanisters` (contracts/debug-api.md)
- [x] T007 [P] [US1] Unit test in `tests/render/canister-look.test.ts`: the turn and pulse from the drawn tick (one turn in 240 ticks, strength between 0.36 and 0.45, the same at a tick and one pulse period later), `beamVeil` 0 at 60 m and 1 at 90 m at full fog and 0 with no fog, the other fog distances still `FOG_CLEAR` 15 and `FOG_HIDDEN` 25, `BEAM_WIDTH` within the body's width and `GLOW_SIZE` within a lane (SC-005, FR-002, plan D3)

## Phase 4: User Story 2 - The same with Reduce effects (P2)

**Goal**: still and softer, readable from the same distances, nothing compiled on the toggle.

**Independent test**: quickstart step 5.

- [x] T008 [US2] In `tests/render/canister-look.test.ts`, with `reduced`: the angle 0 and the strength `BEAM_STRENGTH × REDUCED_BEAM_SHARE` at every tick (US2-1); in `src/render/canister-mesh.ts` the Reduce effects toggle changes only the look's inputs (no material or program change; plan D7, FR-004)

## Phase 5: Polish

- [x] T009 [P] README's nitro paragraph names the floating, turning canisters and their beam through fog in `README.md` (plan D10)
- [x] T010 [P] CLAUDE.md's nitro and debug notes name `canister-look.ts`, the beam's own fog variant and `canisterLooks` in `CLAUDE.md` (plan D10)
- [x] T011 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; confirm `git diff origin/main --stat -- src/core` is empty (SC-004); the pull request body gives quickstart's preview addresses for a canister by day and one in fog (FR-006)

## Dependencies

T001, T002 → T003, T004 → T005 → T006; T007 after T001; T008 after T004 and T007; T009, T010 any time; T011 last.

## Parallel example

T007, T009 and T010 can run beside T003 to T006 (different files).

## Implementation strategy

One slice (plan: about 250 lines): US1 is the MVP and US2 follows in the same pull request.
