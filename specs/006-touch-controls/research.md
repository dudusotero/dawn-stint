# Research: Touch controls

Every decision below was taken by the planning agent from the spec, `docs/game-design.md`, the constitution, the code on `main` and the Code Reviewer's non-blocking notes on the spec (PR #42 review). Nothing here changes a decision of `docs/game-design.md`.

## R1. Where the touch logic lives

- **Decision**: The rules of the controls are pure modules with unit tests, the DOM is thin adapters, and the core gets nothing new:
  - `src/ui/touch-layout.ts` (pure): the numbers (ring 56, knob 24, dead zone 8, brake 88, edge 16), `steerFor(dx)`, `brakeRect(area, side)`, `joystickCentre(point, area)` and `joystickHalf(x, area)`.
  - `src/input/touch.ts`: the pure reducer `reduceTouch(state, event, area)` (which finger holds the joystick, which presses the brake), `touchCommand(state)`, `relayoutTouch(state, area, turned)` and `mergeCommands(keys, touch)`, plus the window adapter `createTouch(window, hooks)` that turns pointer events into reducer events, like `keyboard.ts` keeps `nextSteer` beside its adapter.
  - `src/ui/touch-dom.ts`: the brake button, the ring and the knob, created once and only moved, shown or hidden; and the safe-area probe.
- **Rationale**: constitution III (input is a thin adapter, rules are testable without a browser) and FR-007 (touch only gives `InputCommand`s). The spec asks for the unit tests "in `src/ui`": the mapping and the clamping are in `src/ui/touch-layout.ts`; the finger bookkeeping sits in `src/input` with the keyboard.
- **Alternatives considered**: a new analog input in the core (rejected: FR-007 says the rules get no new input; the joystick's distance is turned into the same whole steering from −15 to 15 the keyboard gives); one module mixing DOM and logic (not testable without a DOM).

## R2. Pointer events, touch mode and the keyboard together

- **Decision**: The adapter listens on `window` to `pointerdown`, `pointermove`, `pointerup` and `pointercancel`, and only to `pointerType === 'touch'` (a mouse or a pen never steers nor brakes, FR-001). The first touch `pointerdown` of the page, on any screen, turns touch mode on for the rest of the page load (`onFirstTouch`). Touches feed the reducer only while the race is on top after Play's handover; the menu keeps its own adapter (`menu-input.ts`), whose screen machine already ignores pointers on the race. `blur` and a hidden page release every finger (as the keyboard). Each tick the race drive asks `mergeCommands(keyboard.command(), touch.command())`: the keyboard's `command()` is still called once per tick, so its ramp is unchanged; the steering is the joystick's while one is held, else the keys'; the brake is on while either is held.
- **Rationale**: pointer events give one id per finger, so two fingers (brake and joystick) are tracked independently; `touch-action: none` on the stage and the menu (already on `main`) keeps the browser from panning, so no `pointercancel` comes from a drag.
- **Alternatives considered**: `touchstart`/`touchmove` (a second event model beside the menu's pointer events, no benefit); `navigator.maxTouchPoints` or `(pointer: coarse)` to detect a phone (a touch-screen laptop driven by the keyboard would show the controls, against constitution VII).

## R3. The joystick near an edge (review note on FR-002)

- **Decision**: Keep the spec's rule: the centre is the landing point moved only as much as needed to keep the whole ring inside the safe area and below the horizon line, and the steering is measured from that centre. A thumb that lands within 56 px of the side edge therefore starts with some steering toward that edge: at 390 × 844 the centre is at most x 334, so a landing at x 360 gives 6 and at x 380 gives 12 (of 15).
- **Rationale**: the ring is drawn and the knob shows the offset at once, so the player sees why the car turns; in portrait a right thumb rests around x 280 to 330 (the middle of the right half), where nothing changes. Keeping the centre at the finger and drawing a clipped ring would hide part of the control and break SC-002's "whole ring inside the viewport". This is the spec's starting value to tune by playing; Web QA and the owner can judge the feel on the preview.
- **Alternatives considered**: centre at the finger with a clipped ring (above); a "neutral" first offset subtracted from later moves (the knob would not match the steering, and full steering toward the edge would need more than 56 px of travel, which the edge does not leave).

## R4. A relayout while a finger holds the joystick (review note on FR-005)

- **Decision**: On a resize the controls are laid out again at once (brake rectangle, safe area, horizon line). A held joystick is dropped, as a cancelled touch, only when the orientation changes (portrait ↔ landscape, width ≥ height as `menu-layout.ts` reads it); on any other resize (the browser's bars showing or hiding) it is kept and its centre is clamped again into the new area, with the finger's last point kept. A pressed brake stays pressed until its finger lifts.
- **Rationale**: FR-006 makes the controls follow the browser's bars, and with `touch-action: none` they rarely move mid-race; when they do, dropping the joystick would cost the player the steering until they lift and touch again. A real turn of the phone cancels the touches in the browser anyway, so dropping on an orientation change matches what the player feels. This refines FR-005's "the joystick held at that moment is dropped" to orientation changes, as the Code Reviewer suggested; the race goes on in every case.
- **Alternatives considered**: drop on every resize (the spec's literal reading; loses the steering for nothing when the bar moves).

## R5. The scoreboard and the brake button (FR-005, review note on landscape)

- **Decision**: `scoreboardLayout` gains an optional `avoid` box: with the touch controls on, the brake button's rectangle plus the 6 px margin; a candidate place that overlaps it is skipped. Nothing else of spec 005's order changes, so:
  - on a computer (touch off) the board stays where it is on `main` (bottom left in landscape and at 1280 × 720, under the car in portrait);
  - with touch on and the default sides, a landscape screen gets the bottom-right corner (the bottom-left one holds the brake), which is what FR-005 decides; with the sides swapped the brake is bottom right and the board keeps the bottom-left corner;
  - in portrait the board stays under the car, clear of both corners.
- **The joystick over the board**: in landscape with default sides the board's corner (about x 741 to 832, y 316 to 378 at 844 × 390) lies in the joystick's half, so a thumb that lands in the bottom-right corner puts the ring over the count. The ring and the knob are drawn translucent (a light outline and a faint fill) and take no pointer, so the count stays readable through them; the board is not moved further (its corner is an owner look decision of PR #40, and FR-005 only asks the brake button to clear it). Web QA measures the overlap and the vehicles drawn under that corner at 844 × 390 and reports them as an owner look question.
- **Measured** on the production build at 844 × 390 with touch and default sides (`seed=3`, Portuguese): the board sits at x 707 to 832, y 316 to 378 (`place: 'right'`). A ring landing at (780, 340) or (700, 300) overlaps it; one at (650, 250), the middle of the right half, does not. Over 60 s of racing sampled every 2 s, with the car anywhere from the left to the right barrier, no frame showed a vehicle or the road under that corner (grass and rocks only), so the corner is as clear of the road as the bottom-left one.
- **Rationale**: the least change the spec allows; the corner logic stays in one pure function with its tests.

## R6. Safe areas, the visible area and the horizon line

- **Decision**: The safe area is the window's inner size (`innerWidth` × `innerHeight`, which follows the browser's bars) minus the device's `env(safe-area-inset-*)`, read from one hidden probe element (`position: fixed` with those four paddings) on every layout. The horizon line is `camera.horizonShare × innerHeight` of the race frame (0.175 of the height, spec 001). The ring's centre is clamped to x ∈ [left + 56, right − 56] and y ∈ [max(top, horizon) + 56, bottom − 56].
- **Rationale**: `index.html` already sets `viewport-fit=cover`; the probe reads the insets the CSS way without a dependency. Playwright reports zero insets, so Web QA checks against the viewport, as the spec says.

## R7. The sides option and the options screen

- **Decision**: `Settings` gains `brakeSide: 'left' | 'right'`, saved in the same JSON under the same key (`dawn-stint.settings`); a missing or invalid value reads as `'left'`. The screen machine's `ScreenState` gains `touch: boolean`, set by a new `MenuInput` `{ kind: 'touch' }` when touch mode turns on; the options screen's buttons are then `language, volumeDown, volumeUp, mute, sides, back` (the new `sides` button before Back, so Back stays last), and without touch they are as before. The label is "Brake: left" / "Brake: right" ("Freio: esquerda" / "Freio: direita"); a press gives `toggleSides`.
- **Layout**: the options column gets a fifth row. In portrait the stack sits at the bottom as before. In landscape at 844 × 390 five rows of 48 px with 12 px gaps (288 px) do not fit the room under a 62 px logo (273 px), so when the centred stack would not fit, the stack sits on the bottom margin and the logo shrinks to the room left above it (59 px at 844 × 390), no smaller than 32 px. Every button keeps 48 px or more. Without touch, the options screen is laid out exactly as on `main`.
- **Alternatives considered**: two buttons on one row (labels like "Som desligado" or "Freio: esquerda" would not fit half a column with the fallback font while Barlow loads); a second column (crowds the car in landscape).

## R8. Drawing the controls

- **Decision**: One `#touch` layer (fixed, `pointer-events: none`) with three elements created once: the brake button (a circle 88 px across in the menu's faceted colours, label in `font.text` 600 at 18 px, a `is-pressed` class that brightens it and scales it to 0.94), the ring (radius 56, 2 px light outline, faint fill) and the knob (radius 24, light fill). Each frame the adapter writes the knob's and ring's `transform` and visibility only when they changed; the brake is placed on layout. The layer shows only while the race is on top after the handover with touch mode on.
- **Rationale**: FR-007 (nothing allocated per frame or touch); DOM text is sharp and uses the game's typeface, like the menu and the scoreboard.

## R9. Unit tests and Web QA (constitution VI)

- **Decision**: Unit tests: `tests/ui/touch-layout.test.ts` (steering table of SC-002, vertical moves, centre clamping at the edges and under the horizon, the brake rectangle and its mirror), `tests/input/touch.test.ts` (lift, cancel, slide into the other half, second finger, brake slip-off, brake outside the button, relayout keep vs. turn, merge with the keyboard, SC-006's live-vs-replayed race), `tests/ui/settings.test.ts` (side default and invalid), `tests/ui/screens.test.ts` (the sides button only in touch mode, toggleSides), `tests/ui/menu-layout.test.ts` (five rows at 390 × 844 and 844 × 390 inside, ≥ 48, no overlap), `tests/ui/scoreboard-layout.test.ts` (avoid box), `tests/ui/text.test.ts` (new strings in both languages). Web QA plays each SC once ([quickstart.md](./quickstart.md)), with real touch input (Chromium's `Input.dispatchTouchEvent` for two fingers).

## R10. Slicing and risk

- **Decision**: One slice. Estimated changed lines outside tests and docs: touch reducer and adapter 220, touch layout 90, touch DOM and CSS 160, main wiring 120, screens, menu layout and DOM 80, settings and text 30, scoreboard 15, debug API 60: about 775, well under 1 500. The core is untouched; the saved settings gain one field. It carries the `ui` label.
