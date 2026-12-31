# Data model: A first race that teaches itself

Plain data only. Nothing here enters `RaceState`, the online status or the away state as a new field; the count follows from the tick and the day (research R1).

## Count (core, derived; `src/core/count.ts`)

| Name | Value | Meaning |
|---|---|---|
| `COUNT_TICKS` | 180 | The count: the steps to ticks 1 to 180 of a race that starts at tick 0 with a target |
| `ROLL_SPEED` | 30 m/s | The car's speed at tick 0 and its road cap during the count (150 km/h shown) |
| `inCount(day, tick)` | boolean | `day !== null && tick ≤ COUNT_TICKS`, for the tick being stepped |

Effects on a counting tick (`stepBody`): `stepCar(…, roadCap = ROLL_SPEED)`; a nitro press is dropped before `pressNitro`; `stepIdle(…, counting = true)` keeps the idle count at 0. `createRace` sets `car.speed = ROLL_SPEED` when `startDay` is 1 (or absent) and `target !== false`.

## Target table (core; `src/core/days.ts`)

| Day | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8+ |
|---|---|---|---|---|---|---|---|---|
| Target | 40 | 60 | 80 | 100 | 120 | 135 | 150 | 150 |

`dayTarget(day, first = 40) = min(150, TARGETS[min(day, 7) − 1] + first − 40)`. `DAY_ONE_TARGET` 40; `TARGET_STEP` removed. Spec 041's `nextDay` unchanged (`left = max(1, target − surplus)`).

## Idle state (core; `src/core/idle.ts`, spec 047)

`stepIdle(idle, given, day, distance, counting = false)`: `count = given || counting ? 0 : count + 1`; `ever` and the mark as before (a command during the count drives).

## Relay race (`src/net/room.ts`)

- `Phase` = `lobby` | `race` (`countdown` removed); `start` sets `phase: 'race'`, `startAt: now`.
- `countEnd(race)` = `COUNT_TICKS` when `startTickOf(race) === 0`, else `startTickOf(race)`.
- `earliestStop(race, last)` = `last === null ? countEnd(race) + IDLE_OUT_TICKS : max(last.tick, countEnd(race)) + IDLE_OUT_TICKS − last.idle`.

## Count look (presentation, pure; `src/ui/count.ts`)

```ts
type CountMark = '3' | '2' | '1' | 'go';
interface CountLook { mark: CountMark | null; opacity: number; ticksLeft: number }
interface GoalLook { text: string; phase: 'shown' | 'shrinking' | 'gone'; share: number }
```

`countLook(tick, reduced)`: `3` on ticks [0, 60), `2` on [60, 120), `1` on [120, 180), `go` on [180, 240); opacity ramps over the first and last 9 ticks of each (1 with `reduced`). `goalLook(tick, day, target, language, reduced)`: `shown` on [0, 180), `shrinking` with `share = (tick − 180) / 30` on [180, 210) (`gone` at once with `reduced`), `gone` from 210. Fed the drawn tick.

## Size class (presentation, pure; `src/ui/start-layout.ts`)

| Class | Viewports | Number | Goal | Tip text | Keycaps / drawings |
|---|---|---|---|---|---|
| `computer` | landscape, height ≥ 500 | ≥ 120 px (144 preferred) | ≥ 48 px | ≥ 24 px | ≥ 28 px and ≥ 1.4 × text |
| `upright` | portrait | ≥ 52 px | ≥ 28 px | ≥ 18 px | same |
| `sideways` | landscape, height < 500 | ≥ 40 px | ≥ 24 px | ≥ 18 px | same |

`startLayout(area, sizes, show)` → `{ count: Rect | null, goal: Rect | null, tip: Rect | null, px: {...}, tipWaits: boolean }`; `area` holds the viewport, safe area, horizon line, sun and moon discs, road bands, sweep, board, touch buttons and the notice.

## Tips (presentation, pure rules; `src/ui/tips.ts`)

```ts
type TipId = 'steer' | 'brake' | 'nitro' | 'quick';
interface TipsState {
  readonly done: readonly TipId[]; // the page's, in the order done, never saved
  readonly shown: null | { id: TipId; since: number; checkFrom: number | null };
  readonly stepped: TipId | null;   // a nitro or quick tip stepped back for the brake tip
  readonly quickTicks: number;      // ticks the quick tip has been on screen
  readonly startLane: number;       // the lane the race started in
  readonly steered: boolean;        // a steering command (steer not 0) given in this race
}
interface TipInputs {
  readonly due: boolean;            // no saved best when the race was created
  readonly online: boolean;
  readonly watching: boolean;
  readonly quickSent: boolean;      // a quick message sent from this page (lobby included)
}
```

`createTips(page done set)`, `stepTips(tips, before: RaceState, after: RaceState, command: InputCommand, inputs) → TipsState`, `tipOnScreen(tips, race) → { id, check: boolean } | null`. Constants: `CHECK_TICKS` 30, `BRAKE_TIP_TICKS` 120 (2 s), `NITRO_TIP_OVERTAKES` 5, `QUICK_TIP_TICKS` 480.

State transitions per tick (own race, tips due, not watching, race not ended):

1. A tip whose action happened (steer: a steering command given in this race and the car nearest another lane than its start lane, in either order, so the curve alone never does it; brake: brake pressed or lane changed; nitro: a nitro started; quick: a message sent) joins `done`; if it was on screen it goes to its check (`checkFrom = tick`); the quick tip also joins `done` at `QUICK_TIP_TICKS` on screen.
2. A check ends after `CHECK_TICKS`; the screen is free.
3. With no control (a crash) nothing is drawn; the state is kept and the tip shows again with control.
4. Brake first: with the screen free or showing nitro or quick (tip or check), the closing test true and `brake` not done → brake shows; a nitro or quick tip not done goes to `stepped`.
5. Else, the screen free: steer (not done) → steer; else `stepped` → back on screen; else nitro if due; else quick if due.

The race's end clears the screen (`shown = null`); `done` survives Race again in the page.

## Race of the day record (`src/save/daily-store.ts`)

Same fields; `v: 2` written; `parseDaily` accepts only `v === 2`; a format 1 record reads as none.
