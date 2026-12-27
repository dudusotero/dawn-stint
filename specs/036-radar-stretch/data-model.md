# Data Model: Controlled radar stretch and the radar's nitro

All plain serializable data in `RaceState` (constitution III), except the radar nitros, which live beside the race in the achievements' tracking.

## TrapStretch (new, `src/core/police.ts`)

| Field | Type | Rule |
|---|---|---|
| `roadDay` | integer ≥ 2 | the trap's road day |
| `top` | integer 0 to 280 | the highest `speedShown` read on the stretch's ticks so far |

`PoliceState.stretch: TrapStretch | null`: null outside a stretch (and always on day 1 and on the title drive); set on the first tick whose car centre after the tick is at or beyond `place − STRETCH_LENGTH`; raised on every tick; back to null on the line tick. A busting tick inside the stretch ends the race with it still set (an ended race no longer changes).

## TrapPass (changed)

| Field | Type | Rule |
|---|---|---|
| `tick` | integer | the line tick |
| `roadDay` | integer ≥ 2 | as before |
| `shown` | integer 0 to 280 | the line tick's reading (as before; `sayCheese` reads it) |
| `top` | integer 0 to 280 | new: the stretch's highest reading, the line tick included |
| `reward` | 0 or 1 | new: the nitros the line really added (`TRAP_REWARD` with a free place, else 0; 0 when over) |

## Fine (shape unchanged)

`shown` is now the stretch's `top` (spec FR-001); `added` 0 to 10 as before; at most one per trap.

## NitroState (shape unchanged)

`count` rises by `reward` on the line tick; `lastTaken` is untouched by a radar.

## Tracking (changed, `src/core/achievements.ts`)

`radarNitros: number`: the sum of `lastPass.reward` over the line ticks of the driven race, kept across sunrises; `goodDeal` is earned on the tick it reaches `RADAR_NITROS_NEEDED` (3). `traps` now counts passes with `top ≤ 120`.

## Constants

| Name | Value | Home |
|---|---|---|
| `STRETCH_LENGTH` | 100 m | `src/core/police.ts` |
| `TRAP_REWARD` | 1 | `src/core/police.ts` |
| `RADAR_NITROS_NEEDED` | 3 | `src/core/achievements.ts` |
| `REWARD_FILL_TICKS` | 30 | `src/ui/nitro-tanks.ts` (presentation) |

## Away state (online)

`isPoliceState` keys: `pursuit`, `fines`, `lastFine`, `outOfRace`, `lastPass`, `officerHit`, `stretch`. `stretch` is null or exactly `{ roadDay: int 2..1000, top: int 0..MAX_SHOWN }`; `lastPass` is null or exactly `{ tick, roadDay, shown, top: int 0..MAX_SHOWN, reward: int 0..TRAP_REWARD }`. Anything else is refused, as before.
