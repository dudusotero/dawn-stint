# Data model: Close passes in a row

## CloseState (spec 039, extended)

`RaceState.close: CloseState | null` (null where the nitro is null: the title drive, any race with no target).

| Field | Type | Rule |
|---|---|---|
| `marks`, `open`, `last`, `passes`, `nitros` | as spec 039 | unchanged |
| `chain` | `ChainNow` | the chain running now |
| `ended` | `EndedChain \| null` | the last chain that ended in this race |

### ChainNow

| Field | Type | Rule |
|---|---|---|
| `length` | integer ≥ 0, ≤ `passes` | 0 when no chain runs |
| `last` | tick \| null | the last link's tick; null iff `length` is 0 |

### EndedChain

| Field | Type | Rule |
|---|---|---|
| `length` | integer 1 to `passes` | the chain's length when it ended |
| `tick` | tick | the tick it ended on |
| `by` | `'time' \| 'crash'` | `time` on the first tick more than `CHAIN_TICKS` after its last link; `crash` on the crash's tick |

### Constants (`src/core/close-chain.ts`)

- `CHAIN_TICKS` = 240 (4 s)
- `CHAIN_STEPS` = [0, 2, 4, 7, 9] (semitones for links 1 to 5; 9 for every later link)
- `NEEDLE_NEEDED` = 6

### Transitions on one tick (after `chargeClose`)

1. Chain running and `tick − last > CHAIN_TICKS` → `ended = { length, tick, by: 'time' }`, `chain = { 0, null }`.
2. For each close pass found (id order): `length += 1`, `last = tick`.
3. `crashed` (spec 005's crash, outside protection) and `length > 0` → `ended = { length, tick, by: 'crash' }`, `chain = { 0, null }`.

A sunrise, a place change, a nitro, a canister and a radar change nothing. A new race starts with `{ 0, null }` and `ended` null.

## Achievement

`threadTheNeedle` (31st, after `bestOfThree`): earned on a tick of a driven race where `before.close.chain.length < 6 ≤ after.close.chain.length`.

## Presentation-only views (never in `RaceState`)

| Field | Type | Rule |
|---|---|---|
| `CloseWordLook.chain` | integer ≥ 0 | the chain number at the word's link; 0 while hidden |
| `CloseWordLook.px` | 20, 22, 24, 26 or 28 | 20 + 2 × (min(chain, 5) − 1); 20 with Reduce effects; the layout may step down to 20 |
| `CloseTotalLook.shown` | boolean | only for `EndedChain.by` `time` with `EndedChain.length` ≥ 3, no word showing, race on |
| `CloseTotalLook.chain` | integer ≥ 3 or 0 | `EndedChain.length`; 0 while hidden |
| `CloseTotalLook.side` | `left` \| `right` \| null | the last link's side |
| `CloseTotalLook.ticksLeft` | 0 to 60 | `TOTAL_TICKS` − (tick − `EndedChain.tick`) |
| `CloseTotalLook.opacity` | 0 to 1 | fades over the last 18 ticks; 1 then 0 with Reduce effects; px is always 16 |
| `race-audio.collectDue` | race tick \| null | close-nitro tick + 9; kept by `hold`, cleared by an ended race, `watch` and a fresh `begin` |
| `race-audio.lastCloseSound` | `{ tick, step, chain, level }` \| null | `step` in `CHAIN_STEPS`; `level` = `CLOSE_GAIN` after volume and mute |

## Away state (`src/net/protocol.ts`)

`isCloseState` keys exactly `marks`, `open`, `last`, `passes`, `nitros`, `chain`, `ended`, with the rules above. `PROTOCOL_VERSION` 52.
