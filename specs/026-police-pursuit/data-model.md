# Data model: Police pursuit and speed traps

All core values are plain serializable data (constitution III). Ticks are race ticks (60 a second).

## Core (`src/core/police.ts`, `src/core/race.ts`, `src/core/days.ts`)

| Name | Shape | Rules |
|---|---|---|
| `CAR_MODEL_COUNT`, `POLICE_CAR_INDEX` | `6`, `4` | The manifest's `vehicle.car` list has 6 models and `police` at index 4 (tested) |
| `carModelIndex(id)` | integer 0 to 5 | Today's `modelIndex(id, 6)` hash, moved here |
| `isPolice(vehicle)` | boolean | `kind === 'car' && carModelIndex(id) === 4`, or a trap car's id |
| `PURSUIT_TICKS` | `900` | 15 s |
| `Pursuit` | `{ vehicleId: number; start: number; end: number }` | `end = start + 900`. Busts on a crash at tick `t` with `start < t ≤ end`; flashing and siren at full level for `start ≤ t < end`; ended clean from `t ≥ end` unless busted |
| `Fine` | `{ tick: number; roadDay: number; added: number }` | `added` is the rise of the overtakes left, 0 to 10 (the cap may cut it; a met day is never fined, so never 0 by a met day) |
| `PoliceState` | `{ pursuit: Pursuit \| null; fines: number; lastFine: Fine \| null }` | Starts `{ null, 0, null }`. A pursuit is kept after its end until the next one replaces it |
| `RaceState.police` | `PoliceState` | New field; the title drive's race (no traffic) keeps the initial value forever |
| `RaceResult.reason` | `'sunrise' \| 'busted'` | New field; `resultNow(race, reason = 'sunrise')`; a race given up (spec 017) keeps `'sunrise'`, the existing meaning of "not busted" (the saved best ignores it) |
| `TRAP_FIRST_DAY` | `2` | Road day 1 has no trap |
| `TRAP_WINDOW` | `{ from: 600, span: 3601 }` | Metres into the road day |
| `SIGN_BEFORE` | `300` | Road metres |
| `SPEED_LIMIT_SHOWN` | `120` | km/h as shown; fined from 121 |
| `FINE` | `10` | Overtakes left added, capped at the day's target |
| `TRAP_ID` | `2 ** 26` (written `1 << 26`) | Trap car id `TRAP_ID + N` |
| `TRAP_OFFSET` | `-6.5` | Metres from the centre line, negative to the right |
| `trapHash(seed, N)` | unsigned 32-bit | Research R3 |
| `trapPlace(seed, N)` | metres | `(N − 1) × 7 200 + 600 + trapHash(seed, N) mod 3 601`, N ≥ 2 |
| `Trap` | `{ roadDay: number; place: number; signPlace: number; limit: 120 }` | Not in the race state |
| `trapsBetween(seed, from, to)` | `Trap[]` | Traps with `from < place ≤ to` |
| `trapVehicle(seed, N)` | `Vehicle` | id `TRAP_ID + N`, kind `car`, lane 2, place `trapPlace`, offset −6.5, speed 0, 4.2 × 2.1, change null |
| `speedShown(speed)` | integer | `Math.round(speed × 5)`, the speedometer's number (moved from `format.ts`, which imports it) |

### Transitions of one tick (after the crash of spec 005)

1. Crash on tick `t` and `pursuit` with `start < t ≤ end` → `result = resultNow(state at t, 'busted')`; nothing else changes on that tick.
2. Else crash on tick `t` with a police car (`isPolice` of the touched vehicle) and (`pursuit` null or `t > end`) → `pursuit = { vehicleId, start: t, end: t + 900 }`.
3. Overtakes and the day's count (unchanged).
4. For each trap with `before.distance < place ≤ car.distance`: if `day` not null, not met and `speedShown(car.speed) ≥ 121` → `left = min(target, left + 10)`, `fines + 1`, `lastFine = { t, roadDay, added }`.
5. Sunrise (unchanged).

## Presentation (no rule reads it)

| Name | Where | Rules |
|---|---|---|
| `FLASH_TICKS` | `render/lamps.ts` | 15: red on even `⌊tick / 15⌋`, blue on odd |
| `PURSUER_GAP`, `DROP_BACK_TICKS` | `render/vehicles.ts` | 8 m; `8 + 0.004 k²` m for `k` ticks after a clean end, hidden from `k = 120` |
| `SIREN_RATE`, `SIREN_LEVEL` | `audio/siren.ts`, `audio/race-mix.ts` | 44 100 Hz; the level set by SC-003's test (research R8) |
| `sirenLevel(state)` | `audio/race-mix.ts` | 1 for `start ≤ tick < end`, `1 − (tick − end) / 120` for the 120 ticks after a clean end, else 0; 0 on an ended race |
| `FINE_NOTICE_TICKS` | `ui/fine-layout.ts` | 180 from `lastFine.tick` |
| `palette.policeRed`, `policeBlue`, `signRed`, `lightBarDark` | `assets/palette.ts` | New colours of the palette `dawn-1` |

## Online (`src/net/standings.ts`, `src/net/protocol.ts`)

| Name | Change |
|---|---|
| `EndKind` | gains `'busted'` |
| `daysOf(end)` | `busted`: `⌊(tick − 1) / DAY_TICKS⌋` |
| `e` message | kind number 2 = `busted`; any tick ≥ 1 |
| table message | kind text `'busted'` accepted |
| away state | `police` checked exactly: `pursuit` null or three integers with `end = start + 900`, `fines` an integer ≥ 0, `lastFine` null or three integers |
| `onlineEarned` | nothing for `busted` |
