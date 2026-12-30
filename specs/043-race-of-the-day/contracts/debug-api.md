# Debug API contract: Race of the day (spec 043)

Extends `window.__dawn.snapshot()` (`?debug=1`). Read-only; no call starts a race of the day, sets the date or places the ghost: press the button, fix the browser's `Date` with Playwright's `page.clock.setFixedTime`, and drive.

## `daily` (every screen)

```ts
daily: {
  today: { date: string /* 'YYYY-MM-DD', the device's local date now */; seed: number };
  onTop: null | {                       // the race on top is a race of the day
    date: string;                       // its start date
    seed: number;                       // equals snapshot().seed
  };
  saved: null | {                       // the record for today's date, as the game reads it
    date: string;
    days: number; distance: number; overtakes: number; end: number;
    car: CarId;
    improvements: number;
    kept: number;                       // kept ticks in the track
    chars: number;                      // length of the saved text
  };
  ghost: null | {                       // the ghost of the race on top, as drawn this frame
    tick: number;                       // the fractional tick it was read at
    place: { distance: number; offset: number; heading: number };
    gap: number;                        // ghost distance − car distance, m
    end: number;                        // its try's end tick
    car: CarId; drawnCar: CarId | null;
    drawn: boolean;                     // inside the drawn stretch and before end
    opacity: number;                    // as drawn (0.5 × share × fade, 0 when not drawn)
    share: number;                      // FR-004's share, 0 to 1
    fade: number;                       // the end fade, 1 until end − 30, 0 at end
    // Label and marker are null behind a menu (pause, give up, options, result), where only the car
    // stays drawn, standing still, so neither lies over the menu's buttons.
    label: null | { text: string; x: number; y: number; opacity: number };
    marker: null | { text: string; side: 'ahead' | 'behind'; rect: Rect | null; opacity: number };
  };
  share: null | {                       // the last Share press of this page
    text: string; url: string;
    path: 'sheet' | 'aborted' | 'copied' | 'failed' | 'pending';
    copiedMsLeft: number;               // > 0 while "Copied" (or "Not shared" on 'failed') shows
    label: string;                      // Share's label as drawn now
  };
}
```

`online.ghosts[]` gains `share` beside `opacity` (from `ghost-fade.patch`).

## `menu.buttons`

Button ids gain `daily` (title, right under `play`) and `share` (result of a race of the day, beside `menu`). The `?daily=1` landing reports `scene: 'title'` with `menu.highlight === 'daily'`.

## `result`

On the result of a race of the day: `result.daily === true`, the fourth row's label "Best of the day" / "Recorde do dia" and the mark "New best of the day!" / "Novo recorde do dia!" when earned.

## `achievements`

`earned` may hold `ownRival` and `thirdTimeLucky`; `list.rows` has 29 rows.
