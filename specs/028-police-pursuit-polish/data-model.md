# Data model: Police pursuit polish

## Core (rules, `src/core/`)

| Field / function | Type | Rule |
|---|---|---|
| `PoliceState.outOfRace` | `readonly number[]` | The ids of every vehicle whose crash started a pursuit, in order; `[]` in `createPoliceState()`; plain data, carried by `stepRace` and the away state |
| `MAX_OUT_OF_RACE` | `256` | The away state's parse accepts at most this many (research R2) |
| `afterCrash(police, vehicle, tick)` | `PoliceState` | As spec 026, and when it starts a pursuit it appends `vehicle.id` to `outOfRace` |
| `isOutOfRace(police, id)` | `boolean` | `outOfRace.includes(id)` |

### Transitions of one tick (changes to spec 026's order)

1. The contact's lists (traffic before and now, the trap cars) leave out `state.police.outOfRace` (the list before this tick).
2. Crash, bust check (unchanged: a busting crash ends the race and appends nothing), `afterCrash`.
3. The count's `near` leaves out the list after step 2.
4. Day count, fines, sunrise: unchanged.

## Presentation (`src/render/`, never in `RaceState`, never sent)

### `PursuerState` (`pursuer.ts`)

| Field | Type | Meaning |
|---|---|---|
| `id` | `number` | The hit vehicle's id |
| `kind` | `'behind' \| 'side' \| 'ahead' \| 'trap'` | The hit's kind (research R3) |
| `stage` | `'start' \| 'chase' \| 'leaving' \| 'arrest'` | `start` from the hit until settled; `chase` to `pursuit.end`; `leaving` for up to 120 ticks after a clean end; `arrest` during the scene |
| `place`, `offset`, `speed` | `number` | Now, at the last race tick |
| `previous` | `{ place, offset, speed, lean }` | At the tick before, for interpolation |
| `laggedOffset` | `number` | The car's offset through the 0.25 s lag (research R6) |
| `lean`, `lateralAccel` | `number` | Degrees; m/s² |
| `settleTick` | `number \| null` | The first `chase` tick |
| `passedTick` | `number \| null` | The tick the car's centre passed the pursuer's (braking case, research R5) |

Constants: `MAX_ALONG_STEP` 1.0 m, `MAX_ACROSS_STEP` 0.2 m, `MAX_SPEED` 50 m/s, `MAX_SPEED_STEP` 0.5 m/s, `CHASE_GAP` 8 m, `CHASE_SWAY` 0.5 m over `CHASE_PERIOD` 420 ticks, `MIN_GAP` 7 m, `OFFSET_LAG` 0.25 s, `SHAKE_TICKS` 30, `START_TICKS` 150, `TRAP_START_TICKS` 180, `LEAVE_TICKS` 120, `FOOTPRINT` 2.1 × 4.2 m, `SHOULDER` 7 m (the farthest the pursuer's centre goes from the road's centre line), `SETTLE_SPEED` 4 m/s (the most its speed may differ from the car's to settle, so a pursuer still much slower than the car never settles and then falls behind the range).

### `ArrestState` (`arrest.ts`)

| Field | Type | Meaning |
|---|---|---|
| `bustTick` | `number` | The race's ending tick |
| `k` | `0..180` | Loop ticks after it |
| `skipped`, `over` | `boolean` | Skipped by a press; tick 180 reached or skipped |
| `from` | `{ place, offset, speed }` | The car at the bust |
| `side` | `1 \| −1` | The shoulder: the sign of `from.offset`, right (−1) at exactly 0 |
| `pursuer` | `PursuerState` | Stepped in stage `arrest` |
| `aim` | `number` | The camera's aim point, forward only |

Closed forms: car speed `from.speed × max(0, 1 − k/120)` (`from.speed` the car's speed before the busting crash, `crash.last.speedBefore`); place `from.place + Σ speed / 60`; offset `from.offset + (6.5 × side − from.offset) × smoothstep(min(1, k/120))`; caption opacity `clamp((k − 60)/30, 0, 1)`; siren share `atBust × max(0, 1 − k/90)`; engine, wind and tyres `× max(0, 1 − k/120)`. `SCENE_TICKS` 180, `SCENE_STOP` 120, `SIREN_OUT` 90, `CAPTION_FROM` 60, `CAPTION_FADE` 30, `ARREST_GAP` 7 m (6 to 8 m), `SHOULDER_OFFSET` 6.5 m, `RESULT_FADE_MS` 300.

### Audio (`race-mix.ts`)

`sirenShare(state, scene?)`: `min(1, (tick − start + 1)/60)` while `start ≤ tick < end`; `1 − k/120` for the 120 ticks after a clean end (unchanged); during the scene as above; 0 otherwise.

## UI

| Item | Where | Rule |
|---|---|---|
| `text.gotAway` | `src/ui/text.ts` | "You got away!" / "Escapou!" |
| caption | `src/ui/arrest-layout.ts`, `arrest-dom.ts` | `text.busted`, ≥ 32 px, over the road ahead of the car, in the safe area, below the horizon line, clear of both cars' rects |
| getaway notice | `src/ui/fine-dom.ts` in `fineLayout`'s place | 180 race ticks from a clean end; the newer of it and a fine wins |
