# Data model: The day's target, the end of the race and the result

All core data is plain and serializable (constitution III).

## Core (`src/core/days.ts`)

```ts
const DAY_ONE_TARGET = 60;
const TARGET_STEP = 15;
const TARGET_CAP = 150;
function dayTarget(day: number, first = DAY_ONE_TARGET): number; // min(150, first + 15 × (day − 1))

interface DayState {
  readonly number: number;      // 1 for the first day
  readonly target: number;      // dayTarget(number, firstTarget)
  readonly left: number;        // 0 ≤ left ≤ target
  readonly met: boolean;        // left reached 0 this day
  readonly firstTarget: number; // day 1's target (60, or ?target's n)
}
function startDay(number: number, firstTarget: number): DayState;
function countDay(day: DayState, passes: number, passedBy: number): DayState;

interface RaceResult {
  readonly days: number;      // days whose target was met
  readonly distance: number;  // metres along the road
  readonly overtakes: number; // spec 005's count
  readonly endTick: number;
}
function isBetterResult(result: { days: number; distance: number }, best: { days: number; distance: number } | null): boolean;
```

## Core (`src/core/race.ts`)

- `RaceOptions.target?: number | false`: day 1's target (default `DAY_ONE_TARGET`); `false` gives a race with no target that never ends (the title drive).
- `RaceState.day: DayState | null`: `null` with `target: false`.
- `RaceState.result: RaceResult | null`: `null` while the race runs.
- `stepRace`: returns `state` itself once `result` is set; otherwise counts the day after spec 005's count, then turns the day or ends the race when `tick % DAY_TICKS === 0`.

## Saved (`src/save/best-store.ts`)

- Key `dawn-stint.best`; value `{"days":n,"distance":m,"overtakes":k}` (`BestResult`). Invalid or missing reads as `null`. The settings key `dawn-stint.settings` is unchanged.

## UI (pure)

- `src/ui/format.ts`: `speedKmh(speed)`, `distanceKm(distance, language)`, `daysText(days, language)`, `bestLine(best, language)`, `scoreboardTexts(state, language)` → `{ day, label, left, met, speed, distance, share }`.
- `src/ui/tips.ts`: `TIP_TICKS = 240`, `type TipId = 'controls' | 'target'`, `tipAt(tick, due)`, `tipText(id, language, touch, brakeSide, target)`, `tipLayout(viewport, horizonY)` → `{ left, top, width, fontPx }`.
- `src/ui/screens.ts`: `ScreenId` adds `'result'`; `ButtonId` adds `'raceAgain'`, `'menu'`; `MenuAction` adds `'raceAgain'`, `'menu'`; `MenuInput` adds `{ kind: 'raceEnded' }`.
- `src/ui/menu-layout.ts`: `MenuLayout` adds `panel: Rect | null` (result texts) and `best: Rect | null` (the title's best line).
- `src/ui/scoreboard-layout.ts`: `VALUE_OVER_LABEL_PX = 4`, `valuePx(labelPx)`.
- `src/ui/text.ts`: the strings `day`, `overtakesLeft`, `targetMet`, `kmh`, `km`, `tipKeys`, `tipTouch`, `tipTarget`, `raceOver`, `daysCompleted`, `distance`, `overtakes` (reused), `best`, `newBest`, `raceAgain`, `menu`, `bestLine`, `dayOne`, `daysMany`, `left`, `right`, in English and Portuguese.
- `src/debug/flags.ts`: `UrlFlags.target: number | undefined`.
