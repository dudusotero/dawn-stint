# Data model: Touch controls

All values are plain data; CSS px from the viewport's top left unless said otherwise. Nothing here enters `src/core` (FR-007).

## Constants (`src/ui/touch-layout.ts`)

| Name | Value | Meaning |
|---|---|---|
| `RING_RADIUS` | 56 | The joystick's ring; full steering at this horizontal distance |
| `KNOB_RADIUS` | 24 | The knob |
| `DEAD_ZONE` | 8 | No steering within this horizontal distance |
| `BRAKE_SIZE` | 88 | The brake button's diameter |
| `BRAKE_EDGE` | 16 | From the safe area's side and bottom edges |
| `STEER_MAX` | 15 | Imported from `src/core/car.ts` (the keyboard's full value) |

## TouchArea

What the reducer needs of the screen, rebuilt on every layout.

- `width`, `height`: the window's inner size.
- `safe`: `{ left, top, right, bottom }`, the inner size minus the safe-area insets.
- `horizonY`: the race camera's horizon line, `horizonShare × height`.
- `side`: `'left' | 'right'`, the brake's side (`Settings.brakeSide`).
- Derived: `brake` = `brakeRect(area)`; the joystick's half is `x ≥ width / 2` with the brake on the left, `x < width / 2` with it on the right.

## TouchState (`src/input/touch.ts`)

- `joystick: null | { pointerId, centreX, centreY, fingerX, fingerY }`: set by a `down` on the joystick's half when it is null, outside the brake button; `centre` = `joystickCentre(point, area)`; `finger` follows `move`s of that pointer anywhere on screen; cleared by its `up` or `cancel`.
- `brake: null | { pointerId }`: set by a `down` inside the brake rectangle when it is null; kept while that finger moves anywhere; cleared by its `up` or `cancel`.
- A `down` on the brake's half outside the button, a second finger on the joystick's half, and a finger that is neither do nothing.
- `release()`: both null (blur, hidden page).
- `relayoutTouch(state, area, turned)`: `turned` (the orientation changed) drops the joystick; otherwise its centre is clamped again into the new area. The brake stays.

## Steering

`steerFor(dx)`: `d = |dx|`; `d ≤ 8` → 0; `d ≥ 56` → 15; else `round(15 × (d − 8) / 48)` with halves away from zero; the sign of `dx` (right positive). Vertical distance never counts. The knob is drawn at `centreX + clamp(dx, −56, 56)`, `centreY`.

`touchCommand(state)` → `{ steer: number | null, brake: boolean }`: `steer` null with no joystick.

`mergeCommands(keys, touch)` → `InputCommand`: `steer = touch.steer ?? keys.steer`, `brake = keys.brake || touch.brake`.

## Settings (`src/ui/settings.ts`)

Adds `brakeSide: 'left' | 'right'` (default `'left'`; missing or invalid reads `'left'`), serialized with the language, the volume and the mute under `dawn-stint.settings`.

## Screen machine (`src/ui/screens.ts`)

- `ButtonId` adds `'sides'`; `MenuAction` adds `'toggleSides'`; `MenuInput` adds `{ kind: 'touch' }`; `ScreenState` adds `touch: boolean` (false at load).
- `buttonsOf('options', touch)`: `language, volumeDown, volumeUp, mute, sides, back` with touch, else as on `main`.

## Scoreboard (`src/ui/scoreboard-layout.ts`)

`scoreboardLayout(viewport, sweep, measure, avoid?)`: `avoid` is the brake rectangle while the touch controls are on; a place overlapping it plus 6 px is skipped.
