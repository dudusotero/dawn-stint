# Data model: Speed trap polish

## Core (`src/core/police.ts`), plain serializable data

### Officer (derived, never stored)

| Field | Value | Rule |
|---|---|---|
| `roadDay` | the trap's | FR-003 |
| `place` | `trap.place − OFFICER_BEFORE` (4.0 m) | FR-003 |
| `offset` | `OFFICER_OFFSET` −7.0 (right of the centre line) | FR-003 |
| `size` | `OFFICER_SIZE` 0.8 × 0.8 m | FR-003 |

- `officerOf(trap)`, `officersBetween(seed, from, to)` (from `trapsBetween`), `touchesOfficer(car, officer)`: `|car.distance − place| < (CAR.length + 0.8) / 2 − ε` and `|car.offset − offset| < (CAR.width + 0.8) / 2 − ε`, the same `EPSILON` as `footprintsOverlap` (touching is not overlapping).
- Invariant (tested): a car whose centre is at most `ROAD_EDGE` (5.25 m) from the centre line never touches an officer; the officer's footprint lies inside the shoulder (6.6 to 7.4 m) and ahead of the trap car's rear (`place − 2.1`) by 1.5 m.

### PoliceState (changed)

| Field | Type | New | Meaning |
|---|---|---|---|
| `pursuit` | `Pursuit \| null` | | unchanged |
| `fines` | count | | unchanged |
| `lastFine` | `Fine \| null` | `shown` added | the speedometer's reading on the fining tick (FR-004) |
| `lastPass` | `TrapPass \| null` | yes | `{ tick, roadDay, shown }` of the latest trap passed, fined or not (FR-005) |
| `officerHit` | `number \| null` | yes | the road day of the officer who busted the car, set on the busting tick only (FR-006, FR-007) |
| `outOfRace` | ids | | unchanged |

### `stepRace` order on a tick (changed)

1. `stepCar` → `stepped`.
2. **New**: if the race has traffic and `stepped` touches an officer within `CONTACT_WINDOW` and `!isProtected(state.crash, tick)`: return the state with `tick`, `car: stepped`, `lastCommand`, `police: { ...police, officerHit: roadDay }` and `result: resultNow({ tick, day, car: stepped, overtakes }, 'busted')`; crash, overtakes, day unchanged.
3. Contact, crash, pursuit bust (unchanged).
4. Count, `fineTraps` (now also sets `lastPass` and `lastFine.shown`), sunrise (unchanged).

## Presentation (never read by a rule)

### OfficerPose (`src/render/officer.ts`)

| Field | Values |
|---|---|
| `roadDay` | the trap whose officer is drawn |
| `pose` | `standing` → `leaping` → `clear` (one way; reset when a new trap comes into the drawn stretch) |
| `leapTick` | race tick the leap began, or null |
| `offset`, `rise`, `facing` | the drawn officer's place across, height above the ground and turn, per tick |

Transitions: `standing → leaping` when the car carried on for `LEAP_LOOKAHEAD` ticks would touch the widened footprint; `leaping → clear` after `LEAP_TICKS`; a car already in the footprint when the officer enters the drawn stretch: `clear` at once.

### Flash

`flashAt(lastFine, tick)`: opacity from 1 down to 0 over `FLASH_TICKS` (12) from `lastFine.tick`, else 0; drawn only for the player's own race and not with Reduce effects; one flash per fine by construction (a fine has one tick).

### Radar warning (`src/ui/radar.ts`)

`{ shown, state: 'over' | 'within', text: 'Radar 120', mark: 'warning' | 'check', colour }`, from the next trap, the car's distance and `speedShown(car.speed)`; not shown once the race has ended.

### Notice in the fine notice's place (`src/ui/fine-layout.ts`, changed)

`policeNotice` chooses among `fine` (180 ticks, "{shown} km/h: +{added}"), `ok` (120 ticks from `lastPass.tick` when `lastPass.shown ≤ 120`, "Radar: OK", label size, muted colour) and `getaway` (unchanged), the newest showing.

### Texts (`src/ui/text.ts`)

`radarWarning` "Radar 120", `radarOk` "Radar: OK", `fineRead` "{speed} km/h: +{added}" (both languages, the same words), `radarPlate` "Radar", `limit` "120"; `fineNotice` "+10 Speeding" and `radarSign` "Radar 120" removed.

### Palette (`src/assets/palette.ts`)

New entries: `radarOver` (red), `radarWithin` (green), `signRing` (red), `signFace` (white), `officerUniform`, `officerVest`, `officerSkin`, `officerCap`, `radarGun`, `flash`; the palette test covers them.
