# Data model: Nitro tanks on the scoreboard (spec 035)

All presentation only; nothing here enters `RaceState` or any message.

## TanksView (`src/ui/nitro-tanks.ts`)

Made once (`createTanksView`) and written in place by `tanksView(out, …)` from the race's `NitroState`, its tick, the tick of the last full pass and Reduce effects.

| Field | Type | Rule |
|---|---|---|
| `count` | 0 to 2 | `nitro.count` |
| `inUse` | boolean | a nitro under way on the tick (`nitroUnderWay`) |
| `share` | 0 to 1 | ticks left ÷ `NITRO_TICKS` while in use, else 0 |
| `full` | boolean | `count = NITRO_MAX` |
| `tanks` | 2 or 3 | 3 only while in use with 2 kept |
| `fills` | number[3], fixed | the first `tanks` drawn: `count` ones, then `share` if in use, then zeros |
| `highlight` | `blinking` \| `still` \| `none` | `blinking` (or `still` with Reduce effects) for `BLINK_TICKS` 54 ticks from the last full pass, else `none` |
| `blinkOff` | boolean | while `blinking`, true on ticks whose `floor((t − pass) / 9)` is even |
| `secondsLeft` | number | `ceil(left / 6) / 10`, as today's text |

## Full pass

`fullPass(before, after)`: true when a canister other than `after.nitro.lastTaken` starts to be touched on this tick while `after.nitro.count = NITRO_MAX` (research R1). At most one per tick (canisters stand 300 m apart). Kept in `main.ts` as `lastFullPass` (the tick, or null), reset with each new race; counted by `race-audio.ts` as the event `canisterFull`.

## Dimmed canisters

`dimmed = pose.nitroFull && carShown`; dimmed: angle 0, body at `DIM_BODY` 0.5, glow at `DIM_GLOW` 0.3, beam opacity 0. Lit: spec 034.

## Debug start count

`UrlFlags.nitro`: 0, 1 or 2 with `?debug=1`, else undefined; applied to the plain state of each offline race the page creates, before its first tick.
