# Data model: Race of the day (spec 043)

Nothing here enters `RaceState`. The core gains pure functions of plain values only (`src/core/daily.ts`); everything else lives in the adapters beside the race.

## DailyDate (core, plain)

| Field | Type | Rule |
|---|---|---|
| `year` | integer | 1970 to 9999 |
| `month` | integer | 1 to 12 |
| `day` | integer | 1 to 31 |

Read by `main.ts` from `new Date()` (local calendar) when a race of the day is created; `sameDate(a, b)` compares the three fields. `dailySeed(date)` → unsigned 32-bit seed (R1).

## Race of the day on top (adapter, `main.ts`)

`daily: { date: DailyDate; seed: number; ghost: DailyRecord | null; tracker: GhostRecorder } | null`, set when a race of the day is created, null for any other race. `ghost` is the record that existed at the start (FR-004: the race keeps the ghost it started with). `tracker` records this try (R3).

## Track (save, `src/save/ghost-track.ts`)

| Field | Type | Rule |
|---|---|---|
| `t` | integer[] | kept ticks, strictly increasing, `t[0] = 0`, last = `end` |
| `d` | integer[] | car distance at each kept tick, centimetres, ≥ 0 |
| `x` | integer[] | car offset across, centimetres (signed) |
| `h` | integer[] | car heading, milliradians (signed) |

All four arrays have the same length ≥ 2. Stored delta-coded (first value, then differences); decoded on load. `trackAt(track, tick)` → `{ distance, offset, heading }` in metres and radians, linear between kept ticks, clamped to `[0, end]`. Keep rule: a tick is kept when the straight line from the last kept tick would miss any tick in between by more than 0.05 m along or across, or 60 ticks have passed, or it is the end tick.

## DailyRecord (save, key `dawn-stint.daily`)

| Field | Type | Rule |
|---|---|---|
| `v` | 1 | format version |
| `date` | [y, m, d] | a valid `DailyDate` |
| `days` | integer ≥ 0 | days completed of the best try |
| `distance` | number ≥ 0 | metres |
| `overtakes` | integer ≥ 0 | |
| `end` | integer ≥ 1 | the tick the best try ended; equals the track's last `t` |
| `car` | `CarId` | one of `cars.ts`'s identifiers |
| `improvements` | integer ≥ 0 | times the day's best was improved on that date |
| `track` | Track (delta-coded) | |

Validation (`parseDaily`): any missing field, wrong type, unknown car, arrays of different lengths, non-increasing `t`, `t[0] ≠ 0` or last `t ≠ end`, or bad JSON → no record. A record of another date than today's counts as no record for ghost and day's best.

### Transitions (`nextDaily(saved, tryEnd)`, pure)

| Saved | Try (by its start date) | Result |
|---|---|---|
| none, damaged or another date | any end | the try's record, `improvements` 0 |
| same date | `isBetterResult(try, saved)` | the try's record, `improvements` = saved + 1 |
| same date | not better | saved unchanged |

A try closed with the page never ends and changes nothing.

## Achievements (core)

`ACHIEVEMENTS` gains `ownRival` and `thirdTimeLucky` after `cityLights` (29). `dailyEarned(before, after, date)`:

- `ownRival`: `before` is a record of `date` and the try is better than it (equivalently `after.improvements = before.improvements + 1`).
- `thirdTimeLucky`: `after` is of `date`, `after.improvements ≥ 3 > before.improvements` (with `before` of another date counting as 0).

## Share text (ui, `src/ui/format.ts`)

`shareText(language, date, best)`, `best = { days, distance, overtakes }`: race day `days + 1`, km as the result screen writes it, "1 overtake" / "1 ultrapassagem" for one; English month abbreviations `Jan`…`Dec` and day without a leading zero; Portuguese `dd/mm`. The link is appended by the caller (`url` for the share sheet; `text + ' ' + url` for the clipboard).

## Screen state (ui, `src/ui/screens.ts`, from `screens.patch`)

`ScreenState.daily: boolean` (the race on top is a race of the day: its result has Share and the tap guard), `MenuInput` `{ kind: 'daily'; on }`, new input `{ kind: 'highlight'; button }` (the `?daily=1` landing), `ButtonId` `daily` and `share`, `MenuAction` `daily` and `share`.

## Ghost drawing (render / net)

`GhostDraw.share?: number` (0 to 1, from `ghost-fade.patch`), multiplied by `endFade(tick, end)` for the daily ghost; labels and markers take `opacity` = share × fade (a label with a quick message stays whole; online markers stay whole).
