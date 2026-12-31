# Data model: The end of a race says why

All presentation, outside `RaceState`; nothing is saved or sent.

## PoliceNotices (`ui/fine-layout.ts`)

| Field | Type | Rule |
|---|---|---|
| `main` | `{ kind: 'pursuit', seconds, ticksLeft } \| { kind: 'fine' \| 'ok' \| 'getaway', ticksLeft } \| null` | `pursuit` on ticks `start` to `end − 1` of the latest pursuit while the race has not ended; `seconds = ⌈(end − tick) ÷ 60⌉`; else spec 028's newest |
| `second` | `{ kind: 'fine' \| 'ok', ticksLeft } \| null` | only while `main` is `pursuit`: the newest fine notice or "Radar: OK" inside its time |

## CrashDay (`ui/end-reason.ts`, kept in `main.ts`)

| Field | Type | Rule |
|---|---|---|
| `day` | number | the race day (`day.number`) the count belongs to |
| `count` | number | crashes started on that day (`crash.last.tick === tick`, new on this tick) |

Reset at each race's start and whenever `day.number` changes.

## EndReason

`{ kind: 'pursuit' } | { kind: 'officer' } | { kind: 'target', missing: number, day: number }`, or null (no result, or `stopped`). From the ended state: `result.reason`, `police.officerHit`, `day.left`, `day.number`.

## EndTip

`'pursuit' | 'trap' | 'crashes' | 'nitro' | 'close' | null`, the first that applies: reason `pursuit`; reason `officer`; `CrashDay.count ≥ 6` (`CRASH_TIP_COUNT`); `nitro.count ≥ 1`; `close.passes === 0`.

## ResultLayout additions (`MenuLayout`)

| Field | Type | Rule |
|---|---|---|
| `side` | `Rect \| undefined` | the reason and tip column beside the rows on the 280-to-331 px high landscape screens; absent where they are stacked in the panel |

## Out notice (`NoticeTexts`)

Gains `reason: string` and `tip: string` (both '' for `stopped`); its length is 8 000 ms with a tip, else 4 000 ms, from its first frame; the standings end it.

## Tips (spec 049's `TipsState`, unchanged shape)

A pursuit (`start ≤ tick < end`, race on) drops a nitro or quick tip on screen without a check and keeps both from being chosen; nothing new in the state.
