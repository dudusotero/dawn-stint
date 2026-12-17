# Implementation Plan: Touch controls with a joystick, a brake button, portrait and landscape

**Branch**: `dudusotero/006-touch-controls` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-touch-controls/spec.md` (issue #6, roadmap slice 6), with the Code Reviewer's non-blocking notes on the spec (PR #42): the feel of a centre clamped near the edge, keeping the joystick when only the browser's bars move, the speed after the brake rising only to the surface's cap, and the joystick's half holding the landscape scoreboard.

## Summary

Touch becomes a second source of the same per-tick `InputCommand` the keyboard gives: a pure finger reducer (`src/input/touch.ts`) tracks the joystick's finger and the brake's finger by pointer id, a pure layout (`src/ui/touch-layout.ts`) turns the finger's horizontal distance into a whole steering from −15 to 15 and places the ring and the brake button inside the safe area and below the horizon, and a DOM adapter (`src/ui/touch-dom.ts`) draws them from elements created once. The controls appear only after the page's first finger touch; the keyboard keeps working, merged per tick (brake from either, steering from the joystick while it is held). The options screen gets a sides button in touch mode, saved with the settings; the scoreboard skips the brake's corner. The core is untouched.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), ES2022 target

**Primary Dependencies**: none new (Pointer Events and CSS `env(safe-area-inset-*)` are browser features)

**Storage**: the settings JSON under `dawn-stint.settings` gains `brakeSide` (`'left'` by default; older saved settings read as `'left'`)

**Testing**: Vitest for the pure modules (`touch-layout.ts`, the touch reducer and merge, settings, screens, menu layout, scoreboard layout, text); Web QA with Playwright real touch input on the production build ([quickstart.md](./quickstart.md))

**Target Platform**: current desktop Chrome, Edge, Firefox, Safari; Chrome on Android and Safari on iOS

**Project Type**: static browser game (Vite)

**Performance Goals**: no allocation per frame or per touch beyond the reducer's small state objects; three DOM elements written only when a value changes

**Constraints**: no change in `src/core` (FR-007); touch only after a finger's touch (constitution VII); the ring never over the horizon (constitution VIII); every string in English and Portuguese

**Scale/Scope**: three new modules, changes to `main.ts`, `screens.ts`, `menu-layout.ts`, `menu-dom.ts`, `settings.ts`, `text.ts`, `scoreboard-layout.ts`, `scoreboard-dom.ts`, `debug/api.ts`, `style.css`; about 775 changed lines outside tests and docs (research R10); one slice

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No dependency, no new screen; one option button, shown only where it does something | PASS |
| II. Original content | The controls' look is the project's own (the menu's colours and Barlow Condensed, already credited); no asset added | PASS |
| III. Deterministic core | Touch gives only `InputCommand`s (steer an integer in ±15, brake a boolean), one per tick; no change in `src/core`; the reducer and mapping are pure and unit-tested; the snapshot reports the controls read-only | PASS |
| IV. Spec-driven | Issue #6 labeled `factory`; spec merged in #42; the review notes are carried into research R3 to R5; no decision of `docs/game-design.md` changes | PASS |
| V. Proof of Done | Unit tests for the mapping, the fingers, the settings and the layouts; Web QA plays each SC once at 390 × 844, 844 × 390 and 1280 × 720; `ui` label | PASS |
| VI. Proportionate rigor | One test per acceptance scenario plus unit tests for pure logic; the spec's Later items (three fingers, tablets, haptics, re-hiding) are not built | PASS |
| VII. Desktop and touch | This is the touch slice: joystick under the right thumb, brake under the left, both at once, sides option, portrait and landscape, never on a computer without a finger's touch; 88 px brake, 48 px menu buttons | PASS |
| VIII. Living horizon | The ring is clamped below the horizon line; the brake sits at the bottom; the camera and horizon band are unchanged | PASS |

Post-design re-check (after research, data model, contract and quickstart): PASS. No Complexity Tracking entry.

## Decisions the spec left to the plan

- **Edge feel** (R3): keep the spec's clamped centre; a landing within 56 px of the side edge steers at once toward it, visible on the knob; a tuning question for play.
- **Relayout** (R4): drop the held joystick only when the orientation changes; on any other resize keep it and clamp its centre again. This refines FR-005's wording as the review suggested.
- **Scoreboard** (R5): the layout skips a place overlapping the brake button; on a computer nothing moves; with touch in landscape and default sides the board takes the bottom-right corner (FR-005); the ring is translucent so the count stays readable when a thumb lands over it; Web QA measures and reports that overlap and the vehicles under that corner at 844 × 390.
- **SC-003 wording**: after the brake lifts the speed rises again up to the cap of the surface the car is on (quickstart step 4).
- **Options in landscape** (R7): a fifth row; the logo shrinks to fit when the centred stack would not.
- **Snapshot names**: [contracts/debug-api.md](./contracts/debug-api.md).

## Design

### Pure

- `src/ui/touch-layout.ts` (new): constants, `TouchArea`, `steerFor`, `brakeRect`, `joystickCentre`, `onJoystickHalf`, `inRect`.
- `src/input/touch.ts` (new): `TouchState`, `TouchEventLike`, `reduceTouch`, `relayoutTouch`, `touchCommand`, `mergeCommands`, `knobX`; and the window adapter `createTouch`.
- `src/ui/settings.ts`, `src/ui/screens.ts`, `src/ui/menu-layout.ts`, `src/ui/scoreboard-layout.ts`, `src/ui/text.ts` (changed) as in [data-model.md](./data-model.md).

### Adapters

- `src/ui/touch-dom.ts` (new): the `#touch` layer, `readSafeInsets()`.
- `src/ui/menu-dom.ts` (changed): the `sides` button and its label; layout with touch.
- `src/ui/scoreboard-dom.ts` (changed): passes the avoid box.
- `src/main.ts` (changed): touch mode, the merged command, layout on resize and race start, `toggleSides`, the snapshot blocks.
- `src/debug/api.ts` (changed): the contract's types.
- `src/style.css` (changed): the layer, the brake, the ring and the knob.

## Project Structure

### Documentation (this feature)

```text
specs/006-touch-controls/
├── spec.md
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── debug-api.md
├── checklists/
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── input/       touch.ts (new)
├── ui/          touch-layout.ts, touch-dom.ts (new); screens.ts, menu-layout.ts, menu-dom.ts, settings.ts, text.ts, scoreboard-layout.ts, scoreboard-dom.ts (changed)
├── debug/       api.ts (changed)
├── main.ts, style.css (changed)
tests/
├── input/       touch.test.ts (new)
└── ui/          touch-layout.test.ts (new); settings, screens, menu-layout, scoreboard-layout, text tests (changed)
```

**Structure Decision**: the existing single-project layout; nothing in `src/core`.

## Complexity Tracking

None.
