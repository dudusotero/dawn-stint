# Contract: `window.__dawn` for the day's target, the end and the result

Installed only with `?debug=1`; frozen and read-only (constitution III). This contract extends [spec 006's contract](../../006-touch-controls/contracts/debug-api.md) and, through it, specs 001 to 005's: every field there keeps its meaning. No call is added. CSS px from the viewport's top left.

## URL flag

- `?target=<n>` (only with `?debug=1`): a whole number from 1 to 150 written in digits; day 1's target of every race of the page; later days add 15 up to 150. Any other value is ignored.

## Snapshot additions

```ts
interface DebugSnapshot {
  // every field of spec 006: as before
  /** 'result' is new: the result screen of FR-005. */
  readonly scene: 'first' | 'title' | 'options' | 'race' | 'result' | 'no-webgl';
  /** The seed of the race on top, or of the last race (the load's seed before any race). */
  readonly seed: number;
  /** On 'race' and 'result': the race as before, plus `day`, `status` and `result`. */
  readonly race?: RaceSnapshot & {
    readonly day: null | {
      readonly number: number;
      readonly target: number;
      readonly left: number;
      readonly met: boolean;
      /** Day 1's target in use: 60, or ?target's n. */
      readonly firstTarget: number;
    };
    readonly status: 'running' | 'ended';
    /** Null while running. */
    readonly result: null | {
      readonly days: number;
      /** Metres. */
      readonly distance: number;
      readonly overtakes: number;
      readonly endTick: number;
    };
  };
  /** On 'race' only, while the race is shown (after Play's handover). */
  readonly scoreboard?: {
    readonly rect: CssRect;
    /** 'Overtakes left' / 'Faltam', or '' once the target is met. */
    readonly label: string;
    /** The overtakes left, or 'Target met' / 'Meta cumprida'. */
    readonly text: string;
    readonly day: string;     // 'Day 2' / 'Dia 2'
    readonly speed: string;   // '200 km/h'
    readonly distance: string; // '12.3 km' / '12,3 km'
    /** The bar's filled share, the rules' time of day at the race's tick. */
    readonly progress: number;
    readonly numberPx: number;
    readonly labelPx: number;
    /** The day, the speed and the distance. */
    readonly valuePx: number;
    readonly place: 'under' | 'left' | 'right' | null;
  };
  /** On 'race': the tip on screen, or null. */
  readonly tip?: null | {
    readonly id: 'controls' | 'target';
    readonly text: string;
    readonly rect: CssRect;
    readonly fontPx: number;
  };
  /** On every screen except no-webgl: the best result kept on the device (or for the visit). */
  readonly best?: null | { readonly days: number; readonly distance: number; readonly overtakes: number };
  /** On 'result'. Its buttons are in `menu.buttons` ('raceAgain', 'menu'), as for spec 003's screens. */
  readonly result?: {
    readonly heading: string;
    /** Label and value of each row as shown, in order: days completed, distance, overtakes, best. */
    readonly rows: readonly { readonly label: string; readonly value: string }[];
    readonly newBest: boolean;
    /** 'New best!' / 'Novo recorde!' when newBest, else ''. */
    readonly newBestText: string;
    readonly rect: CssRect;
  };
  /** On 'title': the best result's line, or null when there is no best; its rect as `menu.buttons` give theirs (x, y, width, height). */
  readonly titleBest?: null | { readonly text: string; readonly rect: RectSnapshot };
}
```

`ButtonIdSnapshot` adds `'raceAgain'` and `'menu'`.

## Calls

- `step(ticks)`: as before; it does nothing to an ended race (its state stays the same). A race ended by `step` while paused opens the result screen on the next animation frame, as a running one does.
- `pause()`: as before, sticky across screens: Race again while paused starts the new race paused at tick 0.
- With `?race=1` an ended race stays on screen (`scene` stays `'race'`, `race.status` is `'ended'`): there is no menu, so no result screen opens and nothing is saved.
