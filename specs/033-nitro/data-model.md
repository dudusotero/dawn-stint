# Data model: Nitro

## Canister (core, a closed form; never stored)

| Field | Type | Rule |
|---|---|---|
| `id` | integer | `roadDay × 8 + k` |
| `roadDay` | integer ≥ 1 | spec 011's 7 200 m day |
| `k` | 0 to 7 | its eighth of the road day |
| `place` | metres | `(roadDay − 1) × 7200 + k × 900 + 150 + h % 601` |
| `lane` | 0 to 2 | `(h >>> 12) % 3` |
| `offset` | metres | `laneCentre(ROAD_LAYOUT, lane)` |

`h` = an unsigned 32-bit mix of the seed, `roadDay` and `k` with the canisters' salt. Two neighbours are at least 300 m apart. The 8 is `CANISTERS_PER_DAY`, the one number to tune: the stretch (900 m), the 150 m kept clear at each end of it (a sixth), the 601 and the 300 m gap (a third of the stretch, `CANISTER_MIN_GAP`) are derived from it.

## NitroState (core, in `RaceState.nitro`; null on the title drive)

| Field | Type | Rule |
|---|---|---|
| `count` | 0 to 2 | 1 at the start; +1 on a pickup below 2; −1 on a press that starts a nitro |
| `start` | tick or null | the tick of the current or last press that started a nitro |
| `end` | tick or null | `start + 180`, or the tick a crash, the brake or the race's end stopped it |
| `lastTaken` | canister id or null | the last canister collected |

Under way on tick `t`: `start !== null && start ≤ t < end`. Transitions per tick: D4 in the plan.

## InputCommand (core)

| Field | Type | Rule |
|---|---|---|
| `nitro` | boolean, optional | true on the one tick after a fresh press; anything else is false |

## Tracking (achievements, beside the race)

| Field | Type | Rule |
|---|---|---|
| `burst` | `{ start, passes }` or null | Full send's window (plan D7) |
| `pureOpen` | boolean | Pure engine: true from a sunrise the tracking saw until a press that day |
| `turbo` | tick or null | the start of the pursuit a press was used in |

Identifiers appended after the fifteen: `fullSend`, `pureEngine`, `turboGetaway`, `sayCheese`.

## Away state (online)

| Field | Type | Rule |
|---|---|---|
| `nitro` | NitroState | exactly its four fields, `count` 0 to 2, `end − start` from 0 to 180 |
| `lastCommand.nitro` | boolean, optional | as `InputCommand.nitro` |

The status message is unchanged.

## Drawn (render, never read by a rule)

`share = clamp((speed − 40) / 16, 0, 1)` of the drawn car (or a ghost's status speed): camera distance × (1 + 0.10 × share), 0.05 with Reduce effects; flames and speed lines by the same share (slice 2).
