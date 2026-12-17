# Implementation Plan: Sounds and the ambience of each hour

**Branch**: `dudusotero/dawn-stint-11-sounds` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/012-race-sounds/spec.md` (issue #11, roadmap slice 11), the Code Reviewer's notes on PR #61 (read the wind's 0 paused at the race's tick 0, or with a dead zone; hold the steering key about 60 ticks against the barrier to read that the scrape lasts, since with no key the car leaves the barrier on the next tick) and the owner's decision on the sound source (issue #11, 2026-12-17): every sound is generated in code with Web Audio, original, with no audio file; the 13 manifest keys stay without files and `CREDITS.md` does not change.

## Summary

The race gets its own sounds, all made by the game's code with Web Audio and all behind the asset manifest's keys:

- **Pure mix** (`src/audio/race-mix.ts`, unit-tested): from a race state, the day's debug offset, the volume and the mute it gives every sound's level and the engine's pitch (FR-002, FR-003), the tyres' kind (snow, then shoulder, then asphalt under a brake with control above 8 m/s), the four ambiences' levels with the 360-tick crossfade before each phase (FR-005), and the events between two consecutive race states (crash, barrier, target met, turn of the day, end; FR-004).
- **Pure synthesis** (`src/audio/synth.ts`): each of the 13 sounds rendered once into a mono sample array by deterministic code (integer-hash noise, sine partials, simple filters): looping buffers for the engine, the wind, the three tyre sounds, the scrape and the four ambiences; one-shot buffers for the crash, the target and the turn of the day. Nothing is downloaded.
- **Adapter** (`src/audio/race-audio.ts`, created by `audio.ts` on its one context): one gain node per continuous sound, created once with the buffers on the first race; at every race start (its first frame shown after Play's handover) one looping `AudioBufferSourceNode` per continuous sound (the engine's `playbackRate` is its pitch), all stopped and disconnected when the race's sounds stop; once per frame the gains follow the mix of the race's last tick (only changed values are written); each cue whose event happened since the last frame plays once. An `AnalyserNode` after the master gain measures the output for the snapshot.
- **Wiring** (`src/loop.ts` `raceDrive`, `src/main.ts`): the race drive calls a hook after every tick with the states before and after it, so every tick's events count also when many ticks run in one frame or in `step()`; the frame hook gives the adapter the day's offset while the race is shown, and stops the race's sounds on the result and title screens.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: Web Audio API (already used by `src/audio/audio.ts`); none new

**Storage**: none new; volume and mute stay in `dawn-stint.settings` (spec 003)

**Testing**: Vitest on the pure mix (SC-001 and one test per acceptance scenario, `tests/audio/race-mix.test.ts`); Web Audio is never loaded in tests. Web QA plays SC-002 to SC-006 on the production build ([quickstart.md](./quickstart.md)).

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS

**Project Type**: static browser game (Vite)

**Performance Goals**: no frame cost that grows: 10 looping sources and 13 gain nodes per race, at most 12 parameter writes per frame and only on change, at most 3 one-shot sources per frame; the 13 buffers (about 31 s of mono audio at 24 kHz) are rendered once per page, on the first race.

**Constraints**: the core is untouched (no rule changes; the mix only reads `RaceState`); nothing plays before the first press; `?race=1` creates no audio context; every player-facing string unchanged (no new text); no third-party sound.

**Scale/Scope**: one slice. New: `src/audio/race-mix.ts`, `src/audio/synth.ts`, `src/audio/race-audio.ts`, `tests/audio/race-mix.test.ts`. Changed: `src/assets/manifest.ts`, `src/audio/audio.ts`, `src/loop.ts`, `src/main.ts`, `src/debug/api.ts`, `tests/assets/manifest.test.ts` (keys), `README.md`, `CLAUDE.md`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No dependency, setting, screen or saved field; three modules in `src/audio/` | PASS |
| II. Original content | Every sound is synthesized by this game's code (owner's decision, issue #11); nothing is taken from another game; each sound is reached through its own manifest key, so a file can replace it later; `CREDITS.md` unchanged | PASS |
| III. Deterministic core | `src/core/` is not changed; the sound reads consecutive race states and never writes them; the events are a pure function of two states, tested for the same events on the same ticks over two runs | PASS |
| IV. Spec-driven | Issue #11 `factory`; spec merged in #61; design User Story 9 and FR-074 followed (no race music, engine, wind, tyres, crash, barrier, the two cues, the ambience of each hour, volume and mute) | PASS |
| V. Proof of Done | Unit tests for the mix and the events; Web QA plays SC-002 to SC-006 through the snapshot's levels and the measured output; `ui` label | PASS |
| VI. Proportionate rigor | 8 FRs, 6 SCs as specified; one test per acceptance scenario plus SC-001's units; the spec's Later list is not built | PASS |
| VII. Desktop and touch | Sound is input-agnostic; the brake button and the joystick give the same commands, so the tyres follow both; work per frame is bounded | PASS |
| VIII. Living horizon | Nothing drawn changes; the ambience follows the same time of day the sky shows | PASS |

Post-design re-check: PASS. No Complexity Tracking entry.

## Decisions the spec and the review left to the plan

- **Sound source** (owner, issue #11): generated in code, no file; the manifest's 13 race keys have `url: null`. The adapter still decodes a key's file if one is ever set (the same `fetchAndDecode` as the theme) and uses it from the next race, so a file can be added without changing the game.
- **Levels at volume 100%** (R3): engine idle 0.25 rising linearly to 0.5 at top speed; wind 0 up to 1 m/s (a dead zone, so the first tick's creeping speed reports silence too, review note 1), then `0.35 × ((v − 1) / 39)²`; tyres `0.3 × v / 40` (asphalt), `0.35 × v / 40` (shoulder), `0.3 × v / 40` (snow); scrape `0.4 × (0.4 + 0.6 × v / 40)`; each ambience 0.2 at full; cues: crash 0.7, target 0.5, turn of the day 0.5. Every reported level is that number times `masterGainFor(volume, muted)`.
- **The ambience crossfade** (R4): for the day tick `d` of `race.tick + dayOffset`, the next phase start `N` (1 080, 5 400, 7 020 or 10 800); while `N − d ≤ 360` the incoming level is `full × (1 − (N − d) / 360)` and the outgoing `full − incoming`, linear, so each moves one way only and the new one is full on `N`. The ambience in force is the day clock's phase.
- **Event detection** (R2): crash when `next.crash.last.tick === next.tick`; barrier when the surface becomes `barrier`; target met when the day's `met` turns true in the same day, or the day turns (a turn needs the target met, so a target met on the sunrise tick itself also counts); turn of the day when the day number rises; end when the result appears. The scrape lasts while the surface is `barrier` and the speed is above 0 (to read it lasting, Web QA holds the steering key about 60 ticks against the barrier, review note 2).
- **When the race's sounds run** (R5): sources start at the first frame the race is shown after Play's handover (or Race again), so tick 0 already has the idle engine; the race's end sets every level to 0 on its tick (faded with a 0.1 s time constant, under 1 s); the result and the title screens stop the sources 1 s after their fade starts. The snapshot's race block stays readable on the result screen (counts kept, every level 0) and is reset by the next race.
- **The output signal** (R6): an `AnalyserNode` between the master gain and the destination; `audio.output.rms` is measured when the snapshot is read, so Web QA can check that sound actually comes out, and that mute or a hidden page gives silence.
- **Snapshot names**: [contracts/debug-api.md](./contracts/debug-api.md).

## Project Structure

### Documentation (this feature)

```text
specs/012-race-sounds/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
└── tasks.md
```

### Source Code

```text
src/assets/manifest.ts      13 race sound keys, url null
src/audio/race-mix.ts       pure: levels, pitch, tyre kind, ambience crossfade, events
src/audio/synth.ts          pure: the 13 sounds rendered as sample arrays
src/audio/race-audio.ts     Web Audio adapter for the race's sounds (one per context)
src/audio/audio.ts          creates the race part on its context; analyser; state() extended
src/loop.ts                 raceDrive's per-tick hook
src/main.ts                 wiring: begin, tick, frame, stop; snapshot
src/debug/api.ts            snapshot types
tests/audio/race-mix.test.ts
```

**Structure Decision**: the existing single-project layout; the pure parts of the sound live beside the adapter in `src/audio/` because only the sound reads them, and they import the core's types and helpers (never the reverse).

## Complexity Tracking

None.
